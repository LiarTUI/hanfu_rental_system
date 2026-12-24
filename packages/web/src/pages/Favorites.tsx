import { getMarketProducts, type MarketProduct } from '@/services/product';
import { request } from '@umijs/max';
import { Button, Empty, List, Spin, message } from 'antd';
import { useEffect, useState } from 'react';
import { useAuth } from 'shared';

const url = '/api/user/favorites';
function useFavorites() {
  const { isLogin, user, openLogin } = useAuth();
  const [ids, setIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    let live = true;
    setIds([]);
    setError(false);
    setBusy(isLogin);
    if (isLogin)
      request(url)
        .then((res) => {
          if (!res.success) throw Error();
          if (live) setIds(res.data);
        })
        .catch(() => live && setError(true))
        .finally(() => live && setBusy(false));
    return () => {
      live = false;
    };
  }, [isLogin, user?.userId]);
  async function toggle(id: string) {
    if (!isLogin) {
      openLogin();
      return;
    }
    const remove = ids.includes(id);
    setBusy(true);
    try {
      const res = await request(url + '/' + id, {
        method: remove ? 'DELETE' : 'PUT',
      });
      if (!res.success) {
        message.error(res.errorMsg);
        return;
      }
      setIds(remove ? ids.filter((x) => x !== id) : [id, ...ids]);
      message.success(remove ? '已取消收藏' : '已加入我的雅集');
    } catch {
      message.error('收藏操作失败');
    } finally {
      setBusy(false);
    }
  }
  return { ids, busy, error, toggle };
}
export function FavoriteButton({ id }: { id: string }) {
  const { ids, busy, error, toggle } = useFavorites();
  return (
    <Button
      shape="round"
      loading={busy}
      disabled={error}
      onClick={() => toggle(id)}
    >
      {error ? '收藏读取失败' : ids.includes(id) ? '♥ 已收藏' : '♡ 收藏'}
    </Button>
  );
}
export function FavoriteList() {
  const { ids, busy, error, toggle } = useFavorites();
  const [items, setItems] = useState<MarketProduct[]>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    getMarketProducts()
      .then((r) => {
        if (!r.success) throw Error();
        setItems(r.data);
      })
      .catch(() => setFailed(true));
  }, []);
  if (error || failed) return <Empty description="加载失败，请刷新重试" />;
  if (!items || busy) return <Spin />;
  return (
    <List
      dataSource={ids}
      locale={{ emptyText: '还没有收藏，去商品详情页挑选喜欢的衣裳吧' }}
      renderItem={(id) => {
        const item = items.find((x) => String(x.id) === id);
        return (
          <List.Item
            actions={[
              <Button key="remove" onClick={() => toggle(id)}>
                取消收藏
              </Button>,
            ]}
          >
            <List.Item.Meta
              avatar={
                item?.coverUrl && <img width={68} alt="" src={item.coverUrl} />
              }
              title={
                item ? <a href={'/buy/' + id}>{item.name}</a> : '商品已下架'
              }
              description={item && item.storeName}
            />
          </List.Item>
        );
      }}
    />
  );
}
