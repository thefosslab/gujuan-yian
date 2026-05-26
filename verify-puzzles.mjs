/**
 * Verify each puzzle: count initial forced, chain depth, and solvability.
 */
const N = 20

const bit = (mask, i) => (mask >> i) & 1
const countIn = (mask, indices) => indices.reduce((s, i) => s + bit(mask, i), 0)

const CORNER_IDS = [0, 3, 16, 19]
const MAIN_DIAG = [0, 5, 10, 15]
const ANTI_DIAG = [3, 6, 9, 12]
const NEIGHBORS = Array.from({ length: N }, (_, i) => {
  const r = Math.floor(i / 4), c = i % 4, arr = []
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue
      const nr = r + dr, nc = c + dc
      if (nr >= 0 && nr < 5 && nc >= 0 && nc < 4) arr.push(nr * 4 + nc)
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
    case 'rowCompare': {
      const sA = clue.rowA * 4, sB = clue.rowB * 4
      return countIn(mask, [sA, sA+1, sA+2, sA+3]) > countIn(mask, [sB, sB+1, sB+2, sB+3])
    }
  }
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

function verifyPuzzle(puzzle) {
  const allClues = [...puzzle.publicClues, ...puzzle.witnessClues]
  const clueById = Object.fromEntries(allClues.map(c => [c.id, c]))
  const pubIds = puzzle.publicClues.map(c => c.id)

  // Check base assignments are consistent with public clues
  const base = puzzle.baseAssignments
  for (const m of base) {
    for (const c of puzzle.publicClues) {
      if (!evaluateClue(m, c)) {
        console.log(`  ERROR: base mask ${m} violates public clue ${c.id}`)
        return false
      }
    }
  }

  // Find initial forced
  const initialForced = deriveForcedBits(base)
  const initialForcedCount = initialForced.filter(x => x !== null).length
  console.log(`  Initial forced: ${initialForcedCount}/20`)

  // Simulate deduction (batch mode = chain depth)
  let masks = [...base]
  let forced = deriveForcedBits(masks)
  const resolved = new Array(N).fill(null)
  let depth = 0

  while (true) {
    const batch = []
    for (let i = 0; i < N; i++) {
      if (resolved[i] === null && forced[i] !== null) batch.push(i)
    }
    if (!batch.length) break
    depth++
    console.log(`  Step ${depth}: resolve ${batch.length} suspects (${batch.map(i => puzzle.suspects[i].name).join(', ')})`)
    for (const idx of batch) {
      resolved[idx] = forced[idx]
      const clue = clueById[puzzle.suspects[idx].clueId]
      if (clue) masks = masks.filter(m => evaluateClue(m, clue))
    }
    forced = deriveForcedBits(masks)
  }

  const totalResolved = resolved.filter(x => x !== null).length
  console.log(`  Resolved: ${totalResolved}/20, Chain depth: ${depth}`)

  if (totalResolved < 20) {
    console.log(`  FAIL: puzzle not fully solvable!`)
    return false
  }

  // Random order verification (50 trials)
  let randomOK = true
  for (let trial = 0; trial < 50; trial++) {
    const simR = new Array(N).fill(null)
    let simM = [...base]
    let simF = deriveForcedBits(simM)
    let progress = true
    while (progress) {
      progress = false
      const cands = []
      for (let i = 0; i < N; i++) if (simR[i] === null && simF[i] !== null) cands.push(i)
      if (!cands.length) break
      shuffle(cands)
      const pick = cands[0]
      simR[pick] = simF[pick]
      const clue = clueById[puzzle.suspects[pick].clueId]
      if (clue) simM = simM.filter(m => evaluateClue(m, clue))
      simF = deriveForcedBits(simM)
      progress = true
    }
    if (simR.some(s => s === null)) {
      randomOK = false
      break
    }
  }

  console.log(`  Random-order solvable: ${randomOK ? 'YES' : 'NO'}`)

  // Count advanced clue types
  const advTypes = new Set(['sameStatus', 'neighborCompare', 'diagCount', 'parity', 'rowCompare'])
  const advClues = allClues.filter(c => advTypes.has(c.kind))
  console.log(`  Advanced clues: ${advClues.length}/${allClues.length}`)

  return totalResolved === 20 && randomOK
}

async function main() {
  // Dynamically import puzzles from TS via simple parsing
  const { readFileSync } = await import('fs')

  const advSrc = readFileSync('src/advancedPuzzles.ts', 'utf8')

  // Simple extraction: find the puzzle objects
  const puzzleNames = ['PUZZLE_XIYOU', 'PUZZLE_FENGSHEN', 'PUZZLE_LIAOZHAI']

  for (const pName of puzzleNames) {
    // Extract the exported const
    const startIdx = advSrc.indexOf(`export const ${pName}`)
    if (startIdx === -1) { console.log(`${pName}: NOT FOUND`); continue }

    // Find the closing of the object by brace matching
    let braceCount = 0
    let started = false
    let endIdx = startIdx
    for (let i = startIdx; i < advSrc.length; i++) {
      if (advSrc[i] === '{') { braceCount++; started = true }
      if (advSrc[i] === '}') { braceCount-- }
      if (started && braceCount === 0) { endIdx = i + 1; break }
    }

    let objStr = advSrc.substring(startIdx, endIdx)
    // Remove export const PUZZLE_X: PuzzleData =
    objStr = objStr.replace(/^export const \w+:\s*PuzzleData\s*=\s*/, '')
    // Remove " as const" type assertions
    objStr = objStr.replace(/\bas const\b/g, '')
    // Convert to valid JSON-ish and eval
    objStr = objStr.replace(/'/g, '"')
    // Remove trailing commas
    objStr = objStr.replace(/,(\s*[}\]])/g, '$1')

    let puzzle
    try {
      puzzle = eval(`(${objStr})`)
    } catch (e) {
      console.log(`${pName}: PARSE ERROR - ${e.message}`)
      continue
    }

    console.log(`\n=== ${puzzle.title} (${puzzle.key}) ===`)
    console.log(`  Public clues: ${puzzle.publicClues.length}`)
    console.log(`  Witness clues: ${puzzle.witnessClues.length}`)
    console.log(`  Base assignments: ${puzzle.baseAssignments.length}`)

    verifyPuzzle(puzzle)
  }
}

main()
