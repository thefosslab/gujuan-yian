import { readFileSync } from 'fs'

const raw = readFileSync('puzzle_adv_output.txt', 'utf8')
const sections = raw.split(/^=== /m).filter(s => s.trim() && !s.startsWith('Advanced'))

const THEMES = {
  xiyou: {
    title: '西游伏妖录',
    chapter: '天宫疑云',
    premise: '蟠桃盛会后灵丹失踪，天庭三界二十位仙魔各有嫌疑。取经路上真假难辨——须以铁证断案，不可妄言。',
  },
  fengshen: {
    title: '封神迷局',
    chapter: '朝歌暗潮',
    premise: '封神台上名册失序，二十位仙人将神互有攀诬。太公执榜却难辨谁在暗中勾连妖族——唯有证据方可落锤。',
  },
  liaozhai: {
    title: '聊斋异闻',
    chapter: '狐仙夜审',
    premise: '蒲先生笔下的妖鬼仙狐齐聚一堂，忽传有人在阴间篡改生死簿。二十位异类各有说辞——断案不凭阴阳眼，只看逻辑链。',
  },
}

const output = []
output.push(`import type { PuzzleData } from './caseData'\n`)

for (const section of sections) {
  const lines = section.split('\n')
  const key = lines[0].replace(' ===', '').trim()
  const theme = THEMES[key]
  if (!theme) continue

  const suspects = []
  const pubClues = []
  const witClues = []
  let baseAssignments = []

  for (const line of lines) {
    if (line.startsWith('SUSPECT|')) {
      const parts = line.split('|')
      suspects.push({
        id: parseInt(parts[1]),
        name: parts[2],
        title: parts[3],
        seat: parts[4],
        status: parts[5],
        clueId: parts[6],
      })
    } else if (line.startsWith('PUB|')) {
      const parts = line.split('|')
      const clueData = JSON.parse(parts[2])
      pubClues.push({ id: parts[1], source: 'dossier', ...clueData, text: parts[3] })
    } else if (line.startsWith('WIT|')) {
      const parts = line.split('|')
      const clueData = JSON.parse(parts[3])
      witClues.push({ id: parts[1], source: parseInt(parts[2]), ...clueData, text: parts[4] })
    } else if (line.startsWith('BASE|')) {
      baseAssignments = JSON.parse(line.substring(5))
    }
  }

  const varName = `PUZZLE_${key.toUpperCase()}`

  output.push(`export const ${varName}: PuzzleData = {`)
  output.push(`  key: '${key}',`)
  output.push(`  title: '${theme.title}',`)
  output.push(`  chapter: '${theme.chapter}',`)
  output.push(`  premise: '${theme.premise}',`)

  // suspects
  output.push(`  suspects: [`)
  for (const s of suspects) {
    output.push(`    { id: ${s.id}, name: '${s.name}', title: '${s.title}', seat: '${s.seat}', status: '${s.status}' as const, clueId: '${s.clueId}' },`)
  }
  output.push(`  ],`)

  // public clues
  output.push(`  publicClues: [`)
  for (const c of pubClues) {
    const props = []
    props.push(`id: '${c.id}'`)
    props.push(`source: 'dossier' as const`)
    props.push(`kind: '${c.kind}' as const`)
    if (c.row !== undefined) props.push(`row: ${c.row}`)
    if (c.col !== undefined) props.push(`col: ${c.col}`)
    if (c.involved !== undefined) props.push(`involved: ${c.involved}`)
    if (c.target !== undefined) props.push(`target: ${c.target}`)
    if (c.targetA !== undefined) props.push(`targetA: ${c.targetA}`)
    if (c.targetB !== undefined) props.push(`targetB: ${c.targetB}`)
    if (c.same !== undefined) props.push(`same: ${c.same}`)
    if (c.diag !== undefined) props.push(`diag: '${c.diag}' as const`)
    if (c.odd !== undefined) props.push(`odd: ${c.odd}`)
    if (c.rowA !== undefined) props.push(`rowA: ${c.rowA}`)
    if (c.rowB !== undefined) props.push(`rowB: ${c.rowB}`)
    props.push(`text: '${c.text}'`)
    output.push(`    { ${props.join(', ')} },`)
  }
  output.push(`  ],`)

  // witness clues
  output.push(`  witnessClues: [`)
  for (const c of witClues) {
    const props = []
    props.push(`id: '${c.id}'`)
    props.push(`source: ${c.source}`)
    props.push(`kind: '${c.kind}' as const`)
    if (c.row !== undefined) props.push(`row: ${c.row}`)
    if (c.col !== undefined) props.push(`col: ${c.col}`)
    if (c.involved !== undefined) props.push(`involved: ${c.involved}`)
    if (c.target !== undefined) props.push(`target: ${c.target}`)
    if (c.targetA !== undefined) props.push(`targetA: ${c.targetA}`)
    if (c.targetB !== undefined) props.push(`targetB: ${c.targetB}`)
    if (c.same !== undefined) props.push(`same: ${c.same}`)
    if (c.diag !== undefined) props.push(`diag: '${c.diag}' as const`)
    if (c.odd !== undefined) props.push(`odd: ${c.odd}`)
    if (c.rowA !== undefined) props.push(`rowA: ${c.rowA}`)
    if (c.rowB !== undefined) props.push(`rowB: ${c.rowB}`)
    props.push(`text: '${c.text}'`)
    output.push(`    { ${props.join(', ')} },`)
  }
  output.push(`  ],`)

  // base assignments - split into lines of 10
  output.push(`  baseAssignments: [`)
  for (let i = 0; i < baseAssignments.length; i += 10) {
    const chunk = baseAssignments.slice(i, i + 10)
    output.push(`    ${chunk.join(', ')},`)
  }
  output.push(`  ],`)

  output.push(`}\n`)
}

const code = output.join('\n')
import { writeFileSync } from 'fs'
writeFileSync('src/advancedPuzzles.ts', code)
console.log('Written src/advancedPuzzles.ts')
console.log(`Exported ${sections.length} puzzles`)
