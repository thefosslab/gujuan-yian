import { readFileSync, writeFileSync } from 'fs'
const raw = readFileSync('color_output.txt', 'utf8')
const sections = raw.split(/^=== /m).filter(s => s.trim() && !s.startsWith('Color'))

const THEMES = {
  color1: { title: '水果捉迷藏', chapter: '猫牛在哪里', premise: '20个彩色水果盒子排成方阵，有些藏着猫猫，有些藏着牛牛，剩下的是空的。根据颜色线索推理每个盒子里藏了什么！' },
  color2: { title: '彩虹侦探社', chapter: '色块密码', premise: '五颜六色的格子里暗藏玄机——猫猫和牛牛混迹其中。颜色就是最大的线索，仔细推理每一格的真面目。' },
}
const EMOJI = ['🍎','🍊','🍋','🍇','🍓','🫐','🍑','🥝','🍉','🥭','🍌','🍒','🥥','🍍','🍐','🫒','🍈','🍅','🥑','🌽']
const NAMES = ['苹果','橘子','柠檬','葡萄','草莓','蓝莓','蜜桃','猕猴桃','西瓜','芒果','香蕉','樱桃','椰子','菠萝','梨子','橄榄','哈密瓜','番茄','牛油果','玉米']

const out = [`import type { ColorPuzzleData } from './colorEngine'\n`]

for (const section of sections) {
  const lines = section.split('\n')
  const key = lines[0].replace(' ===', '').trim()
  const theme = THEMES[key]
  if (!theme) continue

  let colors, catCount, cowCount, base
  const pubClues = [], witClues = []

  for (const line of lines) {
    if (line.startsWith('COLORS|')) colors = JSON.parse(line.substring(7))
    else if (line.startsWith('CATCOUNT|')) catCount = +line.split('|')[1]
    else if (line.startsWith('COWCOUNT|')) cowCount = +line.split('|')[1]
    else if (line.startsWith('PUB|')) {
      const parts = line.split('|')
      pubClues.push({ id: parts[1], data: JSON.parse(parts[2]) })
    } else if (line.startsWith('WIT|')) {
      const parts = line.split('|')
      witClues.push({ id: parts[1], source: +parts[2], data: JSON.parse(parts[3]) })
    } else if (line.startsWith('BASE|')) base = JSON.parse(line.substring(5))
  }

  const varName = `PUZZLE_${key.toUpperCase()}`
  out.push(`export const ${varName}: ColorPuzzleData = {`)
  out.push(`  key: '${key}',`)
  out.push(`  title: '${theme.title}',`)
  out.push(`  chapter: '${theme.chapter}',`)
  out.push(`  premise: '${theme.premise}',`)
  out.push(`  colors: ${JSON.stringify(colors)},`)
  out.push(`  cells: [`)
  for (let i = 0; i < 20; i++) out.push(`    { emoji: '${EMOJI[i]}', name: '${NAMES[i]}' },`)
  out.push(`  ],`)
  out.push(`  catCount: ${catCount},`)
  out.push(`  cowCount: ${cowCount},`)

  const clueProps = c => {
    const p = [`kind: '${c.kind}' as const`]
    if (c.color !== undefined) p.push(`color: ${c.color}`)
    if (c.animal !== undefined) p.push(`animal: '${c.animal}' as const`)
    if (c.count !== undefined) p.push(`count: ${c.count}`)
    if (c.row !== undefined) p.push(`row: ${c.row}`)
    if (c.col !== undefined) p.push(`col: ${c.col}`)
    if (c.target !== undefined) p.push(`target: ${c.target}`)
    if (c.cellA !== undefined) p.push(`cellA: ${c.cellA}`)
    if (c.cellB !== undefined) p.push(`cellB: ${c.cellB}`)
    if (c.same !== undefined) p.push(`same: ${c.same}`)
    p.push(`text: '${c.text.replace(/'/g, "\\'")}'`)
    return p.join(', ')
  }

  out.push(`  publicClues: [`)
  for (const c of pubClues) out.push(`    { id: '${c.id}', source: 'public' as const, ${clueProps(c.data)} },`)
  out.push(`  ],`)
  out.push(`  witnessClues: [`)
  for (const c of witClues) out.push(`    { id: '${c.id}', source: ${c.source}, ${clueProps(c.data)} },`)
  out.push(`  ],`)
  out.push(`  baseAssignments: [`)
  for (let i = 0; i < base.length; i += 10) out.push(`    ${base.slice(i, i + 10).join(', ')},`)
  out.push(`  ],`)
  out.push(`}\n`)
}

writeFileSync('src/colorPuzzles.ts', out.join('\n'))
console.log('Written src/colorPuzzles.ts')
