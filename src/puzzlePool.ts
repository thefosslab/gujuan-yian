import { DAILY_POOL as BASE_DAILY_POOL, type DailyDifficulty, type DailyEntry } from './dailyPuzzles'
import { buildEngine, transformPuzzleLayout, type LayoutVariant, type PuzzleData, type Status } from './caseData'

const VARIANTS: Array<{ mode: LayoutVariant; label: string; offset: number; dense: boolean }> = [
  { mode: 'base', label: '', offset: 0, dense: false },
  { mode: 'mirror-h', label: '·镜像卷', offset: 20, dense: false },
  { mode: 'mirror-v', label: '·密卷', offset: 40, dense: true },
]

function bumpDifficulty(difficulty: DailyDifficulty): DailyDifficulty {
  return difficulty === 'easy' ? 'medium' : 'hard'
}

function isFullySolvable(puzzle: PuzzleData): boolean {
  const engine = buildEngine(puzzle)
  const resolved: Array<Status | null> = Array.from({ length: puzzle.suspects.length }, () => null)

  while (true) {
    const visible = engine.getVisibleClueIds(resolved)
    const assignments = engine.getConsistentAssignments(visible)
    const forced = engine.deriveForcedStatuses(assignments)
    const batch: number[] = []

    for (let i = 0; i < resolved.length; i++) {
      if (resolved[i] === null && forced[i] !== null) batch.push(i)
    }
    if (!batch.length) return resolved.every(Boolean)
    for (const idx of batch) resolved[idx] = forced[idx]
  }
}

function makeDenseVariant(puzzle: PuzzleData, targetPublicCount = 1): PuzzleData {
  let current = { ...puzzle, publicClues: [...puzzle.publicClues] }
  if (current.publicClues.length <= targetPublicCount) return current

  let changed = true
  while (current.publicClues.length > targetPublicCount && changed) {
    changed = false
    for (let i = 0; i < current.publicClues.length; i++) {
      const candidate = {
        ...current,
        publicClues: current.publicClues.filter((_, idx) => idx !== i),
      }
      if (isFullySolvable(candidate)) {
        current = candidate
        changed = true
        break
      }
    }
  }
  return current
}

function expandedKey(entry: DailyEntry, offset: number): string {
  const [theme, numText] = entry.key.split('_')
  const num = Number(numText)
  return `${theme}_${String(num + offset).padStart(2, '0')}`
}

function variantChapter(chapter: string, label: string): string {
  return label ? `${chapter}${label}` : chapter
}

export const EXPANDED_DAILY_POOL: DailyEntry[] = BASE_DAILY_POOL.flatMap((entry) =>
  VARIANTS.map(({ mode, label, offset, dense }) => {
    const key = expandedKey(entry, offset)
    const expandedLevelNum = Number(key.split('_')[1] ?? '1')
    const transformed = transformPuzzleLayout(entry.puzzle, mode)
    const denseTarget = dense && expandedLevelNum > 55 ? 0 : 1
    const puzzle = dense ? makeDenseVariant(transformed, denseTarget) : transformed
    return {
      key,
      theme: entry.theme,
      difficulty: dense ? bumpDifficulty(entry.difficulty) : entry.difficulty,
      puzzle: {
        ...puzzle,
        key,
        chapter: variantChapter(entry.puzzle.chapter, label),
      },
    }
  }),
)

export function getExpandedDailyEntry(dayIndex: number): DailyEntry {
  return EXPANDED_DAILY_POOL[dayIndex % EXPANDED_DAILY_POOL.length]
}
