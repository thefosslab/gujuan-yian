/**
 * Advanced puzzle generator with mixed clue types and long deduction chains.
 * Clue types: rowCount, columnCount, cornerCount, neighborCount,
 *             sameStatus, neighborCompare, diagCount, parity, rowCompare
 */

const ROWS = 5, COLS = 4, N = 20

const bit = (mask, i) => (mask >> i) & 1
const countIn = (mask, indices) => indices.reduce((s, i) => s + bit(mask, i), 0)
const popcount = (x) => { let c = 0; while (x) { c += x & 1; x >>= 1; } return c; }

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
    case 'rowCompare':
      return countIn(mask, rowIndices(clue.rowA)) > countIn(mask, rowIndices(clue.rowB))
  }
}

function generateAllCluesForSolution(sol) {
  const clues = []
  for (let r = 0; r < ROWS; r++) {
    const inv = countIn(sol, rowIndices(r))
    clues.push({ kind: 'rowCount', row: r, involved: inv })
  }
  for (let c = 0; c < COLS; c++) {
    const inv = countIn(sol, colIndices(c))
    clues.push({ kind: 'columnCount', col: c, involved: inv })
  }
  clues.push({ kind: 'cornerCount', involved: countIn(sol, CORNER_IDS) })
  for (let t = 0; t < N; t++) {
    clues.push({ kind: 'neighborCount', target: t, involved: countIn(sol, NEIGHBORS[t]) })
  }
  // sameStatus for all pairs
  for (let a = 0; a < N; a++)
    for (let b = a + 1; b < N; b++) {
      const same = bit(sol, a) === bit(sol, b)
      clues.push({ kind: 'sameStatus', targetA: a, targetB: b, same })
      clues.push({ kind: 'sameStatus', targetA: a, targetB: b, same: !same })
    }
  // neighborCompare for interesting pairs
  for (let a = 0; a < N; a++)
    for (let b = 0; b < N; b++) {
      if (a === b) continue
      const cntA = countIn(sol, NEIGHBORS[a]), cntB = countIn(sol, NEIGHBORS[b])
      if (cntA > cntB) clues.push({ kind: 'neighborCompare', targetA: a, targetB: b })
    }
  clues.push({ kind: 'diagCount', diag: 'main', involved: countIn(sol, MAIN_DIAG) })
  clues.push({ kind: 'diagCount', diag: 'anti', involved: countIn(sol, ANTI_DIAG) })
  for (let r = 0; r < ROWS; r++) {
    const inv = countIn(sol, rowIndices(r))
    clues.push({ kind: 'parity', row: r, odd: inv % 2 === 1 })
  }
  for (let a = 0; a < ROWS; a++)
    for (let b = 0; b < ROWS; b++) {
      if (a === b) continue
      if (countIn(sol, rowIndices(a)) > countIn(sol, rowIndices(b)))
        clues.push({ kind: 'rowCompare', rowA: a, rowB: b })
    }
  // filter: only keep clues that are true for the solution and also filter out trivially useless sameStatus=false for same pairs
  return clues.filter(c => evaluateClue(sol, c))
}

function filterMasks(masks, clue) {
  return masks.filter(m => evaluateClue(m, clue))
}

function deriveForcedBits(masks) {
  if (!masks.length) return new Array(N).fill(null)
  return Array.from({ length: N }, (_, i) => {
    const first = bit(masks[0], i)
    for (let j = 1; j < masks.length; j++) if (bit(masks[j], i) !== first) return null
    return first === 1 ? 'involved' : 'clear'
  })
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

function computeBaseAssignments(publicClues, totalBits = N) {
  const total = 1 << totalBits
  const masks = []
  for (let m = 0; m < total; m++) {
    if (publicClues.every(c => evaluateClue(m, c))) masks.push(m)
  }
  return masks
}

// Score a clue by how much it narrows the search space
function clueFilterPower(masks, clue) {
  let pass = 0
  for (const m of masks) if (evaluateClue(m, clue)) pass++
  return masks.length - pass // how many it eliminates
}

/**
 * Try to build a puzzle with a long deduction chain.
 * Strategy:
 * 1. Pick a solution mask with 8-10 involved (interesting ratio)
 * 2. Pick 2-3 weak public clues that only force 1-3 suspects
 * 3. Greedily assign witness clues to maximize chain length
 * 4. Verify full solvability
 */
function tryBuildPuzzle(sol, targetPublicForced = 3, maxAttempts = 50) {
  const allClues = generateAllCluesForSolution(sol)

  // Separate clue pools by type for diversity
  const basicPool = allClues.filter(c => ['rowCount','columnCount','cornerCount','neighborCount'].includes(c.kind))
  const advancedPool = allClues.filter(c => ['sameStatus','neighborCompare','diagCount','parity','rowCompare'].includes(c.kind))

  // Filter sameStatus to only interesting ones (not trivially deducible)
  const filteredAdvanced = advancedPool.filter(c => {
    if (c.kind === 'sameStatus') {
      const rA = Math.floor(c.targetA / 4), rB = Math.floor(c.targetB / 4)
      const cA = c.targetA % 4, cB = c.targetB % 4
      // Only keep pairs that aren't in the same row AND same column (at least 2 apart)
      return Math.abs(rA - rB) + Math.abs(cA - cB) >= 2
    }
    if (c.kind === 'neighborCompare') {
      // Only keep if the difference is small (1-2) to make it useful but not obvious
      const cntA = countIn(sol, NEIGHBORS[c.targetA])
      const cntB = countIn(sol, NEIGHBORS[c.targetB])
      return cntA - cntB <= 2
    }
    return true
  })

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    // Pick 3-5 public clues, preferring a mix of basic + advanced
    const pubCount = 3 + Math.floor(Math.random() * 3) // 3, 4, or 5
    const shuffledBasic = shuffle([...basicPool])
    const shuffledAdvanced = shuffle([...filteredAdvanced])

    const publicClues = []
    // At least 2 basic and 1 advanced in public
    if (shuffledBasic.length) publicClues.push(shuffledBasic.pop())
    if (shuffledBasic.length) publicClues.push(shuffledBasic.pop())
    if (shuffledAdvanced.length) publicClues.push(shuffledAdvanced.pop())
    const remaining = shuffle([...shuffledBasic, ...shuffledAdvanced])
    while (publicClues.length < pubCount && remaining.length) {
      publicClues.push(remaining.pop())
    }

    // Compute base assignments — keep small enough for fast play & small bundle
    const base = computeBaseAssignments(publicClues)
    if (base.length < 10 || base.length > 2000) continue

    const initialForced = deriveForcedBits(base)
    const initialForcedCount = initialForced.filter(x => x !== null).length
    if (initialForcedCount < 1 || initialForcedCount > targetPublicForced) continue

    // Now greedily assign witness clues
    // We want to build a chain: initially only a few are forced,
    // resolving them reveals witness clues that force more.

    const usedClueKeys = new Set(publicClues.map(c => JSON.stringify(c)))
    const witnessPool = shuffle([...allClues, ...filteredAdvanced]).filter(c => !usedClueKeys.has(JSON.stringify(c)))

    // Remove duplicates
    const uniqueWitness = []
    const seenKeys = new Set()
    for (const c of witnessPool) {
      const key = JSON.stringify(c)
      if (!seenKeys.has(key)) {
        seenKeys.add(key)
        uniqueWitness.push(c)
      }
    }

    // Assign witness clues to suspects greedily
    // Simulate the deduction process
    const witnessAssignment = new Array(N).fill(null) // witnessAssignment[i] = clue for suspect i
    const resolved = new Array(N).fill(null)
    let currentMasks = [...base]
    let forced = deriveForcedBits(currentMasks)

    // Initially resolve the forced suspects (but don't assign witness clues yet)
    const resolveQueue = []
    for (let i = 0; i < N; i++) {
      if (forced[i] !== null) resolveQueue.push(i)
    }

    let step = 0
    const maxSteps = 100
    let totalResolved = 0

    while (resolveQueue.length > 0 && step < maxSteps) {
      step++
      const idx = resolveQueue.shift()
      if (resolved[idx] !== null) continue
      resolved[idx] = forced[idx]
      totalResolved++

      // Assign the best witness clue to this suspect
      // Find a clue that, when added, forces the fewest NEW suspects (to extend chain)
      // But must force at least 1 new suspect eventually
      let bestClue = null
      let bestNewForced = -1
      let bestFilteredLen = Infinity

      for (const c of uniqueWitness) {
        if (usedClueKeys.has(JSON.stringify(c))) continue
        const newMasks = filterMasks(currentMasks, c)
        if (newMasks.length === 0) continue // contradicts current state
        const newForced = deriveForcedBits(newMasks)
        let newForcedCount = 0
        for (let i = 0; i < N; i++) {
          if (resolved[i] === null && forced[i] === null && newForced[i] !== null) newForcedCount++
        }
        // Prefer clues that force exactly 1-2 new suspects (extends chain)
        if (newForcedCount >= 1 && newForcedCount <= 3) {
          if (bestClue === null || newForcedCount < bestNewForced ||
              (newForcedCount === bestNewForced && newMasks.length < bestFilteredLen)) {
            bestClue = c
            bestNewForced = newForcedCount
            bestFilteredLen = newMasks.length
          }
        }
      }

      if (!bestClue) {
        // Fall back: pick any clue that at least filters
        for (const c of uniqueWitness) {
          if (usedClueKeys.has(JSON.stringify(c))) continue
          const newMasks = filterMasks(currentMasks, c)
          if (newMasks.length > 0 && newMasks.length < currentMasks.length) {
            bestClue = c
            break
          }
        }
      }

      if (!bestClue) {
        // Just pick a true clue
        for (const c of uniqueWitness) {
          if (usedClueKeys.has(JSON.stringify(c))) continue
          if (evaluateClue(sol, c)) { bestClue = c; break }
        }
      }

      if (bestClue) {
        witnessAssignment[idx] = bestClue
        usedClueKeys.add(JSON.stringify(bestClue))
        currentMasks = filterMasks(currentMasks, bestClue)
        forced = deriveForcedBits(currentMasks)

        for (let i = 0; i < N; i++) {
          if (resolved[i] === null && forced[i] !== null && !resolveQueue.includes(i)) {
            resolveQueue.push(i)
          }
        }
      } else {
        witnessAssignment[idx] = { kind: 'cornerCount', involved: countIn(sol, CORNER_IDS) }
      }
    }

    if (totalResolved < N) continue

    // Fill any suspects without witness clues
    for (let i = 0; i < N; i++) {
      if (!witnessAssignment[i]) {
        for (const c of uniqueWitness) {
          if (!usedClueKeys.has(JSON.stringify(c)) && evaluateClue(sol, c)) {
            witnessAssignment[i] = c
            usedClueKeys.add(JSON.stringify(c))
            break
          }
        }
        if (!witnessAssignment[i]) {
          witnessAssignment[i] = { kind: 'cornerCount', involved: countIn(sol, CORNER_IDS) }
        }
      }
    }

    // VERIFY: simulate from scratch with random resolution order (100 trials)
    let verified = true
    for (let trial = 0; trial < 100; trial++) {
      const simResolved = new Array(N).fill(null)
      let simMasks = [...base]
      let simForced = deriveForcedBits(simMasks)
      let progress = true

      while (progress) {
        progress = false
        const candidates = []
        for (let i = 0; i < N; i++) {
          if (simResolved[i] === null && simForced[i] !== null) candidates.push(i)
        }
        if (!candidates.length) break
        shuffle(candidates)
        const pick = candidates[0]
        simResolved[pick] = simForced[pick]
        simMasks = filterMasks(simMasks, witnessAssignment[pick])
        simForced = deriveForcedBits(simMasks)
        progress = true
      }

      if (simResolved.some(s => s === null)) { verified = false; break }
    }

    if (!verified) continue

    // Count chain depth (minimum steps to solve)
    const chainDepth = measureChainDepth(base, witnessAssignment)

    return { publicClues, witnessAssignment, baseAssignments: base, chainDepth, initialForcedCount }
  }
  return null
}

function measureChainDepth(base, witnessAssignment) {
  const resolved = new Array(N).fill(null)
  let masks = [...base]
  let forced = deriveForcedBits(masks)
  let depth = 0

  while (true) {
    const batch = []
    for (let i = 0; i < N; i++) {
      if (resolved[i] === null && forced[i] !== null) batch.push(i)
    }
    if (!batch.length) break
    depth++
    for (const idx of batch) {
      resolved[idx] = forced[idx]
      masks = filterMasks(masks, witnessAssignment[idx])
    }
    forced = deriveForcedBits(masks)
  }
  return depth
}

// =========== THEMES ===========
const THEMES = [
  {
    key: 'xiyou',
    title: '西游伏妖录',
    chapter: '天宫疑云',
    premise: '蟠桃盛会后灵丹失踪，天庭三界二十位仙魔各有嫌疑。取经路上真假难辨——须以铁证断案，不可妄言。',
    names: [
      { name: '孙悟空', title: '齐天大圣' }, { name: '猪八戒', title: '天蓬元帅' },
      { name: '沙悟净', title: '卷帘大将' }, { name: '唐三藏', title: '金蝉子' },
      { name: '白骨精', title: '尸魔' }, { name: '牛魔王', title: '平天大圣' },
      { name: '铁扇公主', title: '罗刹女' }, { name: '红孩儿', title: '圣婴大王' },
      { name: '观音', title: '南海菩萨' }, { name: '哪吒', title: '三坛海会' },
      { name: '二郎神', title: '显圣真君' }, { name: '太白金星', title: '启明使者' },
      { name: '蜘蛛精', title: '盘丝洞主' }, { name: '金翅大鹏', title: '妖王' },
      { name: '黑熊精', title: '守山大王' }, { name: '玉兔精', title: '月宫仙子' },
      { name: '黄风怪', title: '灵山鼠辈' }, { name: '银角大王', title: '莲花洞主' },
      { name: '金角大王', title: '压龙洞主' }, { name: '镇元子', title: '地仙之祖' },
    ],
  },
  {
    key: 'fengshen',
    title: '封神迷局',
    chapter: '朝歌暗潮',
    premise: '封神台上名册失序，二十位仙人将神互有攀诬。太公执榜却难辨谁在暗中勾连妖族——唯有证据方可落锤。',
    names: [
      { name: '姜子牙', title: '太公' }, { name: '哪吒', title: '莲花化身' },
      { name: '杨戬', title: '清源真君' }, { name: '雷震子', title: '翼仙' },
      { name: '妲己', title: '九尾狐' }, { name: '纣王', title: '殷寿' },
      { name: '申公豹', title: '逆徒' }, { name: '闻仲', title: '太师' },
      { name: '黄飞虎', title: '武成王' }, { name: '土行孙', title: '地行术士' },
      { name: '邓婵玉', title: '女将' }, { name: '苏护', title: '冀州侯' },
      { name: '赵公明', title: '财神' }, { name: '云中子', title: '玉柱洞仙' },
      { name: '广成子', title: '桃源洞主' }, { name: '太乙真人', title: '乾元仙' },
      { name: '普贤', title: '白鹤洞主' }, { name: '文殊', title: '五龙山仙' },
      { name: '惧留孙', title: '飞龙仙' }, { name: '燃灯', title: '道人' },
    ],
  },
  {
    key: 'liaozhai',
    title: '聊斋异闻',
    chapter: '狐仙夜审',
    premise: '蒲先生笔下的妖鬼仙狐齐聚一堂，忽传有人在阴间篡改生死簿。二十位异类各有说辞——断案不凭阴阳眼，只看逻辑链。',
    names: [
      { name: '聂小倩', title: '鬼女' }, { name: '宁采臣', title: '书生' },
      { name: '燕赤霞', title: '剑侠' }, { name: '黑山老妖', title: '妖王' },
      { name: '婴宁', title: '狐女' }, { name: '席方平', title: '冤魂' },
      { name: '画皮鬼', title: '画皮' }, { name: '王六郎', title: '水鬼' },
      { name: '青凤', title: '狐仙' }, { name: '陆判', title: '冥判官' },
      { name: '花姑子', title: '獐精' }, { name: '辛十四娘', title: '狐侠' },
      { name: '翩翩', title: '仙姑' }, { name: '连城', title: '痴女' },
      { name: '白秋练', title: '鱼精' }, { name: '阿绣', title: '狐妹' },
      { name: '小翠', title: '狐女' }, { name: '义鼠', title: '灵鼠' },
      { name: '促织', title: '蟋蟀精' }, { name: '田七郎', title: '义士' },
    ],
  },
]

const ROW_LABELS = ['第1行','第2行','第3行','第4行','第5行']
const COL_LABELS = ['第1列','第2列','第3列','第4列']

function clueToText(clue, names) {
  const nameOf = i => names[i].name
  switch (clue.kind) {
    case 'rowCount': return `${ROW_LABELS[clue.row]}恰有${['零','一','二','三','四'][clue.involved]}名涉案者。`
    case 'columnCount': return `${COL_LABELS[clue.col]}恰有${['零','一','二','三','四','五'][clue.involved]}名涉案者。`
    case 'cornerCount': return `四角恰有${['零','一','二','三','四'][clue.involved]}名涉案者。`
    case 'neighborCount': return `${nameOf(clue.target)}的八码邻里，恰有${['零','一','二','三','四','五','六','七','八'][clue.involved]}名涉案者。`
    case 'sameStatus':
      return clue.same
        ? `${nameOf(clue.targetA)}和${nameOf(clue.targetB)}身份相同——同为清白或同为涉案。`
        : `${nameOf(clue.targetA)}和${nameOf(clue.targetB)}身份不同——一清白一涉案。`
    case 'neighborCompare':
      return `${nameOf(clue.targetA)}周围的涉案者比${nameOf(clue.targetB)}周围的多。`
    case 'diagCount':
      return clue.diag === 'main'
        ? `左上到右下对角线（四格）上恰有${['零','一','二','三','四'][clue.involved]}名涉案者。`
        : `右上到左下对角线（四格）上恰有${['零','一','二','三','四'][clue.involved]}名涉案者。`
    case 'parity':
      return `${ROW_LABELS[clue.row]}的涉案者人数为${clue.odd ? '奇数' : '偶数'}。`
    case 'rowCompare':
      return `${ROW_LABELS[clue.rowA]}的涉案者比${ROW_LABELS[clue.rowB]}多。`
  }
}

// =========== MAIN ===========
function pickSolution(involvedCount) {
  while (true) {
    let mask = 0
    const indices = shuffle(Array.from({ length: N }, (_, i) => i))
    for (let i = 0; i < involvedCount; i++) mask |= (1 << indices[i])
    // Ensure not all in one row/col
    const rowCounts = Array.from({ length: ROWS }, (_, r) => countIn(mask, rowIndices(r)))
    const colCounts = Array.from({ length: COLS }, (_, c) => countIn(mask, colIndices(c)))
    if (rowCounts.some(c => c === 4) || colCounts.some(c => c === 5)) continue
    if (rowCounts.filter(c => c === 0).length > 1) continue
    return mask
  }
}

async function main() {
  console.log('=== Advanced Puzzle Generator ===')
  console.log(`Generating ${THEMES.length} puzzles...\n`)

  for (const theme of THEMES) {
    console.log(`--- ${theme.title} (${theme.key}) ---`)
    let best = null

    for (let round = 0; round < 200; round++) {
      const involvedCount = 8 + Math.floor(Math.random() * 3) // 8-10
      const sol = pickSolution(involvedCount)
      const result = tryBuildPuzzle(sol, 3, 20)
      if (!result) continue

      if (!best || result.chainDepth > best.chainDepth ||
          (result.chainDepth === best.chainDepth && result.initialForcedCount < best.initialForcedCount)) {
        best = { ...result, sol, involvedCount }
        console.log(`  Round ${round}: chain=${result.chainDepth}, initialForced=${result.initialForcedCount}, base=${result.baseAssignments.length}`)
      }

      if (best.chainDepth >= 8) break // good enough
    }

    if (!best) {
      console.log('  FAILED to generate puzzle')
      continue
    }

    console.log(`  BEST: chain=${best.chainDepth}, initialForced=${best.initialForcedCount}`)

    // Count advanced clue types
    const allAssigned = [...best.publicClues, ...best.witnessAssignment.filter(Boolean)]
    const advCount = allAssigned.filter(c => ['sameStatus','neighborCompare','diagCount','parity','rowCompare'].includes(c.kind)).length
    console.log(`  Advanced clue types used: ${advCount}/${allAssigned.length}`)

    // Output puzzle data
    console.log(`\n=== ${theme.key} ===`)
    console.log(`SOL=${best.sol}`)
    console.log(`INVOLVED=${best.involvedCount}`)

    // Suspects
    for (let i = 0; i < N; i++) {
      const status = bit(best.sol, i) ? 'involved' : 'clear'
      const r = Math.floor(i / 4), c = i % 4
      console.log(`SUSPECT|${i}|${theme.names[i].name}|${theme.names[i].title}|${ROW_LABELS[r]} ${COL_LABELS[c]}|${status}|w-${i}`)
    }

    // Public clues
    for (let pi = 0; pi < best.publicClues.length; pi++) {
      const c = best.publicClues[pi]
      const text = clueToText(c, theme.names)
      console.log(`PUB|pub-${pi}|${JSON.stringify(c)}|${text}`)
    }

    // Witness clues
    for (let i = 0; i < N; i++) {
      const c = best.witnessAssignment[i]
      const text = clueToText(c, theme.names)
      console.log(`WIT|w-${i}|${i}|${JSON.stringify(c)}|${text}`)
    }

    // Base assignments
    console.log(`BASE|${JSON.stringify(best.baseAssignments)}`)
    console.log('')
  }
}

main()
