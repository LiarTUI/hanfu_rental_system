import { getMarketProducts, type MarketProduct } from '@/services/product';
import { useEffect, useState } from 'react';
import styles from './index.less';

// ========== 数据结构：朝代（父选项）→ 子选项组 → 词条 ==========
interface KnowledgeItem {
  key: string;
  label: string;
  desc: string; // 词条简介，未配正文时作为兜底段落
}

interface KnowledgeGroup {
  id: string; // 组 id（同一朝代内唯一即可）
  title: string; // 中文组名，如「唐制形制」
  en: string; // 英文组名，如 STYLE
  items: KnowledgeItem[];
}

interface Dynasty {
  key: string;
  label: string; // 朝代名，如「大唐气象」
  motto: string; // 风韵短语，如「庄重古朴」
  groups: KnowledgeGroup[];
}

const DYNASTIES: Dynasty[] = [
  {
    key: 'xianqin',
    label: '先秦两汉',
    motto: '庄重古朴',
    groups: [
      {
        id: 'style',
        title: '汉制形制',
        en: 'STYLE',
        items: [
          {
            key: 'quju-shenyi',
            label: '曲裾深衣',
            desc: '极具代表性的缠绕式长衣',
          },
          { key: 'zhiju-shenyi', label: '直裾深衣', desc: '垂直剪裁的常服' },
          { key: 'han-ruqun', label: '交领襦裙', desc: '汉代基础上下两截穿搭' },
        ],
      },
      {
        id: 'accessory',
        title: '首服与配饰',
        en: 'ACCESSORY',
        items: [
          { key: 'faguan-jinze', label: '发冠 / 巾帻', desc: '男士头饰' },
          {
            key: 'zu-yupei',
            label: '玉佩 / 组玉佩',
            desc: '体现君子之风的核心配饰',
          },
        ],
      },
      {
        id: 'color',
        title: '汉制色彩',
        en: 'COLOR SCHEME',
        items: [
          { key: 'xuan-duan', label: '玄端', desc: '黑红搭配，极具庄重威仪感' },
        ],
      },
    ],
  },
  {
    key: 'weijin',
    label: '魏晋南北朝',
    motto: '魏晋风度',
    groups: [
      {
        id: 'style',
        title: '晋制形制',
        en: 'STYLE',
        items: [
          {
            key: 'jiaoling-banbi',
            label: '交领半臂 / 襦',
            desc: '多为异色缘边，领口袖口有撞色包边',
          },
          {
            key: 'po-qun',
            label: '破裙',
            desc: '由多块布料拼接而成的下裙，如交窬裙',
          },
          {
            key: 'zaju-chaoshao',
            label: '杂裾垂髾服',
            desc: '带有飘带、极具灵动飞舞感的服饰',
          },
          {
            key: 'daxiu-shan',
            label: '大袖衫',
            desc: '宽袍大袖，展现名士名媛风流',
          },
        ],
      },
      {
        id: 'accessory',
        title: '首服与配饰',
        en: 'ACCESSORY',
        items: [
          {
            key: 'biju-buyao',
            label: '蔽髻 / 步摇',
            desc: '女性高髻与摇曳发饰',
          },
        ],
      },
    ],
  },
  {
    key: 'sui-tang',
    label: '隋唐五代',
    motto: '大唐气象',
    groups: [
      {
        id: 'style',
        title: '唐制形制',
        en: 'STYLE',
        items: [
          {
            key: 'qixiong-shanqun',
            label: '齐胸衫裙',
            desc: '盛唐标志性女装，裙腰提至胸上',
          },
          {
            key: 'tanling-banbi',
            label: '坦领 / U领半臂',
            desc: '初唐流行，领口开阔，受西域影响',
          },
          { key: 'qiyao-ruqun', label: '齐腰襦裙', desc: '中晚唐经典搭配' },
          {
            key: 'daxiu-pibo',
            label: '大袖衫 / 披帛',
            desc: '晚唐贵妇的华丽外搭与缠绕帛带',
          },
          {
            key: 'yuanling-pao',
            label: '圆领袍',
            desc: '男女皆宜，可翻领穿搭，常伴蹀躞带',
          },
        ],
      },
      {
        id: 'accessory',
        title: '首服与配饰',
        en: 'ACCESSORY',
        items: [
          {
            key: 'huadian-mianye',
            label: '花钿 / 面靥',
            desc: '唐代特色面部妆造体系',
          },
          { key: 'yingluo', label: '璎珞', desc: '颈部华丽配饰' },
          {
            key: 'diexie-dai',
            label: '蹀躞带',
            desc: '唐代武官或骑马出行必佩皮带',
          },
        ],
      },
    ],
  },
  {
    key: 'song',
    label: '两宋时期',
    motto: '大宋风华',
    groups: [
      {
        id: 'style',
        title: '宋制形制',
        en: 'STYLE',
        items: [
          {
            key: 'duijin-beizi',
            label: '对襟褙子',
            desc: '宋代最核心外搭，直领对襟两侧开衩',
          },
          { key: 'feijixiu', label: '飞机袖短衫', desc: '极具修身效果的上衣' },
          { key: 'moxiong-guodu', label: '抹胸 / 裹肚', desc: '内搭' },
          { key: 'baidie-qun', label: '百迭裙', desc: '打细褶的一片式下裙' },
          {
            key: 'xuan-qun',
            label: '三片裙 / 旋裙',
            desc: '便于劳作与行走的特殊裙式',
          },
          {
            key: 'song-ku',
            label: '宋裤',
            desc: '改良后非常受现代通勤欢迎的两件套裤装',
          },
        ],
      },
      {
        id: 'accessory',
        title: '首服与配饰',
        en: 'ACCESSORY',
        items: [
          {
            key: 'huaguan-zhenzhu',
            label: '花冠 / 珍珠妆',
            desc: '宋代极具特色的满头插花与面部贴珠',
          },
        ],
      },
      {
        id: 'color',
        title: '宋制色彩',
        en: 'COLOR SCHEME',
        items: [
          {
            key: 'qingya-secai',
            label: '清雅低饱和',
            desc: '月白、天青、藕荷、丁香',
          },
        ],
      },
    ],
  },
  {
    key: 'ming',
    label: '明朝时期',
    motto: '大明衣冠',
    groups: [
      {
        id: 'style',
        title: '明制形制',
        en: 'STYLE',
        items: [
          {
            key: 'ma-mian-qun',
            label: '马面裙',
            desc: '明清核心下裙，四裙门打褶',
          },
          {
            key: 'liling-shan-ao',
            label: '立领长衫 / 短袄',
            desc: '防风保暖，端庄内敛',
          },
          { key: 'jiaoling-ao', label: '交领袄', desc: '明代基础内搭或外穿' },
          {
            key: 'pifeng-bijia',
            label: '披风 / 比甲',
            desc: '无袖或大袖外搭，增加层次感',
          },
          {
            key: 'tieli-yisan',
            label: '贴里 / 曳撒',
            desc: '男装大宗，飞鱼服常见形制，飒爽英挺',
          },
        ],
      },
      {
        id: 'accessory',
        title: '首服与配饰',
        en: 'ACCESSORY',
        items: [
          {
            key: 'diji-toumian',
            label: '狄髻 / 头面',
            desc: '明代已婚女性的一整套金银发冠体系',
          },
          { key: 'gongtao', label: '宫绦', desc: '压在裙头或外衣上的垂挂饰品' },
          { key: 'yunjian', label: '云肩', desc: '极具华丽感的肩部装饰' },
        ],
      },
    ],
  },
];

// ========== 知识词条正文 ==========
const notes: Record<string, string> = {
  'quju-shenyi':
    '从侧面看衣襟绕身的走向最清楚。试穿时先固定内襟，再顺着腰线围合外襟，走几步检查下摆有无牵扯。',
  'zhiju-shenyi':
    '沿领缘往下看，衣襟的边缘顺着身体垂落。系好腰带后，把腰间余量向两侧理平，能让前幅更舒展。',
  'han-ruqun':
    '交叠的领缘与横向裙腰构成两道线条。内领露出一线浅色，能让交领的层次更清楚。',
  'faguan-jinze':
    '搭配时先观察冠的高度和巾的包覆范围。发髻要能承托冠体，试戴时可轻轻转头检查是否偏移。',
  'zu-yupei':
    '组佩的看点在于各件之间的长短和间距。行走时留意垂饰是否与衣带、裙褶相缠。',
  'xuan-duan':
    '观察深色衣料时，可以把视线移到领缘和袖缘。相近的色调也能通过织物光泽和纹理拉开层次。',
  'jiaoling-banbi':
    '叠穿时让内层袖子从短袖口自然伸出。肩部若有堆叠，先把内层袖根整理平顺。',
  'po-qun':
    '把裙摆展开，可以看到拼片从腰间向下逐渐放宽。比较静立和转身时的下摆，最容易看出拼片带来的变化。',
  'zaju-chaoshao':
    '看下摆的尖角和垂带各自落在哪里。搭配时给长短错落的边缘留出空间，避免被外层遮住。',
  'daxiu-shan':
    '宽袖垂下和抬起时呈现两种轮廓。拍照时稍稍屈肘，袖底的弧线会自然展开。',
  'biju-buyao':
    '发髻决定整体轮廓，步摇则把视线引向垂饰。把垂饰放在耳侧偏后的位置，转头时更从容。',
  'qixiong-shanqun':
    '高裙腰让裙幅从胸前向下展开。试穿时分别站立和坐下，检查系带松紧以及裙长。',
  'tanling-banbi':
    '开阔的领口适合搭配短项饰。若内搭已有花纹，领缘可以选用素色形成清晰的边界。',
  'qiyao-ruqun':
    '腰线是上下装的交界。短衫收进裙腰后，将两侧余量匀开，能减少腰前的堆积。',
  'daxiu-pibo':
    '披帛绕过手臂后，两端可留出不同长度。宽袖展开时，披帛能在袖缘之外再画出一道弧线。',
  'yuanling-pao':
    '圆领、腰带与袍摆分出三个区域。束带后整理背部余量，抬臂时留出活动空间。',
  'huadian-mianye':
    '额间花钿与面颊小点各有重心。可以先选一个位置作主饰，再用较淡的颜色呼应。',
  yingluo:
    '多层璎珞的下缘会在胸前形成弧线。先确定最短一层的位置，再调整其余层次，避免压住领缘。',
  'diexie-dai':
    '观察带身上的小带与挂件。试搭时先把重量分配到两侧，再检查走动时是否碰到衣摆。',
  'duijin-beizi':
    '两条前襟从肩头向下延伸，露出中间的内搭。用深浅不同的面料，可以突出这两道纵线。',
  feijixiu:
    '平铺时观察袖身与衣身的连接，穿上后再看腋下余量。搭配高腰裙时留意袖口与腰线的关系。',
  'moxiong-guodu':
    '外搭对襟衣时，内层上缘会形成横线。试穿前先调整系带，再检查抬手时的位置。',
  'baidie-qun':
    '密集的细褶会在侧光下形成明暗交替的纹理。收纳时顺着褶线折放，更容易保持裙形。',
  'xuan-qun':
    '观察裙片的交叠处，迈步时能看见内层的颜色。搭配同色系长裤，可以让露出的层次更柔和。',
  'song-ku':
    '裤脚宽窄会改变鞋面露出的面积。选择长外搭时，可以让裤脚和鞋面保留一点色差。',
  'huaguan-zhenzhu':
    '花冠的体量集中在发顶，珠饰则把光点带到面部。两者同用时，先确定一处视觉重心。',
  'qingya-secai':
    '试试把月白与浅青并置，再用一条深色衣缘收住轮廓。自然光下更容易分辨相近的颜色。',
  'ma-mian-qun':
    '正面平整的裙门便于展示完整纹样，两侧的褶在行走时展开。系裙时先把裙门对准身体中线，再理顺侧褶。',
  'liling-shan-ao':
    '立领围绕颈部，衣长则决定裙门露出的比例。扣好领扣后转头试一试，确认颈侧仍留有余量。',
  'jiaoling-ao':
    '交领的斜线会把视线引向腰侧。若领缘已有醒目的织纹，内搭可选细窄的素色边。',
  'pifeng-bijia':
    '挑选外搭时，先比较有袖与无袖的轮廓。比甲能露出内层衣袖，适合展示袖口纹样。',
  'tieli-yisan':
    '观察腰部接缝和下摆褶量的分布。束带时顺着原有褶线整理，能保留衣摆展开的空间。',
  'diji-toumian':
    '先看发髻的轮廓，再观察簪钗之间的高低关系。左右配重均衡，佩戴时会更稳定。',
  gongtao:
    '绦带的绳结和流苏形成一条垂线。把它放在裙门侧边，可以让中央图案完整露出。',
  yunjian:
    '云肩沿肩颈铺开，边缘的曲线决定上身轮廓。穿好后从背面检查位置，避免后片被发髻压住。',
};

interface KnowLedgeProps {
  // 切换顶部页签：'1' 寻衣 | '2' 量体裁案 | '3' 风物志 | '4' 市集
  setActiveKey: (key: string) => void;
}

function KnowLedge({ setActiveKey }: KnowLedgeProps) {
  // 当前停留的朝代（父选项）
  const [dynastyKey, setDynastyKey] = useState(DYNASTIES[0].key);
  // 记忆每个「朝代:组」下最近选中的词条，缺省取该组第一项
  const [picked, setPicked] = useState<Record<string, string>>({});
  // 内容区展示最近点击的词条
  const [currentKey, setCurrentKey] = useState(
    DYNASTIES[0].groups[0].items[0].key,
  );

  const dynasty = DYNASTIES.find((d) => d.key === dynastyKey)!;

  // 某个组当前应高亮的词条 key
  const pickedIn = (group: KnowledgeGroup) =>
    picked[`${dynastyKey}:${group.id}`] ?? group.items[0].key;

  // 切换朝代：子选项组整体联动刷新，内容默认落到新朝代第一组第一项
  const switchDynasty = (key: string) => {
    const next = DYNASTIES.find((d) => d.key === key)!;
    setDynastyKey(key);
    setCurrentKey(next.groups[0].items[0].key);
  };

  // 点选子选项：记录该组选中项，并切换正文
  const pickItem = (groupId: string, key: string) => {
    setPicked((prev) => ({ ...prev, [`${dynastyKey}:${groupId}`]: key }));
    setCurrentKey(key);
  };

  const currentGroup =
    dynasty.groups.find((g) => g.items.some((i) => i.key === currentKey)) ??
    dynasty.groups[0];
  const currentItem =
    currentGroup.items.find((i) => i.key === currentKey) ??
    currentGroup.items[0];
  const [products, setProducts] = useState<MarketProduct[]>([]);
  useEffect(() => {
    getMarketProducts()
      .then((r) => setProducts(r.data ?? []))
      .catch(() => setProducts([]));
  }, []);
  const periods: Record<string, string> = {
    xianqin: '先秦',
    weijin: '魏晋',
    'sui-tang': '唐制',
    song: '宋制',
    ming: '明制',
  };
  const samePeriod = products.filter(
    (product) => product.coverUrl && product.dynasty === periods[dynastyKey],
  );
  const words = currentItem.label
    .split(' / ')
    .map((word) =>
      word.replace('马面裙', '马面').replace('齐胸衫裙', '齐胸襦裙'),
    );
  const direct = samePeriod.find((product) =>
    words.some((word) => product.name.includes(word)),
  );
  const example =
    direct ??
    samePeriod[
      Array.from(currentKey).reduce((v, c) => v + c.charCodeAt(0), 0) %
        Math.max(1, samePeriod.length)
    ];

  return (
    <div className={styles.knowLedge}>
      {/* ========== 左侧导航 ========== */}
      <aside className={styles.sidebar}>
        <p className={styles.eyebrow}>KNOWLEDGE INDEX</p>

        {/* 父选项：断代流变 */}
        <h3 className={styles.groupTitle}>
          断代流变 <span className={styles.groupEn}>/ DYNASTY</span>
        </h3>
        {DYNASTIES.map((d) => (
          <p
            key={d.key}
            className={`${styles.dynastyItem} ${
              dynastyKey === d.key ? styles.dynastyItemActive : ''
            }`}
            onClick={() => switchDynasty(d.key)}
          >
            <span className={styles.dynastyLabel}>{d.label}</span>
            <span className={styles.dynastyMotto}>{d.motto}</span>
          </p>
        ))}

        {/* 子选项组：随父选项联动 */}
        {dynasty.groups.map((group) => (
          <div key={group.id}>
            <h3 className={styles.groupTitle}>
              {group.title} <span className={styles.groupEn}>/ {group.en}</span>
            </h3>
            {group.items.map((item) => (
              <p
                key={item.key}
                className={`${styles.navItem} ${
                  pickedIn(group) === item.key ? styles.itemActiveDot : ''
                }`}
                onClick={() => pickItem(group.id, item.key)}
              >
                {item.label}
              </p>
            ))}
          </div>
        ))}
      </aside>

      {/* ========== 右侧内容区 ========== */}
      <main className={styles.content} key={currentKey}>
        <p className={styles.contentEyebrow}>
          {dynasty.label} · {currentGroup.title} / {currentGroup.en}
        </p>
        <h2 className={styles.contentTitle}>{currentItem.label}</h2>
        <p className={styles.contentPara}>{currentItem.desc}</p>
        <p className={styles.contentPara}>{notes[currentItem.key]}</p>
        {example && (
          <a href={'/buy/' + example.id}>
            <img
              className={styles.contentImg}
              src={example.coverUrl}
              alt={example.name}
            />
            <p>
              {direct ? '相关在租款式' : '同朝代在租款式'} · {example.name}
            </p>
          </a>
        )}
        <button type="button" onClick={() => setActiveKey('4')}>
          去市集选衣
        </button>
      </main>
    </div>
  );
}

export default KnowLedge;
