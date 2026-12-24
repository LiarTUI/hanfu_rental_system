import PayCashier from '@/components/PayCashier';
import { addCartItem } from '@/services/cart';
import { createOrder } from '@/services/order';
import { getProductById } from '@/services/product';
import { LeftOutlined, ShopOutlined } from '@ant-design/icons';
import { useNavigate, useParams } from '@umijs/max';
import { Button, DatePicker, message } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useEffect, useState } from 'react';
import { useAuth } from 'shared';
import { FavoriteButton } from '../Favorites';
import styles from './index.less';

// 无上限时的技术兜底（maxRentPeriod=null 表示不设上限，仅防御异常值）
const HARD_MAX_RENT = 365;

// 已约满档期区间（左闭右开：含起租日、不含归还日，归还当日可作为新订单起租日）
interface OccupiedRange {
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
}

// 后端 /api/product/{id} 返回实体（游客白名单，详情免登录可浏览）
// 注意：skuId 等主键为雪花 ID 字符串，超出 JS 安全整数范围，禁止数值化
interface ProductSku {
  skuId: string;
  size: string; // S/M/L/XL...
  conditionStatus: number; // 物理成色：1 全新 / 2 良好 / 3 微瑕（4 报废不可租，后端已过滤）
  // 方案A契约：该 SKU 未来已约满的档期区间列表（仅未来区间，由已支付订单产生；
  // 待支付订单是否计入由后端支付超时策略决定），后端未提供时视为无占用
  occupied?: OccupiedRange[];
}

interface ProductData {
  id: number;
  name: string;
  category: string; // 套装 / 外搭 / 下装...
  dynasty: string; // 宋制 / 唐制...
  coverUrl: string; // /api/upload/... 相对路径
  rentPrice: number; // 单位租金（rentUnit=1 按天 / 2 按周）
  rentUnit?: number; // 租金单位：1=天（默认）/ 2=周
  deposit: number; // 押金
  cleaningFee?: number; // 洗涤费：按件收取，下单时计入订单总额（10-19 复审口径）
  minRentPeriod?: number; // 最小可租时长（单位随 rentUnit）
  maxRentPeriod?: number | null; // 最大可租时长（单位随 rentUnit）；null = 不设上限
  status: number; // 1 上架 / 0 下架
  storeId?: number;
  storeName?: string; // 出品商家
  storeLogoUrl?: string | null; // 店铺 logo，后端暂未提供时前端显示默认图标
  skus?: ProductSku[]; // 在租的具体衣件（尺码+成色）
  createTime?: string;
}

// 成色 → 文案 + 色点（与后台 SKU 管理口径一致）
const CONDITION: Record<number, { text: string; dot: string }> = {
  1: { text: '全新', dot: '#52a35a' },
  2: { text: '良好', dot: '#3b7ea9' },
  3: { text: '微瑕', dot: '#c08a2d' },
};

export default function Buy() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isLogin, openLogin } = useAuth();

  const [product, setProduct] = useState<ProductData | null>(null);
  const [loaded, setLoaded] = useState(false); // 详情请求是否完成
  const [imgOk, setImgOk] = useState(true); // 封面加载失败时降级为占位块
  // 档期 = 起租日期（明天起）+ 租赁天数计数器（上下限随商品 min/maxRentPeriod）
  const [startDate, setStartDate] = useState<Dayjs>(dayjs().add(1, 'day'));
  const [days, setDays] = useState(1);
  // 选中的具体衣件（SKU，雪花 ID 字符串）；默认自动选中成色最好的一件
  const [skuId, setSkuId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false); // 下单请求防重复点击
  const [addingCart, setAddingCart] = useState(false);
  // 下单成功后待支付的订单信息（非 null 时打开模拟收银台）
  const [payOrderInfo, setPayOrderInfo] = useState<{
    id: string;
    orderNo?: string;
    totalAmount?: number;
    depositAmount?: number;
  } | null>(null);

  useEffect(() => {
    if (!id) return;
    getProductById(id).then((res) => {
      if (res?.success && res.data) {
        setProduct(res.data);
        // 默认选中成色最好的 SKU（conditionStatus 数字越小成色越好）
        const rentable = (res.data.skus ?? []).filter(
          (s: ProductSku) => s.conditionStatus !== 4,
        );
        if (rentable.length) {
          setSkuId(
            rentable.reduce((a: ProductSku, b: ProductSku) =>
              b.conditionStatus < a.conditionStatus ? b : a,
            ).skuId,
          );
        }
        // 默认租赁天数取最小可租天数
        setDays(Math.max(1, res.data.minRentPeriod ?? 1));
      }
      setLoaded(true);
    });
  }, [id]);

  const minDays = Math.max(1, product?.minRentPeriod ?? 1);
  // maxRentPeriod = null → 不设上限（仅留技术兜底）；有值则取其与下限的较大者
  const maxDays =
    product?.maxRentPeriod != null
      ? Math.max(minDays, product.maxRentPeriod)
      : HARD_MAX_RENT;
  const hasMax = product?.maxRentPeriod != null;
  // 单位随 rentUnit：1=天（默认）/ 2=周；rentPrice 与 min/maxRentPeriod 数值单位一致
  const unitLabel = product?.rentUnit === 2 ? '周' : '天';
  const unitDays = product?.rentUnit === 2 ? 7 : 1;

  // 计数器加减：始终夹在 [minDays, maxDays] 区间内
  const changeDays = (delta: number) =>
    setDays((d) => Math.min(maxDays, Math.max(minDays, d + delta)));

  // 租期按自然日计：起租当日计入，归还当日不计（租 N 个单位 = 归还日为起租日 + N×单位天数）
  const returnDate = startDate.add(days * unitDays, 'day');

  const rentTotal = days * (product?.rentPrice ?? 0);
  const cleaningFee = product?.cleaningFee ?? 0; // 洗涤费按件（单件订单 ×1）
  const orderTotal = rentTotal + cleaningFee; // 应付 = 租金 + 洗涤费（押金另计、可退）
  const off = !!product && product.status !== 1;
  const skuList = (product?.skus ?? []).filter((s) => s.conditionStatus !== 4);

  // 选中 SKU 的已约满档期（切换尺码时随之变化；后端未提供 occupied 时为空数组）
  const occupied = skuList.find((s) => s.skuId === skuId)?.occupied ?? [];

  // 某天是否落在任一已约满区间内（左闭右开）
  const isOccupied = (d: Dayjs) =>
    occupied.some(
      (r) =>
        !d.isBefore(dayjs(r.startDate), 'day') &&
        d.isBefore(dayjs(r.endDate), 'day'),
    );

  // 当前所选租期 [startDate, returnDate) 是否与已约满档期重叠（前端前置提示，后端下单仍会兜底校验）
  const hasConflict = occupied.some(
    (r) =>
      startDate.isBefore(dayjs(r.endDate), 'day') &&
      returnDate.isAfter(dayjs(r.startDate), 'day'),
  );

  // 下单：金额由后端计算，前端只传 SKU + 档期（productId 由 skuId 反查）
  const handleSubmit = async () => {
    if (!skuId) {
      message.warning('请先挑选尺码');
      return;
    }
    setSubmitting(true);
    try {
      const res = await createOrder({
        skuId,
        startDate: startDate.format('YYYY-MM-DD'),
        endDate: returnDate.format('YYYY-MM-DD'),
      });
      if (res?.success && res.data) {
        if (res.data.id == null) {
          // 响应缺订单 id（后端返回结构与契约不符）：提示后去个人中心继续支付
          console.warn('[createOrder] 响应缺少订单 id：', res.data);
          message.warning('下单成功，请前往履约契书完成支付');
          navigate('/personalCenter');
          return;
        }
        setPayOrderInfo({
          id: res.data.id,
          orderNo: res.data.orderNo,
          totalAmount: res.data.totalAmount ?? orderTotal,
          depositAmount: res.data.depositAmount ?? product?.deposit,
        });
      } else {
        message.error(res?.errorMsg || '下单失败，该衣件档期可能已被订走');
      }
    } catch {
      message.error('下单服务暂不可用，请稍后再试');
    } finally {
      setSubmitting(false);
    }
  };

  // 收银台关闭：无论支付成功、稍后支付还是放弃订单，都前往个人中心履约契书
  const closeCashier = () => {
    setPayOrderInfo(null);
  };

  const onSubmitClick = () => {
    if (!isLogin) {
      openLogin({ after: handleSubmit });
      return;
    }
    handleSubmit();
  };

  const handleAddCart = async () => {
    if (!skuId) {
      message.warning('请先挑选尺码');
      return;
    }
    if (hasConflict) {
      message.warning('所选档期与已约满日期重叠');
      return;
    }
    setAddingCart(true);
    try {
      const res = await addCartItem({
        skuId,
        rentStartDate: startDate.format('YYYY-MM-DD'),
        rentEndDate: returnDate.format('YYYY-MM-DD'),
      });
      if (res?.success) {
        message.success({
          content: (
            <span>
              已收入衣笥
              <a
                style={{ marginLeft: 12, color: 'rgb(142, 53, 46)' }}
                onClick={() => navigate('/cart')}
              >
                去查看
              </a>
            </span>
          ),
        });
      } else {
        message.error(res?.errorMsg || '加入衣笥失败');
      }
    } catch {
      message.error('衣笥服务暂不可用，请稍后再试');
    } finally {
      setAddingCart(false);
    }
  };

  const onAddCartClick = () => {
    if (!isLogin) {
      openLogin({ after: handleAddCart });
      return;
    }
    handleAddCart();
  };

  return (
    <div className={styles.buy}>
      <div className={styles.wrap}>
        <div className={styles.backLink} onClick={() => navigate('/home')}>
          <LeftOutlined /> 返回首页
        </div>

        {!loaded ? (
          <div className={styles.empty}>正在展开衣册……</div>
        ) : !product ? (
          <div className={styles.empty}>
            <p>衣衫不在此册，可能已下架或移除</p>
            <Button onClick={() => navigate('/home')}>回市集逛逛</Button>
          </div>
        ) : (
          <div className={styles.detail}>
            {/* 题跋列：竖排格言 + 印章 */}
            <div className={styles.inscription}>
              <p className={styles.motto}>衣冠载道</p>
              <span className={styles.seal}>华衿</span>
            </div>

            {/* 立轴：轴头 + 裱框大图 */}
            <div className={styles.scroll}>
              <i className={styles.rod} />
              <div className={styles.imgCard}>
                {product.coverUrl && imgOk ? (
                  <img
                    className={styles.img}
                    src={product.coverUrl}
                    alt={product.name}
                    onError={() => setImgOk(false)}
                  />
                ) : (
                  <div className={styles.imgPlaceholder}>衣样图暂缺</div>
                )}
                {off && <div className={styles.offMask}>已下架</div>}
              </div>
              <i className={styles.rod} />
            </div>

            {/* 信息流 */}
            <div className={styles.info}>
              <p className={styles.eyebrow}>
                {product.dynasty} · {product.category}
              </p>
              <h1 className={styles.name}>{product.name}</h1>
              {id && <FavoriteButton id={id} />}
              <hr className={styles.divider} />

              <div className={styles.priceRow}>
                <div className={styles.priceMain}>
                  <p className={styles.priceValue}>
                    <span>¥</span>
                    {product.rentPrice}
                    <i>/{unitLabel}</i>
                  </p>
                  <span className={styles.priceTag}>
                    {unitLabel === '周' ? '周租金' : '日租金'}
                  </span>
                </div>
                <div className={styles.priceSub}>
                  <p className={styles.priceValue}>
                    <span>¥</span>
                    {product.deposit}
                  </p>
                  <span className={styles.priceTag}>
                    押金 · 归还验衣后原路退回
                  </span>
                </div>
              </div>

              <div className={styles.section}>
                <p className={styles.sectionTitle}>
                  挑选尺码
                  <span className={styles.sectionTip}>
                    每件衣衫独立编号，成色以色点标注
                  </span>
                </p>
                <div className={styles.skuList}>
                  {skuList.map((s) => {
                    const cond = CONDITION[s.conditionStatus];
                    return (
                      <div
                        key={s.skuId}
                        className={`${styles.skuItem} ${
                          skuId === s.skuId ? styles.skuSelected : ''
                        }`}
                        onClick={() => setSkuId(s.skuId)}
                      >
                        <span className={styles.skuSize}>{s.size}</span>
                        <span className={styles.skuCond}>
                          <i
                            className={styles.condDot}
                            style={{ background: cond?.dot ?? '#999' }}
                          />
                          {cond?.text ?? '可租'}
                        </span>
                      </div>
                    );
                  })}
                  {skuList.length === 0 && (
                    <p className={styles.skuEmpty}>
                      各尺码均在租出中，暂无可选衣件
                    </p>
                  )}
                </div>
              </div>

              <div className={styles.section}>
                <p className={styles.sectionTitle}>
                  租赁档期
                  <span className={styles.sectionTip}>
                    {hasMax
                      ? `可租 ${minDays} ~ ${maxDays} ${unitLabel}`
                      : `可租 ${minDays} ${unitLabel}起，不设上限`}
                  </span>
                </p>
                <div className={styles.rentRow}>
                  <div className={styles.rentField}>
                    <span className={styles.rentLabel}>起租日期</span>
                    <DatePicker
                      value={startDate}
                      allowClear={false}
                      disabledDate={(d) =>
                        d.isBefore(dayjs(), 'day') || isOccupied(d)
                      }
                      onChange={(v) => v && setStartDate(v)}
                    />
                  </div>
                  <div className={styles.rentField}>
                    <span className={styles.rentLabel}>
                      租赁时长（{unitLabel}）
                    </span>
                    <div className={styles.counter}>
                      <button
                        type="button"
                        className={styles.counterBtn}
                        disabled={days <= minDays}
                        onClick={() => changeDays(-1)}
                      >
                        −
                      </button>
                      <span className={styles.counterVal}>{days}</span>
                      <button
                        type="button"
                        className={styles.counterBtn}
                        disabled={days >= maxDays}
                        onClick={() => changeDays(1)}
                      >
                        ＋
                      </button>
                    </div>
                  </div>
                  <span className={styles.rentReturn}>
                    归还 {returnDate.format('M月D日')}
                  </span>
                </div>
                {occupied.length > 0 && (
                  <p className={styles.occupiedTip}>
                    日历中灰色日期为该衣件已约满档期
                  </p>
                )}
                {hasConflict && (
                  <p className={styles.conflictTip}>
                    所选档期与已约满日期重叠，请调整起租日或租赁时长
                  </p>
                )}
              </div>

              <div className={styles.bill}>
                <div className={styles.billRow}>
                  <span>
                    租金小计（{days} {unitLabel} × ¥{product.rentPrice}/
                    {unitLabel}）
                  </span>
                  <span>¥{rentTotal}</span>
                </div>
                {!!cleaningFee && (
                  <div className={styles.billRow}>
                    <span>洗涤费（归还后由平台统一洗护）</span>
                    <span>¥{cleaningFee}</span>
                  </div>
                )}
                <div className={styles.billRow}>
                  <span>押金（无损全退，验衣后原路退回）</span>
                  <span>¥{product.deposit}</span>
                </div>
                <div className={`${styles.billRow} ${styles.billTotal}`}>
                  <span>预计应付（下单时）</span>
                  <span>¥{orderTotal + product.deposit}</span>
                </div>
              </div>

              <div className={styles.actionRow}>
                <Button
                  className={styles.cartBtn}
                  disabled={off || hasConflict || !skuId}
                  loading={addingCart}
                  onClick={onAddCartClick}
                >
                  收入衣笥
                </Button>
                <Button
                  className={styles.submitBtn}
                  disabled={off || hasConflict || !skuId}
                  loading={submitting}
                  onClick={onSubmitClick}
                >
                  {isLogin ? '提交租赁订单' : '登录后提交订单'}
                </Button>
              </div>

              <ul className={styles.notes}>
                <li>租金按自然日计，起租当日计入，归还当日不计。</li>
                <li>签收请当场验衣，租赁期内请妥善保管。</li>
                <li>
                  归还经洗护质检无损后，押金原路退回；如有超期或损坏，将从押金中据实扣减。
                </li>
              </ul>

              {/* 出品商家 */}
              {product.storeName && (
                <div
                  className={`${styles.storeBox} ${
                    product.storeId ? styles.storeBoxLink : ''
                  }`}
                  onClick={() => {
                    if (!product.storeId) return;
                    navigate(`/store/${product.storeId}`, {
                      state: {
                        storeName: product.storeName,
                        storeLogoUrl: product.storeLogoUrl,
                      },
                    });
                  }}
                >
                  <span className={styles.storeAvatar}>
                    {product.storeLogoUrl ? (
                      <img
                        className={styles.storeLogo}
                        src={product.storeLogoUrl}
                        alt={product.storeName}
                      />
                    ) : (
                      <ShopOutlined className={styles.storeLogoIcon} />
                    )}
                  </span>
                  <div>
                    <p className={styles.storeName}>{product.storeName}</p>
                    <p className={styles.storeMeta}>
                      {product.storeId
                        ? '出品商家 · 点击查看铺面与在售衣衫'
                        : '出品商家 · 衣况与档期咨询请联系商家'}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        <div className={styles.footerMotto}>
          <span className={styles.line} />
          <p>承千年衣冠 · 见四时风雅</p>
          <span className={styles.line} />
        </div>
      </div>

      {/* 下单成功后打开模拟收银台：扫码（演示）→ 支付成功/放弃/稍后支付 */}
      <PayCashier
        open={!!payOrderInfo}
        order={payOrderInfo}
        onPaid={closeCashier}
        onClose={closeCashier}
      />
    </div>
  );
}
