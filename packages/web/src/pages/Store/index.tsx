import { getMarketProducts, type MarketProduct } from '@/services/product';
import { getStoreList, type StoreInfo } from '@/services/store';
import { LeftOutlined, ShopOutlined } from '@ant-design/icons';
import { useLocation, useNavigate, useParams } from '@umijs/max';
import { Spin } from 'antd';
import { useEffect, useMemo, useState } from 'react';
import styles from './index.less';

type StoreLocationState = {
  storeName?: string;
  storeLogoUrl?: string | null;
};

export default function StorePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const hint = (location.state ?? {}) as StoreLocationState;

  const [store, setStore] = useState<StoreInfo | null>(null);
  const [goods, setGoods] = useState<MarketProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    Promise.all([getStoreList(), getMarketProducts()])
      .then(([storeRes, marketRes]) => {
        if (!alive) return;
        const stores = storeRes?.data ?? [];
        const matched =
          stores.find((s) => s.id === String(id)) ??
          stores.find((s) => hint.storeName && s.name === hint.storeName) ??
          null;
        if (matched) {
          setStore(matched);
        } else if (hint.storeName) {
          setStore({
            id: String(id ?? ''),
            name: hint.storeName,
            logoUrl: hint.storeLogoUrl ?? null,
          });
        } else {
          setMissing(true);
        }
        setGoods(marketRes?.data ?? []);
      })
      .catch(() => {
        if (alive) setMissing(true);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const storeName = store?.name ?? hint.storeName ?? '';
  const list = useMemo(() => {
    if (!storeName) return [];
    return goods.filter((g) => g.storeName === storeName);
  }, [goods, storeName]);

  return (
    <div className={styles.storePage}>
      <div className={styles.wrap}>
        <div className={styles.backLink} onClick={() => navigate(-1)}>
          <LeftOutlined /> 返回
        </div>

        {loading ? (
          <div className={styles.empty}>
            <Spin />
          </div>
        ) : missing || !storeName ? (
          <div className={styles.empty}>铺面不存在或已打烊</div>
        ) : (
          <>
            <header className={styles.head}>
              <span className={styles.avatar}>
                {store?.logoUrl ? (
                  <img src={store.logoUrl} alt={storeName} />
                ) : (
                  <ShopOutlined />
                )}
              </span>
              <div>
                <p className={styles.eyebrow}>出品商家</p>
                <h1 className={styles.name}>{storeName}</h1>
                <p className={styles.meta}>
                  {store?.status === 0 ? '打烊中' : '营业中'}
                  {store?.address
                    ? ` · ${store.address}`
                    : ' · 衣况与档期可在下单页咨询'}
                </p>
              </div>
            </header>

            <h2 className={styles.sectionTitle}>
              在售衣衫
              <span>{list.length} 款</span>
            </h2>

            {list.length === 0 ? (
              <div className={styles.empty}>该铺暂无上架衣衫</div>
            ) : (
              <div className={styles.goodsGrid}>
                {list.map((item) => (
                  <div
                    key={item.id}
                    className={styles.goodsCard}
                    onClick={() => navigate(`/buy/${item.id}`)}
                  >
                    <div className={styles.goodsImgBox}>
                      {item.coverUrl ? (
                        <img src={item.coverUrl} alt={item.name} />
                      ) : (
                        <div className={styles.imgPlaceholder} />
                      )}
                      {item.featured && (
                        <span className={styles.badge}>镇店良裁</span>
                      )}
                    </div>
                    <div className={styles.goodsRow}>
                      <h3 className={styles.goodsName}>{item.name}</h3>
                      <p className={styles.price}>
                        <span>¥</span>
                        {item.rentPrice}
                      </p>
                    </div>
                    <p className={styles.goodsMeta}>
                      {item.dynasty} · {item.category}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
