/**
 * Trace the deduction chain for PUZZLE_XIYOU step by step.
 */
const N = 20
const bit = (mask, i) => (mask >> i) & 1
const popcount = x => { let c = 0; for (let i = 0; i < N; i++) c += (x >> i) & 1; return c }

const NEIGHBORS = Array.from({ length: N }, (_, i) => {
  const r = Math.floor(i / 4), c = i % 4, arr = []
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if (!dr && !dc) continue
    const nr = r + dr, nc = c + dc
    if (nr >= 0 && nr < 5 && nc >= 0 && nc < 4) arr.push(nr * 4 + nc)
  }
  return arr
})
const CORNERS = [0, 3, 16, 19]
const MAIN_DIAG = [0, 5, 10, 15]
const ANTI_DIAG = [3, 6, 9, 12]

function evaluateClue(mask, clue) {
  const countIn = (cells) => cells.reduce((a, i) => a + bit(mask, i), 0)
  switch (clue.kind) {
    case 'rowCount': return countIn([clue.row*4, clue.row*4+1, clue.row*4+2, clue.row*4+3]) === clue.involved
    case 'columnCount': return countIn([clue.col, clue.col+4, clue.col+8, clue.col+12, clue.col+16]) === clue.involved
    case 'cornerCount': return countIn(CORNERS) === clue.involved
    case 'neighborCount': return countIn(NEIGHBORS[clue.target]) === clue.involved
    case 'sameStatus': {
      const a = bit(mask, clue.targetA), b = bit(mask, clue.targetB)
      return (a === b) === clue.same
    }
    case 'neighborCompare': return countIn(NEIGHBORS[clue.targetA]) > countIn(NEIGHBORS[clue.targetB])
    case 'diagCount': return countIn(clue.diag === 'main' ? MAIN_DIAG : ANTI_DIAG) === clue.involved
    case 'parity': {
      const cells = [clue.row*4, clue.row*4+1, clue.row*4+2, clue.row*4+3]
      const cnt = countIn(cells)
      return clue.odd ? (cnt % 2 === 1) : (cnt % 2 === 0)
    }
    case 'rowCompare': {
      const rA = [clue.rowA*4, clue.rowA*4+1, clue.rowA*4+2, clue.rowA*4+3]
      const rB = [clue.rowB*4, clue.rowB*4+1, clue.rowB*4+2, clue.rowB*4+3]
      return countIn(rA) > countIn(rB)
    }
    case 'colCompare': {
      const cA = [clue.colA, clue.colA+4, clue.colA+8, clue.colA+12, clue.colA+16]
      const cB = [clue.colB, clue.colB+4, clue.colB+8, clue.colB+12, clue.colB+16]
      return countIn(cA) > countIn(cB)
    }
  }
  return true
}

function deriveForced(masks) {
  if (!masks.length) return Array(N).fill(null)
  return Array.from({ length: N }, (_, i) => {
    const first = bit(masks[0], i)
    for (let j = 1; j < masks.length; j++) if (bit(masks[j], i) !== first) return null
    return first ? 'involved' : 'clear'
  })
}

// Import puzzle data
const suspects = [
  { name: '孙悟空', status: 'clear' },
  { name: '猪八戒', status: 'involved' },
  { name: '沙悟净', status: 'clear' },
  { name: '唐三藏', status: 'involved' },
  { name: '白骨精', status: 'clear' },
  { name: '牛魔王', status: 'clear' },
  { name: '铁扇公主', status: 'involved' },
  { name: '红孩儿', status: 'involved' },
  { name: '观音', status: 'clear' },
  { name: '哪吒', status: 'involved' },
  { name: '二郎神', status: 'clear' },
  { name: '太白金星', status: 'clear' },
  { name: '蜘蛛精', status: 'clear' },
  { name: '金翅大鹏', status: 'clear' },
  { name: '黑熊精', status: 'clear' },
  { name: '玉兔精', status: 'involved' },
  { name: '黄风怪', status: 'involved' },
  { name: '银角大王', status: 'clear' },
  { name: '金角大王', status: 'involved' },
  { name: '镇元子', status: 'clear' },
]

const publicClues = [
  { id: 'pub-0', kind: 'neighborCount', involved: 1, target: 9, text: '哪吒的八码邻里，恰有一名涉案者。' },
  { id: 'pub-1', kind: 'neighborCount', involved: 1, target: 18, text: '金角大王的八码邻里，恰有一名涉案者。' },
  { id: 'pub-2', kind: 'sameStatus', targetA: 1, targetB: 17, same: false, text: '猪八戒和银角大王身份不同——一清白一涉案。' },
  { id: 'pub-3', kind: 'neighborCompare', targetA: 13, targetB: 1, text: '金翅大鹏周围的涉案者比猪八戒周围的多。' },
  { id: 'pub-4', kind: 'neighborCompare', targetA: 11, targetB: 17, text: '太白金星周围的涉案者比银角大王周围的多。' },
]

const witnessClues = [
  { id: 'w-0', source: 0, kind: 'neighborCompare', targetA: 2, targetB: 16, text: '沙悟净周围的涉案者比黄风怪周围的多。' },
  { id: 'w-1', source: 1, kind: 'sameStatus', targetA: 9, targetB: 16, same: true, text: '哪吒和黄风怪身份相同——同为清白或同为涉案。' },
  { id: 'w-2', source: 2, kind: 'sameStatus', targetA: 4, targetB: 14, same: true, text: '白骨精和黑熊精身份相同——同为清白或同为涉案。' },
  { id: 'w-3', source: 3, kind: 'cornerCount', involved: 2, text: '四角恰有二名涉案者。' },
  { id: 'w-4', source: 4, kind: 'sameStatus', targetA: 7, targetB: 10, same: false, text: '红孩儿和二郎神身份不同——一清白一涉案。' },
  { id: 'w-5', source: 5, kind: 'sameStatus', targetA: 5, targetB: 8, same: true, text: '牛魔王和观音身份相同——同为清白或同为涉案。' },
  { id: 'w-6', source: 6, kind: 'sameStatus', targetA: 8, targetB: 11, same: true, text: '观音和太白金星身份相同——同为清白或同为涉案。' },
  { id: 'w-7', source: 7, kind: 'sameStatus', targetA: 5, targetB: 7, same: false, text: '牛魔王和红孩儿身份不同——一清白一涉案。' },
  { id: 'w-8', source: 8, kind: 'sameStatus', targetA: 9, targetB: 15, same: true, text: '哪吒和玉兔精身份相同——同为清白或同为涉案。' },
  { id: 'w-9', source: 9, kind: 'neighborCompare', targetA: 10, targetB: 5, text: '二郎神周围的涉案者比牛魔王周围的多。' },
  { id: 'w-10', source: 10, kind: 'neighborCount', involved: 3, target: 14, text: '黑熊精的八码邻里，恰有三名涉案者。' },
  { id: 'w-11', source: 11, kind: 'neighborCompare', targetA: 14, targetB: 8, text: '黑熊精周围的涉案者比观音周围的多。' },
  { id: 'w-12', source: 12, kind: 'neighborCompare', targetA: 10, targetB: 9, text: '二郎神周围的涉案者比哪吒周围的多。' },
  { id: 'w-13', source: 13, kind: 'neighborCompare', targetA: 10, targetB: 14, text: '二郎神周围的涉案者比黑熊精周围的多。' },
  { id: 'w-14', source: 14, kind: 'sameStatus', targetA: 3, targetB: 14, same: false, text: '唐三藏和黑熊精身份不同——一清白一涉案。' },
  { id: 'w-15', source: 15, kind: 'sameStatus', targetA: 16, targetB: 18, same: true, text: '黄风怪和金角大王身份相同——同为清白或同为涉案。' },
  { id: 'w-16', source: 16, kind: 'neighborCompare', targetA: 6, targetB: 15, text: '铁扇公主周围的涉案者比玉兔精周围的多。' },
  { id: 'w-17', source: 17, kind: 'sameStatus', targetA: 11, targetB: 16, same: false, text: '太白金星和黄风怪身份不同——一清白一涉案。' },
  { id: 'w-18', source: 18, kind: 'sameStatus', targetA: 10, targetB: 16, same: false, text: '二郎神和黄风怪身份不同——一清白一涉案。' },
  { id: 'w-19', source: 19, kind: 'neighborCompare', targetA: 13, targetB: 3, text: '金翅大鹏周围的涉案者比唐三藏周围的多。' },
]

const baseAssignments = [16514, 16522, 17026, 17027, 17030, 17034, 17035, 17038, 18562, 18570, 19074, 19075, 19078, 19082, 19083, 19086, 33026, 33034, 33154, 33162, 33538, 33539, 33542, 33546, 33547, 33550, 33666, 33667, 33670, 33674, 33675, 33678, 33794, 33802, 33922, 33930, 34306, 34307, 34310, 34314, 34315, 34318, 34434, 34435, 34438, 34442, 34443, 34446, 35074, 35082, 35202, 35210, 35586, 35587, 35590, 35594, 35595, 35598, 35714, 35715, 35718, 35722, 35723, 35726, 35842, 35850, 35970, 35978, 36354, 36355, 36358, 36362, 36363, 36366, 36482, 36483, 36486, 36490, 36491, 36494, 36994, 37002, 37506, 37507, 37510, 37514, 37515, 37518, 39042, 39050, 39554, 39555, 39558, 39562, 39563, 39566, 98690, 98691, 98694, 98698, 98699, 98702, 98882, 98890, 98962, 98970, 98978, 98986, 99010, 99018, 99202, 99203, 99206, 99207, 99210, 99211, 99214, 99215, 99330, 99331, 99334, 99338, 99339, 99342, 99458, 99459, 99462, 99466, 99467, 99470, 99842, 99843, 99846, 99847, 99850, 99851, 99854, 99855, 99970, 99971, 99974, 99975, 99978, 99979, 99982, 99983, 100738, 100739, 100742, 100746, 100747, 100750, 100930, 100938, 101010, 101018, 101026, 101034, 101058, 101066, 101250, 101251, 101254, 101255, 101258, 101259, 101262, 101263, 101378, 101379, 101382, 101386, 101387, 101390, 101506, 101507, 101510, 101514, 101515, 101518, 101890, 101891, 101894, 101895, 101898, 101899, 101902, 101903, 102018, 102019, 102022, 102023, 102026, 102027, 102030, 102031, 131456, 131457, 131460, 131464, 131465, 131468, 131648, 131656, 131728, 131736, 131744, 131752, 131776, 131784, 131968, 131969, 131972, 131973, 131976, 131977, 131980, 131981, 132096, 132097, 132100, 132104, 132105, 132108, 132224, 132225, 132228, 132232, 132233, 132236, 132608, 132609, 132612, 132613, 132616, 132617, 132620, 132621, 132736, 132737, 132740, 132741, 132744, 132745, 132748, 132749, 133504, 133505, 133508, 133512, 133513, 133516, 133696, 133704, 133776, 133784, 133792, 133800, 133824, 133832, 134016, 134017, 134020, 134021, 134024, 134025, 134028, 134029, 134144, 134145, 134148, 134152, 134153, 134156, 134272, 134273, 134276, 134280, 134281, 134284, 134656, 134657, 134660, 134661, 134664, 134665, 134668, 134669, 134784, 134785, 134788, 134789, 134792, 134793, 134796, 134797, 196800, 196808, 197312, 197313, 197316, 197320, 197321, 197324, 197760, 197761, 197764, 197765, 197768, 197769, 197772, 197773, 198272, 198273, 198276, 198277, 198280, 198281, 198284, 198285, 198848, 198856, 199360, 199361, 199364, 199368, 199369, 199372, 199808, 199809, 199812, 199813, 199816, 199817, 199820, 199821, 200320, 200321, 200324, 200325, 200328, 200329, 200332, 200333, 295298, 295299, 295302, 295306, 295307, 295310, 295490, 295498, 295570, 295578, 295586, 295594, 295618, 295626, 295810, 295811, 295814, 295815, 295818, 295819, 295822, 295823, 295938, 295939, 295942, 295946, 295947, 295950, 296066, 296067, 296070, 296074, 296075, 296078, 296450, 296451, 296454, 296455, 296458, 296459, 296462, 296463, 296578, 296579, 296582, 296583, 296586, 296587, 296590, 296591, 297346, 297347, 297350, 297354, 297355, 297358, 297538, 297546, 297618, 297626, 297634, 297642, 297666, 297674, 297858, 297859, 297862, 297863, 297866, 297867, 297870, 297871, 297986, 297987, 297990, 297994, 297995, 297998, 298114, 298115, 298118, 298122, 298123, 298126, 298498, 298499, 298502, 298503, 298506, 298507, 298510, 298511, 298626, 298627, 298630, 298631, 298634, 298635, 298638, 298639, 360642, 360650, 361154, 361155, 361158, 361162, 361163, 361166, 361602, 361603, 361606, 361607, 361610, 361611, 361614, 361615, 362114, 362115, 362118, 362119, 362122, 362123, 362126, 362127, 362690, 362698, 363202, 363203, 363206, 363210, 363211, 363214, 363650, 363651, 363654, 363655, 363658, 363659, 363662, 363663, 364162, 364163, 364166, 364167, 364170, 364171, 364174, 364175, 393408, 393416, 393920, 393921, 393924, 393928, 393929, 393932, 394368, 394369, 394372, 394373, 394376, 394377, 394380, 394381, 394880, 394881, 394884, 394885, 394888, 394889, 394892, 394893, 395456, 395464, 395968, 395969, 395972, 395976, 395977, 395980, 396416, 396417, 396420, 396421, 396424, 396425, 396428, 396429, 396928, 396929, 396932, 396933, 396936, 396937, 396940, 396941, 524674, 524682, 525186, 525187, 525190, 525194, 525195, 525198, 525314, 525322, 525442, 525450, 525826, 525827, 525830, 525834, 525835, 525838, 525954, 525955, 525958, 525962, 525963, 525966, 526722, 526730, 527234, 527235, 527238, 527242, 527243, 527246, 527362, 527370, 527490, 527498, 527874, 527875, 527878, 527882, 527883, 527886, 528002, 528003, 528006, 528010, 528011, 528014, 590530, 590538, 590978, 590979, 590982, 590986, 590987, 590990, 591490, 591491, 591494, 591495, 591498, 591499, 591502, 591503, 592578, 592586, 593026, 593027, 593030, 593034, 593035, 593038, 593538, 593539, 593542, 593543, 593546, 593547, 593550, 593551, 787138, 787146, 787586, 787587, 787590, 787594, 787595, 787598, 788098, 788099, 788102, 788103, 788106, 788107, 788110, 788111, 789186, 789194, 789634, 789635, 789638, 789642, 789643, 789646, 790146, 790147, 790150, 790151, 790154, 790155, 790158, 790159]

// Run deduction
let masks = [...baseAssignments]
let resolved = Array(N).fill(null)
let step = 0

console.log('========== 西游伏妖录 · 完整推理过程 ==========\n')
console.log('棋盘布局 (5×4):')
console.log('  第1列    第2列    第3列    第4列')
for (let r = 0; r < 5; r++) {
  const row = []
  for (let c = 0; c < 4; c++) {
    const i = r * 4 + c
    const s = suspects[i]
    row.push(`${s.name}(${s.status === 'involved' ? '涉' : '清'})`)
  }
  console.log(`第${r+1}行: ${row.join(' | ')}`)
}
console.log(`\n涉案者(8人): ${suspects.filter(s => s.status === 'involved').map(s => s.name).join('、')}`)
console.log(`\n公开线索 (${publicClues.length}条):`)
publicClues.forEach(c => console.log(`  ${c.id}: ${c.text}`))
console.log(`\n初始可能解: ${masks.length} 种\n`)
console.log('──────────────────────────────────')

let forced = deriveForced(masks)
while (true) {
  const batch = []
  for (let i = 0; i < N; i++) {
    if (resolved[i] === null && forced[i] !== null) batch.push(i)
  }
  if (!batch.length) break
  step++
  console.log(`\n【第 ${step} 步】可推出 ${batch.length} 人:`)
  for (const idx of batch) {
    const s = suspects[idx]
    resolved[idx] = forced[idx]
    const wit = witnessClues[idx]
    console.log(`  ✓ ${s.name} → ${forced[idx] === 'involved' ? '涉案' : '清白'}`)
    console.log(`    └ 解锁线索: ${wit.text}`)
    masks = masks.filter(m => evaluateClue(m, wit))
  }
  forced = deriveForced(masks)
  console.log(`  剩余可能解: ${masks.length} 种`)
}

const remaining = resolved.filter(r => r === null).length
if (remaining > 0) {
  console.log(`\n⚠️ 无法继续推理，剩余 ${remaining} 人未确定`)
} else {
  console.log(`\n✅ 全部 20 人已判定完毕！共 ${step} 步推理。`)
}
