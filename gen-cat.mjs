/**
 * Cat color-block puzzle generator.
 * 5x4 grid of cats, each is 🟧 orange or ⬛ black.
 * Clues are about spatial color patterns: blocks, rows, cols, diags, neighbors, totals.
 */

const ROWS = 5, COLS = 4, N = 20

const bit = (mask, i) => (mask >> i) & 1
const countIn = (mask, indices) => indices.reduce((s, i) => s + bit(mask, i), 0)
const popcount = (x) => { let c = 0; for (let i = 0; i < N; i++) c += (x >> i) & 1; return c; }

const CORNER_IDS = [0, 3, 16, 19]
const MAIN_DIAG = [0, 5, 10, 15]
const ANTI_DIAG = [3, 6, 9, 12]

const NEIGHBORS = Array.from({ length: N }, (_, i) => {
  const r = Math.floor(i / COLS), c = i % COLS, arr = []
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue
      const nr = r + dr, nc = c + dc
      if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS) arr.push(nr * COLS + nc)
    }
  return arr
})

const rowIndices = r => [r*4, r*4+1, r*4+2, r*4+3]
const colIndices = c => [c, c+4, c+8, c+12, c+16]
const block2x2Indices = tl => {
  const r = Math.floor(tl / 4), c = tl % 4
  return (r < 4 && c < 3) ? [tl, tl+1, tl+4, tl+5] : []
}

const BLOCK_TOPLEFTS = []
for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) BLOCK_TOPLEFTS.push(r * 4 + c)

function evaluateClue(mask, clue) {
  switch (clue.kind) {
    case 'rowCount': return countIn(mask, rowIndices(clue.row)) === clue.involved
    case 'columnCount': return countIn(mask, colIndices(clue.col)) === clue.involved
    case 'cornerCount': return countIn(mask, CORNER_IDS) === clue.involved
    case 'neighborCount': return countIn(mask, NEIGHBORS[clue.target]) === clue.involved
    case 'sameStatus': return (bit(mask, clue.targetA) === bit(mask, clue.targetB)) === clue.same
    case 'neighborCompare':
      return countIn(mask, NEIGHBORS[clue.targetA]) > countIn(mask, NEIGHBORS[clue.targetB])
    case 'diagCount':
      return countIn(mask, clue.diag === 'main' ? MAIN_DIAG : ANTI_DIAG) === clue.involved
    case 'parity': {
      const cnt = countIn(mask, rowIndices(clue.row))
      return (cnt % 2 === 1) === clue.odd
    }
    case 'rowCompare': {
      const sA = clue.rowA * 4, sB = clue.rowB * 4
      return countIn(mask, [sA,sA+1,sA+2,sA+3]) > countIn(mask, [sB,sB+1,sB+2,sB+3])
    }
    case 'totalCount': return popcount(mask) === clue.involved
    case 'block2x2': return countIn(mask, block2x2Indices(clue.topLeft)) === clue.involved
    case 'colCompare': {
      const cA = clue.colA, cB = clue.colB
      return countIn(mask, colIndices(cA)) > countIn(mask, colIndices(cB))
    }
  }
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

function deriveForcedBits(masks) {
  if (!masks.length) return new Array(N).fill(null)
  return Array.from({ length: N }, (_, i) => {
    const first = bit(masks[0], i)
    for (let j = 1; j < masks.length; j++) if (bit(masks[j], i) !== first) return null
    return first === 1 ? 'involved' : 'clear'
  })
}

const CAT_NAMES = [
  { name: '布丁', title: '布偶猫' }, { name: '团子', title: '英短' },
  { name: '麻薯', title: '美短' },   { name: '年糕', title: '暹罗猫' },
  { name: '豆花', title: '加菲猫' }, { name: '芝麻', title: '缅因猫' },
  { name: '丸子', title: '折耳猫' }, { name: '糯米', title: '波斯猫' },
  { name: '花卷', title: '中华田园' }, { name: '汤圆', title: '奶牛猫' },
  { name: '饭团', title: '三花猫' }, { name: '糖糖', title: '虎斑猫' },
  { name: '小鱼', title: '蓝猫' },   { name: '包子', title: '白猫' },
  { name: '奶酪', title: '玳瑁猫' }, { name: '栗子', title: '金渐层' },
  { name: '麻团', title: '狸花猫' }, { name: '元宵', title: '橘猫' },
  { name: '柚子', title: '田园猫' }, { name: '饼干', title: '银渐层' },
]

const ROW_LABELS = ['第1行','第2行','第3行','第4行','第5行']
const COL_LABELS = ['第1列','第2列','第3列','第4列']
const CN_NUM = ['零','一','二','三','四','五','六','七','八','九','十']

function blockLabel(tl) {
  const r = Math.floor(tl / 4), c = tl % 4
  return `${ROW_LABELS[r]}${COL_LABELS[c]}起的2×2区域`
}

function clueToText(clue) {
  const nameOf = i => CAT_NAMES[i].name
  switch (clue.kind) {
    case 'rowCount': return `${ROW_LABELS[clue.row]}恰有${CN_NUM[clue.involved]}只橘猫。`
    case 'columnCount': return `${COL_LABELS[clue.col]}恰有${CN_NUM[clue.involved]}只橘猫。`
    case 'cornerCount': return `四角恰有${CN_NUM[clue.involved]}只橘猫。`
    case 'neighborCount': return `${nameOf(clue.target)}周围恰有${CN_NUM[clue.involved]}只橘猫。`
    case 'sameStatus':
      return clue.same
        ? `${nameOf(clue.targetA)}和${nameOf(clue.targetB)}毛色相同。`
        : `${nameOf(clue.targetA)}和${nameOf(clue.targetB)}毛色不同。`
    case 'neighborCompare':
      return `${nameOf(clue.targetA)}周围的橘猫比${nameOf(clue.targetB)}周围的多。`
    case 'diagCount':
      return clue.diag === 'main'
        ? `↘对角线上恰有${CN_NUM[clue.involved]}只橘猫。`
        : `↙对角线上恰有${CN_NUM[clue.involved]}只橘猫。`
    case 'parity':
      return `${ROW_LABELS[clue.row]}的橘猫数量为${clue.odd ? '奇数' : '偶数'}。`
    case 'rowCompare':
      return `${ROW_LABELS[clue.rowA]}橘猫比${ROW_LABELS[clue.rowB]}多。`
    case 'totalCount':
      return `全场恰有${CN_NUM[clue.involved]}只橘猫。`
    case 'block2x2':
      return `${blockLabel(clue.topLeft)}内恰有${CN_NUM[clue.involved]}只橘猫。`
    case 'colCompare':
      return `${COL_LABELS[clue.colA]}橘猫比${COL_LABELS[clue.colB]}多。`
  }
}

function generateAllClues(sol) {
  const clues = []
  // row/col counts
  for (let r = 0; r < ROWS; r++) clues.push({ kind: 'rowCount', row: r, involved: countIn(sol, rowIndices(r)) })
  for (let c = 0; c < COLS; c++) clues.push({ kind: 'columnCount', col: c, involved: countIn(sol, colIndices(c)) })
  // corners
  clues.push({ kind: 'cornerCount', involved: countIn(sol, CORNER_IDS) })
  // neighbors
  for (let t = 0; t < N; t++) clues.push({ kind: 'neighborCount', target: t, involved: countIn(sol, NEIGHBORS[t]) })
  // sameStatus for nearby pairs (within 2 manhattan distance) + some random far pairs
  for (let a = 0; a < N; a++)
    for (let b = a + 1; b < N; b++) {
      const rA = Math.floor(a/4), cA = a%4, rB = Math.floor(b/4), cB = b%4
      const dist = Math.abs(rA-rB) + Math.abs(cA-cB)
      if (dist > 3 && Math.random() > 0.3) continue
      const same = bit(sol, a) === bit(sol, b)
      clues.push({ kind: 'sameStatus', targetA: a, targetB: b, same })
    }
  // diag counts
  clues.push({ kind: 'diagCount', diag: 'main', involved: countIn(sol, MAIN_DIAG) })
  clues.push({ kind: 'diagCount', diag: 'anti', involved: countIn(sol, ANTI_DIAG) })
  // parity
  for (let r = 0; r < ROWS; r++) {
    const inv = countIn(sol, rowIndices(r))
    clues.push({ kind: 'parity', row: r, odd: inv % 2 === 1 })
  }
  // row/col compare
  for (let a = 0; a < ROWS; a++)
    for (let b = 0; b < ROWS; b++) {
      if (a === b) continue
      if (countIn(sol, rowIndices(a)) > countIn(sol, rowIndices(b)))
        clues.push({ kind: 'rowCompare', rowA: a, rowB: b })
    }
  for (let a = 0; a < COLS; a++)
    for (let b = 0; b < COLS; b++) {
      if (a === b) continue
      if (countIn(sol, colIndices(a)) > countIn(sol, colIndices(b)))
        clues.push({ kind: 'colCompare', colA: a, colB: b })
    }
  // total
  clues.push({ kind: 'totalCount', involved: popcount(sol) })
  // block 2x2
  for (const tl of BLOCK_TOPLEFTS) {
    const idx = block2x2Indices(tl)
    clues.push({ kind: 'block2x2', topLeft: tl, involved: countIn(sol, idx) })
  }
  // neighborCompare for interesting pairs
  for (let a = 0; a < N; a++)
    for (let b = a + 1; b < N; b++) {
      const cntA = countIn(sol, NEIGHBORS[a]), cntB = countIn(sol, NEIGHBORS[b])
      if (cntA > cntB && cntA - cntB <= 2) clues.push({ kind: 'neighborCompare', targetA: a, targetB: b })
      if (cntB > cntA && cntB - cntA <= 2) clues.push({ kind: 'neighborCompare', targetA: b, targetB: a })
    }

  return clues.filter(c => evaluateClue(sol, c))
}

function computeBase(pubClues) {
  const total = 1 << N
  const masks = []
  for (let m = 0; m < total; m++) {
    if (pubClues.every(c => evaluateClue(m, c))) masks.push(m)
  }
  return masks
}

function tryBuildPuzzle(sol) {
  const allClues = generateAllClues(sol)

  // Categorize clues for balanced selection
  const spatialClues = allClues.filter(c => ['block2x2','diagCount','cornerCount','totalCount'].includes(c.kind))
  const countClues = allClues.filter(c => ['rowCount','columnCount'].includes(c.kind))
  const relClues = allClues.filter(c => ['sameStatus','neighborCompare','colCompare','rowCompare','parity'].includes(c.kind))
  const nbrClues = allClues.filter(c => c.kind === 'neighborCount')

  for (let attempt = 0; attempt < 80; attempt++) {
    // Pick 4-6 public clues with good mix
    const pubCount = 4 + Math.floor(Math.random() * 3)
    const pub = []
    const usedKeys = new Set()
    const pick = (pool) => {
      const s = shuffle([...pool])
      for (const c of s) {
        const k = JSON.stringify(c)
        if (!usedKeys.has(k)) { usedKeys.add(k); pub.push(c); return true }
      }
      return false
    }
    // Ensure at least 1 spatial, 1 count, 1 relational
    pick(spatialClues); pick(countClues); pick(relClues)
    const rest = shuffle([...spatialClues, ...countClues, ...relClues, ...nbrClues])
    while (pub.length < pubCount) { if (!pick(rest)) break }

    const base = computeBase(pub)
    if (base.length < 10 || base.length > 1500) continue

    const initForced = deriveForcedBits(base)
    const initCount = initForced.filter(x => x !== null).length
    if (initCount < 1 || initCount > 3) continue

    // Greedily assign witness clues for chain
    const witAssign = new Array(N).fill(null)
    const resolved = new Array(N).fill(null)
    let masks = [...base]
    let forced = deriveForcedBits(masks)
    const queue = []
    for (let i = 0; i < N; i++) if (forced[i] !== null) queue.push(i)

    let totalRes = 0
    while (queue.length && totalRes < N) {
      const idx = queue.shift()
      if (resolved[idx] !== null) continue
      resolved[idx] = forced[idx]
      totalRes++

      // Find best witness clue for this position
      let bestClue = null, bestNew = 999, bestLen = Infinity
      for (const c of allClues) {
        const k = JSON.stringify(c)
        if (usedKeys.has(k)) continue
        const nm = masks.filter(m => evaluateClue(m, c))
        if (!nm.length) continue
        const nf = deriveForcedBits(nm)
        let newF = 0
        for (let i = 0; i < N; i++) if (resolved[i] === null && forced[i] === null && nf[i] !== null) newF++
        if (newF >= 1 && newF <= 3 && (newF < bestNew || (newF === bestNew && nm.length < bestLen))) {
          bestClue = c; bestNew = newF; bestLen = nm.length
        }
      }
      if (!bestClue) {
        // fallback: any filtering clue
        for (const c of shuffle([...allClues])) {
          const k = JSON.stringify(c)
          if (usedKeys.has(k)) continue
          const nm = masks.filter(m => evaluateClue(m, c))
          if (nm.length > 0 && nm.length < masks.length) { bestClue = c; break }
        }
      }
      if (!bestClue) {
        for (const c of allClues) {
          const k = JSON.stringify(c)
          if (!usedKeys.has(k) && evaluateClue(sol, c)) { bestClue = c; break }
        }
      }
      if (bestClue) {
        witAssign[idx] = bestClue
        usedKeys.add(JSON.stringify(bestClue))
        masks = masks.filter(m => evaluateClue(m, bestClue))
        forced = deriveForcedBits(masks)
        for (let i = 0; i < N; i++) {
          if (resolved[i] === null && forced[i] !== null && !queue.includes(i)) queue.push(i)
        }
      } else {
        witAssign[idx] = { kind: 'totalCount', involved: popcount(sol) }
      }
    }
    if (totalRes < N) continue

    // Fill missing
    for (let i = 0; i < N; i++) {
      if (!witAssign[i]) {
        for (const c of allClues) {
          const k = JSON.stringify(c)
          if (!usedKeys.has(k) && evaluateClue(sol, c)) {
            witAssign[i] = c; usedKeys.add(k); break
          }
        }
        if (!witAssign[i]) witAssign[i] = { kind: 'totalCount', involved: popcount(sol) }
      }
    }

    // Verify random-order solvability
    let ok = true
    for (let trial = 0; trial < 80; trial++) {
      const sr = new Array(N).fill(null)
      let sm = [...base], sf = deriveForcedBits(sm), prog = true
      while (prog) {
        prog = false
        const cands = []; for (let i = 0; i < N; i++) if (sr[i] === null && sf[i] !== null) cands.push(i)
        if (!cands.length) break
        shuffle(cands)
        sr[cands[0]] = sf[cands[0]]
        sm = sm.filter(m => evaluateClue(m, witAssign[cands[0]]))
        sf = deriveForcedBits(sm)
        prog = true
      }
      if (sr.some(s => s === null)) { ok = false; break }
    }
    if (!ok) continue

    // Measure chain depth
    let depth = 0, dm = [...base], df = deriveForcedBits(dm), dr = new Array(N).fill(null)
    while (true) {
      const batch = []; for (let i = 0; i < N; i++) if (dr[i] === null && df[i] !== null) batch.push(i)
      if (!batch.length) break
      depth++
      for (const idx of batch) { dr[idx] = df[idx]; dm = dm.filter(m => evaluateClue(m, witAssign[idx])) }
      df = deriveForcedBits(dm)
    }

    return { publicClues: pub, witnessAssignment: witAssign, baseAssignments: base, chainDepth: depth, initCount }
  }
  return null
}

function pickSolution(orangeCount) {
  while (true) {
    let mask = 0
    const indices = shuffle(Array.from({ length: N }, (_, i) => i))
    for (let i = 0; i < orangeCount; i++) mask |= (1 << indices[i])
    const rowCounts = Array.from({ length: ROWS }, (_, r) => countIn(mask, rowIndices(r)))
    if (rowCounts.some(c => c === 4) || rowCounts.some(c => c === 0)) continue
    return mask
  }
}

// =========== TWO CAT PUZZLES ===========
const PUZZLES = [
  {
    key: 'cat1',
    title: '猫猫拼图',
    chapter: '橘与黑的秘密',
    premise: '20只猫猫排成5×4方阵，每只不是橘猫就是黑猫。根据色块线索推理每只猫的毛色——不许瞎猜！',
  },
  {
    key: 'cat2',
    title: '猫猫马赛克',
    chapter: '毛色迷阵',
    premise: '又一群猫猫整齐坐好，橘黑交错暗藏规律。仔细观察区域线索，一步步还原完整的毛色图案。',
  },
]

async function main() {
  console.log('=== Cat Puzzle Generator ===\n')

  for (const theme of PUZZLES) {
    console.log(`--- ${theme.title} (${theme.key}) ---`)
    let best = null

    for (let round = 0; round < 300; round++) {
      const orangeCount = 8 + Math.floor(Math.random() * 4) // 8-11
      const sol = pickSolution(orangeCount)
      const result = tryBuildPuzzle(sol)
      if (!result) continue

      if (!best || result.chainDepth > best.chainDepth ||
          (result.chainDepth === best.chainDepth && result.initCount < best.initCount)) {
        best = { ...result, sol, orangeCount }
        console.log(`  Round ${round}: chain=${result.chainDepth}, init=${result.initCount}, base=${result.baseAssignments.length}`)
      }
      if (best.chainDepth >= 10) break
    }

    if (!best) { console.log('  FAILED'); continue }

    console.log(`  BEST: chain=${best.chainDepth}, init=${best.initCount}\n`)

    console.log(`=== ${theme.key} ===`)
    console.log(`SOL=${best.sol}`)
    console.log(`ORANGE=${best.orangeCount}`)

    for (let i = 0; i < N; i++) {
      const status = bit(best.sol, i) ? 'involved' : 'clear'
      const r = Math.floor(i / 4), c = i % 4
      console.log(`SUSPECT|${i}|${CAT_NAMES[i].name}|${CAT_NAMES[i].title}|${ROW_LABELS[r]} ${COL_LABELS[c]}|${status}|w-${i}`)
    }

    for (let pi = 0; pi < best.publicClues.length; pi++) {
      const c = best.publicClues[pi]
      const text = clueToText(c)
      console.log(`PUB|pub-${pi}|${JSON.stringify(c)}|${text}`)
    }

    for (let i = 0; i < N; i++) {
      const c = best.witnessAssignment[i]
      const text = clueToText(c)
      console.log(`WIT|w-${i}|${i}|${JSON.stringify(c)}|${text}`)
    }

    console.log(`BASE|${JSON.stringify(best.baseAssignments)}`)
    console.log('')
  }
}

main()
