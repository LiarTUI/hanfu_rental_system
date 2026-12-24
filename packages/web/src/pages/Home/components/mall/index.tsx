import {
  displayProductColor,
  matchProductColor,
  productColorTokens,
} from '@/constants/marketColor';
import {
  PREFERRED_COLORS,
  STYLE_FILTER_TAGS,
} from '@/constants/profileArchive';
import {
  getMarketProducts,
  marketHeat,
  type MarketProduct,
} from '@/services/product';
import { getScenes, type SceneItem } from '@/services/tag';
import { useNavigate } from '@@/exports';
import { CalendarOutlined, SearchOutlined } from '@ant-design/icons';
import { DatePicker, Input, Select, Spin } from 'antd';
import type { Dayjs } from 'dayjs';
import { useEffect, useMemo, useState } from 'react';
import { IconFont } from 'shared';
import styles from './index.less';

const { RangePicker } = DatePicker;

function collectTagOptions(goods: MarketProduct[], type: '场景' | '风格') {
  const map = new Map<string, string>();
  goods.forEach((g) =>
    (g.tags ?? []).forEach((t) => {
      if ((t.type ?? '').trim() === type) map.set(String(t.id), t.name);
    }),
  );
  return [...map.entries()]
    .sort((a, b) => a[1].localeCompare(b[1], 'zh-CN'))
    .map(([value, label]) => ({ value, label }));
}

function productHasTag(
  g: MarketProduct,
  filter: string,
  tagType: '场景' | '风格',
) {
  if (filter === 'all') return true;
  const wantId = String(filter);
  return (g.tags ?? []).some(
    (t) => (t.type ?? '').trim() === tagType && String(t.id) === wantId,
  );
}

function countByTag(
  goods: MarketProduct[],
  tagType: '场景' | '风格',
  id: string,
) {
  return goods.filter((g) => productHasTag(g, id, tagType)).length;
}

// ========== 断代筛选：match 对应商品数据的 dynasty 字段 ==========
const dynastyTabs = [
  { key: 'all', label: '不限断代', match: [] as string[] },
  { key: 'preqin', label: '先秦两汉', match: ['先秦'] },
  { key: 'weijin', label: '魏晋南北朝', match: ['晋制', '魏晋'] },
  { key: 'tang', label: '大唐气象', match: ['唐制'] },
  { key: 'song', label: '大宋风华', match: ['宋制'] },
  { key: 'ming', label: '大明衣冠', match: ['明制'] },
];

const sortOptions = [
  { value: 'heat', label: '默认排序（按热度）' },
  { value: 'priceAsc', label: '价格从低到高' },
  { value: 'priceDesc', label: '价格从高到低' },
];

const priceOptions = [
  { value: 'all', label: '租金不限' },
  { value: 'lt60', label: '60 元以下' },
  { value: '60to100', label: '60 – 100 元' },
  { value: 'gt100', label: '100 元以上' },
];

function matchPrice(price: number, band: string) {
  if (band === 'lt60') return price < 60;
  if (band === '60to100') return price >= 60 && price <= 100;
  if (band === 'gt100') return price > 100;
  return true;
}

interface MallProps {
  // 切换顶部页签：'1' 寻衣 | '2' 量体裁案 | '3' 风物志 | '4' 市集
  setActiveKey: (key: string) => void;
}

function Mall({ setActiveKey }: MallProps) {
  const [dynastyKey, setDynastyKey] = useState('all');
  const [styleFilter, setStyleFilter] = useState('all');
  const [storeFilter, setStoreFilter] = useState('all');
  const [priceBand, setPriceBand] = useState('all');
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [colorFilter, setColorFilter] = useState('all');
  const [sceneFilter, setSceneFilter] = useState('all');
  const [vibeFilter, setVibeFilter] = useState('all');
  const [keyword, setKeyword] = useState('');
  const [sortType, setSortType] = useState('heat');
  const [range, setRange] = useState<[Dayjs | null, Dayjs | null] | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [goodsList, setGoodsList] = useState<MarketProduct[]>([]);
  const [sceneDict, setSceneDict] = useState<SceneItem[]>([]);
  const [loading, setLoading] = useState(true);

  const hasRange = !!(range?.[0] && range?.[1]);
  const navigate = useNavigate();

  useEffect(() => {
    getScenes().then((res) => setSceneDict(res?.data ?? []));
  }, []);

  // 拉取市集商品：选定档期后带日期参数重拉，由后端校验各商品区间内可租状态
  useEffect(() => {
    setLoading(true);
    getMarketProducts(
      hasRange && range?.[0] && range?.[1]
        ? {
            startDate: range[0].format('YYYY-MM-DD'),
            endDate: range[1].format('YYYY-MM-DD'),
          }
        : undefined,
    )
      .then((res) => setGoodsList(res?.data ?? []))
      .finally(() => setLoading(false));
    // range 变化即重拉；hasRange 由 range 派生不必单列
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range]);

  // 形制 / 店铺选项从商品数据里动态提取
  const styleOptions = useMemo(
    () => [
      { value: 'all', label: '所有形制' },
      ...Array.from(new Set(goodsList.map((g) => g.category)))
        .filter(Boolean)
        .map((c) => ({ value: c, label: c })),
    ],
    [goodsList],
  );

  const storeOptions = useMemo(
    () => [
      { value: 'all', label: '所有铺面' },
      ...Array.from(new Set(goodsList.map((g) => g.storeName).filter(Boolean)))
        .sort()
        .map((name) => ({ value: name as string, label: name as string })),
    ],
    [goodsList],
  );

  // 选项来自平台词典 + 列表上的标签；不依赖 market 一定带 color/tags（旧接口也有下拉）
  const colorOptions = useMemo(() => {
    const hits = PREFERRED_COLORS.map((c) => ({
      value: c,
      count: goodsList.filter((g) => matchProductColor(g, c)).length,
    })).filter((o) => o.count > 0);
    const extras = new Set(
      goodsList
        .flatMap((g) => productColorTokens(g))
        .filter(
          (t) =>
            !(PREFERRED_COLORS as readonly string[]).includes(t) &&
            !hits.some((h) => h.value === t),
        ),
    );
    return [
      { value: 'all', label: '主色不限' },
      ...hits.map((o) => ({
        value: o.value,
        label: `${o.value}（${o.count}）`,
      })),
      ...[...extras]
        .sort((a, b) => a.localeCompare(b, 'zh-CN'))
        .map((c) => ({ value: c, label: c })),
    ];
  }, [goodsList]);

  const sceneOptions = useMemo(() => {
    const map = new Map<string, string>();
    sceneDict.forEach((s) => map.set(String(s.id), s.name));
    collectTagOptions(goodsList, '场景').forEach((o) =>
      map.set(o.value, o.label),
    );
    const rows = [...map.entries()]
      .map(([id, name]) => ({
        value: id,
        label: name,
        count: countByTag(goodsList, '场景', id),
      }))
      .filter((r) => r.count > 0)
      .sort((a, b) => a.label.localeCompare(b.label, 'zh-CN'));
    return [
      { value: 'all', label: '场景不限' },
      ...rows.map((r) => ({
        value: r.value,
        label: `${r.label}（${r.count}）`,
      })),
    ];
  }, [goodsList, sceneDict]);

  const vibeOptions = useMemo(() => {
    const map = new Map<string, string>();
    STYLE_FILTER_TAGS.forEach((t) => map.set(String(t.id), t.name));
    collectTagOptions(goodsList, '风格').forEach((o) =>
      map.set(o.value, o.label),
    );
    const rows = [...map.entries()]
      .map(([id, name]) => ({
        value: id,
        label: name,
        count: countByTag(goodsList, '风格', id),
      }))
      .filter((r) => r.count > 0)
      .sort((a, b) => a.label.localeCompare(b.label, 'zh-CN'));
    return [
      { value: 'all', label: '气韵不限' },
      ...rows.map((r) => ({
        value: r.value,
        label: `${r.label}（${r.count}）`,
      })),
    ];
  }, [goodsList]);

  const visibleList = useMemo(() => {
    const match = dynastyTabs.find((t) => t.key === dynastyKey)?.match ?? [];
    const q = keyword.trim().toLowerCase();
    let list = goodsList.filter((g) => {
      if (match.length && !match.includes(g.dynasty)) return false;
      if (styleFilter !== 'all' && g.category !== styleFilter) return false;
      if (storeFilter !== 'all' && g.storeName !== storeFilter) return false;
      if (!matchPrice(g.rentPrice, priceBand)) return false;
      if (featuredOnly && !g.featured) return false;
      if (colorFilter !== 'all' && !matchProductColor(g, colorFilter)) {
        return false;
      }
      if (sceneFilter !== 'all' && !productHasTag(g, sceneFilter, '场景')) {
        return false;
      }
      if (vibeFilter !== 'all' && !productHasTag(g, vibeFilter, '风格')) {
        return false;
      }
      if (hasRange && g.available === false) return false;
      if (q) {
        const tagText = (g.tags ?? []).map((t) => t.name).join(' ');
        const hay = [
          g.name,
          g.storeName,
          g.dynasty,
          g.category,
          g.color,
          displayProductColor(g),
          ...productColorTokens(g),
          g.suitableBodyShape,
          tagText,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (sortType === 'heat')
      list = [...list].sort((a, b) => marketHeat(b) - marketHeat(a));
    if (sortType === 'priceAsc')
      list = [...list].sort((a, b) => a.rentPrice - b.rentPrice);
    if (sortType === 'priceDesc')
      list = [...list].sort((a, b) => b.rentPrice - a.rentPrice);
    return list;
  }, [
    goodsList,
    dynastyKey,
    styleFilter,
    storeFilter,
    priceBand,
    featuredOnly,
    colorFilter,
    sceneFilter,
    vibeFilter,
    keyword,
    sortType,
    hasRange,
  ]);

  const filtered =
    dynastyKey !== 'all' ||
    styleFilter !== 'all' ||
    storeFilter !== 'all' ||
    priceBand !== 'all' ||
    featuredOnly ||
    colorFilter !== 'all' ||
    sceneFilter !== 'all' ||
    vibeFilter !== 'all' ||
    !!keyword.trim() ||
    hasRange;

  const resetFilters = () => {
    setDynastyKey('all');
    setStyleFilter('all');
    setStoreFilter('all');
    setPriceBand('all');
    setFeaturedOnly(false);
    setColorFilter('all');
    setSceneFilter('all');
    setVibeFilter('all');
    setKeyword('');
    setSortType('heat');
    setRange(null);
  };

  return (
    <div className={styles.mall}>
      {/* ========== 页头：标题 + 档期筛选 ========== */}
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>市集</h1>
          <p className={styles.pageEyebrow}>RENTAL MARKETPLACE</p>
        </div>

        <label className={styles.searchBox}>
          <SearchOutlined className={styles.searchIcon} />
          <Input
            variant="borderless"
            allowClear
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="搜索衣衫、主色、场景、铺面…"
          />
        </label>

        <div className={styles.dateCard} onClick={() => setPickerOpen(true)}>
          <p className={styles.dateTip}>
            <CalendarOutlined /> 拟定租赁之期（可选）
          </p>
          <p className={styles.dateMain}>
            {hasRange && range?.[0] && range[1]
              ? `${range[0].format('YYYY.MM.DD')} ~ ${range[1].format(
                  'YYYY.MM.DD',
                )}`
              : '在此选择日期，滤除无库之衣'}
            <IconFont
              type="icon-ltr"
              size={16}
              style={{ fill: 'rgb(42, 40, 37)' }}
            />
          </p>
          {/* 隐形的 RangePicker 覆盖在自绘卡片上，负责弹出日历 */}
          <RangePicker
            open={pickerOpen}
            onOpenChange={setPickerOpen}
            value={range}
            onChange={(v) => setRange(v)}
            format="YYYY.MM.DD"
            className={styles.pickerHidden}
          />
        </div>
      </div>

      {/* ========== 断代 tabs ========== */}
      <div className={styles.filterBar}>
        <div className={styles.dynastyTabs}>
          {dynastyTabs.map((t) => (
            <span
              key={t.key}
              className={`${styles.dynastyTab} ${
                dynastyKey === t.key ? styles.tabActive : ''
              }`}
              onClick={() => setDynastyKey(t.key)}
            >
              {t.label}
            </span>
          ))}
        </div>
      </div>

      {/* ========== 筛选行：形制 / 铺面 / 日租 / 镇店良裁 / 排序 ========== */}
      <div className={styles.mallFilterBar}>
        <Select
          variant="borderless"
          value={styleFilter}
          onChange={setStyleFilter}
          options={styleOptions}
          className={styles.styleSelect}
        />
        <Select
          variant="borderless"
          value={storeFilter}
          onChange={setStoreFilter}
          options={storeOptions}
          className={styles.storeSelect}
        />
        <Select
          variant="borderless"
          value={priceBand}
          onChange={setPriceBand}
          options={priceOptions}
          className={styles.priceSelect}
        />
        <button
          type="button"
          className={`${styles.featuredToggle} ${
            featuredOnly ? styles.featuredOn : ''
          }`}
          onClick={() => setFeaturedOnly((v) => !v)}
        >
          镇店良裁
        </button>
        <Select
          variant="borderless"
          value={sortType}
          onChange={setSortType}
          options={sortOptions}
          className={styles.sortSelect}
        />
      </div>

      <div className={styles.personalizeBar}>
        <span className={styles.personalizeLabel}>为我而选</span>
        <Select
          variant="borderless"
          value={colorFilter}
          onChange={setColorFilter}
          options={colorOptions}
          className={styles.colorSelect}
        />
        <Select
          variant="borderless"
          value={String(sceneFilter)}
          onChange={(v) => setSceneFilter(v == null ? 'all' : String(v))}
          options={sceneOptions}
          className={styles.tagSelect}
        />
        <Select
          variant="borderless"
          value={String(vibeFilter)}
          onChange={(v) => setVibeFilter(v == null ? 'all' : String(v))}
          options={vibeOptions}
          className={styles.tagSelect}
        />
      </div>

      <div className={styles.resultBar}>
        <span>
          共 {visibleList.length} 款{filtered ? '（已筛选）' : ''}
        </span>
        {filtered && (
          <button
            type="button"
            className={styles.clearBtn}
            onClick={resetFilters}
          >
            清空条件
          </button>
        )}
      </div>

      {/* ========== 商品网格 ========== */}
      {loading ? (
        <div className={styles.emptyBlock}>
          <Spin />
        </div>
      ) : visibleList.length > 0 ? (
        <div className={styles.goodsGrid}>
          {visibleList.map((item) => (
            <div
              onClick={() => navigate(`/buy/${item.id}`)}
              key={item.id}
              className={`${styles.goodsCard} ${
                item.available === false ? styles.cardSoldOut : ''
              }`}
            >
              <div className={styles.goodsImgBox}>
                {item.coverUrl ? (
                  <img
                    className={styles.goodsImg}
                    src={item.coverUrl}
                    alt={item.name}
                  />
                ) : (
                  <div className={styles.goodsImgPlaceholder} />
                )}
                {item.featured && (
                  <span className={styles.featuredBadge}>镇店良裁</span>
                )}
                {item.available === false && (
                  <span className={styles.soldOutTag}>当前档期已约满</span>
                )}
              </div>
              <div className={styles.goodsRow}>
                <h3 className={styles.goodsName}>{item.name}</h3>
                <div className={styles.priceBox}>
                  <p className={styles.price}>
                    <span>¥</span>
                    {item.rentPrice}
                  </p>
                  <span className={styles.per}>
                    {item.rentUnit === 2
                      ? '/ 周'
                      : item.rentUnit === 1
                      ? '/ 日'
                      : ''}
                  </span>
                </div>
              </div>
              <p className={styles.goodsMeta}>
                {(() => {
                  const c = displayProductColor(item);
                  return c ? `${c} · ` : '';
                })()}
                {item.dynasty} · {item.category}｜{item.storeName ?? '暂无店铺'}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <div className={styles.emptyBlock}>
          暂无符合条件之衣，请调整搜索或筛选。
          {colorFilter !== 'all' && !goodsList.some((g) => g.color?.trim()) && (
            <p className={styles.emptyHint}>
              提示：接口主色字段暂为空，当前按衣衫名色缀匹配；准确筛选需后端返回
              color。
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export default Mall;
