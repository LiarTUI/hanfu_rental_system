import PayCashier from '@/components/PayCashier';
import {
  getCartList,
  removeCartItem,
  type CartItemData,
} from '@/services/cart';
import { createOrder } from '@/services/order';
import { LeftOutlined, ShopOutlined } from '@ant-design/icons';
import { useNavigate } from '@umijs/max';
import { Button, Popconfirm, Spin, message } from 'antd';
import { useEffect, useState } from 'react';
import { SKU_CONDITION, useAuth } from 'shared';
import { groupCartByStore, itemPayable, periodDays } from './group';
import styles from './index.less';

function formatDateRange(start: string, end: string) {
  if (!start || !end) return '档期待定';
  return `${start.replace(/-/g, '.')} – ${end.replace(/-/g, '.')}`;
}

export default function Cart() {
  const navigate = useNavigate();
  const { isLogin, openLogin } = useAuth();
  const [items, setItems] = useState<CartItemData[]>([]);
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState<string | null>(null);
  const [payTarget, setPayTarget] = useState<{
    id: string;
    orderNo?: string;
    totalAmount?: number;
    depositAmount?: number;
    productName?: string;
  } | null>(null);

  const fetchCart = () => {
    setLoading(true);
    getCartList()
      .then((res) => {
        if (res?.success === false) {
          message.error(res.errorMsg || '衣笥加载失败');
          setItems([]);
          return;
        }
        setItems(res?.data ?? []);
      })
      .catch(() => {
        message.error('衣笥加载失败，请稍后再试');
        setItems([]);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (!isLogin) {
      openLogin({ after: fetchCart });
      setLoading(false);
      return;
    }
    fetchCart();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLogin]);

  const handleRemove = async (item: CartItemData) => {
    setActingId(item.id);
    try {
      const res = await removeCartItem(item.id);
      if (res?.success) {
        message.success('已移出衣笥');
        setItems((prev) => prev.filter((row) => row.id !== item.id));
      } else {
        message.error(res?.errorMsg || '移除失败');
      }
    } catch {
      message.error('移除失败，请稍后再试');
    } finally {
      setActingId(null);
    }
  };

  const handleCheckout = async (item: CartItemData) => {
    setActingId(item.id);
    try {
      const res = await createOrder({
        skuId: item.skuId,
        startDate: item.rentStartDate,
        endDate: item.rentEndDate,
      });
      if (res?.success && res.data?.id) {
        await removeCartItem(item.id).catch(() => undefined);
        setItems((prev) => prev.filter((row) => row.id !== item.id));
        setPayTarget({
          id: res.data.id,
          orderNo: res.data.orderNo,
          totalAmount: res.data.totalAmount ?? itemPayable(item),
          depositAmount: res.data.depositAmount ?? item.deposit,
          productName: item.productName,
        });
      } else {
        message.error(res?.errorMsg || '下单失败，请调整档期后再试');
      }
    } catch {
      message.error('下单服务暂不可用，请稍后再试');
    } finally {
      setActingId(null);
    }
  };

  const onCheckoutClick = (item: CartItemData) => {
    if (!isLogin) {
      openLogin({ after: () => handleCheckout(item) });
      return;
    }
    handleCheckout(item);
  };

  const groups = groupCartByStore(items);

  return (
    <div className={styles.cart}>
      <div className={styles.wrap}>
        <div className={styles.backLink} onClick={() => navigate('/home')}>
          <LeftOutlined /> 返回首页
        </div>
        <h1 className={styles.title}>衣笥</h1>
        <p className={styles.lead}>
          按出品商家分列。同店多件可先收入衣笥，逐件结算；合并为一张契书待接口开通。
        </p>

        {loading ? (
          <div className={styles.empty}>
            <Spin />
          </div>
        ) : !isLogin ? (
          <div className={styles.empty}>
            <p>登录后查看已收入的衣衫</p>
            <Button onClick={() => openLogin({ after: fetchCart })}>
              登录
            </Button>
          </div>
        ) : groups.length === 0 ? (
          <div className={styles.empty}>
            <p>衣笥空空，去市集挑选衣衫</p>
            <Button onClick={() => navigate('/home')}>回市集逛逛</Button>
          </div>
        ) : (
          <div className={styles.storeList}>
            {groups.map((group) => (
              <section key={group.key} className={styles.store}>
                <header
                  className={`${styles.storeHead} ${styles.storeHeadLink}`}
                  onClick={() =>
                    navigate(`/store/${group.storeId || 'n'}`, {
                      state: { storeName: group.storeName },
                    })
                  }
                >
                  <span className={styles.storeMark}>
                    <ShopOutlined />
                  </span>
                  <div>
                    <p className={styles.storeName}>{group.storeName}</p>
                    <p className={styles.storeMeta}>
                      {group.pieceCount} 件 · 租金与洗护 ¥{group.rentTotal} ·
                      押金 ¥{group.depositTotal}
                    </p>
                  </div>
                  <Button
                    className={styles.mergeBtn}
                    disabled
                    title="同店合并结算待后端开通 POST /api/order/from-cart"
                    onClick={(e) => e.stopPropagation()}
                  >
                    合并结算
                  </Button>
                </header>

                <div className={styles.itemList}>
                  {group.items.map((item) => {
                    const cond =
                      item.conditionStatus != null
                        ? SKU_CONDITION[item.conditionStatus]
                        : null;
                    const days = periodDays(item);
                    const payable = itemPayable(item);
                    return (
                      <article key={item.id} className={styles.item}>
                        <div
                          className={styles.cover}
                          onClick={() => navigate(`/buy/${item.productId}`)}
                        >
                          {item.coverUrl ? (
                            <img src={item.coverUrl} alt={item.productName} />
                          ) : (
                            <span>衣样</span>
                          )}
                        </div>
                        <div className={styles.meta}>
                          <p className={styles.itemName}>{item.productName}</p>
                          <p className={styles.itemSpec}>
                            {item.size ? `${item.size} 码` : '尺码未标'}
                            {cond ? ` · ${cond.text}` : ''}
                            {item.dynasty ? ` · ${item.dynasty}` : ''}
                          </p>
                          <p className={styles.itemPeriod}>
                            {formatDateRange(
                              item.rentStartDate,
                              item.rentEndDate,
                            )}
                            <i>
                              {days} 日 · ¥{item.rentPrice}/日
                            </i>
                          </p>
                        </div>
                        <div className={styles.aside}>
                          <p className={styles.pay}>¥{payable}</p>
                          <p className={styles.deposit}>押金 ¥{item.deposit}</p>
                          <button
                            type="button"
                            className={styles.mainBtn}
                            disabled={actingId === item.id}
                            onClick={() => onCheckoutClick(item)}
                          >
                            {actingId === item.id ? '提交中…' : '结算此件'}
                          </button>
                          <Popconfirm
                            title="移出衣笥？"
                            okText="移出"
                            cancelText="留下"
                            onConfirm={() => handleRemove(item)}
                          >
                            <button
                              type="button"
                              className={styles.ghostBtn}
                              disabled={actingId === item.id}
                            >
                              移出
                            </button>
                          </Popconfirm>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      <PayCashier
        open={!!payTarget}
        order={payTarget}
        onPaid={() => setPayTarget(null)}
        onClose={() => setPayTarget(null)}
      />
    </div>
  );
}
