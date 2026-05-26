import type { CSSProperties } from 'react'

function pos(r: number, c: number): [number, number] { return [r, c] }
function rowMajor(cols: number, rows: number): [number, number][] {
  return Array.from({ length: cols * rows }, (_, i) => pos(Math.floor(i / cols), i % cols))
}
function baseThemeKey(puzzleKey: string): string {
  return puzzleKey.split('_')[0]
}

// ─── 汴京奇案 ───────────────────────────────────────────
// Source: sprites-bianjing.png  1024×1024  6cols×6rows  top=22px
const BJ_CELL_W = 1024 / 6          // 170.67
const BJ_CELL_H = (1024 - 22) / 6   // 167
const BJ_TOP    = 22
const BJ_DISP   = 44
const BJ_SCALE  = BJ_DISP / BJ_CELL_W

const BIANJING: [number, number][] = [
  pos(0, 0),  //  0 苏砚秋 修书人   灰袍持卷
  pos(4, 4),  //  1 白芷   药铺女医 持文书女子
  pos(0, 2),  //  2 程子安 漕运账房 蓝袍正式
  pos(0, 5),  //  3 杜衡   香料商   褐帽持罐
  pos(1, 4),  //  4 顾听雨 琴师     粉衣女子1
  pos(0, 3),  //  5 韩月白 少镖头   黑甲武者
  pos(4, 2),  //  6 江离   画师     持画卷
  pos(0, 1),  //  7 柳如弦 说书人   素袍学者
  pos(1, 2),  //  8 莫惊春 钦天监学生 蓝袍书生
  pos(3, 4),  //  9 宁照影 绣坊掌柜 粉衣女子2
  pos(1, 5),  // 10 裴观棋 棋待诏   手持检视物
  pos(4, 0),  // 11 秦拂衣 游方郎中 草帽行脚
  pos(3, 1),  // 12 沈墨   典史书吏 蓝袍官员
  pos(5, 1),  // 13 唐知夏 船行掌柜 浅绿袍
  pos(4, 3),  // 14 温长卿 私塾先生 持书男子
  pos(2, 1),  // 15 谢流云 梨园鼓师 橙袍
  pos(4, 1),  // 16 叶青岚 花朝使女 花篮女子
  pos(5, 0),  // 17 岳怀瑾 古玩商   草帽老者
  pos(3, 3),  // 18 赵听澜 驿馆主簿 白袍官员
  pos(4, 5),  // 19 周见山 铸剑匠   皮围裙
]

// ─── 新人物透明头像表 ─────────────────────────────────────
const PORTRAIT_CELL = 160
const PORTRAIT_DISP = 46
const PORTRAIT_W = 800
const PORTRAIT_H = 640
const OPT_PORTRAIT_CELL = PORTRAIT_CELL / 2
const OPT_PORTRAIT_SCALE = PORTRAIT_DISP / OPT_PORTRAIT_CELL
const OPT_PORTRAIT_W = PORTRAIT_W / 2
const OPT_PORTRAIT_H = PORTRAIT_H / 2
const PORTRAIT_POSITIONS = rowMajor(5, 4)

// ─── Registry ────────────────────────────────────────────
interface SheetDef {
  url:       string
  positions: [number, number][]
  cellW:     number
  cellH:     number
  top:       number
  disp:      number
  scale:     number
  imgW:      number
  imgH:      number
  lightCard: boolean   // true = use white card background
}

const SHEETS: Record<string, SheetDef> = {
  bianjing: {
    url: '/sprites-bianjing.png',
    positions: BIANJING,
    cellW: BJ_CELL_W, cellH: BJ_CELL_H, top: BJ_TOP,
    disp: BJ_DISP, scale: BJ_SCALE,
    imgW: Math.round(1024 * BJ_SCALE), imgH: Math.round(1024 * BJ_SCALE),
    lightCard: false,
  },
  shuihu: {
    url: '/avatar-sheets/shuihu.webp',
    positions: PORTRAIT_POSITIONS,
    cellW: OPT_PORTRAIT_CELL, cellH: OPT_PORTRAIT_CELL, top: 0,
    disp: PORTRAIT_DISP, scale: OPT_PORTRAIT_SCALE,
    imgW: Math.round(OPT_PORTRAIT_W * OPT_PORTRAIT_SCALE), imgH: Math.round(OPT_PORTRAIT_H * OPT_PORTRAIT_SCALE),
    lightCard: false,
  },
  sanguo: {
    url: '/avatar-sheets/sanguo.webp',
    positions: PORTRAIT_POSITIONS,
    cellW: OPT_PORTRAIT_CELL, cellH: OPT_PORTRAIT_CELL, top: 0,
    disp: PORTRAIT_DISP, scale: OPT_PORTRAIT_SCALE,
    imgW: Math.round(OPT_PORTRAIT_W * OPT_PORTRAIT_SCALE), imgH: Math.round(OPT_PORTRAIT_H * OPT_PORTRAIT_SCALE),
    lightCard: false,
  },
  honglou: {
    url: '/avatar-sheets/honglou.webp',
    positions: PORTRAIT_POSITIONS,
    cellW: OPT_PORTRAIT_CELL, cellH: OPT_PORTRAIT_CELL, top: 0,
    disp: PORTRAIT_DISP, scale: OPT_PORTRAIT_SCALE,
    imgW: Math.round(OPT_PORTRAIT_W * OPT_PORTRAIT_SCALE), imgH: Math.round(OPT_PORTRAIT_H * OPT_PORTRAIT_SCALE),
    lightCard: false,
  },
  xiyou: {
    url: '/avatar-sheets/xiyou.webp',
    positions: PORTRAIT_POSITIONS,
    cellW: OPT_PORTRAIT_CELL, cellH: OPT_PORTRAIT_CELL, top: 0,
    disp: PORTRAIT_DISP, scale: OPT_PORTRAIT_SCALE,
    imgW: Math.round(OPT_PORTRAIT_W * OPT_PORTRAIT_SCALE), imgH: Math.round(OPT_PORTRAIT_H * OPT_PORTRAIT_SCALE),
    lightCard: false,
  },
  fengshen: {
    url: '/avatar-sheets/fengshen.webp',
    positions: PORTRAIT_POSITIONS,
    cellW: OPT_PORTRAIT_CELL, cellH: OPT_PORTRAIT_CELL, top: 0,
    disp: PORTRAIT_DISP, scale: OPT_PORTRAIT_SCALE,
    imgW: Math.round(OPT_PORTRAIT_W * OPT_PORTRAIT_SCALE), imgH: Math.round(OPT_PORTRAIT_H * OPT_PORTRAIT_SCALE),
    lightCard: false,
  },
  liaozhai: {
    url: '/avatar-sheets/liaozhai.webp',
    positions: PORTRAIT_POSITIONS,
    cellW: OPT_PORTRAIT_CELL, cellH: OPT_PORTRAIT_CELL, top: 0,
    disp: PORTRAIT_DISP, scale: OPT_PORTRAIT_SCALE,
    imgW: Math.round(OPT_PORTRAIT_W * OPT_PORTRAIT_SCALE), imgH: Math.round(OPT_PORTRAIT_H * OPT_PORTRAIT_SCALE),
    lightCard: false,
  },
}

export function spriteStyle(puzzleKey: string, index: number): CSSProperties | null {
  const theme = baseThemeKey(puzzleKey)
  const s = SHEETS[theme] ?? SHEETS[puzzleKey]
  if (!s) return null
  const [r, c] = s.positions[index] ?? [0, 0]
  const x = -Math.round(c * s.cellW * s.scale)
  const y = -Math.round((s.top + r * s.cellH) * s.scale)
  return {
    backgroundImage:    `url(${s.url})`,
    backgroundSize:     `${s.imgW}px ${s.imgH}px`,
    backgroundPosition: `${x}px ${y}px`,
    backgroundRepeat:   'no-repeat',
    width:  `${s.disp}px`,
    height: `${s.disp}px`,
  }
}

export function isLightCard(puzzleKey: string): boolean {
  return (SHEETS[baseThemeKey(puzzleKey)] ?? SHEETS[puzzleKey])?.lightCard ?? false
}
