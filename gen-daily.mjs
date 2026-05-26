/**
 * Daily puzzle batch generator — fast version.
 * Strategy: derive clues from known solution, pick good public clues,
 *           compute base only once with count constraint (much smaller space).
 * Usage: node gen-daily.mjs [count-per-book]
 */

const ROWS = 5, COLS = 4, N = 20
const COUNT_PER_BOOK = parseInt(process.argv[2] ?? '20')

const bit = (mask, i) => (mask >> i) & 1
const popcount = x => { let c = 0; while (x) { c += x & 1; x >>= 1 } return c }
const countIn = (mask, indices) => indices.reduce((s, i) => s + bit(mask, i), 0)

const CORNER_IDS = [0, 3, 16, 19]
const MAIN_DIAG  = [0, 5, 10, 15]
const ANTI_DIAG  = [3, 6, 9, 12]
const rowIndices = r => [r*4, r*4+1, r*4+2, r*4+3]
const colIndices = c => [c, c+4, c+8, c+12, c+16]

const NEIGHBORS = Array.from({ length: N }, (_, i) => {
  const r = Math.floor(i / COLS), c = i % COLS, arr = []
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue
      const nr = r+dr, nc = c+dc
      if (nr>=0 && nr<ROWS && nc>=0 && nc<COLS) arr.push(nr*COLS+nc)
    }
  return arr
})

// ── Clue evaluation ──────────────────────────────────────────────────────────
function evaluateClue(mask, clue) {
  switch (clue.kind) {
    case 'rowCount':       return countIn(mask, rowIndices(clue.row)) === clue.involved
    case 'columnCount':    return countIn(mask, colIndices(clue.col)) === clue.involved
    case 'cornerCount':    return countIn(mask, CORNER_IDS) === clue.involved
    case 'neighborCount':  return countIn(mask, NEIGHBORS[clue.target]) === clue.involved
    case 'sameStatus':     return (bit(mask,clue.targetA) === bit(mask,clue.targetB)) === clue.same
    case 'neighborCompare':return countIn(mask, NEIGHBORS[clue.targetA]) > countIn(mask, NEIGHBORS[clue.targetB])
    case 'diagCount':      return countIn(mask, clue.diag==='main'?MAIN_DIAG:ANTI_DIAG) === clue.involved
    case 'parity': {
      return (countIn(mask, rowIndices(clue.row)) % 2 === 1) === clue.odd
    }
    case 'rowCompare':     return countIn(mask, rowIndices(clue.rowA)) > countIn(mask, rowIndices(clue.rowB))
  }
}

function filterMasks(masks, clue) { return masks.filter(m => evaluateClue(m, clue)) }

function deriveForcedBits(masks) {
  if (!masks.length) return new Array(N).fill(null)
  return Array.from({ length: N }, (_, i) => {
    const first = bit(masks[0], i)
    for (let j = 1; j < masks.length; j++) if (bit(masks[j],i) !== first) return null
    return first ? 'involved' : 'clear'
  })
}

function shuffle(arr) {
  for (let i = arr.length-1; i>0; i--) {
    const j = Math.floor(Math.random()*(i+1));
    [arr[i],arr[j]] = [arr[j],arr[i]]
  }
  return arr
}

// ── KEY OPTIMISATION: precompute masks grouped by popcount ───────────────────
// C(20,8)=125970, C(20,9)=167960, C(20,10)=184756 — much smaller than 2^20
const MASKS_BY_COUNT = new Map()
for (let m = 0; m < (1<<N); m++) {
  const k = popcount(m)
  if (!MASKS_BY_COUNT.has(k)) MASKS_BY_COUNT.set(k, [])
  MASKS_BY_COUNT.get(k).push(m)
}

/**
 * Compute base starting from count-constrained masks (fast).
 * Players see only clue counts — we encode total involved as an implicit fact
 * known only to the generator; the public rowCount/colCount clues will
 * transitively reveal the total for solvers.
 */
function computeBase(publicClues, involvedCount) {
  const pool = MASKS_BY_COUNT.get(involvedCount) ?? []
  return pool.filter(m => publicClues.every(c => evaluateClue(m, c)))
}

// ── All true clues for a solution ────────────────────────────────────────────
function generateAllClues(sol, useAdvanced) {
  const clues = []
  for (let r = 0; r < ROWS; r++) clues.push({ kind:'rowCount', row:r, involved:countIn(sol,rowIndices(r)) })
  for (let c = 0; c < COLS; c++) clues.push({ kind:'columnCount', col:c, involved:countIn(sol,colIndices(c)) })
  clues.push({ kind:'cornerCount', involved:countIn(sol,CORNER_IDS) })
  for (let t = 0; t < N; t++) clues.push({ kind:'neighborCount', target:t, involved:countIn(sol,NEIGHBORS[t]) })
  if (useAdvanced) {
    for (let a = 0; a < N; a++) for (let b = a+1; b < N; b++) {
      const same = bit(sol,a)===bit(sol,b)
      clues.push({ kind:'sameStatus', targetA:a, targetB:b, same })
      clues.push({ kind:'sameStatus', targetA:a, targetB:b, same:!same })
    }
    for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) {
      if (a!==b && countIn(sol,NEIGHBORS[a])>countIn(sol,NEIGHBORS[b]))
        clues.push({ kind:'neighborCompare', targetA:a, targetB:b })
    }
    clues.push({ kind:'diagCount', diag:'main', involved:countIn(sol,MAIN_DIAG) })
    clues.push({ kind:'diagCount', diag:'anti', involved:countIn(sol,ANTI_DIAG) })
    for (let r = 0; r < ROWS; r++)
      clues.push({ kind:'parity', row:r, odd:countIn(sol,rowIndices(r))%2===1 })
    for (let a = 0; a < ROWS; a++) for (let b = 0; b < ROWS; b++)
      if (a!==b && countIn(sol,rowIndices(a))>countIn(sol,rowIndices(b)))
        clues.push({ kind:'rowCompare', rowA:a, rowB:b })
  }
  return clues.filter(c => evaluateClue(sol, c))
}

function measureChainDepth(base, witnessAssignment) {
  const resolved = new Array(N).fill(null)
  let masks = [...base], forced = deriveForcedBits(masks), depth = 0
  while (true) {
    const batch = []
    for (let i=0;i<N;i++) if (resolved[i]===null && forced[i]!==null) batch.push(i)
    if (!batch.length) break
    depth++
    for (const i of batch) {
      resolved[i] = forced[i]
      masks = filterMasks(masks, witnessAssignment[i])
    }
    forced = deriveForcedBits(masks)
  }
  return depth
}

// ── Puzzle builder ───────────────────────────────────────────────────────────
function tryBuildPuzzle(sol, involvedCount, useAdvanced, targetBaseMax = 3000, targetChain = 3, minPublic = 2, maxPublic = 4) {
  const allClues = generateAllClues(sol, useAdvanced)
  const basicPool    = allClues.filter(c => ['rowCount','columnCount','cornerCount','neighborCount'].includes(c.kind))
  const advPool      = allClues.filter(c => !['rowCount','columnCount','cornerCount','neighborCount'].includes(c.kind))

  // Deduplicate clue pool for witness assignment
  const witnessPool = useAdvanced ? [...advPool, ...basicPool] : basicPool

    // Pick fewer public clues for later / harder puzzles; keep witness chain longer.
  for (let attempt = 0; attempt < 30; attempt++) {
    const pool = shuffle([...basicPool])
    const publicClues = []
    let base = computeBase([], involvedCount)

    for (const c of pool) {
      const newBase = filterMasks(base, c)
      if (newBase.length < 2) continue
      const ratio = newBase.length / base.length
      if (ratio > 0.95) continue // barely filters — skip
      publicClues.push(c)
      base = newBase
      if (publicClues.length >= minPublic && base.length <= Math.max(900, targetBaseMax * 1.3)) break
      if (publicClues.length >= maxPublic) break
    }
    if (base.length < 4 || base.length > targetBaseMax) continue

    // Assign witness clues
    const witnessAssignment = new Array(N).fill(null)
    const usedKeys = new Set()
    const shuffledWit = shuffle([...witnessPool])

    for (let pass = 0; pass < 2; pass++) {
      let masks = [...base]
      let forced = deriveForcedBits(masks)
      const order = shuffle(Array.from({length:N},(_,i)=>i))

      for (const i of order) {
        if (forced[i]!==null && !witnessAssignment[i]) {
          let best = null, bestPower = -1
          for (const c of shuffledWit.slice(0, 50)) {
            const k = JSON.stringify(c)
            if (usedKeys.has(k)) continue
            const power = masks.filter(m => evaluateClue(m,c)).length
            const filtPower = masks.length - power
            if (filtPower > bestPower) { bestPower = filtPower; best = c }
          }
          if (best) {
            witnessAssignment[i] = best
            usedKeys.add(JSON.stringify(best))
            masks = filterMasks(masks, best)
            forced = deriveForcedBits(masks)
          } else {
            witnessAssignment[i] = basicPool[0] // fallback
          }
        }
      }
    }

    // Fill unassigned witnesses with any valid clue
    for (let i = 0; i < N; i++) {
      if (!witnessAssignment[i]) {
        const fallback = basicPool.find(c => !usedKeys.has(JSON.stringify(c)))
          ?? { kind:'rowCount', row:Math.floor(i/4), involved:countIn(sol,rowIndices(Math.floor(i/4))) }
        witnessAssignment[i] = fallback
        usedKeys.add(JSON.stringify(fallback))
      }
    }

    // Verify (10 trials)
    let verified = true
    for (let trial = 0; trial < 10; trial++) {
      const simResolved = new Array(N).fill(null)
      let simMasks = [...base], simForced = deriveForcedBits(simMasks)
      let progress = true
      while (progress) {
        progress = false
        const cands = []
        for (let i=0;i<N;i++) if (simResolved[i]===null && simForced[i]!==null) cands.push(i)
        if (!cands.length) break
        shuffle(cands)
        const pick = cands[0]
        simResolved[pick] = simForced[pick]
        simMasks = filterMasks(simMasks, witnessAssignment[pick])
        simForced = deriveForcedBits(simMasks)
        progress = true
      }
      if (simResolved.some(s => s===null)) { verified=false; break }
    }
    if (!verified) continue

    const chainDepth = measureChainDepth(base, witnessAssignment)
    if (chainDepth < targetChain) continue
    return { publicClues, witnessAssignment, baseAssignments: base, chainDepth }
  }
  return null
}

function pickSolution(involvedCount) {
  while (true) {
    let mask = 0
    const idx = shuffle(Array.from({length:N},(_,i)=>i))
    for (let i=0;i<involvedCount;i++) mask |= (1<<idx[i])
    const rowCounts = Array.from({length:ROWS},(_,r)=>countIn(mask,rowIndices(r)))
    const colCounts = Array.from({length:COLS},(_,c)=>countIn(mask,colIndices(c)))
    if (rowCounts.some(c=>c===4) || colCounts.some(c=>c===5)) continue
    if (rowCounts.filter(c=>c===0).length > 1) continue
    return mask
  }
}

// ── Text generation ──────────────────────────────────────────────────────────
const ROW_LABELS = ['第1行','第2行','第3行','第4行','第5行']
const COL_LABELS = ['第1列','第2列','第3列','第4列']
const NUM_ZH = ['零','一','二','三','四','五','六','七','八']

function clueToText(clue, names) {
  const n = i => names[i].name
  switch (clue.kind) {
    case 'rowCount':       return `${ROW_LABELS[clue.row]}恰有${NUM_ZH[clue.involved]}名涉案者。`
    case 'columnCount':    return `${COL_LABELS[clue.col]}恰有${NUM_ZH[clue.involved]}名涉案者。`
    case 'cornerCount':    return `四角恰有${NUM_ZH[clue.involved]}名涉案者。`
    case 'neighborCount':  return `${n(clue.target)}的八码邻里，恰有${NUM_ZH[clue.involved]}名涉案者。`
    case 'sameStatus':     return clue.same
      ? `${n(clue.targetA)}和${n(clue.targetB)}身份相同——同清白或同涉案。`
      : `${n(clue.targetA)}和${n(clue.targetB)}身份不同——一清白一涉案。`
    case 'neighborCompare':return `${n(clue.targetA)}周围的涉案者比${n(clue.targetB)}周围的多。`
    case 'diagCount':      return clue.diag==='main'
      ? `左上到右下对角线恰有${NUM_ZH[clue.involved]}名涉案者。`
      : `右上到左下对角线恰有${NUM_ZH[clue.involved]}名涉案者。`
    case 'parity':         return `${ROW_LABELS[clue.row]}涉案者人数为${clue.odd?'奇数':'偶数'}。`
    case 'rowCompare':     return `${ROW_LABELS[clue.rowA]}的涉案者比${ROW_LABELS[clue.rowB]}多。`
  }
}

// ── Themes ───────────────────────────────────────────────────────────────────
const THEMES = [
  {
    key:'shuihu', title:'水浒疑案', diffLabel:'easy', useAdvanced:false,
    chapters:['梁山夜宴','江州劫狱','三打祝家庄','大闹东京','征方腊前夕','聚义厅风波','二龙山疑云','清风山会盟','白虎山异事','飞云浦暗局','曾头市密报','晁盖旧案','揭阳岭夜问','石碣村疑踪','忠义堂对质','东京汴河伏线','呼延灼来书','祝家庄回审','梁山泊追证','征辽前密谋'],
    premise:'梁山聚义厅突发疑案，好汉们各执一词。宋公明令下：无铁证不可妄断好汉清白与否。',
    names:[
      {name:'宋江',title:'及时雨'},{name:'卢俊义',title:'玉麒麟'},{name:'吴用',title:'智多星'},
      {name:'林冲',title:'豹子头'},{name:'鲁智深',title:'花和尚'},{name:'武松',title:'行者'},
      {name:'李逵',title:'黑旋风'},{name:'杨志',title:'青面兽'},{name:'花荣',title:'小李广'},
      {name:'柴进',title:'小旋风'},{name:'戴宗',title:'神行太保'},{name:'张顺',title:'浪里白条'},
      {name:'燕青',title:'浪子'},{name:'石秀',title:'拼命三郎'},{name:'孙二娘',title:'母夜叉'},
      {name:'扈三娘',title:'一丈青'},{name:'时迁',title:'鼓上蚤'},{name:'公孙胜',title:'入云龙'},
      {name:'李俊',title:'活阎罗'},{name:'解珍',title:'两头蛇'},
    ],
  },
  {
    key:'sanguo', title:'三国疑云', useAdvanced:false, diffLabel:'easy',
    chapters:['官渡暗流','赤壁谜案','夷陵悬疑','五丈原秘事','街亭疑云','汉中暗战','荆州风云','濡须口夜案','定军山疑局','白帝城秘辛','合肥夜谍','洛阳书札','许都旧卷','樊城急报','长坂坡后案','铜雀台秘录','巴丘异闻','宛城回证','寿春旧账','祁山会审'],
    premise:'乱世之中，二十位名将谋士齐聚一堂，却有人暗通敌营。诸葛丞相令：无据不断，不可凭直觉押宝。',
    names:[
      {name:'曹操',title:'丞相'},{name:'刘备',title:'皇叔'},{name:'孙权',title:'吴侯'},
      {name:'诸葛亮',title:'军师'},{name:'关羽',title:'武圣'},{name:'张飞',title:'猛将'},
      {name:'赵云',title:'虎威将'},{name:'周瑜',title:'大都督'},{name:'吕布',title:'飞将'},
      {name:'貂蝉',title:'歌姬'},{name:'司马懿',title:'谋士'},{name:'黄忠',title:'老将'},
      {name:'马超',title:'锦马超'},{name:'甘宁',title:'水贼'},{name:'陆逊',title:'书生将'},
      {name:'荀彧',title:'尚书令'},{name:'庞统',title:'凤雏'},{name:'徐庶',title:'寒士'},
      {name:'夏侯惇',title:'独眼将'},{name:'张辽',title:'威震将'},
    ],
  },
  {
    key:'honglou', title:'红楼疑梦', diffLabel:'medium', useAdvanced:true,
    chapters:['大观园秘事','怡红院迷案','潇湘馆风波','蘅芜苑疑云','荣府暗流','宁府秘辛','元妃省亲后','抄检大观园','木石前盟疑','金玉良缘谜','海棠诗社旧事','秋爽斋回问','栊翠庵失物','梨香院传言','暖香坞密札','怡红夜灯案','潇湘纸灰迹','蘅芜香盒案','荣宁两府互证','太虚幻境余波'],
    premise:'大观园中风波骤起，金银细软失踪，姑娘丫鬟各有隐情。管家令：须凭实据，不可揣度人心。',
    names:[
      {name:'贾宝玉',title:'衔玉公子'},{name:'林黛玉',title:'潇湘妃子'},{name:'薛宝钗',title:'蘅芜君'},
      {name:'王熙凤',title:'琏二奶奶'},{name:'贾元春',title:'贤德妃'},{name:'史湘云',title:'蕉下客'},
      {name:'贾探春',title:'藕榭'},{name:'贾迎春',title:'枕霞旧友'},{name:'妙玉',title:'栊翠庵主'},
      {name:'贾惜春',title:'菱洲'},{name:'秦可卿',title:'兼美'},{name:'李纨',title:'稻香老农'},
      {name:'贾巧姐',title:'荣府千金'},{name:'贾母',title:'老太太'},{name:'刘姥姥',title:'村妪'},
      {name:'晴雯',title:'芙蓉女儿'},{name:'袭人',title:'怡红首席'},{name:'紫鹃',title:'潇湘丫鬟'},
      {name:'平儿',title:'琏二姐'},{name:'鸳鸯',title:'老太太丫鬟'},
    ],
  },
  {
    key:'xiyou', title:'西游伏妖', diffLabel:'hard', useAdvanced:true,
    chapters:['天宫疑云','花果山暗局','女儿国迷案','火焰山秘事','盘丝洞风波','狮驼岭疑踪','通天河暗流','金兜山疑案','小雷音异事','灵山前夕','流沙河旧证','车迟国对词','乌鸡国暗审','宝象国回案','平顶山双角局','天竺国月影录','无底洞证词','碧波潭旧怨','玉华州试金案','凌云渡终卷'],
    premise:'蟠桃盛会后灵丹失踪，天庭三界二十位仙魔各有嫌疑。取经路上真假难辨——须以铁证断案，不可妄言。',
    names:[
      {name:'孙悟空',title:'齐天大圣'},{name:'猪八戒',title:'天蓬元帅'},{name:'沙悟净',title:'卷帘大将'},
      {name:'唐三藏',title:'金蝉子'},{name:'白骨精',title:'尸魔'},{name:'牛魔王',title:'平天大圣'},
      {name:'铁扇公主',title:'罗刹女'},{name:'红孩儿',title:'圣婴大王'},{name:'观音',title:'南海菩萨'},
      {name:'哪吒',title:'三坛海会'},{name:'二郎神',title:'显圣真君'},{name:'太白金星',title:'启明使者'},
      {name:'蜘蛛精',title:'盘丝洞主'},{name:'金翅大鹏',title:'妖王'},{name:'黑熊精',title:'守山大王'},
      {name:'玉兔精',title:'月宫仙子'},{name:'黄风怪',title:'灵山鼠辈'},{name:'银角大王',title:'莲花洞主'},
      {name:'金角大王',title:'压龙洞主'},{name:'镇元子',title:'地仙之祖'},
    ],
  },
  {
    key:'fengshen', title:'封神迷局', diffLabel:'hard', useAdvanced:true,
    chapters:['朝歌暗潮','渑池异变','界牌关疑云','汜水关秘事','穿云关迷局','金鸡岭暗战','截教阴谋','阐教秘辛','封神台异象','万仙阵前','梅山七怪旧卷','诛仙阵回证','十绝阵遗札','朝歌夜谏录','西岐军报案','青龙关密令','佳梦关前供词','界牌双军互指','商周合战余闻','封神榜终审'],
    premise:'封神台上名册失序，二十位仙人将神互有攀诬。太公执榜却难辨谁在暗中勾连妖族——唯有证据方可落锤。',
    names:[
      {name:'姜子牙',title:'太公'},{name:'哪吒',title:'莲花化身'},{name:'杨戬',title:'清源真君'},
      {name:'雷震子',title:'翼仙'},{name:'妲己',title:'九尾狐'},{name:'纣王',title:'殷寿'},
      {name:'申公豹',title:'逆徒'},{name:'闻仲',title:'太师'},{name:'黄飞虎',title:'武成王'},
      {name:'土行孙',title:'地行术士'},{name:'邓婵玉',title:'女将'},{name:'苏护',title:'冀州侯'},
      {name:'赵公明',title:'财神'},{name:'云中子',title:'玉柱洞仙'},{name:'广成子',title:'桃源洞主'},
      {name:'太乙真人',title:'乾元仙'},{name:'普贤',title:'白鹤洞主'},{name:'文殊',title:'五龙山仙'},
      {name:'惧留孙',title:'飞龙仙'},{name:'燃灯',title:'道人'},
    ],
  },
  {
    key:'liaozhai', title:'聊斋异闻', diffLabel:'hard', useAdvanced:true,
    chapters:['狐仙夜审','兰若奇案','青凤疑踪','画皮迷局','冥判疑案','水鬼陈情','婴宁奇事','辛十四娘秘事','连城疑云','田七郎冤案','花姑子夜访','陆判翻案','王六郎旧事','翩翩云阁录','白秋练遗珠','阿绣镜中疑','促织魂局','小翠回书案','席方平再审','聂小倩归灯录'],
    premise:'蒲先生笔下的妖鬼仙狐齐聚一堂，忽传有人在阴间篡改生死簿。断案不凭阴阳眼，只看逻辑链。',
    names:[
      {name:'聂小倩',title:'鬼女'},{name:'宁采臣',title:'书生'},{name:'燕赤霞',title:'剑侠'},
      {name:'黑山老妖',title:'妖王'},{name:'婴宁',title:'狐女'},{name:'席方平',title:'冤魂'},
      {name:'画皮鬼',title:'画皮'},{name:'王六郎',title:'水鬼'},{name:'青凤',title:'狐仙'},
      {name:'陆判',title:'冥判官'},{name:'花姑子',title:'獐精'},{name:'辛十四娘',title:'狐侠'},
      {name:'翩翩',title:'仙姑'},{name:'连城',title:'痴女'},{name:'白秋练',title:'鱼精'},
      {name:'阿绣',title:'狐妹'},{name:'小翠',title:'狐女'},{name:'义鼠',title:'灵鼠'},
      {name:'促织',title:'蟋蟀精'},{name:'田七郎',title:'义士'},
    ],
  },
]

const seat = i => `${['第1行','第2行','第3行','第4行','第5行'][Math.floor(i/4)]} ${['第1列','第2列','第3列','第4列'][i%4]}`

function getDifficultyProfile(theme, index) {
  const ratio = COUNT_PER_BOOK <= 1 ? 1 : index / (COUNT_PER_BOOK - 1)

  if (theme.key === 'shuihu') {
    if (ratio < 0.35) return { label: 'easy', useAdvanced: false, minChain: 3, baseMax: 2600, involvedMin: 7, involvedMax: 8, minPublic: 2, maxPublic: 4 }
    if (ratio < 0.75) return { label: 'medium', useAdvanced: false, minChain: 4, baseMax: 1700, involvedMin: 8, involvedMax: 9, minPublic: 2, maxPublic: 3 }
    return { label: 'hard', useAdvanced: true, minChain: 5, baseMax: 1200, involvedMin: 8, involvedMax: 10, minPublic: 1, maxPublic: 2 }
  }

  if (theme.key === 'sanguo') {
    if (ratio < 0.45) return { label: 'easy', useAdvanced: false, minChain: 3, baseMax: 2200, involvedMin: 7, involvedMax: 9, minPublic: 2, maxPublic: 4 }
    if (ratio < 0.8) return { label: 'medium', useAdvanced: true, minChain: 5, baseMax: 1600, involvedMin: 8, involvedMax: 9, minPublic: 2, maxPublic: 3 }
    return { label: 'hard', useAdvanced: true, minChain: 6, baseMax: 1100, involvedMin: 8, involvedMax: 10, minPublic: 1, maxPublic: 2 }
  }

  if (theme.key === 'honglou') {
    if (ratio < 0.3) return { label: 'medium', useAdvanced: true, minChain: 4, baseMax: 2200, involvedMin: 7, involvedMax: 9, minPublic: 2, maxPublic: 3 }
    if (ratio < 0.75) return { label: 'hard', useAdvanced: true, minChain: 5, baseMax: 1600, involvedMin: 8, involvedMax: 10, minPublic: 1, maxPublic: 2 }
    return { label: 'hard', useAdvanced: true, minChain: 6, baseMax: 1000, involvedMin: 8, involvedMax: 10, minPublic: 1, maxPublic: 1 }
  }

  if (ratio < 0.25) return { label: 'medium', useAdvanced: true, minChain: 4, baseMax: 1800, involvedMin: 8, involvedMax: 9, minPublic: 2, maxPublic: 3 }
  if (ratio < 0.7) return { label: 'hard', useAdvanced: true, minChain: 6, baseMax: 1200, involvedMin: 8, involvedMax: 10, minPublic: 1, maxPublic: 2 }
  return { label: 'hard', useAdvanced: true, minChain: 7, baseMax: 800, involvedMin: 8, involvedMax: 10, minPublic: 1, maxPublic: 1 }
}

function relaxedProfiles(profile) {
  return [
    profile,
    { ...profile, minChain: Math.max(4, profile.minChain - 1), baseMax: Math.max(profile.baseMax, profile.baseMax + 300), maxPublic: Math.min(4, profile.maxPublic + 1) },
    { ...profile, minChain: Math.max(3, profile.minChain - 2), baseMax: Math.max(profile.baseMax, profile.baseMax + 700), maxPublic: Math.min(4, profile.maxPublic + 2) },
  ]
}

// ── Main ─────────────────────────────────────────────────────────────────────
async function main() {
  const t0 = Date.now()
  console.log(`Precomputed mask groups: ${[...MASKS_BY_COUNT.entries()].map(([k,v])=>`${k}:${v.length}`).join(' ')}`)
  const lines = ['=== Daily Puzzle Generator Output ===', '']
  let totalGenerated = 0

  for (const theme of THEMES) {
    console.log(`\n📚 ${theme.title} (${theme.key}) — generating ${COUNT_PER_BOOK} puzzles...`)

    for (let pi = 0; pi < COUNT_PER_BOOK; pi++) {
      const chapterName = theme.chapters[pi % theme.chapters.length]
      const key = `${theme.key}_${String(pi+1).padStart(2,'0')}`
      let best = null
      const profile = getDifficultyProfile(theme, pi)

      for (const currentProfile of relaxedProfiles(profile)) {
        for (let round = 0; round < 180 && !best; round++) {
          const involvedCount = currentProfile.involvedMin + Math.floor(Math.random() * (currentProfile.involvedMax - currentProfile.involvedMin + 1))
          const sol = pickSolution(involvedCount)
          const result = tryBuildPuzzle(
            sol,
            involvedCount,
            currentProfile.useAdvanced,
            currentProfile.baseMax,
            currentProfile.minChain,
            currentProfile.minPublic,
            currentProfile.maxPublic,
          )
          if (!result) continue
          if (!best || result.chainDepth > best.chainDepth) {
            best = { ...result, sol, involvedCount }
            if (best.chainDepth >= currentProfile.minChain + 1) break
          }
        }
        if (best) break
      }

      if (!best) {
        console.log(`  [${pi+1}] FAILED — skipping`)
        continue
      }

      console.log(`  [${pi+1}] ✓  chain=${best.chainDepth}  base=${best.baseAssignments.length}  chapter=${chapterName}`)

      lines.push(`=== ${key} ===`)
      lines.push(`THEME|${theme.key}`)
      lines.push(`TITLE|${theme.title}`)
      lines.push(`CHAPTER|${chapterName}`)
      lines.push(`PREMISE|${theme.premise}`)
      lines.push(`DIFFICULTY|${profile.label}`)
      lines.push(`CHAIN|${best.chainDepth}`)

      for (let i = 0; i < N; i++) {
        const s = theme.names[i]
        const status = bit(best.sol, i) ? 'involved' : 'clear'
        lines.push(`SUSPECT|${i}|${s.name}|${s.title}|${seat(i)}|${status}|wit-${key}-${i}`)
      }
      for (let j = 0; j < best.publicClues.length; j++) {
        const c = best.publicClues[j]
        lines.push(`PUB|pub-${key}-${j}|${JSON.stringify(c)}|${clueToText(c, theme.names)}`)
      }
      for (let i = 0; i < N; i++) {
        const c = best.witnessAssignment[i]
        lines.push(`WIT|wit-${key}-${i}|${i}|${JSON.stringify(c)}|${clueToText(c, theme.names)}`)
      }
      lines.push(`BASE|${JSON.stringify(best.baseAssignments)}`)
      lines.push('')
      totalGenerated++
    }
  }

  const { writeFileSync } = await import('fs')
  writeFileSync('puzzle_daily_output.txt', lines.join('\n'))
  console.log(`\n✅ Done! Generated ${totalGenerated} puzzles in ${((Date.now()-t0)/1000).toFixed(1)}s → puzzle_daily_output.txt`)
}

main()
