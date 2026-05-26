export type Status = 'clear' | 'involved'

type ClueBase = {
  id: string
  source: 'dossier' | number
  text: string
}

type RowCountClue = ClueBase & { kind: 'rowCount'; row: number; involved: number }
type ColumnCountClue = ClueBase & { kind: 'columnCount'; col: number; involved: number }
type CornerCountClue = ClueBase & { kind: 'cornerCount'; involved: number }
type NeighborCountClue = ClueBase & { kind: 'neighborCount'; target: number; involved: number }
type SameStatusClue = ClueBase & { kind: 'sameStatus'; targetA: number; targetB: number; same: boolean }
type NeighborCompareClue = ClueBase & { kind: 'neighborCompare'; targetA: number; targetB: number }
type DiagCountClue = ClueBase & { kind: 'diagCount'; diag: 'main' | 'anti'; involved: number }
type ParityClue = ClueBase & { kind: 'parity'; row: number; odd: boolean }
type RowCompareClue = ClueBase & { kind: 'rowCompare'; rowA: number; rowB: number }
type TotalCountClue = ClueBase & { kind: 'totalCount'; involved: number }
type Block2x2Clue = ClueBase & { kind: 'block2x2'; topLeft: number; involved: number }
type ColCompareClue = ClueBase & { kind: 'colCompare'; colA: number; colB: number }

export type Clue =
  | RowCountClue | ColumnCountClue | CornerCountClue | NeighborCountClue
  | SameStatusClue | NeighborCompareClue | DiagCountClue | ParityClue | RowCompareClue
  | TotalCountClue | Block2x2Clue | ColCompareClue

export type Suspect = {
  id: number
  name: string
  title: string
  seat: string
  status: Status
  clueId: string
}

export type PuzzleMode = 'crime' | 'cat'

export type PuzzleData = {
  key: string
  title: string
  chapter: string
  premise: string
  suspects: Suspect[]
  publicClues: Clue[]
  witnessClues: Clue[]
  baseAssignments: number[]
  mode?: PuzzleMode
}

export const STATUS_LABEL: Record<Status, string> = {
  clear: '清白',
  involved: '涉案',
}

const COL_LABELS = ['第1列', '第2列', '第3列', '第4列']
const ROW_LABELS = ['第1行', '第2行', '第3行', '第4行', '第5行']
const CORNER_IDS = [0, 3, 16, 19]
const MAIN_DIAG = [0, 5, 10, 15]
const ANTI_DIAG = [3, 6, 9, 12]
const NEIGHBORS = Array.from({ length: 20 }, (_, i) => {
  const r = Math.floor(i / 4), c = i % 4, arr: number[] = []
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue
      const nr = r + dr, nc = c + dc
      if (nr >= 0 && nr < 5 && nc >= 0 && nc < 4) arr.push(nr * 4 + nc)
    }
  return arr
})

const bit = (mask: number, i: number) => (mask >> i) & 1
const popcount20 = (x: number) => { let c = 0; for (let i = 0; i < 20; i++) c += (x >> i) & 1; return c; }
const countIn = (mask: number, indices: number[]) =>
  indices.reduce((s, i) => s + bit(mask, i), 0)
const block2x2Indices = (tl: number): number[] => {
  const r = Math.floor(tl / 4), c = tl % 4
  return (r < 4 && c < 3) ? [tl, tl + 1, tl + 4, tl + 5] : []
}

export const evaluateClue = (mask: number, clue: Clue): boolean => {
  switch (clue.kind) {
    case 'rowCount': {
      const s = clue.row * 4
      return countIn(mask, [s, s + 1, s + 2, s + 3]) === clue.involved
    }
    case 'columnCount':
      return countIn(mask, [clue.col, clue.col + 4, clue.col + 8, clue.col + 12, clue.col + 16]) === clue.involved
    case 'cornerCount':
      return countIn(mask, CORNER_IDS) === clue.involved
    case 'neighborCount':
      return countIn(mask, NEIGHBORS[clue.target]) === clue.involved
    case 'sameStatus':
      return (bit(mask, clue.targetA) === bit(mask, clue.targetB)) === clue.same
    case 'neighborCompare':
      return countIn(mask, NEIGHBORS[clue.targetA]) > countIn(mask, NEIGHBORS[clue.targetB])
    case 'diagCount':
      return countIn(mask, clue.diag === 'main' ? MAIN_DIAG : ANTI_DIAG) === clue.involved
    case 'parity': {
      const s = clue.row * 4
      const cnt = countIn(mask, [s, s + 1, s + 2, s + 3])
      return (cnt % 2 === 1) === clue.odd
    }
    case 'rowCompare': {
      const sA = clue.rowA * 4, sB = clue.rowB * 4
      return countIn(mask, [sA, sA+1, sA+2, sA+3]) > countIn(mask, [sB, sB+1, sB+2, sB+3])
    }
    case 'totalCount':
      return popcount20(mask) === clue.involved
    case 'block2x2':
      return countIn(mask, block2x2Indices(clue.topLeft)) === clue.involved
    case 'colCompare': {
      const cA = clue.colA, cB = clue.colB
      return countIn(mask, [cA, cA+4, cA+8, cA+12, cA+16]) > countIn(mask, [cB, cB+4, cB+8, cB+12, cB+16])
    }
  }
}

export function buildEngine(puzzle: PuzzleData) {
  const allClues = [...puzzle.publicClues, ...puzzle.witnessClues]
  const clueById = Object.fromEntries(allClues.map((c) => [c.id, c])) as Record<string, Clue>
  const publicClueIds = puzzle.publicClues.map((c) => c.id)

  const getVisibleClueIds = (resolved: Array<Status | null>) => {
    const visible = new Set(publicClueIds)
    resolved.forEach((status, i) => {
      if (status) visible.add(puzzle.suspects[i].clueId)
    })
    return [...visible]
  }

  const getConsistentAssignments = (visibleClueIds: string[]) => {
    const clues = visibleClueIds.map((id) => clueById[id])
    return puzzle.baseAssignments.filter((mask) =>
      clues.every((clue) => evaluateClue(mask, clue)),
    )
  }

  const deriveForcedStatuses = (assignments: number[]): Array<Status | null> => {
    if (!assignments.length) return Array.from({ length: 20 }, () => null)
    return puzzle.suspects.map((_, i) => {
      const first = bit(assignments[0], i)
      if (!assignments.every((m) => bit(m, i) === first)) return null
      return first === 1 ? 'involved' : 'clear'
    })
  }

  return { clueById, getVisibleClueIds, getConsistentAssignments, deriveForcedStatuses }
}

/** Simulate the full deduction chain; return the set of witness indices whose
 *  clue actually narrowed the solution space (= "critical witnesses").
 *  Non-critical witnesses should show flavor text instead of a real clue. */
export function getCriticalWitnesses(puzzle: PuzzleData): Set<number> {
  const critical = new Set<number>()
  let masks = [...puzzle.baseAssignments]
  const resolved: Array<Status | null> = puzzle.suspects.map(() => null)

  const derive = (m: number[]) =>
    m.length
      ? Array.from({ length: 20 }, (_, i) => {
          const first = bit(m[0], i)
          return m.every(v => bit(v, i) === first) ? (first ? 'involved' as const : 'clear' as const) : null
        })
      : Array.from<Status | null>({ length: 20 }).fill(null)

  let forced = derive(masks)
  while (true) {
    const batch: number[] = []
    for (let i = 0; i < 20; i++) if (resolved[i] === null && forced[i] !== null) batch.push(i)
    if (!batch.length) break

    for (const idx of batch) {
      resolved[idx] = forced[idx]
      const wit = puzzle.witnessClues[idx]
      if (!wit) continue
      const before = masks.length
      masks = masks.filter(m => evaluateClue(m, wit))
      const newForced = derive(masks)
      let newInfo = masks.length < before
      for (let i = 0; i < 20; i++) {
        if (resolved[i] === null && forced[i] === null && newForced[i] !== null) { newInfo = true; break }
      }
      if (newInfo) critical.add(idx)
      forced = newForced
    }
  }
  return critical
}

function seatLabel(index: number): string {
  const row = Math.floor(index / 4)
  const col = index % 4
  return `${ROW_LABELS[row] ?? `第${row + 1}行`} ${COL_LABELS[col] ?? `第${col + 1}列`}`
}

function rowLabel(row: number): string {
  return ROW_LABELS[row] ?? `第${row + 1}行`
}

function colLabel(col: number): string {
  return COL_LABELS[col] ?? `第${col + 1}列`
}

function cnNum(n: number): string {
  return ['零', '一', '二', '三', '四', '五', '六', '七', '八'][n] ?? String(n)
}

export type LayoutVariant = 'base' | 'mirror-h' | 'mirror-v'

function transformIndex(index: number, variant: LayoutVariant): number {
  const row = Math.floor(index / 4)
  const col = index % 4
  const nextRow = variant === 'mirror-v' ? (4 - row) : row
  const nextCol = variant === 'mirror-h' ? (3 - col) : col
  return nextRow * 4 + nextCol
}

function remapMask(mask: number, variant: LayoutVariant): number {
  if (variant === 'base') return mask
  let next = 0
  for (let oldIndex = 0; oldIndex < 20; oldIndex++) {
    if (bit(mask, oldIndex)) next |= (1 << transformIndex(oldIndex, variant))
  }
  return next
}

function describeClue(clue: Clue, suspects: Suspect[]): string {
  switch (clue.kind) {
    case 'rowCount':
      return `${rowLabel(clue.row)}恰有${cnNum(clue.involved)}名涉案者。`
    case 'columnCount':
      return `${colLabel(clue.col)}恰有${cnNum(clue.involved)}名涉案者。`
    case 'cornerCount':
      return `四角恰有${cnNum(clue.involved)}名涉案者。`
    case 'neighborCount':
      return `${suspects[clue.target]?.name ?? '此人'}的八码邻里，恰有${cnNum(clue.involved)}名涉案者。`
    case 'sameStatus':
      return `${suspects[clue.targetA]?.name ?? '甲'}和${suspects[clue.targetB]?.name ?? '乙'}身份${clue.same ? '相同——同清白或同涉案' : '不同——一清白一涉案'}。`
    case 'neighborCompare':
      return `${suspects[clue.targetA]?.name ?? '甲'}周围的涉案者比${suspects[clue.targetB]?.name ?? '乙'}周围的多。`
    case 'diagCount':
      return `${clue.diag === 'main' ? '左上到右下' : '右上到左下'}对角线恰有${cnNum(clue.involved)}名涉案者。`
    case 'parity':
      return `${rowLabel(clue.row)}涉案者人数为${clue.odd ? '奇数' : '偶数'}。`
    case 'rowCompare':
      return `${rowLabel(clue.rowA)}的涉案者比${rowLabel(clue.rowB)}多。`
    case 'totalCount':
      return `全场恰有${cnNum(clue.involved)}名涉案者。`
    case 'block2x2': {
      const row = Math.floor(clue.topLeft / 4)
      const col = clue.topLeft % 4
      return `以${rowLabel(row)}${colLabel(col)}为左上角的2x2区域，恰有${cnNum(clue.involved)}名涉案者。`
    }
    case 'colCompare':
      return `${colLabel(clue.colA)}的涉案者比${colLabel(clue.colB)}多。`
  }
}

function remapClue(clue: Clue, oldToNew: number[], suspects: Suspect[], variant: LayoutVariant): Clue {
  const source = clue.source === 'dossier' ? clue.source : oldToNew[clue.source]
  let next: Clue
  switch (clue.kind) {
    case 'neighborCount':
      next = { ...clue, source, target: oldToNew[clue.target] }
      break
    case 'sameStatus':
      next = { ...clue, source, targetA: oldToNew[clue.targetA], targetB: oldToNew[clue.targetB] }
      break
    case 'neighborCompare':
      next = { ...clue, source, targetA: oldToNew[clue.targetA], targetB: oldToNew[clue.targetB] }
      break
    case 'columnCount':
      next = { ...clue, source, col: variant === 'mirror-h' ? (3 - clue.col) : clue.col }
      break
    case 'diagCount':
      next = { ...clue, source, diag: variant === 'base' ? clue.diag : (clue.diag === 'main' ? 'anti' : 'main') }
      break
    case 'parity':
      next = { ...clue, source, row: variant === 'mirror-v' ? (4 - clue.row) : clue.row }
      break
    case 'rowCompare':
      next = {
        ...clue,
        source,
        rowA: variant === 'mirror-v' ? (4 - clue.rowA) : clue.rowA,
        rowB: variant === 'mirror-v' ? (4 - clue.rowB) : clue.rowB,
      }
      break
    case 'colCompare':
      next = {
        ...clue,
        source,
        colA: variant === 'mirror-h' ? (3 - clue.colA) : clue.colA,
        colB: variant === 'mirror-h' ? (3 - clue.colB) : clue.colB,
      }
      break
    case 'block2x2': {
      const row = Math.floor(clue.topLeft / 4)
      const col = clue.topLeft % 4
      const nextRow = variant === 'mirror-v' ? (3 - row) : row
      const nextCol = variant === 'mirror-h' ? (2 - col) : col
      next = { ...clue, source, topLeft: nextRow * 4 + nextCol }
      break
    }
    default:
      next = { ...clue, source }
      break
  }
  return { ...next, text: describeClue(next, suspects) }
}

export function transformPuzzleLayout(puzzle: PuzzleData, variant: LayoutVariant): PuzzleData {
  if (variant === 'base') return puzzle

  const oldToNew = Array.from({ length: puzzle.suspects.length }, (_, oldIndex) => transformIndex(oldIndex, variant))
  const suspects = puzzle.suspects.map((_, newIndex) => ({
    ...puzzle.suspects[transformIndex(newIndex, variant)],
    seat: seatLabel(newIndex),
  }))
  const witnessClues = puzzle.witnessClues.map((_, newIndex) =>
    remapClue(puzzle.witnessClues[transformIndex(newIndex, variant)], oldToNew, suspects, variant),
  )
  const publicClues = puzzle.publicClues.map((clue) => remapClue(clue, oldToNew, suspects, variant))
  const baseAssignments = puzzle.baseAssignments.map((mask) => remapMask(mask, variant))

  return {
    ...puzzle,
    suspects,
    witnessClues,
    publicClues,
    baseAssignments,
  }
}

// Original puzzle
export const PUZZLE_BIANJING: PuzzleData = {
  key: 'bianjing',
  title: '汴京奇案',
  chapter: '兰亭夜宴',
  premise: '上元灯会后的夜宴突发失窃，二十名来客各执一词。公堂只许按证据断人，不许凭直觉押宝。',
  suspects: [
    { id: 0, name: '苏砚秋', title: '修书人', seat: `${ROW_LABELS[0]} ${COL_LABELS[0]}`, status: 'involved', clueId: 'witness-0' },
    { id: 1, name: '白芷', title: '药铺女医', seat: `${ROW_LABELS[0]} ${COL_LABELS[1]}`, status: 'clear', clueId: 'witness-1' },
    { id: 2, name: '程子安', title: '漕运账房', seat: `${ROW_LABELS[0]} ${COL_LABELS[2]}`, status: 'clear', clueId: 'witness-2' },
    { id: 3, name: '杜衡', title: '香料商', seat: `${ROW_LABELS[0]} ${COL_LABELS[3]}`, status: 'involved', clueId: 'witness-3' },
    { id: 4, name: '顾听雨', title: '琴师', seat: `${ROW_LABELS[1]} ${COL_LABELS[0]}`, status: 'involved', clueId: 'witness-4' },
    { id: 5, name: '韩月白', title: '少镖头', seat: `${ROW_LABELS[1]} ${COL_LABELS[1]}`, status: 'clear', clueId: 'witness-5' },
    { id: 6, name: '江离', title: '画师', seat: `${ROW_LABELS[1]} ${COL_LABELS[2]}`, status: 'clear', clueId: 'witness-6' },
    { id: 7, name: '柳如弦', title: '说书人', seat: `${ROW_LABELS[1]} ${COL_LABELS[3]}`, status: 'clear', clueId: 'witness-7' },
    { id: 8, name: '莫惊春', title: '钦天监学生', seat: `${ROW_LABELS[2]} ${COL_LABELS[0]}`, status: 'clear', clueId: 'witness-8' },
    { id: 9, name: '宁照影', title: '绣坊掌柜', seat: `${ROW_LABELS[2]} ${COL_LABELS[1]}`, status: 'clear', clueId: 'witness-9' },
    { id: 10, name: '裴观棋', title: '棋待诏', seat: `${ROW_LABELS[2]} ${COL_LABELS[2]}`, status: 'involved', clueId: 'witness-10' },
    { id: 11, name: '秦拂衣', title: '游方郎中', seat: `${ROW_LABELS[2]} ${COL_LABELS[3]}`, status: 'involved', clueId: 'witness-11' },
    { id: 12, name: '沈墨', title: '典史书吏', seat: `${ROW_LABELS[3]} ${COL_LABELS[0]}`, status: 'involved', clueId: 'witness-12' },
    { id: 13, name: '唐知夏', title: '船行掌柜', seat: `${ROW_LABELS[3]} ${COL_LABELS[1]}`, status: 'clear', clueId: 'witness-13' },
    { id: 14, name: '温长卿', title: '私塾先生', seat: `${ROW_LABELS[3]} ${COL_LABELS[2]}`, status: 'clear', clueId: 'witness-14' },
    { id: 15, name: '谢流云', title: '梨园鼓师', seat: `${ROW_LABELS[3]} ${COL_LABELS[3]}`, status: 'clear', clueId: 'witness-15' },
    { id: 16, name: '叶青岚', title: '花朝使女', seat: `${ROW_LABELS[4]} ${COL_LABELS[0]}`, status: 'involved', clueId: 'witness-16' },
    { id: 17, name: '岳怀瑾', title: '古玩商', seat: `${ROW_LABELS[4]} ${COL_LABELS[1]}`, status: 'clear', clueId: 'witness-17' },
    { id: 18, name: '赵听澜', title: '驿馆主簿', seat: `${ROW_LABELS[4]} ${COL_LABELS[2]}`, status: 'involved', clueId: 'witness-18' },
    { id: 19, name: '周见山', title: '铸剑匠', seat: `${ROW_LABELS[4]} ${COL_LABELS[3]}`, status: 'involved', clueId: 'witness-19' },
  ],
  publicClues: [
    { id: 'dossier-yi-column', source: 'dossier', kind: 'columnCount', col: 1, involved: 0, text: '第2列无人涉案。' },
    { id: 'dossier-corners', source: 'dossier', kind: 'cornerCount', involved: 4, text: '四角皆为涉案者。' },
    { id: 'dossier-duheng', source: 'dossier', kind: 'neighborCount', target: 3, involved: 0, text: '杜衡的八码邻里，无人涉案。' },
  ],
  witnessClues: [
    { id: 'witness-0', source: 0, kind: 'neighborCount', target: 6, involved: 3, text: '江离的八码邻里，正好有三名涉案者。' },
    { id: 'witness-1', source: 1, kind: 'neighborCount', target: 8, involved: 2, text: '莫惊春的八码邻里，正好有两名涉案者。' },
    { id: 'witness-2', source: 2, kind: 'rowCount', row: 3, involved: 1, text: '第4行恰有一名涉案者。' },
    { id: 'witness-3', source: 3, kind: 'rowCount', row: 2, involved: 2, text: '第3行恰有两名涉案者。' },
    { id: 'witness-4', source: 4, kind: 'rowCount', row: 4, involved: 3, text: '第5行恰有三名涉案者。' },
    { id: 'witness-5', source: 5, kind: 'rowCount', row: 0, involved: 2, text: '第1行恰有两名涉案者。' },
    { id: 'witness-6', source: 6, kind: 'rowCount', row: 1, involved: 1, text: '第2行恰有一名涉案者。' },
    { id: 'witness-7', source: 7, kind: 'columnCount', col: 0, involved: 4, text: '第1列恰有四名涉案者。' },
    { id: 'witness-8', source: 8, kind: 'columnCount', col: 2, involved: 2, text: '第3列恰有两名涉案者。' },
    { id: 'witness-9', source: 9, kind: 'columnCount', col: 3, involved: 3, text: '第4列恰有三名涉案者。' },
    { id: 'witness-10', source: 10, kind: 'neighborCount', target: 0, involved: 1, text: '苏砚秋的八码邻里，仅有一名涉案者。' },
    { id: 'witness-11', source: 11, kind: 'neighborCount', target: 1, involved: 2, text: '白芷的八码邻里，恰有两名涉案者。' },
    { id: 'witness-12', source: 12, kind: 'neighborCount', target: 2, involved: 1, text: '程子安的八码邻里，仅有一名涉案者。' },
    { id: 'witness-13', source: 13, kind: 'neighborCount', target: 4, involved: 1, text: '顾听雨的八码邻里，仅有一名涉案者。' },
    { id: 'witness-14', source: 14, kind: 'neighborCount', target: 5, involved: 3, text: '韩月白的八码邻里，恰有三名涉案者。' },
    { id: 'witness-15', source: 15, kind: 'neighborCount', target: 12, involved: 1, text: '沈墨的八码邻里，仅有一名涉案者。' },
    { id: 'witness-16', source: 16, kind: 'neighborCount', target: 14, involved: 4, text: '温长卿的八码邻里，恰有四名涉案者。' },
    { id: 'witness-17', source: 17, kind: 'neighborCount', target: 15, involved: 4, text: '谢流云的八码邻里，恰有四名涉案者。' },
    { id: 'witness-18', source: 18, kind: 'neighborCount', target: 17, involved: 3, text: '岳怀瑾的八码邻里，恰有三名涉案者。' },
    { id: 'witness-19', source: 19, kind: 'neighborCount', target: 18, involved: 1, text: '赵听澜的八码邻里，仅有一名涉案者。' },
  ],
  baseAssignments: [
    589833, 589849, 590089, 590105, 590857, 590873, 591113, 591129, 591881,
    591897, 592137, 592153, 592905, 592921, 593161, 593177, 593929, 593945,
    594185, 594201, 594953, 594969, 595209, 595225, 595977, 595993, 596233,
    596249, 597001, 597017, 597257, 597273, 606217, 606233, 606473, 606489,
    607241, 607257, 607497, 607513, 608265, 608281, 608521, 608537, 609289,
    609305, 609545, 609561, 610313, 610329, 610569, 610585, 611337, 611353,
    611593, 611609, 612361, 612377, 612617, 612633, 613385, 613401, 613641,
    613657, 622601, 622617, 622857, 622873, 623625, 623641, 623881, 623897,
    624649, 624665, 624905, 624921, 625673, 625689, 625929, 625945, 626697,
    626713, 626953, 626969, 627721, 627737, 627977, 627993, 628745, 628761,
    629001, 629017, 629769, 629785, 630025, 630041, 638985, 639001, 639241,
    639257, 640009, 640025, 640265, 640281, 641033, 641049, 641289, 641305,
    642057, 642073, 642313, 642329, 643081, 643097, 643337, 643353, 644105,
    644121, 644361, 644377, 645129, 645145, 645385, 645401, 646153, 646169,
    646409, 646425, 851977, 851993, 852233, 852249, 853001, 853017, 853257,
    853273, 854025, 854041, 854281, 854297, 855049, 855065, 855305, 855321,
    856073, 856089, 856329, 856345, 857097, 857113, 857353, 857369, 858121,
    858137, 858377, 858393, 859145, 859161, 859401, 859417, 868361, 868377,
    868617, 868633, 869385, 869401, 869641, 869657, 870409, 870425, 870665,
    870681, 871433, 871449, 871689, 871705, 872457, 872473, 872713, 872729,
    873481, 873497, 873737, 873753, 874505, 874521, 874761, 874777, 875529,
    875545, 875785, 875801, 884745, 884761, 885001, 885017, 885769, 885785,
    886025, 886041, 886793, 886809, 887049, 887065, 887817, 887833, 888073,
    888089, 888841, 888857, 889097, 889113, 889865, 889881, 890121, 890137,
    890889, 890905, 891145, 891161, 891913, 891929, 892169, 892185, 901129,
    901145, 901385, 901401, 902153, 902169, 902409, 902425, 903177, 903193,
    903433, 903449, 904201, 904217, 904457, 904473, 905225, 905241, 905481,
    905497, 906249, 906265, 906505, 906521, 907273, 907289, 907529, 907545,
    908297, 908313, 908553, 908569,
  ],
}
