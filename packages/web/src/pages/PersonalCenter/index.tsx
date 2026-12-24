import PayCashier from '@/components/PayCashier';
import {
  cancelOrder,
  confirmReceive,
  getMyOrders,
  returnOrder,
  type MyOrderData,
} from '@/services/order';
import { createReview } from '@/services/review';
import { UserOutlined } from '@ant-design/icons';
import { useNavigate } from '@umijs/max';
import {
  Avatar,
  Input,
  Layout,
  message,
  Modal,
  Popconfirm,
  Rate,
  Spin,
  Upload,
} from 'antd';
import { useEffect, useState } from 'react';
import { IconFont, ORDER_STATUS, useAuth } from 'shared';
import { uploadAvatar } from '../../services/user';
import { FavoriteList } from '../Favorites';
import DepositPanel from './DepositPanel';
import MeasurePanel from './MeasurePanel';
import { formatYuan, sumDepositCents } from './deposit';
import styles from './index.less';
import { getProfileMenuNote } from './measure';
const { Header, Sider, Content } = Layout;
// ========== 左侧菜单 ==========
const menus = [
  { key: 'contract', label: '履约契书' },
  { key: 'deposit', label: '押金库' },
  { key: 'profile', label: '量体档案' },
  { key: 'favorites', label: '我的雅集' },
];

// ========== 契书状态 tab ==========
const statusTabs = [
  { key: 'pending', label: '待履约' },
  { key: 'inProgress', label: '进行中' },
  { key: 'returning', label: '返还中' },
  { key: 'checking', label: '查验中' },
  { key: 'done', label: '已完成' },
];

// 后端订单状态（0待支付/1待发货/2运输中/3已送达/4返还中/5查验中/6已完成/7已关闭）→ 契书 tab
// 徽标细粒度文案用 shared 的 ORDER_STATUS，此处只做分组
const statusGroup: Record<string, number[]> = {
  pending: [0, 1],
  inProgress: [2, 3],
  returning: [4],
  checking: [5],
  done: [6, 7],
};

const groupOfStatus = (status: number) =>
  Object.keys(statusGroup).find((k) => statusGroup[k].includes(status)) ??
  'done';

function PersonalCenter() {
  const navigate = useNavigate();
  // 登录态来自全局 AuthProvider；页面只管渲染与头像上传
  const { isLogin, user, openLogin, logout, refreshUser } = useAuth();
  const [activeMenu, setActiveMenu] = useState('contract');
  const [activeStatus, setActiveStatus] = useState('pending');
  // 履约契书订单数据
  const [orders, setOrders] = useState<MyOrderData[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [actingId, setActingId] = useState<string | null>(null); // 当前执行操作的订单
  // 收银台当前支付的订单（非 null 时打开）
  const [payTarget, setPayTarget] = useState<MyOrderData | null>(null);
  // 更换头像弹层
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [profileMenuRev, setProfileMenuRev] = useState(0);

  // 游客直接敲 URL 进来：弹登录 Modal（登录成功后本页数据随登录态刷新）
  useEffect(() => {
    if (!isLogin) {
      openLogin();
    }
    // isLogin 变化不需要重复弹：弹窗由 AuthProvider 全局持有开关
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchOrders = () => {
    setOrdersLoading(true);
    getMyOrders()
      .then((res) => setOrders(res?.data ?? []))
      .catch(() => message.error('契书加载失败，请稍后再试'))
      .finally(() => setOrdersLoading(false));
  };

  useEffect(() => {
    if (isLogin) fetchOrders();
    else setOrdersLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLogin]);

  useEffect(() => {
    const onProfileSaved = () => setProfileMenuRev((n) => n + 1);
    window.addEventListener('huajin:profile-saved', onProfileSaved);
    return () =>
      window.removeEventListener('huajin:profile-saved', onProfileSaved);
  }, []);

  const handleExit = () => {
    logout();
    navigate('/home', { replace: true });
  };

  // 待支付订单点「立即支付」：打开模拟收银台（支付/取消出口由 PayCashier 内部处理）
  const handlePay = (o: MyOrderData) => {
    setPayTarget(o);
  };

  // 收银台关闭：支付成功或放弃订单后刷新契书列表
  const closeCashier = (refresh: boolean) => {
    setPayTarget(null);
    if (refresh) fetchOrders();
  };

  const handleCancel = async (o: MyOrderData) => {
    setActingId(o.id);
    try {
      const res = await cancelOrder(o.id);
      if (res?.success) {
        message.success('契书已取消');
        fetchOrders();
      } else {
        message.error(res?.errorMsg || '取消失败');
      }
    } finally {
      setActingId(null);
    }
  };

  // 确认收货：运输中 → 已送达（租期使用正式开始）
  const handleConfirm = async (o: MyOrderData) => {
    setActingId(o.id);
    try {
      const res = await confirmReceive(o.id);
      if (res?.success) {
        message.success('已确认收货，祝使用愉快');
        fetchOrders();
      } else {
        message.error(res?.errorMsg || '确认失败');
      }
    } catch {
      message.error('确认服务暂不可用，请稍后再试');
    } finally {
      setActingId(null);
    }
  };

  // 归还：填归还快递单号 → 返还中
  const handleReturn = (o: MyOrderData) => {
    let trackingNo = '';
    Modal.confirm({
      title: '发起归还',
      content: (
        <div>
          <p style={{ marginBottom: 8 }}>请先寄出衣衫，再填写归还快递单号：</p>
          <Input
            placeholder="如 SF1234567890"
            onChange={(e) => {
              trackingNo = e.target.value.trim();
            }}
          />
        </div>
      ),
      okText: '提交归还',
      onOk: async () => {
        if (!trackingNo) {
          message.warning('请填写归还快递单号');
          return Promise.reject();
        }
        const res = await returnOrder(o.id, trackingNo);
        if (res?.success) {
          message.success('归还登记成功，等待平台验收结算');
          fetchOrders();
        } else {
          message.error(res?.errorMsg || '归还登记失败');
        }
      },
    });
  };

  // 评价：已完成订单一单一评，星级 + 文字
  const handleReview = (o: MyOrderData) => {
    let rating = 5;
    let content = '';
    Modal.confirm({
      title:
        (o.items?.length ?? 0) > 1
          ? '评价整笔订单'
          : `评价「${o.productName || '华衿衣衫'}」`,
      content: (
        <div>
          <div style={{ marginBottom: 12 }}>
            <Rate
              defaultValue={5}
              onChange={(v) => {
                rating = v;
              }}
            />
          </div>
          <Input.TextArea
            rows={4}
            maxLength={200}
            showCount
            placeholder="衣衫品质、版型与客服体验如何？"
            onChange={(e) => {
              content = e.target.value.trim();
            }}
          />
        </div>
      ),
      okText: '提交评价',
      onOk: async () => {
        if (!content) {
          message.warning('请写几句评价内容');
          return Promise.reject();
        }
        try {
          const res = await createReview({ orderId: o.id, rating, content });
          if (res?.success) {
            message.success('评价提交成功，感谢反馈');
          } else {
            message.error(res?.errorMsg || '评价提交失败');
          }
        } catch {
          message.error('评价服务暂不可用，请稍后再试');
        }
      },
    });
  };

  // 选文件后只做本地预览，return false 阻止 antd 自动上传，确认时才手动提交
  const beforeUpload = (file: File) => {
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      message.error('仅支持 JPG/PNG 格式');
      return false;
    }
    if (file.size / 1024 / 1024 >= 2) {
      message.error('图片不能超过 2MB');
      return false;
    }
    setAvatarFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    return false;
  };

  const confirmAvatar = async () => {
    if (!avatarFile) {
      message.warning('请先选择图片');
      return;
    }
    try {
      const res = await uploadAvatar(avatarFile);
      if (res.success) {
        message.success('头像更新成功');
        setAvatarOpen(false);
        setAvatarFile(null);
        setPreviewUrl('');
        // 刷新全局用户信息，左栏与顶部导航头像一起更新
        refreshUser();
      } else {
        message.error(res.errorMsg ?? '上传失败');
      }
    } catch (e) {
      console.log(e);
    }
  };

  // 各契书 tab 数量按分组自动统计
  const counts = orders.reduce<Record<string, number>>((acc, o) => {
    const g = groupOfStatus(o.status);
    acc[g] = (acc[g] ?? 0) + 1;
    return acc;
  }, {});

  const visibleList = orders.filter(
    (o) => groupOfStatus(o.status) === activeStatus,
  );
  const frozenCents = sumDepositCents(orders, 'frozen');
  void profileMenuRev;
  const completed = orders.filter((o) => Number(o.status) === 6).length;
  const tier =
    completed >= 10 ? '金桂会员' : completed >= 3 ? '玉兰会员' : '注册会员';
  const milestone =
    completed >= 10
      ? '已达最高等级'
      : '再履约 ' + ((completed >= 3 ? 10 : 3) - completed) + ' 单升级';
  const menuNotes: Record<string, string> = {
    contract: '订单',
    deposit: ordersLoading
      ? '统计中'
      : frozenCents > 0
      ? `¥${formatYuan(frozenCents)} 冻结中`
      : '暂无冻结',
    profile: getProfileMenuNote(user),
    favorites: '收藏',
  };
  const currentMenu = menus.find((m) => m.key === activeMenu)!;
  const handleBack = () => {
    navigate('/home');
  };
  return (
    <Layout className={styles.personalCenter}>
      {/* ========== 返回箭头 ======== */}
      <Header className={styles.header}>
        <IconFont
          type="icon-xiangzuojiantou"
          size={28}
          onClick={handleBack}
          click={true}
        />
      </Header>
      <Layout>
        {/* ========== 左侧栏 ========== */}
        <Sider className={styles.sidebar}>
          <div className={styles.userBox}>
            <div
              className={styles.avatarBox}
              onClick={() => {
                setAvatarFile(null);
                setPreviewUrl('');
                setAvatarOpen(true);
              }}
            >
              <Avatar
                className={styles.avatar}
                src={user?.avatar}
                icon={user?.avatar ? '' : <UserOutlined />}
              />
              <span className={styles.avatarMask}>更换</span>
            </div>
            <div>
              <p className={styles.userName}>
                {user?.username || (isLogin ? '已登录' : '暂未登录')}
              </p>
              <p className={styles.userTag}>
                {!isLogin
                  ? '访客'
                  : ordersLoading
                  ? '注册会员'
                  : tier + ' · 已履约 ' + completed + ' 单'}
              </p>
              {isLogin && !ordersLoading && (
                <small title="履约满 3 单为玉兰会员，满 10 单为金桂会员">
                  {milestone}
                </small>
              )}
            </div>
          </div>

          <nav className={styles.menuList}>
            {menus.map((m) => (
              <p
                key={m.key}
                className={`${styles.menuItem} ${
                  activeMenu === m.key ? styles.menuActive : ''
                }`}
                onClick={() => setActiveMenu(m.key)}
              >
                <span className={styles.menuLabel}>
                  {m.label}{' '}
                  <span className={styles.menuNote}>({menuNotes[m.key]})</span>
                </span>
              </p>
            ))}
          </nav>

          <a className={styles.exit} onClick={handleExit}>
            退出登录
          </a>
        </Sider>

        {/* ========== 右侧内容 ========== */}
        <Content className={styles.content}>
          <h1 className={styles.contentTitle}>{currentMenu.label}</h1>

          {activeMenu === 'contract' ? (
            <>
              {/* 状态 tabs */}
              <div className={styles.tabs}>
                {statusTabs.map((t) => (
                  <span
                    key={t.key}
                    className={`${styles.tab} ${
                      activeStatus === t.key ? styles.tabActive : ''
                    }`}
                    onClick={() => setActiveStatus(t.key)}
                  >
                    {t.label}（{counts[t.key] ?? 0}）
                  </span>
                ))}
              </div>

              {/* 契书卡片列表 */}
              {ordersLoading ? (
                <div className={styles.emptyBlock}>
                  <Spin />
                </div>
              ) : visibleList.length > 0 ? (
                <div className={styles.cardList}>
                  {visibleList.map((o) => {
                    const inProgress = statusGroup.inProgress.includes(
                      o.status,
                    );
                    const statusText =
                      ORDER_STATUS[o.status]?.text ?? `状态${o.status}`;
                    return (
                      <div
                        key={o.id}
                        className={`${styles.card} ${
                          inProgress ? styles.cardRed : ''
                        }`}
                      >
                        <div className={styles.cardHead}>
                          <span className={styles.cardStatus}>
                            {inProgress && <i className={styles.redDot} />}
                            {statusText}
                          </span>
                          <span className={styles.cardNo}>
                            契书编号：{o.orderNo}
                          </span>
                        </div>

                        <div className={styles.cardBody}>
                          <div className={styles.cardInfo}>
                            <p className={styles.dateLabel}>核定履约日期</p>
                            <p className={styles.dateValue}>
                              {o.rentStartDate} ~ {o.rentEndDate}
                            </p>
                            {o.items?.length ? (
                              o.items.map((item) => (
                                <p key={item.skuId} className={styles.infoLine}>
                                  {item.productName || '华衿衣衫'}
                                  {item.size ? `（${item.size} 码）` : ''}
                                  {item.lineTotal != null &&
                                    ` · ¥${item.lineTotal}`}
                                </p>
                              ))
                            ) : (
                              <p className={styles.infoLine}>
                                {o.productName || '华衿衣衫'} {o.size}
                              </p>
                            )}
                            <p className={styles.infoLine}>
                              租金及洗护合计 ¥{o.totalAmount}
                            </p>
                          </div>

                          <div className={styles.cardImgs}>
                            {o.items?.length ? (
                              o.items.map((item) =>
                                item.productCover ? (
                                  <img
                                    key={item.skuId}
                                    className={styles.cardImg}
                                    src={item.productCover}
                                    alt={item.productName ?? ''}
                                  />
                                ) : (
                                  <div
                                    key={item.skuId}
                                    className={styles.imgPlaceholder}
                                  />
                                ),
                              )
                            ) : o.productCover ? (
                              <img
                                className={styles.cardImg}
                                src={o.productCover}
                                alt={o.productName ?? ''}
                              />
                            ) : (
                              <div className={styles.imgPlaceholder} />
                            )}
                          </div>

                          <div className={styles.cardActions}>
                            <p className={styles.depositTip}>
                              {o.status === 6
                                ? '押金已结算'
                                : o.status === 7
                                ? '押金已释放'
                                : o.status === 0
                                ? '押金待支付'
                                : '押金冻结中'}
                            </p>
                            <p className={styles.deposit}>¥{o.depositAmount}</p>
                            {/* 待支付：支付/取消；运输中：确认收货；已送达：归还 */}
                            {o.status === 0 && (
                              <>
                                <button
                                  className={styles.mainBtn}
                                  onClick={() => handlePay(o)}
                                >
                                  立即支付
                                </button>
                                <Popconfirm
                                  title="取消后押金预授权将释放，确定取消？"
                                  onConfirm={() => handleCancel(o)}
                                >
                                  <button
                                    className={styles.ghostBtn}
                                    disabled={actingId === o.id}
                                  >
                                    {actingId === o.id ? '取消中…' : '取消订单'}
                                  </button>
                                </Popconfirm>
                              </>
                            )}
                            {o.status === 2 && (
                              <Popconfirm
                                title="确认已收到衣衫？"
                                onConfirm={() => handleConfirm(o)}
                              >
                                <button
                                  className={styles.mainBtn}
                                  disabled={actingId === o.id}
                                >
                                  {actingId === o.id ? '确认中…' : '确认收货'}
                                </button>
                              </Popconfirm>
                            )}
                            {o.status === 3 && (
                              <button
                                className={styles.mainBtn}
                                onClick={() => handleReturn(o)}
                              >
                                归还衣衫
                              </button>
                            )}
                            {/* 已完成(6)：一单一评，后端校验重复提交 */}
                            {o.status === 6 && (
                              <button
                                className={styles.mainBtn}
                                disabled={actingId === o.id}
                                onClick={() => handleReview(o)}
                              >
                                评价衣衫
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className={styles.emptyBlock}>该状态下暂无契书。</div>
              )}
            </>
          ) : activeMenu === 'deposit' ? (
            <DepositPanel orders={orders} loading={ordersLoading} />
          ) : activeMenu === 'profile' ? (
            <MeasurePanel />
          ) : (
            <FavoriteList />
          )}
        </Content>
      </Layout>

      {/* 模拟收银台：待支付订单的支付入口 */}
      <PayCashier
        open={!!payTarget}
        order={payTarget}
        onPaid={() => closeCashier(true)}
        onClose={(cancelled) => closeCashier(cancelled)}
      />

      {/* 更换头像弹层 */}
      <Modal
        title="更换头像"
        open={avatarOpen}
        onOk={confirmAvatar}
        onCancel={() => setAvatarOpen(false)}
        okText="确认上传"
        cancelText="取消"
        width={420}
      >
        <Upload
          accept="image/jpeg, image/png"
          showUploadList={false}
          maxCount={1}
          beforeUpload={beforeUpload}
        >
          <button className={styles.pickBtn}>
            选择图片（JPG/PNG，不超过 2MB）
          </button>
        </Upload>
        {previewUrl && (
          <img className={styles.preview} src={previewUrl} alt="预览" />
        )}
      </Modal>
    </Layout>
  );
}

export default PersonalCenter;
