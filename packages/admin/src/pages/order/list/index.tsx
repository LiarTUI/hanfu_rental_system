import {
  getAllOrders,
  getReviewsByOrder,
  getStoreOrders,
  settleOrder,
} from '@/services/orders';
import type { TableColumnsType } from 'antd';
import { Descriptions, InputNumber, message, Modal, Rate, Tag } from 'antd';
import { useEffect, useState } from 'react';
import { CustomTable } from 'shared';
import GarmentList from '../GarmentList';
import styles from './index.less';
import { ORDER_STATUS, type OrderData, type ReviewData } from './type';

// 金额统一两位小数；空值兜底为 -
const fmtMoney = (v: number | null | undefined) =>
  v == null ? '-' : `¥${v.toFixed(2)}`;

function List() {
  // 与 Dashboard 同一判定:storeid 为 0/缺省 = 平台管理员,否则 = 商家
  // 商家走本店订单接口,且隐藏"店铺ID"列与搜索框(本店数据无意义)
  const isMerchant = Number(localStorage.getItem('storeid')) !== 0;
  const [orders, setOrders] = useState<OrderData[]>([]);
  // 当前查看的订单；非空即弹窗打开
  const [detailRecord, setDetailRecord] = useState<OrderData | null>(null);
  // 详情弹窗内的用户评价（原独立"用户评价"页面已并入此处）
  const [reviews, setReviews] = useState<ReviewData[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  // 结算定损弹窗：返还中(4)/查验中(5)的订单 → 已完成(6)，同时释放档期
  const [settleRecord, setSettleRecord] = useState<OrderData | null>(null);
  const [settleDeduction, setSettleDeduction] = useState<number>(0);
  const [settleSubmitting, setSettleSubmitting] = useState(false);
  // 短内容列定宽防止加载/筛选时列宽跳动；
  // 标注 TableColumnsType 后 onFilter/render 的参数自动获得类型
  const columns: TableColumnsType<OrderData> = [
    {
      title: '订单号',
      dataIndex: 'orderNo',
      key: 'orderNo',
      width: 190,
      ellipsis: true,
    },
    {
      title: '订单状态',
      dataIndex: 'status',
      key: 'status',
      width: 130,
      filters: Object.entries(ORDER_STATUS).map(([value, s]) => ({
        text: s.text,
        value: Number(value),
      })),
      // 7 个状态选项较多，下拉面板内自带搜索
      filterSearch: true,
      onFilter: (value, record) => record.status === value,
      render: (v: number) => {
        const s = ORDER_STATUS[v];
        return s ? <Tag color={s.color}>{s.text}</Tag> : v;
      },
    },
    {
      title: '用户ID',
      dataIndex: 'userId',
      key: 'userId',
      width: 90,
    },
    // 商家视图不展示店铺ID列(全部为本店订单)
    ...(isMerchant
      ? []
      : [
          {
            title: '店铺ID',
            dataIndex: 'storeId',
            key: 'storeId',
            width: 90,
          } as const,
        ]),
    {
      title: '下单时间',
      dataIndex: 'createTime',
      key: 'createTime',
      width: 180,
    },
    {
      title: '租期',
      key: 'rent',
      width: 230,
      render: (_: any, record: OrderData) =>
        `${record.rentStartDate} ~ ${record.rentEndDate}`,
    },
    {
      title: '实付租金',
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      width: 110,
      render: (v: number) => `¥${v.toFixed(2)}`,
    },
    {
      title: '押金',
      dataIndex: 'depositAmount',
      key: 'depositAmount',
      width: 100,
      render: (v: number) => `¥${v.toFixed(2)}`,
    },
    {
      title: '平台佣金',
      dataIndex: 'platformCommission',
      key: 'platformCommission',
      width: 110,
      render: (v: number) => `¥${v.toFixed(2)}`,
    },
    {
      title: '商家入账',
      dataIndex: 'merchantIncome',
      key: 'merchantIncome',
      width: 110,
      render: (v: number) => `¥${v.toFixed(2)}`,
    },
    {
      title: '发货物流',
      dataIndex: 'trackingNoSend',
      key: 'trackingNoSend',
      width: 150,
      ellipsis: true,
      render: (v: string | null) => v ?? '—',
    },
    {
      title: '归还物流',
      dataIndex: 'trackingNoReturn',
      key: 'trackingNoReturn',
      width: 150,
      ellipsis: true,
      render: (v: string | null) => v ?? '—',
    },
  ];

  useEffect(() => {
    initData();
  }, []);

  // 打开详情弹窗时按订单拉取评价；关闭时清空，避免串单
  useEffect(() => {
    if (!detailRecord) {
      setReviews([]);
      return;
    }
    setReviewsLoading(true);
    getReviewsByOrder(detailRecord.id)
      .then((res) => setReviews(res?.data ?? []))
      .finally(() => setReviewsLoading(false));
  }, [detailRecord]);

  const initData = async () => {
    // 商家只拉本店订单(后端按 token 过滤);平台管理员拉全量
    const res = isMerchant ? await getStoreOrders() : await getAllOrders();
    // umi request 返回整个响应对象，订单列表在 res.data 里
    setOrders(res?.data ?? []);
  };

  // 打开结算弹窗：默认无损全额退（扣款 0），上限为该单押金
  const openSettle = (r: OrderData) => {
    setSettleDeduction(0);
    setSettleRecord(r);
  };

  const submitSettle = async () => {
    if (!settleRecord) return;
    const deduction = Number(settleDeduction ?? 0);
    if (deduction < 0) {
      message.warning('扣款金额不能为负数');
      return;
    }
    if (deduction > (settleRecord.depositAmount ?? 0)) {
      message.warning('扣款金额不能超过该单押金');
      return;
    }
    setSettleSubmitting(true);
    try {
      const res = await settleOrder({
        orderId: settleRecord.id,
        deduction,
      });
      if (res?.success !== false) {
        message.success(
          deduction > 0
            ? `结算完成，扣款 ¥${deduction.toFixed(2)}，已记录应退余额`
            : '结算完成，已记录押金全额应退，档期已释放',
        );
        setSettleRecord(null);
        initData();
      } else {
        message.error(res?.errorMsg || '结算失败');
      }
    } catch {
      message.error('结算服务暂不可用，请稍后重试');
    } finally {
      setSettleSubmitting(false);
    }
  };

  return (
    <div className={styles.tableContainer}>
      <CustomTable
        bordered
        rowKey="id"
        columns={columns}
        data={orders}
        // 平铺搜索区：每字段一个独立搜索框（多框 AND，客户端过滤）
        searchFields={[
          { field: 'orderNo', label: '订单号' },
          { field: 'userId', label: '用户ID' },
          // 商家视图隐藏店铺ID搜索框
          ...(isMerchant
            ? []
            : [{ field: 'storeId' as const, label: '店铺ID' }]),
        ]}
        // 操作列：详情（全状态）、关闭（危险+确认）；发货已移交商家端
        // 后端修改类接口就绪前先占位，onClick 里接真实请求
        actions={[
          {
            key: 'detail',
            label: '查看',
            onClick: (r) => setDetailRecord(r),
          },
          {
            key: 'settle',
            // 仅返还中(4)/查验中(5)订单可结算；结算后转已完成并释放档期
            label: '查验结算',
            hidden: (r) => r.status !== 4 && r.status !== 5,
            onClick: openSettle,
          },
        ]}
        scroll={{ x: 'max-content' }}
      />
      <Modal
        title={`订单详情 ${detailRecord?.orderNo ?? ''}`}
        open={!!detailRecord}
        width={560}
        okText="关闭"
        onOk={() => setDetailRecord(null)}
        onCancel={() => setDetailRecord(null)}
        cancelButtonProps={{ style: { display: 'none' } }}
      >
        {detailRecord && (
          <>
            <Descriptions bordered size="small" column={2}>
              <Descriptions.Item label="订单号" span={2}>
                {detailRecord.orderNo}
              </Descriptions.Item>
              <Descriptions.Item label="衣件清单" span={2}>
                <GarmentList order={detailRecord} />
              </Descriptions.Item>
              <Descriptions.Item label="订单状态">
                {(() => {
                  const s = ORDER_STATUS[detailRecord.status];
                  return s ? (
                    <Tag color={s.color}>{s.text}</Tag>
                  ) : (
                    detailRecord.status
                  );
                })()}
              </Descriptions.Item>
              <Descriptions.Item label="下单时间">
                {detailRecord.createTime}
              </Descriptions.Item>
              <Descriptions.Item label="用户ID">
                {detailRecord.userId}
              </Descriptions.Item>
              <Descriptions.Item label="店铺ID">
                {detailRecord.storeId}
              </Descriptions.Item>
              <Descriptions.Item label="租赁档期" span={2}>
                {detailRecord.rentStartDate} ~ {detailRecord.rentEndDate}
              </Descriptions.Item>
              <Descriptions.Item label="实付租金">
                {fmtMoney(detailRecord.totalAmount)}
              </Descriptions.Item>
              <Descriptions.Item label="押金">
                {fmtMoney(detailRecord.depositAmount)}
              </Descriptions.Item>
              {detailRecord.status === 6 && (
                <Descriptions.Item label="押金结算">
                  {detailRecord.depositRefund == null ||
                  detailRecord.depositDeduction == null
                    ? '暂无结算明细'
                    : `扣款 ${fmtMoney(
                        detailRecord.depositDeduction,
                      )} · 应退 ${fmtMoney(detailRecord.depositRefund)} · ${
                        detailRecord.settledAt ?? ''
                      }`}
                </Descriptions.Item>
              )}
              <Descriptions.Item label="平台佣金">
                {fmtMoney(detailRecord.platformCommission)}
              </Descriptions.Item>
              <Descriptions.Item label="商家入账">
                {fmtMoney(detailRecord.merchantIncome)}
              </Descriptions.Item>
              <Descriptions.Item label="发货快递">
                {detailRecord.expressCompany ?? '—'}
              </Descriptions.Item>
              <Descriptions.Item label="发货单号">
                {detailRecord.trackingNoSend ?? '—'}
              </Descriptions.Item>
              <Descriptions.Item label="归还物流" span={2}>
                {detailRecord.trackingNoReturn ?? '—'}
              </Descriptions.Item>
            </Descriptions>
            {/* 用户评价：原独立页面已并入详情，随订单实时拉取 */}
            <div style={{ marginTop: 16 }}>
              <div style={{ fontWeight: 600, marginBottom: 8 }}>用户评价</div>
              {reviewsLoading ? (
                <div style={{ color: '#999' }}>加载中…</div>
              ) : reviews.length ? (
                reviews.map((rv) => (
                  <div
                    key={rv.reviewId}
                    style={{ padding: '8px 0', borderTop: '1px solid #f0f0f0' }}
                  >
                    <div
                      style={{ display: 'flex', alignItems: 'center', gap: 8 }}
                    >
                      <Rate
                        disabled
                        value={rv.rating}
                        style={{ fontSize: 14 }}
                      />
                      <span style={{ color: '#999', fontSize: 12 }}>
                        {rv.createTime}
                      </span>
                    </div>
                    <div style={{ marginTop: 4 }}>{rv.content || '—'}</div>
                  </div>
                ))
              ) : (
                <div style={{ color: '#999' }}>暂无评价</div>
              )}
            </div>
          </>
        )}
      </Modal>
      <Modal
        title={`查验结算 ${settleRecord?.orderNo ?? ''}`}
        open={!!settleRecord}
        width={440}
        okText="确认结算"
        cancelText="取消"
        confirmLoading={settleSubmitting}
        onOk={submitSettle}
        onCancel={() => setSettleRecord(null)}
      >
        {settleRecord && (
          <>
            <Descriptions size="small" column={1} style={{ marginBottom: 16 }}>
              <Descriptions.Item label="订单状态">
                {(() => {
                  const s = ORDER_STATUS[settleRecord.status];
                  return s ? (
                    <Tag color={s.color}>{s.text}</Tag>
                  ) : (
                    settleRecord.status
                  );
                })()}
              </Descriptions.Item>
              <Descriptions.Item label="归还物流">
                {settleRecord.trackingNoReturn ?? '—'}
              </Descriptions.Item>
              <Descriptions.Item label="冻结押金">
                {fmtMoney(settleRecord.depositAmount)}
              </Descriptions.Item>
            </Descriptions>
            <div style={{ fontWeight: 600, marginBottom: 8 }}>
              押金扣款（质检定损）
            </div>
            <InputNumber
              style={{ width: 200 }}
              min={0}
              max={settleRecord.depositAmount ?? 0}
              step={0.01}
              precision={2}
              value={settleDeduction}
              onChange={(v) => setSettleDeduction(Number(v ?? 0))}
              addonBefore="¥"
            />
            <div style={{ color: '#999', fontSize: 12, marginTop: 8 }}>
              填 0
              表示质检无损、押金全额退回；结算后订单转为「已完成」，租赁档期同步释放。
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}

export default List;
