import { cancelOrder, payOrder } from '@/services/order';
import { CheckCircleFilled, ClockCircleOutlined } from '@ant-design/icons';
import { Button, message, Modal, Popconfirm } from 'antd';
import QRCode from 'qrcode';
import { useEffect, useRef, useState } from 'react';
import styles from './index.less';

// 支付倒计时（与后端"待支付订单超时自动取消"策略口径一致）
const PAY_TIMEOUT = 15 * 60;

export interface PayCashierOrder {
  id: string; // 雪花 ID 字符串（禁止数值化，会精度丢失）
  orderNo?: string;
  totalAmount?: number; // 应付总额（租金 + 洗涤费）
  depositAmount?: number; // 押金
  productName?: string;
}

interface PayCashierProps {
  open: boolean;
  order: PayCashierOrder | null;
  // 支付成功（成功态停留约 1.2s 后触发，父级负责跳转/刷新）
  onPaid: () => void;
  // 弹窗关闭；cancelled=true 表示用户主动放弃了订单（已调 cancelOrder）
  onClose: (cancelled: boolean) => void;
}

// 模拟收银台：二维码 + 15 分钟倒计时 + 支付/取消两个出口
// 演示环境不产生真实扣款；接真实支付（支付宝沙箱等）时仅需替换 payOrder 内部实现
export default function PayCashier({
  open,
  order,
  onPaid,
  onClose,
}: PayCashierProps) {
  const [qrUrl, setQrUrl] = useState('');
  const [seconds, setSeconds] = useState(PAY_TIMEOUT);
  const [paid, setPaid] = useState(false); // 支付成功态
  const [paying, setPaying] = useState(false); // 支付请求防重复点击
  const [cancelling, setCancelling] = useState(false); // 取消请求防重复点击
  const timerRef = useRef<ReturnType<typeof setInterval> | undefined>(
    undefined,
  );

  const amount = order
    ? (order.totalAmount ?? 0) + (order.depositAmount ?? 0)
    : 0;
  const expired = seconds <= 0;

  // 每次打开（或换订单）时重置：本地生成二维码、重置倒计时与状态
  useEffect(() => {
    if (!open || !order) return;
    setPaid(false);
    setSeconds(PAY_TIMEOUT);
    QRCode.toDataURL(
      `huajin://pay?orderNo=${order.orderNo ?? order.id}&amount=${amount}`,
      {
        width: 200,
        margin: 1,
        color: { dark: '#2a2825', light: '#ffffff' },
      },
    )
      .then(setQrUrl)
      .catch(() => setQrUrl(''));
    // amount 随 order 派生，order.id 变化即代表换单
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, order?.id]);

  // 倒计时：仅在弹窗打开且未支付成功时走动
  useEffect(() => {
    if (!open || paid) return;
    timerRef.current = setInterval(
      () => setSeconds((s) => Math.max(0, s - 1)),
      1000,
    );
    return () => clearInterval(timerRef.current);
  }, [open, paid]);

  // 支付成功后停留成功态再回调父级
  useEffect(() => {
    if (!paid) return;
    const t = setTimeout(onPaid, 1200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paid]);

  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');

  // 模拟支付：0 待支付 → 1 待发货
  const handlePaid = async () => {
    if (!order) return;
    setPaying(true);
    try {
      const res = await payOrder(order.id);
      if (res?.success) {
        setPaid(true);
      } else {
        message.error(res?.errorMsg || '支付失败');
      }
    } catch {
      message.error('支付服务暂不可用，请稍后再试');
    } finally {
      setPaying(false);
    }
  };

  // 放弃支付：取消订单（状态 → 6 已退款关闭）
  const handleCancel = async () => {
    if (!order) return;
    setCancelling(true);
    try {
      const res = await cancelOrder(order.id);
      if (res?.success) {
        message.success('契书已取消');
        onClose(true);
      } else {
        message.error(res?.errorMsg || '取消失败');
      }
    } catch {
      message.error('取消服务暂不可用，请稍后再试');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <Modal
      className={styles.cashier}
      title="华衿收银台"
      open={open}
      footer={null}
      maskClosable={false}
      onCancel={() => onClose(false)}
      width={400}
    >
      {order &&
        (paid ? (
          <div className={styles.successBox}>
            <CheckCircleFilled className={styles.successIcon} />
            <p className={styles.successText}>支付成功</p>
            <p className={styles.successSub}>
              等待商家发货，正在为你翻开履约契书…
            </p>
          </div>
        ) : (
          <>
            <div className={styles.summary}>
              {order.productName && (
                <p className={styles.goods}>{order.productName}</p>
              )}
              {order.orderNo && (
                <p className={styles.orderNo}>契书编号：{order.orderNo}</p>
              )}
              <p className={styles.amount}>
                <span>¥</span>
                {amount}
              </p>
              <p className={styles.amountTip}>
                含租金、洗涤费及押金（押金归还无损后原路退回）
              </p>
            </div>

            <div className={styles.qrBox}>
              {qrUrl ? (
                <img className={styles.qr} src={qrUrl} alt="支付二维码" />
              ) : (
                <div className={styles.qrPlaceholder}>二维码生成中…</div>
              )}
              {expired && <div className={styles.qrMask}>二维码已失效</div>}
            </div>
            <p className={styles.scanTip}>请使用「华衿钱包」扫码支付</p>

            <p
              className={`${styles.countdown} ${
                expired ? styles.countdownExpired : ''
              }`}
            >
              <ClockCircleOutlined /> 支付剩余时间 {mm}:{ss}
            </p>

            <div className={styles.actions}>
              <Button
                className={styles.payBtn}
                loading={paying}
                disabled={expired}
                onClick={handlePaid}
              >
                我已完成支付
              </Button>
              <Popconfirm
                title="确定放弃并取消该订单？"
                onConfirm={handleCancel}
              >
                <Button className={styles.giveUpBtn} loading={cancelling}>
                  放弃支付
                </Button>
              </Popconfirm>
            </div>
            <p className={styles.laterTip}>
              点击右上角关闭，可在履约契书中稍后继续支付
            </p>
          </>
        ))}
    </Modal>
  );
}
