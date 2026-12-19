import { STYLE_FILTER_TAGS } from '@/constants/profileArchive';
import { propose, type ProposalData } from '@/services/recommend';
import { getScenes, type SceneItem } from '@/services/tag';
import { CalendarOutlined } from '@ant-design/icons';
import { useNavigate } from '@umijs/max';
import { DatePicker, message, Modal } from 'antd';
import type { Dayjs } from 'dayjs';
import { useEffect, useState } from 'react';
import { IconFont, useAuth } from 'shared';
import styles from './index.less';

const { RangePicker } = DatePicker;

// ========== 步骤 2：气韵选项 ==========
// id 取自 tag 表风格标签（与 profileArchive.STYLE_FILTER_TAGS、市集筛选同源），
// 末位「不拘一格」= 不传气韵标签，交给知识库自由推荐
const STYLE_DESCS: Record<string, string> = {
  '6': '月白、天青等低饱和之色，柔美出尘。',
  '7': '重工织金、妆花工艺，正色华美端庄。',
  '8': '粉藕樱色之属，娇俏灵动之姿。',
  '9': '圆领袍、贴里等英气形制，快意江湖。',
  '10': '杏色、藕荷等暖调，温婉可亲。',
  '11': '形制规整、配色沉稳，从容大气。',
};
const STYLE_WATERMARKS: Record<string, string> = {
  '6': '雅',
  '7': '华',
  '8': '甜',
  '9': '侠',
  '10': '柔',
  '11': '端',
};
const styleList = [
  ...STYLE_FILTER_TAGS.map((t) => ({
    id: t.id,
    name: t.name,
    watermark: STYLE_WATERMARKS[t.id] ?? '',
    desc: STYLE_DESCS[t.id] ?? '',
  })),
  {
    id: '',
    name: '不拘一格',
    watermark: '',
    desc: '听凭知识库推测，期待意外之喜。',
  },
];

// 步骤文案配置
const stepMeta = [
  { no: 'QUESTION 01', tag: '场景', lines: ['此番披衣，', '欲赴何等雅集？'] },
  { no: 'QUESTION 02', tag: '气韵', lines: ['期许呈现', '何种气韵神态？'] },
  { no: 'QUESTION 03', tag: '档期', lines: ['请定下', '履约之期。'] },
];

interface SmartMatchProps {
  // 切换顶部页签：'1' 寻衣 | '2' 量体裁案 | '3' 风物志 | '4' 市集
  setActiveKey: (key: string) => void;
}

function SmartMatch({ setActiveKey }: SmartMatchProps) {
  // step: 1 场景 → 2 气韵 → 3 档期 → 4 推演中 → 5 推演完成
  const [step, setStep] = useState(1);
  const [scene, setScene] = useState<number | ''>('');
  // 气韵：风格标签 id 字符串；null 未选，「''」= 不拘一格（不传气韵）
  const [style, setStyle] = useState<string | null>(null);
  const [range, setRange] = useState<[Dayjs | null, Dayjs | null] | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  // 场景选项来自 GET /api/tag/scenes
  const [sceneList, setSceneList] = useState<SceneItem[]>([]);
  // 推演结果：后端返回的知识图谱推荐方案
  const [result, setResult] = useState<ProposalData | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    // 后端 Jackson 全局把 Long 序列化为字符串，这里归一为 number，
    // 否则 typeof scene !== 'number' 的提交守卫会误判并把流程重置回步骤 1
    getScenes().then((res) =>
      setSceneList(
        (res?.data ?? []).map((s: SceneItem) => ({ ...s, id: Number(s.id) })),
      ),
    );
  }, []);

  const { isLogin, openLogin } = useAuth();
  const pickScene = (id: number) => {
    if (!isLogin) {
      openLogin();
    } else {
      setScene(id);
      setStep(2);
    }
  };

  const pickStyle = (id: string) => {
    setStyle(id);
    setStep(3);
  };

  // 推演失败：量体档案不全引导去个人中心，其余提示后回到档期步骤
  const handleInferError = (msg?: string) => {
    setStep(3);
    if (msg?.includes('量体档案')) {
      Modal.confirm({
        title: '量体档案不完整',
        content: msg,
        okText: '去完善',
        cancelText: '稍后再说',
        onOk: () => navigate('/personalCenter'),
      });
    } else {
      message.error(msg || '推演失败，请稍后重试');
    }
  };

  const startInfer = async () => {
    if (!range || !range[0] || !range[1]) {
      message.warning('请先选取租赁起止日');
      return;
    }
    if (typeof scene !== 'number') {
      message.warning('请先选择穿着场景');
      setStep(1);
      return;
    }
    setStep(4);
    try {
      const res = await propose({
        sceneId: scene,
        styleTagId: style ? Number(style) : undefined,
        startDate: range[0].format('YYYY-MM-DD'),
        endDate: range[1].format('YYYY-MM-DD'),
        topK: 5,
      });
      if (res?.success) {
        setResult(res.data);
        setStep(5);
      } else {
        handleInferError(res?.errorMsg);
      }
    } catch {
      handleInferError('推演服务暂不可用，请稍后重试');
    }
  };

  const restart = () => {
    setScene('');
    setStyle(null);
    setRange(null);
    setResult(null);
    setStep(1);
  };

  const meta = stepMeta[step - 1];
  const sceneName = sceneList.find((s) => s.id === scene)?.name ?? '';
  const styleName = styleList.find((s) => s.id === style)?.name ?? '';
  const recommendations = result?.recommendations ?? [];
  const filteredCount = result?.schedule?.filteredCount ?? 0;

  return (
    <div className={styles.smartMatch}>
      {/* 左侧步骤指示轨（仅在答题阶段显示） */}
      {step <= 3 && (
        <div className={styles.stepRail}>
          {[1, 2, 3].map((n) => (
            <span
              key={n}
              className={`${styles.railDot} ${
                step >= n ? styles.railDotActive : ''
              }`}
            />
          ))}
        </div>
      )}

      {/* ========== 步骤 1 / 2 / 3：问卷 ========== */}
      {step <= 3 && (
        <div className={styles.stepBlock} key={step}>
          <p className={styles.stepEyebrow}>
            {meta.no} <span className={styles.eyebrowTag}>/ {meta.tag}</span>
          </p>
          <h2 className={styles.stepTitle}>
            {meta.lines[0]}
            <br />
            {meta.lines[1]}
          </h2>

          {/* 步骤 1：场景四选一 */}
          {step === 1 && (
            <div className={styles.sceneList}>
              {sceneList.map((item) => (
                <div
                  key={item.id}
                  className={`${styles.sceneCard} ${
                    scene === item.id ? styles.cardSelected : ''
                  }`}
                  onClick={() => pickScene(item.id)}
                >
                  {/* 有配图的卡：背景图 + 压暗渐变 + 左下角白字 */}
                  {item.imageUrl ? (
                    <>
                      <img
                        className={styles.sceneImg}
                        src={item.imageUrl}
                        alt={item.name}
                      />
                      <div className={styles.sceneMask} />
                      <span className={styles.sceneNameLight}>{item.name}</span>
                    </>
                  ) : (
                    // 无配图的卡：居中圆形图标 + 文字（接口暂无 icon 字段，仅显示名称）
                    <div className={styles.sceneCenter}>
                      <div className={styles.sceneIconCircle} />
                      <span className={styles.sceneNameDark}>{item.name}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* 步骤 2：气韵 2x2 四选一 */}
          {step === 2 && (
            <div className={styles.styleGrid}>
              {styleList.map((item) => (
                <div
                  key={item.id}
                  className={`${styles.styleCard} ${
                    style === item.id ? styles.cardSelected : ''
                  }`}
                  onClick={() => pickStyle(item.id)}
                >
                  {item.watermark && (
                    <span className={styles.watermark}>{item.watermark}</span>
                  )}
                  <h3 className={styles.styleName}>{item.name}</h3>
                  <p className={styles.styleDesc}>{item.desc}</p>
                </div>
              ))}
            </div>
          )}

          {/* 步骤 3：档期 + 提交 */}
          {step === 3 && (
            <div className={styles.dateCard}>
              <p className={styles.dateTip}>
                选取租赁起止日（系统将为您预留物流时间）
              </p>
              <div
                className={styles.dateBox}
                onClick={() => setPickerOpen(true)}
              >
                <div className={styles.dateItem}>
                  <span className={styles.dateLabel}>起 / START</span>
                  <span className={styles.dateValue}>
                    {range?.[0] ? range[0].format('YYYY.MM.DD') : '请选择'}
                  </span>
                </div>
                <div className={styles.dateDivider} />
                <div className={styles.dateItem}>
                  <span className={styles.dateLabel}>止 / END</span>
                  <span className={styles.dateValue}>
                    {range?.[1] ? range[1].format('YYYY.MM.DD') : '请选择'}
                  </span>
                </div>
                <CalendarOutlined className={styles.dateIcon} />
                {/* 隐形的 RangePicker 覆盖在自绘盒子上，负责弹出日历 */}
                <RangePicker
                  open={pickerOpen}
                  onOpenChange={setPickerOpen}
                  value={range}
                  onChange={(v) => setRange(v)}
                  format="YYYY.MM.DD"
                  className={styles.datePickerHidden}
                />
              </div>
              <button
                type="button"
                className={styles.inferBtn}
                onClick={startInfer}
              >
                开始推演方案
                <IconFont
                  type="icon-ltr"
                  size={18}
                  style={{ fill: 'rgb(248, 247, 242)' }}
                />
              </button>
            </div>
          )}
        </div>
      )}

      {/* ========== 步骤 4：推演中 loading ========== */}
      {step === 4 && (
        <div className={styles.loadingBlock}>
          <div className={styles.loadingCircle}>
            <div className={styles.loadingDiamond} />
          </div>
          <p className={styles.loadingText}>解析场景需求...</p>
          <p className={styles.loadingSub}>
            知识图谱召回 · 体型适配 · 档期校验
          </p>
        </div>
      )}

      {/* ========== 步骤 5：推演完成（知识图谱方案） ========== */}
      {step === 5 && (
        <div className={styles.stepBlock}>
          <p className={styles.stepEyebrow}>
            PROPOSAL <span className={styles.eyebrowTag}>/ 推演完成</span>
          </p>
          <h2 className={styles.stepTitle}>
            为你推得，
            <br />
            如下华服之选。
          </h2>

          {/* 问卷回执 + 体型推算结论 */}
          <div className={styles.resultSummary}>
            <p>
              场景：<b>{sceneName}</b>
            </p>
            <p>
              气韵：<b>{styleName || '不拘一格'}</b>
            </p>
            <p>
              档期：
              <b>
                {range?.[0]?.format('YYYY.MM.DD')} ~{' '}
                {range?.[1]?.format('YYYY.MM.DD')}
              </b>
            </p>
            {result?.body_shape?.body_shape && (
              <p>
                体型推算：
                <b>
                  {result.body_shape.body_shape}
                  {result.body_shape.explanation
                    ? `（${result.body_shape.explanation}）`
                    : ''}
                </b>
              </p>
            )}
          </div>

          {filteredCount > 0 && (
            <p className={styles.filteredTip}>
              已按所选档期为您排除 {filteredCount} 件档期冲突的候选衣衫
            </p>
          )}

          {/* 推荐方案卡片 */}
          {recommendations.length > 0 ? (
            <div className={styles.recList}>
              {recommendations.map((item) => (
                <div
                  key={item.product_id}
                  className={styles.recCard}
                  onClick={() => navigate(`/buy/${item.product_id}`)}
                >
                  <div className={styles.recImgBox}>
                    {item.cover_url ? (
                      <img
                        className={styles.recImg}
                        src={item.cover_url}
                        alt={item.name}
                      />
                    ) : (
                      <div className={styles.recImgPlaceholder} />
                    )}
                    <span className={styles.recRank}>NO.{item.rank}</span>
                  </div>
                  <div className={styles.recBody}>
                    <div className={styles.recHead}>
                      <h3 className={styles.recName}>{item.name}</h3>
                      <span className={styles.recScore}>{item.score} 分</span>
                    </div>
                    <p className={styles.recMeta}>
                      {item.dynasty ?? ''}
                      {item.rent_price != null && `｜¥${item.rent_price}/日`}
                      {item.sizes?.length > 0 && `｜${item.sizes.join(' / ')}`}
                    </p>
                    <ul className={styles.recReasons}>
                      {(item.reasons ?? []).slice(0, 4).map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className={styles.recEmpty}>
              该场景与档期内暂无可租推荐，请调整场景或档期后重新推演。
            </div>
          )}

          <div className={styles.resultActions}>
            <button className={styles.restartBtn} onClick={restart}>
              重新搭配
            </button>
            {/* '4' 对应顶部页签「市集」，即租赁页面 */}
            <button
              className={styles.goRentBtn}
              onClick={() => setActiveKey('4')}
            >
              前往租赁
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default SmartMatch;
