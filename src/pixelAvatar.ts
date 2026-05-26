function djb2(s: string): number {
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0
  return h
}

const PALETTES: Record<string, [string, string, string]> = {
  bianjing: ['#d4a853', '#f5d48b', '#1c1810'],
  sanguo:   ['#d94040', '#f07070', '#1c0a0a'],
  honglou:  ['#d46a90', '#f0a0b8', '#1c0a14'],
  shuihu:   ['#4098d4', '#70c0f0', '#0a1420'],
  xiyou:    ['#d8952a', '#f0c060', '#1c1208'],
  fengshen: ['#8850b0', '#b080d8', '#140a20'],
  liaozhai: ['#30b090', '#60d8b8', '#0a1c14'],
  cat1:     ['#e89030', '#f8c070', '#1c1408'],
  cat2:     ['#e89030', '#f8c070', '#1c1408'],
}

const cache = new Map<string, string>()

export function pixelAvatar(name: string, theme: string): string {
  const key = `${theme}:${name}`
  const hit = cache.get(key)
  if (hit) return hit

  const h1 = djb2(name)
  const h2 = djb2(name + '#')

  const bit = (idx: number) => ((idx < 32 ? h1 : h2) >>> (idx % 32)) & 1

  const [fg, hi, bg] = PALETTES[theme] ?? ['#999', '#ccc', '#1a1a1a']

  const COLS = 7, ROWS = 9, PX = 3, PAD = 2
  const W = COLS * PX + PAD * 2
  const H = ROWS * PX + PAD * 2

  let rects = ''
  let filled = 0

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c <= 3; c++) {
      const idx = r * 4 + c
      if (!bit(idx)) continue

      filled++
      const useHi = ((h2 >>> ((r * 3 + c) % 32)) & 3) === 0
      const color = useHi ? hi : fg

      const x = PAD + c * PX
      const y = PAD + r * PX
      rects += `<rect x="${x}" y="${y}" width="${PX}" height="${PX}" fill="${color}"/>`

      if (c < 3) {
        rects += `<rect x="${PAD + (COLS - 1 - c) * PX}" y="${y}" width="${PX}" height="${PX}" fill="${color}"/>`
        filled++
      }
    }
  }

  if (filled < 10) {
    for (let r = 2; r < 7; r++) {
      const x = PAD + 3 * PX
      const y = PAD + r * PX
      rects += `<rect x="${x}" y="${y}" width="${PX}" height="${PX}" fill="${fg}"/>`
    }
  }

  const svg = `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">` +
    `<rect width="${W}" height="${H}" rx="3" fill="${bg}"/>` +
    rects +
    `</svg>`
  )}`

  cache.set(key, svg)
  return svg
}
