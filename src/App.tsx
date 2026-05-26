import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import {
  STATUS_LABEL,
  buildEngine,
  getCriticalWitnesses,
  type Clue,
  type PuzzleData,
  type Status,
} from './caseData'
import { PUZZLE_SANGUO, PUZZLE_HONGLOU, PUZZLE_SHUIHU } from './puzzles'
import { PUZZLE_XIYOU, PUZZLE_FENGSHEN, PUZZLE_LIAOZHAI } from './advancedPuzzles'
import { getTodayIndex, type DailyDifficulty } from './dailyPuzzles'
import { EXPANDED_DAILY_POOL, getExpandedDailyEntry } from './puzzlePool'
import { pixelAvatar } from './pixelAvatar'
import { spriteStyle, isLightCard } from './spriteSheet'

/* ── 6本名著，按难度递增排列 ── */
const ALL_PUZZLES: PuzzleData[] = [
  PUZZLE_SHUIHU,    // ★    水浒传  行/列计数
  PUZZLE_SANGUO,    // ★★   三国演义 + 邻里计数
  PUZZLE_HONGLOU,   // ★★★  红楼梦  + 四角/关系
  PUZZLE_XIYOU,     // ★★★★ 西游记  + 高级推理
  PUZZLE_FENGSHEN,  // ★★★★★ 封神演义 全类型
  PUZZLE_LIAOZHAI,  // ★★★★★ 聊斋志异 全类型
]

const BOOK_META: Record<string, { stars: number; clueHint: string; color: string }> = {
  shuihu:   { stars: 1, clueHint: '行列计数',      color: '#a3875a' },
  sanguo:   { stars: 2, clueHint: '+ 邻里线索',    color: '#b06c4f' },
  honglou:  { stars: 3, clueHint: '+ 四角·关系',   color: '#9b748f' },
  xiyou:    { stars: 4, clueHint: '+ 奇偶·对角',   color: '#8096b8' },
  fengshen: { stars: 5, clueHint: '全线索类型',    color: '#78967e' },
  liaozhai: { stars: 5, clueHint: '全线索类型',    color: '#67939b' },
}

const BOOK_COVERS: Record<string, string> = {
  shuihu: '/covers/shuihu.webp',
  sanguo: '/covers/sanguo.webp',
  honglou: '/covers/honglou.webp',
  xiyou: '/covers/xiyou.webp',
  fengshen: '/covers/fengshen.webp',
  liaozhai: '/covers/liaozhai.webp',
}

const BOOK_AVATAR_SHEETS: Record<string, string> = {
  shuihu: '/avatar-sheets/shuihu.webp',
  sanguo: '/avatar-sheets/sanguo.webp',
  honglou: '/avatar-sheets/honglou.webp',
  xiyou: '/avatar-sheets/xiyou.webp',
  fengshen: '/avatar-sheets/fengshen.webp',
  liaozhai: '/avatar-sheets/liaozhai.webp',
}

function preloadImage(src: string) {
  if (typeof window === 'undefined') return
  const img = new Image()
  img.decoding = 'async'
  img.src = src
}

/* ── localStorage stats ── */
interface Stats { played: number; completed: string[] }
interface SolveRecord { key: string; seconds: number; difficulty: DailyDifficulty; updatedAt: number }

function loadStats(): Stats {
  try {
    const s = JSON.parse(localStorage.getItem('clue-stats') ?? '{}')
    return { played: s.played ?? 0, completed: s.completed ?? [] }
  } catch { return { played: 0, completed: [] } }
}

function recordWin(key: string) {
  const s = loadStats()
  if (s.completed.includes(key)) return s
  s.played++
  s.completed.push(key)
  localStorage.setItem('clue-stats', JSON.stringify(s))
  return s
}

/* ── Daily puzzle helpers ── */
function getDailyKey(dayIndex: number) {
  return `daily-${dayIndex}`
}

function loadDailyCompleted(): Set<string> {
  try {
    const arr = JSON.parse(localStorage.getItem('daily-completed') ?? '[]')
    return new Set(arr)
  } catch { return new Set() }
}

function recordDailyWin(dayIndex: number) {
  const s = loadDailyCompleted()
  s.add(getDailyKey(dayIndex))
  localStorage.setItem('daily-completed', JSON.stringify([...s]))
}

/* ── Level completion (per-book 60 levels) ── */
const LEVELS_PER_BOOK = 60
const HINT_LIMIT = 3
const ADVANCED_KINDS = new Set(['sameStatus', 'neighborCompare', 'diagCount', 'parity', 'rowCompare', 'totalCount', 'block2x2', 'colCompare'])
const DIFF_WEIGHT = { easy: 0, medium: 100, hard: 220 } as const
const PERCENTILE_PRIORS: Record<DailyDifficulty, number[]> = {
  easy:   [80, 105, 125, 145, 165, 185, 210, 240, 270, 310, 360, 430],
  medium: [110, 150, 190, 235, 280, 330, 390, 455, 530, 620, 730, 860],
  hard:   [160, 220, 290, 370, 460, 560, 680, 820, 980, 1160, 1380, 1640],
}

function loadLevelCompleted(): Set<string> {
  try {
    const arr = JSON.parse(localStorage.getItem('level-completed') ?? '[]')
    return new Set(arr)
  } catch { return new Set() }
}

function recordLevelWin(key: string) {
  const s = loadLevelCompleted()
  s.add(key)
  localStorage.setItem('level-completed', JSON.stringify([...s]))
}

function loadSolveRecords(): SolveRecord[] {
  try {
    const arr = JSON.parse(localStorage.getItem('solve-records') ?? '[]')
    return Array.isArray(arr) ? arr : []
  } catch { return [] }
}

function recordSolveRecord(key: string, seconds: number, difficulty: DailyDifficulty) {
  const records = loadSolveRecords()
  const existing = records.find((item) => item.key === key)
  if (existing) {
    existing.seconds = Math.min(existing.seconds, seconds)
    existing.difficulty = difficulty
    existing.updatedAt = Date.now()
  } else {
    records.push({ key, seconds, difficulty, updatedAt: Date.now() })
  }
  localStorage.setItem('solve-records', JSON.stringify(records))
}

function estimatePercentile(seconds: number, difficulty: DailyDifficulty, key: string) {
  const records = loadSolveRecords()
  const localSamples = records
    .filter((item) => item.key !== key && item.difficulty === difficulty)
    .map((item) => item.seconds)
  const samplePool = [...PERCENTILE_PRIORS[difficulty], ...localSamples]
  const slower = samplePool.filter((time) => time > seconds).length
  const equal = samplePool.filter((time) => time === seconds).length
  const percentile = Math.round(((slower + equal * 0.5) / samplePool.length) * 100)
  return {
    percentile: Math.max(9, Math.min(96, percentile)),
    basedOnLocal: localSamples.length >= 6,
  }
}

function getLevelsForTheme(theme: string): typeof EXPANDED_DAILY_POOL {
  return EXPANDED_DAILY_POOL
    .filter((e) => e.theme === theme)
    .map((entry) => {
      const levelNum = Number(entry.key.split('_')[1] ?? '1')
      const clues = [...entry.puzzle.publicClues, ...entry.puzzle.witnessClues]
      const advancedCount = clues.filter((c) => ADVANCED_KINDS.has(c.kind)).length
      const relationCount = clues.filter((c) => c.kind === 'sameStatus' || c.kind === 'neighborCompare' || c.kind === 'rowCompare').length
      const publicPenalty = Math.max(0, 4 - entry.puzzle.publicClues.length) * 12
      const chainPressure = getCriticalWitnesses(entry.puzzle).size
      const bandBase =
        levelNum > 50 ? 2400
        : levelNum > 40 ? 1600
        : levelNum > 20 ? 700
        : 0
      const endgameBoost =
        levelNum > 50
          ? advancedCount * 5 + relationCount * 8 + publicPenalty * 2 + chainPressure * 3
          : levelNum > 40
            ? advancedCount * 3 + relationCount * 5 + publicPenalty + chainPressure * 2
            : advancedCount * 2 + relationCount * 3 + publicPenalty + chainPressure
      const score =
        bandBase
        + DIFF_WEIGHT[entry.difficulty]
        + endgameBoost
      return { entry, score }
    })
    .sort((a, b) => a.score - b.score || a.entry.key.localeCompare(b.entry.key))
    .map(({ entry }) => entry)
    .slice(0, LEVELS_PER_BOOK)
}

// 三角标记：0=无 1=黄待定 2=绿清白 3=红涉案（点击循环）
const TAG_COLORS = ['transparent', '#f39c12', '#27ae60', '#c0392b']
const TAG_LABELS = ['', '待定', '清白', '涉案'] as const
const formatTime = (s: number) =>
  `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

let audioCtx: AudioContext | null = null

function getAudioContext() {
  if (typeof window === 'undefined') return null
  const Ctx = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctx) return null
  if (!audioCtx) audioCtx = new Ctx()
  return audioCtx
}

function playSequence(notes: Array<{ freq: number; duration: number; gain?: number; type?: OscillatorType }>) {
  const ctx = getAudioContext()
  if (!ctx) return
  const start = ctx.currentTime + 0.01

  notes.reduce((time, note) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = note.type ?? 'triangle'
    osc.frequency.setValueAtTime(note.freq, time)
    gain.gain.setValueAtTime(0.0001, time)
    gain.gain.exponentialRampToValueAtTime(note.gain ?? 0.04, time + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, time + note.duration)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(time)
    osc.stop(time + note.duration + 0.02)
    return time + note.duration + 0.015
  }, start)
}

const playCorrectSfx = () => playSequence([
  { freq: 523.25, duration: 0.08, gain: 0.03 },
  { freq: 659.25, duration: 0.11, gain: 0.04 },
])

const playRejectSfx = () => playSequence([
  { freq: 220, duration: 0.09, gain: 0.035, type: 'sawtooth' },
  { freq: 185, duration: 0.12, gain: 0.03, type: 'sawtooth' },
])

const playWinSfx = () => playSequence([
  { freq: 523.25, duration: 0.09, gain: 0.018, type: 'sine' },
  { freq: 659.25, duration: 0.11, gain: 0.02, type: 'triangle' },
  { freq: 783.99, duration: 0.18, gain: 0.018, type: 'sine' },
])

function LightbulbIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 3.25a6.75 6.75 0 0 0-4.26 11.98c.64.53 1.1 1.17 1.34 1.9l.1.31h5.64l.1-.31c.24-.73.7-1.37 1.34-1.9A6.75 6.75 0 0 0 12 3.25Z" />
      <path d="M9.25 19.25h5.5a.75.75 0 0 1 .07 1.5H9.18a.75.75 0 0 1 .07-1.5Z" />
      <path d="M10.25 21.5h3.5a.75.75 0 0 1 .07 1.5h-3.64a.75.75 0 0 1 .07-1.5Z" />
    </svg>
  )
}

const ROW_GROUPS = Array.from({ length: 5 }, (_, r) => [r * 4, r * 4 + 1, r * 4 + 2, r * 4 + 3])
const COL_GROUPS = Array.from({ length: 4 }, (_, c) => [c, c + 4, c + 8, c + 12, c + 16])
const ALL_GROUP = Array.from({ length: 20 }, (_, i) => i)
const CORNER_GROUP = [0, 3, 16, 19]
const MAIN_DIAG_GROUP = [0, 5, 10, 15]
const ANTI_DIAG_GROUP = [3, 6, 9, 12]
const NEIGHBOR_GROUPS = Array.from({ length: 20 }, (_, i) => {
  const row = Math.floor(i / 4)
  const col = i % 4
  const cells: number[] = []
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue
      const nr = row + dr
      const nc = col + dc
      if (nr >= 0 && nr < 5 && nc >= 0 && nc < 4) cells.push(nr * 4 + nc)
    }
  }
  return cells
})

type HintCandidate = { idx: number; reason: string }

function deriveDirectHintCandidates(
  puzzle: PuzzleData,
  visibleClues: Clue[],
  resolved: Array<Status | null>,
  forced: Array<Status | null>,
): HintCandidate[] {
  const hints = new Map<number, string>()
  const addCountHint = (indices: number[], involvedCount: number, label: string) => {
    const unknown = indices.filter((idx) => resolved[idx] === null)
    if (unknown.length !== 1) return
    const involvedKnown = indices.filter((idx) => resolved[idx] === 'involved').length
    const candidate = unknown[0]
    const remaining = involvedCount - involvedKnown
    const expected = involvedKnown === involvedCount
      ? 'clear'
      : involvedKnown + 1 === involvedCount
        ? 'involved'
        : null
    if (expected !== null && forced[candidate] === expected && !hints.has(candidate)) {
      const reason = expected === 'clear'
        ? `${label}${involvedCount}名涉案已满，${puzzle.suspects[candidate].name}可判${STATUS_LABEL[expected]}`
        : `${label}还差${remaining}名涉案，${puzzle.suspects[candidate].name}可判${STATUS_LABEL[expected]}`
      hints.set(candidate, reason)
    }
  }
  const addParityHint = (indices: number[], odd: boolean, label: string) => {
    const unknown = indices.filter((idx) => resolved[idx] === null)
    if (unknown.length !== 1) return
    const involvedKnown = indices.filter((idx) => resolved[idx] === 'involved').length
    const candidate = unknown[0]
    const expected = involvedKnown % 2 === (odd ? 1 : 0) ? 'clear' : 'involved'
    if (forced[candidate] === expected && !hints.has(candidate)) {
      hints.set(
        candidate,
        `${label}涉案人数需为${odd ? '奇数' : '偶数'}，${puzzle.suspects[candidate].name}可判${STATUS_LABEL[expected]}`,
      )
    }
  }

  for (const clue of visibleClues) {
    switch (clue.kind) {
      case 'rowCount':
        addCountHint(ROW_GROUPS[clue.row], clue.involved, `第${clue.row + 1}行`)
        break
      case 'columnCount':
        addCountHint(COL_GROUPS[clue.col], clue.involved, `第${clue.col + 1}列`)
        break
      case 'cornerCount':
        addCountHint(CORNER_GROUP, clue.involved, '四角')
        break
      case 'neighborCount':
        addCountHint(NEIGHBOR_GROUPS[clue.target], clue.involved, `${puzzle.suspects[clue.target].name}的邻里`)
        break
      case 'diagCount':
        addCountHint(
          clue.diag === 'main' ? MAIN_DIAG_GROUP : ANTI_DIAG_GROUP,
          clue.involved,
          clue.diag === 'main' ? '主对角线' : '副对角线',
        )
        break
      case 'block2x2':
        addCountHint([clue.topLeft, clue.topLeft + 1, clue.topLeft + 4, clue.topLeft + 5], clue.involved, '该2x2区域')
        break
      case 'totalCount':
        addCountHint(ALL_GROUP, clue.involved, '全场')
        break
      case 'parity':
        addParityHint(ROW_GROUPS[clue.row], clue.odd, `第${clue.row + 1}行`)
        break
      case 'sameStatus': {
        const a = resolved[clue.targetA]
        const b = resolved[clue.targetB]
        if (a !== null && b === null) {
          const expected = clue.same ? a : (a === 'clear' ? 'involved' : 'clear')
          if (forced[clue.targetB] === expected && !hints.has(clue.targetB)) {
            hints.set(
              clue.targetB,
              `${puzzle.suspects[clue.targetA].name}与${puzzle.suspects[clue.targetB].name}${clue.same ? '同身份' : '身份相反'}，已知${puzzle.suspects[clue.targetA].name}为${STATUS_LABEL[a]}，${puzzle.suspects[clue.targetB].name}可判${STATUS_LABEL[expected]}`,
            )
          }
        } else if (b !== null && a === null) {
          const expected = clue.same ? b : (b === 'clear' ? 'involved' : 'clear')
          if (forced[clue.targetA] === expected && !hints.has(clue.targetA)) {
            hints.set(
              clue.targetA,
              `${puzzle.suspects[clue.targetA].name}与${puzzle.suspects[clue.targetB].name}${clue.same ? '同身份' : '身份相反'}，已知${puzzle.suspects[clue.targetB].name}为${STATUS_LABEL[b]}，${puzzle.suspects[clue.targetA].name}可判${STATUS_LABEL[expected]}`,
            )
          }
        }
        break
      }
    }
  }

  return [...hints.entries()].map(([idx, reason]) => ({ idx, reason }))
}

/* ═══════════════════════════════════════════
   HOME SCREEN
   ═══════════════════════════════════════════ */
const DIFF_STARS: Record<string, string> = { easy: '★', medium: '★★', hard: '★★★' }
const DIFF_LABEL: Record<string, string> = { easy: '入门', medium: '进阶', hard: '高阶' }

function Home({
  onPlay,
  onOpenLevelSelect,
}: {
  onPlay: (p: PuzzleData, dailyIndex?: number, difficulty?: DailyDifficulty) => void
  onOpenLevelSelect: (theme: string) => void
}) {
  const levelCompleted = loadLevelCompleted()
  const totalLevels = 6 * LEVELS_PER_BOOK
  const completedLevelCount = levelCompleted.size
  const dailyCompleted = loadDailyCompleted()
  const todayIdx = getTodayIndex()
  const dailyEntry = getExpandedDailyEntry(todayIdx)
  const todayKey = getDailyKey(todayIdx)
  const todayDone = dailyCompleted.has(todayKey)
  const dailyMeta = BOOK_META[dailyEntry.theme] ?? BOOK_META['shuihu']

  return (
    <div className="home">
      <section className="home-hero">
        <div className="home-brand">
          <h1>古卷疑案</h1>
          <p>六部名著，纯逻辑推理。</p>
        </div>
        <div className="stats-ribbon">
          <div className="stat-item">
            <span className="stat-num">{dailyCompleted.size}</span>
            <span className="stat-label">已破日案</span>
          </div>
          <div className="stat-item">
            <span className="stat-num">{completedLevelCount}/{totalLevels}</span>
            <span className="stat-label">典籍进度</span>
          </div>
        </div>

        <button
          className={`daily-stage ${todayDone ? 'daily-done' : ''}`}
          style={{
            '--book-color': dailyMeta.color,
            '--cover-image': `url(${BOOK_COVERS[dailyEntry.theme] ?? ''})`,
          } as React.CSSProperties}
          onClick={() => onPlay(dailyEntry.puzzle, todayIdx, dailyEntry.difficulty)}
          type="button"
        >
          <div className="daily-stage-glow" />
          <div className="daily-stage-head">
            <span className="daily-pill">今日疑案</span>
          </div>
          <div className="daily-stage-main">
            <div className="daily-stage-copy">
              <div className="daily-book">{dailyEntry.puzzle.title}</div>
              <div className="daily-chapter">{dailyEntry.puzzle.chapter}</div>
              <div className="daily-summary">
                {DIFF_STARS[dailyEntry.difficulty]} {DIFF_LABEL[dailyEntry.difficulty]} · {dailyMeta.clueHint}
              </div>
            </div>
            <div className="daily-stage-action">
              {todayDone ? <span className="daily-check">已完成</span> : <span className="daily-play">开始解谜</span>}
            </div>
          </div>
        </button>
      </section>

      <div className="home-body">
      <section className="home-section">
        <div className="section-label"><span>浏览典籍疑案</span></div>
        <div className="novel-shelf">
        {ALL_PUZZLES.map((p, idx) => {
          const levels = getLevelsForTheme(p.key)
          const doneCount = levels.filter((l) => levelCompleted.has(l.key)).length
          const meta = BOOK_META[p.key]
          const stars = '★'.repeat(meta.stars) + '☆'.repeat(5 - meta.stars)
          return (
            <button
              key={p.key}
              className={`novel-card ${doneCount === LEVELS_PER_BOOK ? 'novel-done' : ''}`}
              style={{
                '--book-color': meta.color,
                '--cover-image': `url(${BOOK_COVERS[p.key] ?? ''})`,
              } as React.CSSProperties}
              onClick={() => onOpenLevelSelect(p.key)}
              type="button"
            >
              <div className="novel-num">卷{idx + 1}</div>
              <div className="novel-body">
                <div className="novel-title">{p.title}</div>
                <div className="novel-chapter">{p.chapter}</div>
                <div className="novel-clue-hint">{meta.clueHint}</div>
              </div>
              <div className="novel-right">
                <div className="novel-stars">{stars}</div>
                {doneCount === LEVELS_PER_BOOK && <div className="novel-check">✓</div>}
                {doneCount > 0 && doneCount < LEVELS_PER_BOOK && (
                  <div className="novel-progress">{doneCount}/{LEVELS_PER_BOOK}</div>
                )}
              </div>
            </button>
          )
        })}
        </div>
      </section>
      </div>
    </div>
  )
}


/* ═══════════════════════════════════════════
   LEVEL SELECT (60 levels per book, progressive unlock)
   ═══════════════════════════════════════════ */
function LevelSelect({
  theme,
  onBack,
  onPlayLevel,
}: {
  theme: string
  onBack: () => void
  onPlayLevel: (p: PuzzleData, levelKey: string, difficulty: DailyDifficulty) => void
}) {
  const levels = getLevelsForTheme(theme)
  const completed = loadLevelCompleted()
  const solveRecordMap = useMemo(
    () => new Map(loadSolveRecords().map((item) => [item.key, item.seconds])),
    [],
  )
  const meta = BOOK_META[theme] ?? BOOK_META['shuihu']
  const bookTitle = ALL_PUZZLES.find((p) => p.key === theme)?.title ?? theme

  return (
    <div className="level-select">
      <header className="level-select-header">
        <button className="back-btn" onClick={onBack} type="button">←</button>
        <h1>{bookTitle}</h1>
        <p className="level-select-sub">共 {LEVELS_PER_BOOK} 关，完成当前关解锁下一关</p>
      </header>
      <div className="level-list">
        {levels.map((entry, idx) => {
          const unlocked = idx === 0 || completed.has(levels[idx - 1].key)
          const done = completed.has(entry.key)
          const solveSeconds = solveRecordMap.get(entry.key)
          return (
            <button
              key={entry.key}
              type="button"
              className={`level-card ${done ? 'level-done' : ''} ${!unlocked ? 'level-locked' : ''}`}
              style={{ '--book-color': meta.color } as React.CSSProperties}
              disabled={!unlocked}
              onClick={() => unlocked && onPlayLevel(entry.puzzle, entry.key, entry.difficulty)}
            >
              <div className="level-card-left">
                <span className="level-num">第{idx + 1}关</span>
                <span className="level-chapter">{entry.puzzle.chapter}</span>
                <span className="level-diff">
                  {DIFF_STARS[entry.difficulty]} {DIFF_LABEL[entry.difficulty]}
                </span>
                {done && solveSeconds !== undefined && (
                  <span className="level-time">推理完成 {formatTime(solveSeconds)}</span>
                )}
              </div>
              <div className="level-card-right">
                {done && <span className="level-check" aria-label="已完成">✓</span>}
                {!unlocked && <span className="level-lock" aria-label="未解锁">🔒</span>}
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════
   CLASSIC GAME (Crime / Cat)
   ═══════════════════════════════════════════ */
function Game({
  puzzle,
  difficulty = 'medium',
  onBack,
  onWin,
}: {
  puzzle: PuzzleData
  difficulty?: DailyDifficulty
  onBack: () => void
  onWin: (key: string, seconds: number, difficulty: DailyDifficulty) => void
}) {
  const engine = useMemo(() => buildEngine(puzzle), [puzzle])
  const criticalSet = useMemo(() => getCriticalWitnesses(puzzle), [puzzle])
  const celebrationBits = useMemo(
    () => Array.from({ length: 18 }, (_, i) => ({
      id: i,
      left: `${6 + (i * 5) % 88}%`,
      delay: `${(i % 6) * 0.12}s`,
      duration: `${2.6 + (i % 5) * 0.22}s`,
    })),
    [],
  )

  const [resolved, setResolved] = useState<Array<Status | null>>(() =>
    puzzle.suspects.map(() => null),
  )
  const [selected, setSelected] = useState<number | null>(null)
  const [dimmedClues, setDimmedClues] = useState<Set<string>>(new Set())
  const [tags, setTags] = useState<number[]>(() => puzzle.suspects.map(() => 0))
  const [toast, setToast] = useState('')
  const [startedAt] = useState(() => Date.now())
  const [elapsed, setElapsed] = useState(0)
  const [showHelp, setShowHelp] = useState(false)
  const [hintedIdx, setHintedIdx] = useState<number | null>(null)
  const [hintMode, setHintMode] = useState<'direct' | 'chain' | null>(null)
  const [hintUses, setHintUses] = useState(0)
  const [hintText, setHintText] = useState('')
  const [showCelebrationFx, setShowCelebrationFx] = useState(false)
  const [rejection, setRejection] = useState<{
    name: string; verdict: string; reason: 'no_evidence' | 'wrong_verdict'
  } | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const hintTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const celebrationTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const hasPlayedWinRef = useRef(false)

  const visibleClueIds = useMemo(() => engine.getVisibleClueIds(resolved), [resolved, engine])
  const assignments = useMemo(() => engine.getConsistentAssignments(visibleClueIds), [visibleClueIds, engine])
  const forced = useMemo(() => engine.deriveForcedStatuses(assignments), [assignments, engine])
  const visibleClues = useMemo(() => visibleClueIds.map((id) => engine.clueById[id]), [visibleClueIds, engine])
  const directHintCandidates = useMemo(
    () => deriveDirectHintCandidates(puzzle, visibleClues, resolved, forced),
    [visibleClues, resolved, forced, puzzle],
  )
  const chainHintCandidates = useMemo(() => {
    const directSet = new Set(directHintCandidates.map((item) => item.idx))
    return puzzle.suspects
      .map((suspect, idx) => {
        const status = forced[idx]
        if (resolved[idx] !== null || status === null || directSet.has(idx)) return null
        const nextResolved = [...resolved]
        nextResolved[idx] = status
        const nextVisibleIds = engine.getVisibleClueIds(nextResolved)
        const nextVisibleClues = nextVisibleIds.map((id) => engine.clueById[id])
        const nextAssignments = engine.getConsistentAssignments(nextVisibleIds)
        const nextForced = engine.deriveForcedStatuses(nextAssignments)
        const followUps = deriveDirectHintCandidates(puzzle, nextVisibleClues, nextResolved, nextForced)
        if (!followUps.length) return null
        const next = followUps[0]
        const followLabel = followUps.length > 1 ? `${puzzle.suspects[next.idx].name}等${followUps.length}人` : puzzle.suspects[next.idx].name
        return {
          idx,
          followUpCount: followUps.length,
          reason: `先围绕${suspect.name}找突破，随后可直判${followLabel}`,
        }
      })
      .filter((item): item is { idx: number; followUpCount: number; reason: string } => item !== null)
      .sort((a, b) => b.followUpCount - a.followUpCount || a.idx - b.idx)
  }, [directHintCandidates, engine, forced, resolved, puzzle])
  const focusHintCandidates = useMemo(() => {
    const directSet = new Set(directHintCandidates.map((item) => item.idx))
    const chainSet = new Set(chainHintCandidates.map((item) => item.idx))
    const makeReason = (idx: number, clue: Clue) => {
      const suspect = puzzle.suspects[idx].name
      switch (clue.kind) {
        case 'neighborCount':
          return clue.target === idx
            ? `${suspect}本人对应一条邻里线索，可先从这圈关系入手`
            : `${suspect}落在${puzzle.suspects[clue.target].name}的邻里线索里，可先复核这一圈`
        case 'rowCount':
          return `${suspect}位于第${clue.row + 1}行，可先复核这一行的名额分配`
        case 'columnCount':
          return `${suspect}位于第${clue.col + 1}列，可先复核这一列的名额分配`
        case 'sameStatus':
          return `${suspect}牵涉身份关系线索，可先顺着这组关系排查`
        case 'neighborCompare':
          return `${suspect}牵涉邻里多寡比较，可先从周边人数差开始复核`
        case 'diagCount':
          return `${suspect}落在${clue.diag === 'main' ? '主对角线' : '副对角线'}上，可先复核这条线`
        case 'parity':
          return `${suspect}所在行受奇偶线索约束，可先检查这一行的奇偶关系`
        case 'rowCompare':
          return `${suspect}所在行参与行间比较，可先复核两行涉案数差异`
        case 'colCompare':
          return `${suspect}所在列参与列间比较，可先复核两列涉案数差异`
        case 'cornerCount':
          return `${suspect}位于四角区域，可先复核四角名额`
        case 'block2x2':
          return `${suspect}落在一个2x2区域线索内，可先检查这片小区域`
        case 'totalCount':
          return `${suspect}受全场总数约束，可先结合总涉案人数回推`
      }
    }
    return puzzle.suspects
      .map((suspect, idx) => {
        if (resolved[idx] !== null || directSet.has(idx) || chainSet.has(idx)) return null
        let score = 0
        let bestReason = ''
        let bestWeight = -1
        const row = Math.floor(idx / 4)
        const col = idx % 4
        for (const clue of visibleClues) {
          let weight = 0
          switch (clue.kind) {
            case 'neighborCount':
              weight = clue.target === idx ? 9 : NEIGHBOR_GROUPS[clue.target].includes(idx) ? 6 : 0
              break
            case 'sameStatus':
            case 'neighborCompare':
              weight = clue.targetA === idx || clue.targetB === idx ? 8 : 0
              break
            case 'rowCount':
            case 'parity':
              weight = clue.row === row ? 4 : 0
              break
            case 'columnCount':
              weight = clue.col === col ? 4 : 0
              break
            case 'rowCompare':
              weight = clue.rowA === row || clue.rowB === row ? 3 : 0
              break
            case 'colCompare':
              weight = clue.colA === col || clue.colB === col ? 3 : 0
              break
            case 'diagCount':
              weight = (clue.diag === 'main' && MAIN_DIAG_GROUP.includes(idx)) || (clue.diag === 'anti' && ANTI_DIAG_GROUP.includes(idx)) ? 3 : 0
              break
            case 'cornerCount':
              weight = CORNER_GROUP.includes(idx) ? 2 : 0
              break
            case 'block2x2':
              weight = [clue.topLeft, clue.topLeft + 1, clue.topLeft + 4, clue.topLeft + 5].includes(idx) ? 3 : 0
              break
            case 'totalCount':
              weight = 1
              break
          }
          score += weight
          if (weight > bestWeight) {
            bestWeight = weight
            bestReason = makeReason(idx, clue)
          }
        }
        if (score <= 0 || !bestReason) return null
        return { idx, score, reason: `尚无明确两步链，先围绕${suspect.name}复核：${bestReason}` }
      })
      .filter((item): item is { idx: number; score: number; reason: string } => item !== null)
      .sort((a, b) => b.score - a.score || a.idx - b.idx)
  }, [chainHintCandidates, directHintCandidates, puzzle, resolved, visibleClues])

  const solvedCount = resolved.filter((s) => s !== null).length
  const done = solvedCount === 20
  const hintsLeft = HINT_LIMIT - hintUses
  const completionEstimate = useMemo(
    () => estimatePercentile(elapsed, difficulty, puzzle.key),
    [difficulty, elapsed, puzzle.key],
  )

  useEffect(() => {
    if (done) return
    const t = setInterval(() => setElapsed(Math.floor((Date.now() - startedAt) / 1000)), 1000)
    return () => clearInterval(t)
  }, [done, startedAt])

  useEffect(() => {
    if (!done || hasPlayedWinRef.current) return
    hasPlayedWinRef.current = true
    onWin(puzzle.key, elapsed, difficulty)
    playWinSfx()
    setShowCelebrationFx(true)
    clearTimeout(celebrationTimer.current)
    celebrationTimer.current = setTimeout(() => setShowCelebrationFx(false), 3600)
  }, [difficulty, done, elapsed, puzzle.key, onWin])

  useEffect(() => {
    hasPlayedWinRef.current = false
    setShowCelebrationFx(false)
    setHintUses(0)
    setHintText('')
    setHintedIdx(null)
    setHintMode(null)
    clearTimeout(hintTimer.current)
    clearTimeout(celebrationTimer.current)
    return () => {
      clearTimeout(toastTimer.current)
      clearTimeout(hintTimer.current)
      clearTimeout(celebrationTimer.current)
    }
  }, [puzzle.key])

  useEffect(() => {
    if (hintedIdx === null) return
    if (resolved[hintedIdx] !== null) {
      setHintedIdx(null)
      setHintMode(null)
    }
  }, [resolved, hintedIdx])

  const flash = (msg: string) => {
    setToast(msg)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(''), 2500)
  }

  const showHint = (msg: string, idx: number | null = null, mode: 'direct' | 'chain' | null = null) => {
    setHintText(msg)
    setHintedIdx(idx)
    setHintMode(mode)
    clearTimeout(hintTimer.current)
    hintTimer.current = setTimeout(() => {
      setHintText('')
      setHintedIdx(null)
      setHintMode(null)
    }, 5000)
  }

  const judge = (idx: number, verdict: Status) => {
    const f = forced[idx]
    const lbl = STATUS_LABEL[verdict]
    if (f === null) {
      setRejection({ name: puzzle.suspects[idx].name, verdict: lbl, reason: 'no_evidence' })
      playRejectSfx()
      setSelected(null); return
    }
    if (f !== verdict) {
      setRejection({ name: puzzle.suspects[idx].name, verdict: lbl, reason: 'wrong_verdict' })
      playRejectSfx()
      setSelected(null); return
    }
    setResolved((p) => { const n = [...p]; n[idx] = f; return n })
    playCorrectSfx()
    setSelected(null)
    if (hintedIdx === idx) {
      setHintedIdx(null)
      setHintMode(null)
    }
    if (solvedCount + 1 === 20) flash('全部判定完成！')
  }

  const toggleDim = (id: string) => setDimmedClues((prev) => {
    const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next
  })

  const cycleTag = (i: number) => setTags((prev) => {
    const n = [...prev]; n[i] = (n[i] + 1) % TAG_COLORS.length; return n
  })
  const tagColor = (t: number) => TAG_COLORS[t] || 'transparent'
  const tagLabel = (t: number) => TAG_LABELS[t] || ''
  const tagStyleColor = (t: number) => (t === 0 ? 'rgba(255,255,255,0.12)' : tagColor(t))

  const handleShare = async () => {
    const grid = Array.from({ length: 5 }, (_, r) =>
      resolved.slice(r * 4, r * 4 + 4).map((s) =>
        s === 'involved' ? '🟥' : s === 'clear' ? '🟩' : '❓'
      ).join(''),
    ).join('\n')
    const text = done
      ? [
          `我刚解开《古卷疑案》这题：`,
          `${puzzle.title} · ${puzzle.chapter}`,
          `用时 ${formatTime(elapsed)}`,
          `按解谜时间估算，超过 ${completionEstimate.percentile}% 的玩家`,
        ].join('\n')
      : [
          `我在《古卷疑案》卡在这题了，来帮我解答：`,
          `${puzzle.title} · ${puzzle.chapter}`,
          `当前进度 ${solvedCount}/20`,
          '',
          '图例：🟥已判涉案　🟩已判清白　❓尚未判定',
          grid,
        ].join('\n')
    try {
      if (navigator.share) {
        await navigator.share({ title: `${puzzle.title} · ${puzzle.chapter}`, text })
        flash(done ? '已分享给朋友' : '已发给好友')
      } else {
        await navigator.clipboard.writeText(text)
        flash(done ? '分享文案已复制' : '解题邀请已复制')
      }
    } catch {
      flash('分享失败')
    }
  }

  const handleHint = () => {
    if (hintsLeft <= 0) {
      showHint('本关提示已用完。')
      return
    }
    if (directHintCandidates.length) {
      const candidateIndices = directHintCandidates.map((item) => item.idx)
      const nextIdx = hintedIdx !== null && candidateIndices.includes(hintedIdx)
        ? (candidateIndices.indexOf(hintedIdx) + 1) % candidateIndices.length
        : 0
      const next = directHintCandidates[nextIdx]

      setHintUses((v) => v + 1)
      showHint(`直判提示：${next.reason}`, next.idx, 'direct')
      return
    }

    if (chainHintCandidates.length) {
      const candidateIndices = chainHintCandidates.map((item) => item.idx)
      const nextIdx = hintedIdx !== null && candidateIndices.includes(hintedIdx)
        ? (candidateIndices.indexOf(hintedIdx) + 1) % candidateIndices.length
        : 0
      const next = chainHintCandidates[nextIdx]
      setHintUses((v) => v + 1)
      showHint(`方向提示：${next.reason}`, next.idx, 'chain')
      return
    }

    if (focusHintCandidates.length) {
      const candidateIndices = focusHintCandidates.map((item) => item.idx)
      const nextIdx = hintedIdx !== null && candidateIndices.includes(hintedIdx)
        ? (candidateIndices.indexOf(hintedIdx) + 1) % candidateIndices.length
        : 0
      const next = focusHintCandidates[nextIdx]
      setHintUses((v) => v + 1)
      showHint(`突破口提示：${next.reason}`, next.idx, 'chain')
      return
    }

    showHint('当前没有合适的提示目标。')
  }

  return (
    <div className="game">
      <header className="header">
        <div className="header-left">
          <button className="back-btn" onClick={onBack} type="button">←</button>
          <div><h1>{puzzle.title}</h1><span className="subtitle">{puzzle.chapter}</span></div>
        </div>
        <div className="header-right">
          <span className="timer">{formatTime(elapsed)}</span>
          <span className="progress">{solvedCount}/20</span>
        </div>
      </header>
      <div className="progress-track"><div className="progress-fill" style={{ width: `${(solvedCount / 20) * 100}%` }} /></div>

      {toast && <div className="toast">{toast}</div>}

      <div className="game-content-scroll">
      <section className="clue-narrative" aria-label="供词与推理">
        <h3 className="clue-narrative-title">案卷线索</h3>
        {puzzle.publicClues.length > 0 ? (
          <p className="clue-narrative-inline">
            {puzzle.publicClues.map((c, i) => (
              <span key={c.id}>
                <button type="button" className={`clue-inline ${dimmedClues.has(c.id) ? 'dimmed' : ''}`} onClick={() => toggleDim(c.id)}>{c.text.replace(/。$/, '')}</button>
                {i < puzzle.publicClues.length - 1 ? '；' : '。'}
              </span>
            ))}
          </p>
        ) : (
          <p className="clue-narrative-inline">本卷无公开案卷线索，需先找出首个可确定之人，再顺着供词推进。</p>
        )}
      </section>

      <div className="game-grid-section">
        <h3 className="game-grid-label">人物</h3>
      <div className="game-grid-wrap">
      <div className="grid">
        {puzzle.suspects.map((s, i) => {
          const state = resolved[i]
          const isSelected = selected === i
          const clue = state ? engine.clueById[puzzle.witnessClues[i]?.id] : null
          const isCrit = criticalSet.has(i)
          const displayText = state && clue ? clue.text : null

          const col = i % 4
          const row = Math.floor(i / 4)
          const pos = `${String.fromCharCode(65 + col)}${row + 1}`

          const ss = spriteStyle(puzzle.key, s.id)
          const lightCard = isLightCard(puzzle.key)

          return (
            <div key={i}
              className={`card ${state ? `card-${state}` : ''} ${isSelected ? 'card-selected' : ''} ${hintedIdx === i ? `card-hinted ${hintMode === 'chain' ? 'card-hinted-chain' : ''}` : ''} ${lightCard ? 'card-light' : ''}`}
              onClick={() => { if (!state) setSelected(isSelected ? null : i) }}
            >
              <span className="card-pos">{pos}</span>
              <button
                className="card-tag-triangle"
                style={{ '--tag-color': tagStyleColor(tags[i]) } as React.CSSProperties}
                onClick={(e) => { e.stopPropagation(); cycleTag(i) }}
                title={tagLabel(tags[i]) ? `标记：${tagLabel(tags[i])}` : '点击设置推理标记'}
                type="button"
              >
                <span className="card-tag-triangle-inner" aria-hidden />
              </button>
              <div className="card-body">
                <div className="card-body-top">
                  {ss
                    ? <div className="card-sprite" style={ss} />
                    : <img className="card-avatar" src={pixelAvatar(s.name, puzzle.key)} alt="" />
                  }
                  <div className="card-name">{s.name}</div>
                  <div className="card-title">{s.title}</div>
                  {state && <div className={`card-verdict ${state}`}>{STATUS_LABEL[state]}</div>}
                </div>
                {state && displayText && <div className={`card-clue ${!isCrit ? 'flavor' : ''}`}>{displayText}</div>}
              </div>
              {!state && isSelected && (
                <div className="choice-buttons">
                  <button className="btn-clear" onClick={(e) => { e.stopPropagation(); judge(i, 'clear') }} type="button">清白</button>
                  <button className="btn-involved" onClick={(e) => { e.stopPropagation(); judge(i, 'involved') }} type="button">涉案</button>
                </div>
              )}
            </div>
          )
        })}
      </div>
      </div>
      </div>
      </div>

      {hintText && (
        <div className="hint-panel" aria-live="polite">
          <span className="hint-panel-label">提示</span>
          <span className="hint-panel-text">{hintText}</span>
        </div>
      )}

      <nav className="toolbar">
        <button onClick={handleShare} type="button">分享给好友</button>
        <button
          onClick={handleHint}
          type="button"
          className="toolbar-hint-btn"
          title={hintsLeft > 0 ? `本关还可使用 ${hintsLeft} 次提示` : '本关提示已用完'}
          disabled={hintsLeft <= 0}
        >
          <LightbulbIcon />
          <span>{`提示 ${hintsLeft}/${HINT_LIMIT}`}</span>
        </button>
        <button onClick={() => setShowHelp(v => !v)} type="button">规则</button>
      </nav>

      {rejection && (
        <div className="overlay" onClick={() => setRejection(null)}>
          <div className="reject-sheet" onClick={e => e.stopPropagation()}>
            <div className="reject-icon">⚠️</div>
            <h2>证据不足！</h2>
            {rejection.reason === 'no_evidence' ? (
              <p className="reject-main">现有线索无法判定 <strong>{rejection.name}</strong> 为 <strong>{rejection.verdict}</strong>。</p>
            ) : (
              <p className="reject-main">现有线索证明 <strong>{rejection.name}</strong> 不是 <strong>{rejection.verdict}</strong>。</p>
            )}
            <p className="reject-hint">结合已知线索，找到能被唯一确定的人。</p>
            <button className="reject-btn" onClick={() => setRejection(null)} type="button">继续推理</button>
          </div>
        </div>
      )}

      {showHelp && (
        <div className="overlay" onClick={() => setShowHelp(false)}>
          <div className="help-sheet" onClick={e => e.stopPropagation()}>
            <h2>公案推理 · 玩法</h2>
            <ul>
              <li>20人中有人<b>涉案</b>有人<b>清白</b>，根据线索逐一判定。</li>
              <li>每人都说真话。判对后解锁该人的证词。</li>
              <li>点击角色 → 选择判定。<b>不可以猜！</b>只有逻辑确定的才能通过。</li>
              <li>上方为案卷线索（可点击划掉已用）；判定某人后，其供词会显示在该人物卡内。</li>
              <li>点击底部灯泡，优先标出一个当前可直接判定的人物；若这一步无人可判，则会给一个“两步方向提示”或“突破口提示”。每关最多可用 {HINT_LIMIT} 次提示。</li>
              <li className="help-tag-legend"><strong>右上角三角标记</strong>（点击循环）：<span className="tag-swatch tag-pending" aria-hidden="true" />待定、<span className="tag-swatch tag-clear" aria-hidden="true" />清白、<span className="tag-swatch tag-involved" aria-hidden="true" />涉案，辅助推理。</li>
            </ul>
            <button className="close-help" onClick={() => setShowHelp(false)} type="button">知道了</button>
          </div>
        </div>
      )}

      {done && (
        <div className="overlay">
          <div className="done-sheet">
            {showCelebrationFx && (
              <>
                <div className="celebration-bits" aria-hidden="true">
                  {celebrationBits.map((bit) => (
                    <span
                      key={bit.id}
                      className="celebration-bit"
                      style={{
                        left: bit.left,
                        animationDelay: bit.delay,
                        animationDuration: bit.duration,
                      }}
                    />
                  ))}
                </div>
                <div className="celebration-halo" aria-hidden="true" />
              </>
            )}
            <h2>🎉 全部判定完成！</h2>
            <p className="done-time">{formatTime(elapsed)}</p>
            <div className="done-percentile">
              <span className="done-percentile-kicker">
                {completionEstimate.basedOnLocal ? '根据近期解谜时间' : '按当前难度基准'}
              </span>
              <strong>超过 {completionEstimate.percentile}% 的玩家</strong>
            </div>
            <div className="done-actions">
              <button onClick={handleShare} type="button">分享给朋友</button>
              <button onClick={onBack} type="button">返回首页</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}




/* ═══════════════════════════════════════════
   APP ROOT
   ═══════════════════════════════════════════ */
function App() {
  const [active, setActive] = useState<PuzzleData | null>(null)
  const [activeDailyIdx, setActiveDailyIdx] = useState<number | null>(null)
  const [activeLevelKey, setActiveLevelKey] = useState<string | null>(null)
  const [activeDifficulty, setActiveDifficulty] = useState<DailyDifficulty>('medium')
  const [levelSelectTheme, setLevelSelectTheme] = useState<string | null>(null)
  const [, forceUpdate] = useState(0)

  useEffect(() => {
    const assets = [...Object.values(BOOK_COVERS), ...Object.values(BOOK_AVATAR_SHEETS)]
    const warmAssets = () => assets.forEach(preloadImage)
    const idle = (window as typeof window & {
      requestIdleCallback?: (cb: () => void) => number
    }).requestIdleCallback

    if (idle) {
      const id = idle(warmAssets)
      return () => window.cancelIdleCallback?.(id)
    }

    const t = window.setTimeout(warmAssets, 0)
    return () => window.clearTimeout(t)
  }, [])

  const handlePlay = useCallback((p: PuzzleData, dailyIndex?: number, difficulty: DailyDifficulty = 'medium') => {
    setActive(p)
    setActiveDailyIdx(dailyIndex ?? null)
    setActiveLevelKey(null)
    setActiveDifficulty(difficulty)
  }, [])

  const handleWin = useCallback((key: string, seconds: number, difficulty: DailyDifficulty) => {
    if (activeDailyIdx !== null) {
      recordDailyWin(activeDailyIdx)
    } else if (activeLevelKey !== null) {
      recordLevelWin(activeLevelKey)
    } else {
      recordWin(key)
    }
    recordSolveRecord(key, seconds, difficulty)
    forceUpdate(n => n + 1)
  }, [activeDailyIdx, activeLevelKey])

  const handleBack = useCallback(() => {
    const theme = activeLevelKey ? activeLevelKey.replace(/_\d+$/, '') : null
    setActive(null)
    setActiveDailyIdx(null)
    setActiveLevelKey(null)
    setActiveDifficulty('medium')
    if (theme) setLevelSelectTheme(theme)
    else setLevelSelectTheme(null)
  }, [activeLevelKey])

  const handleOpenLevelSelect = useCallback((theme: string) => {
    setLevelSelectTheme(theme)
  }, [])

  const handleBackFromLevelSelect = useCallback(() => {
    setLevelSelectTheme(null)
  }, [])

  const handlePlayLevel = useCallback((p: PuzzleData, levelKey: string, difficulty: DailyDifficulty) => {
    setActive(p)
    setActiveDailyIdx(null)
    setActiveLevelKey(levelKey)
    setActiveDifficulty(difficulty)
    setLevelSelectTheme(null)
  }, [])

  if (levelSelectTheme) {
    return (
      <LevelSelect
        theme={levelSelectTheme}
        onBack={handleBackFromLevelSelect}
        onPlayLevel={handlePlayLevel}
      />
    )
  }
  if (!active) return <Home onPlay={handlePlay} onOpenLevelSelect={handleOpenLevelSelect} />
  return <Game key={active.key} puzzle={active} difficulty={activeDifficulty} onBack={handleBack} onWin={handleWin} />
}

export default App
