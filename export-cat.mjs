import { readFileSync, writeFileSync } from 'fs'

const raw = readFileSync('cat_output.txt', 'utf8')
const sections = raw.split(/^=== /m).filter(s => s.trim() && !s.startsWith('Cat'))

const THEMES = {
  cat1: {
    title: '猫猫拼图',
    chapter: '橘与黑的秘密',
    premise: '20只猫猫排成5×4方阵，每只不是橘猫就是黑猫。根据色块线索推理每只猫的毛色——不许瞎猜！',
  },
  cat2: {
    title: '猫猫马赛克',
    chapter: '毛色迷阵',
    premise: '又一群猫猫整齐坐好，橘黑交错暗藏规律。仔细观察区域线索，一步步还原完整的毛色图案。',
  },
}

const output = []
output.push(`import type { PuzzleData } from './caseData'\n`)

for (const section of sections) {
  const lines = section.split('\n')
  const key = lines[0].replace(' ===', '').trim()
  const theme = THEMES[key]
  if (!theme) continue

  const suspects = [], pubClues = [], witClues = []
  let baseAssignments = []

  for (const line of lines) {
    if (line.startsWith('SUSPECT|')) {
      const p = line.split('|')
      suspects.push({ id: +p[1], name: p[2], title: p[3], seat: p[4], status: p[5], clueId: p[6] })
    } else if (line.startsWith('PUB|')) {
      const p = line.split('|')
      pubClues.push({ id: p[1], source: 'dossier', ...JSON.parse(p[2]), text: p[3] })
    } else if (line.startsWith('WIT|')) {
      const p = line.split('|')
      witClues.push({ id: p[1], source: +p[2], ...JSON.parse(p[3]), text: p[4] })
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
  output.push(`  mode: 'cat',`)

  output.push(`  suspects: [`)
  for (const s of suspects) {
    output.push(`    { id: ${s.id}, name: '${s.name}', title: '${s.title}', seat: '${s.seat}', status: '${s.status}' as const, clueId: '${s.clueId}' },`)
  }
  output.push(`  ],`)

  output.push(`  publicClues: [`)
  for (const c of pubClues) {
    const props = [`id: '${c.id}'`, `source: 'dossier' as const`, `kind: '${c.kind}' as const`]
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
    if (c.topLeft !== undefined) props.push(`topLeft: ${c.topLeft}`)
    if (c.colA !== undefined) props.push(`colA: ${c.colA}`)
    if (c.colB !== undefined) props.push(`colB: ${c.colB}`)
    props.push(`text: '${c.text}'`)
    output.push(`    { ${props.join(', ')} },`)
  }
  output.push(`  ],`)

  output.push(`  witnessClues: [`)
  for (const c of witClues) {
    const props = [`id: '${c.id}'`, `source: ${c.source}`, `kind: '${c.kind}' as const`]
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
    if (c.topLeft !== undefined) props.push(`topLeft: ${c.topLeft}`)
    if (c.colA !== undefined) props.push(`colA: ${c.colA}`)
    if (c.colB !== undefined) props.push(`colB: ${c.colB}`)
    props.push(`text: '${c.text}'`)
    output.push(`    { ${props.join(', ')} },`)
  }
  output.push(`  ],`)

  output.push(`  baseAssignments: [`)
  for (let i = 0; i < baseAssignments.length; i += 10) {
    output.push(`    ${baseAssignments.slice(i, i + 10).join(', ')},`)
  }
  output.push(`  ],`)
  output.push(`}\n`)
}

writeFileSync('src/catPuzzles.ts', output.join('\n'))
console.log('Written src/catPuzzles.ts')
