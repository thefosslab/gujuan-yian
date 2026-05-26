/**
 * Color-block puzzle generator (ternary: cat/cow/empty).
 * Optimized: 3 cats + 3 cows, aggressive pruning.
 */
const N = 20, ROWS = 5, COLS = 4
const bit = (mask, i) => (mask >> i) & 1
const popcount = x => { let c = 0; for (let i = 0; i < N; i++) c += (x >> i) & 1; return c }
const NEIGHBORS = Array.from({ length: N }, (_, i) => {
  const r = Math.floor(i / COLS), c = i % COLS, arr = []
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if (!dr && !dc) continue
    const nr = r + dr, nc = c + dc
    if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS) arr.push(nr * COLS + nc)
  }
  return arr
})
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.random()*i+1|0;[a[i],a[j]]=[a[j],a[i]]}return a}
function countA(cm,km,cells,an){let c=0;for(const i of cells){if(an==='cat')c+=bit(cm,i);else if(an==='cow')c+=bit(km,i);else c+=bit(cm,i)+bit(km,i)}return c}
function cellC(cm,km,i){return bit(cm,i)?'cat':bit(km,i)?'cow':'empty'}

function evalClue(cm,km,colors,c){
  const coC=co=>colors.reduce((a,x,i)=>x===co?[...a,i]:a,[])
  switch(c.kind){
    case'colorCount':return countA(cm,km,coC(c.color),c.animal)===c.count
    case'totalCount':return(c.animal==='cat'?popcount(cm):popcount(km))===c.count
    case'rowCount':{const s=c.row*4;return countA(cm,km,[s,s+1,s+2,s+3],c.animal)===c.count}
    case'colCount':return countA(cm,km,[c.col,c.col+4,c.col+8,c.col+12,c.col+16],c.animal)===c.count
    case'neighborCount':return countA(cm,km,NEIGHBORS[c.target],c.animal)===c.count
    case'cellPair':return(cellC(cm,km,c.cellA)===cellC(cm,km,c.cellB))===c.same
  }
}

// Precompute ALL masks with k bits from 20 bits
function allMasksK(k){
  const r=[];function g(m,s,rem){if(!rem){r.push(m);return}for(let i=s;i<=N-rem;i++)g(m|(1<<i),i+1,rem-1)};g(0,0,k);return r
}
// Masks with k bits from available bits only
function masksKFrom(avail,k){
  const bits=[];for(let i=0;i<N;i++)if((avail>>i)&1)bits.push(i)
  const r=[];function g(m,idx,rem){if(!rem){r.push(m);return}for(let i=idx;i<=bits.length-rem;i++)g(m|(1<<bits[i]),i+1,rem-1)};g(0,0,k);return r
}

function assignColors(){const c=new Array(N),idx=shuffle([...Array(N).keys()]);for(let co=0;co<5;co++)for(let j=0;j<4;j++)c[idx[co*4+j]]=co;return c}

const CN=['零','一','二','三','四','五','六','七','八']
const CNAME=['红','蓝','绿','黄','紫']
const RL=['第1行','第2行','第3行','第4行','第5行']
const CL=['第1列','第2列','第3列','第4列']
const NAMES=['苹果','橘子','柠檬','葡萄','草莓','蓝莓','蜜桃','猕猴桃','西瓜','芒果','香蕉','樱桃','椰子','菠萝','梨子','橄榄','哈密瓜','番茄','牛油果','玉米']
const EMOJI=['🍎','🍊','🍋','🍇','🍓','🫐','🍑','🥝','🍉','🥭','🍌','🍒','🥥','🍍','🍐','🫒','🍈','🍅','🥑','🌽']

function genClues(cm,km,colors){
  const clues=[],coC=co=>colors.reduce((a,x,i)=>x===co?[...a,i]:a,[])
  for(let co=0;co<5;co++){const cells=coC(co)
    for(const an of['cat','cow','any']){const cnt=countA(cm,km,cells,an),nm=an==='cat'?'猫猫':an==='cow'?'牛牛':'动物'
      clues.push({kind:'colorCount',color:co,animal:an,count:cnt,text:`${CNAME[co]}色格子里恰有${CN[cnt]}只${nm}。`})}}
  clues.push({kind:'totalCount',animal:'cat',count:popcount(cm),text:`全场恰有${CN[popcount(cm)]}只猫猫。`})
  clues.push({kind:'totalCount',animal:'cow',count:popcount(km),text:`全场恰有${CN[popcount(km)]}只牛牛。`})
  for(let r=0;r<ROWS;r++){const cells=[r*4,r*4+1,r*4+2,r*4+3]
    for(const an of['cat','cow','any']){const cnt=countA(cm,km,cells,an),nm=an==='cat'?'猫猫':an==='cow'?'牛牛':'动物'
      clues.push({kind:'rowCount',row:r,animal:an,count:cnt,text:`${RL[r]}恰有${CN[cnt]}只${nm}。`})}}
  for(let c=0;c<COLS;c++){const cells=[c,c+4,c+8,c+12,c+16]
    for(const an of['cat','cow','any']){const cnt=countA(cm,km,cells,an),nm=an==='cat'?'猫猫':an==='cow'?'牛牛':'动物'
      clues.push({kind:'colCount',col:c,animal:an,count:cnt,text:`${CL[c]}恰有${CN[cnt]}只${nm}。`})}}
  for(let t=0;t<N;t++)for(const an of['cat','cow','any']){const cnt=countA(cm,km,NEIGHBORS[t],an),nm=an==='cat'?'猫猫':an==='cow'?'牛牛':'动物'
    clues.push({kind:'neighborCount',target:t,animal:an,count:cnt,text:`${NAMES[t]}周围恰有${CN[cnt]}只${nm}。`})}
  for(let a=0;a<N;a++)for(const b of NEIGHBORS[a]){if(b<=a)continue;const same=cellC(cm,km,a)===cellC(cm,km,b)
    clues.push({kind:'cellPair',cellA:a,cellB:b,same,text:same?`${NAMES[a]}和${NAMES[b]}里面藏着相同的东西。`:`${NAMES[a]}和${NAMES[b]}里面藏着不同的东西。`})}
  return clues.filter(c=>evalClue(cm,km,colors,c))
}

function deriveF(asgn){if(!asgn.length)return Array(N).fill(null)
  return Array.from({length:N},(_,i)=>{const fc=bit(asgn[0][0],i),fk=bit(asgn[0][1],i)
    for(let j=1;j<asgn.length;j++){if(bit(asgn[j][0],i)!==fc||bit(asgn[j][1],i)!==fk)return null}
    return fc?'cat':fk?'cow':'empty'})}

function computeBase(colors,pub,nc,nk){
  const catOnly=pub.filter(c=>(c.kind==='totalCount'&&c.animal==='cat')||(c.animal==='cat'&&['colorCount','rowCount','colCount'].includes(c.kind)))
  const cowOnly=pub.filter(c=>(c.kind==='totalCount'&&c.animal==='cow')||(c.animal==='cow'&&['colorCount','rowCount','colCount'].includes(c.kind)))
  const allCM=allMasksK(nc)
  const validCM=allCM.filter(cm=>catOnly.every(c=>evalClue(cm,0,colors,c)))
  const pairs=[]
  for(const cm of validCM){const avail=((1<<N)-1)&~cm
    for(const km of masksKFrom(avail,nk)){
      if(!cowOnly.every(c=>evalClue(cm,km,colors,c)))continue
      if(pub.every(c=>evalClue(cm,km,colors,c)))pairs.push([cm,km])
    }}
  return pairs
}

function tryBuild(cm0,km0,colors){
  const allC=genClues(cm0,km0,colors),nc=popcount(cm0),nk=popcount(km0)
  const colorC=allC.filter(c=>c.kind==='colorCount')
  const countC=allC.filter(c=>['rowCount','colCount'].includes(c.kind))
  for(let att=0;att<30;att++){
    const pub=[],used=new Set()
    const add=c=>{const k=JSON.stringify(c);if(!used.has(k)){used.add(k);pub.push(c);return true}return false}
    const pick=p=>{for(const c of shuffle([...p]))if(add(c))return true;return false}
    add(allC.find(c=>c.kind==='totalCount'&&c.animal==='cat'))
    add(allC.find(c=>c.kind==='totalCount'&&c.animal==='cow'))
    pick(colorC.filter(c=>c.animal==='cat'));pick(colorC.filter(c=>c.animal==='cat'))
    pick(colorC.filter(c=>c.animal==='cow'));pick(colorC.filter(c=>c.animal==='cow'))
    pick(shuffle([...countC,...colorC]))

    const base=computeBase(colors,pub,nc,nk)
    if(base.length<3||base.length>800)continue
    const initF=deriveF(base),initN=initF.filter(x=>x!==null).length
    if(initN<1||initN>5)continue

    const wit=Array(N).fill(null),res=Array(N).fill(null)
    let ms=[...base],fo=deriveF(ms);const q=[]
    for(let i=0;i<N;i++)if(fo[i]!==null)q.push(i)
    let tot=0
    while(q.length&&tot<N){const idx=q.shift();if(res[idx]!==null)continue;res[idx]=fo[idx];tot++
      let best=null,bN=999,bL=1/0
      for(const c of allC){const k=JSON.stringify(c);if(used.has(k))continue
        const nm=ms.filter(([a,b])=>evalClue(a,b,colors,c));if(!nm.length)continue
        const nf=deriveF(nm);let nw=0;for(let i=0;i<N;i++)if(res[i]===null&&fo[i]===null&&nf[i]!==null)nw++
        if(nw>=1&&nw<=4&&(nw<bN||(nw===bN&&nm.length<bL))){best=c;bN=nw;bL=nm.length}}
      if(!best)for(const c of shuffle([...allC])){const k=JSON.stringify(c);if(used.has(k))continue
        const nm=ms.filter(([a,b])=>evalClue(a,b,colors,c));if(nm.length>0&&nm.length<ms.length){best=c;break}}
      if(!best)for(const c of allC){const k=JSON.stringify(c);if(!used.has(k)){best=c;break}}
      if(best){wit[idx]=best;used.add(JSON.stringify(best))
        ms=ms.filter(([a,b])=>evalClue(a,b,colors,best));fo=deriveF(ms)
        for(let i=0;i<N;i++)if(res[i]===null&&fo[i]!==null&&!q.includes(i))q.push(i)}}
    if(tot<N)continue
    for(let i=0;i<N;i++)if(!wit[i]){for(const c of allC){const k=JSON.stringify(c);if(!used.has(k)){wit[i]=c;used.add(k);break}};if(!wit[i])wit[i]=pub[0]}

    let ok=true
    for(let t=0;t<40;t++){const sr=Array(N).fill(null);let sm=[...base],sf=deriveF(sm),pr=true
      while(pr){pr=false;const ca=[];for(let i=0;i<N;i++)if(sr[i]===null&&sf[i]!==null)ca.push(i)
        if(!ca.length)break;shuffle(ca);sr[ca[0]]=sf[ca[0]]
        sm=sm.filter(([a,b])=>evalClue(a,b,colors,wit[ca[0]]));sf=deriveF(sm);pr=true}
      if(sr.some(s=>s===null)){ok=false;break}}
    if(!ok)continue
    let d=0,dm=[...base],df=deriveF(dm),dr=Array(N).fill(null)
    while(true){const ba=[];for(let i=0;i<N;i++)if(dr[i]===null&&df[i]!==null)ba.push(i)
      if(!ba.length)break;d++;for(const i of ba){dr[i]=df[i];dm=dm.filter(([a,b])=>evalClue(a,b,colors,wit[i]))};df=deriveF(dm)}
    return{publicClues:pub,witnessAssignment:wit,baseAssignments:base,chainDepth:d,initCount:initN}}
  return null}

const THEMES=[
  {key:'color1',title:'水果捉迷藏',chapter:'猫牛在哪里',premise:'20个彩色水果盒子排成方阵，有些藏着猫猫，有些藏着牛牛，剩下的是空的。根据颜色线索推理每个盒子里藏了什么！'},
  {key:'color2',title:'彩虹侦探社',chapter:'色块密码',premise:'五颜六色的格子里暗藏玄机——猫猫和牛牛混迹其中。颜色就是最大的线索，仔细推理每一格的真面目。'},
]

async function main(){
  console.log('=== Color Block Puzzle Generator ===\n')
  for(const theme of THEMES){
    console.log(`--- ${theme.title} (${theme.key}) ---`)
    let best=null
    for(let round=0;round<500;round++){
      const nc=3,nk=3
      const colors=assignColors()
      const idx=shuffle([...Array(N).keys()])
      let cm=0,km=0
      for(let i=0;i<nc;i++)cm|=(1<<idx[i])
      for(let i=nc;i<nc+nk;i++)km|=(1<<idx[i])
      const r=tryBuild(cm,km,colors)
      if(!r)continue
      if(!best||r.chainDepth>best.chainDepth){best={...r,catMask:cm,cowMask:km,colors,nc,nk}
        console.log(`  Round ${round}: chain=${r.chainDepth}, init=${r.initCount}, base=${r.baseAssignments.length}`)}
      if(best.chainDepth>=6)break}
    if(!best){console.log('  FAILED');continue}
    console.log(`  BEST: chain=${best.chainDepth}, init=${best.initCount}\n`)
    console.log(`=== ${theme.key} ===`)
    console.log(`COLORS|${JSON.stringify(best.colors)}`)
    console.log(`CATCOUNT|${best.nc}`)
    console.log(`COWCOUNT|${best.nk}`)
    for(let i=0;i<N;i++){const ct=bit(best.catMask,i)?'cat':bit(best.cowMask,i)?'cow':'empty'
      console.log(`CELL|${i}|${EMOJI[i]}|${NAMES[i]}|${ct}`)}
    for(let pi=0;pi<best.publicClues.length;pi++)console.log(`PUB|pub-${pi}|${JSON.stringify(best.publicClues[pi])}`)
    for(let i=0;i<N;i++)console.log(`WIT|w-${i}|${i}|${JSON.stringify(best.witnessAssignment[i])}`)
    const flat=[];for(const[a,b]of best.baseAssignments){flat.push(a);flat.push(b)}
    console.log(`BASE|${JSON.stringify(flat)}\n`)}
}
main()
