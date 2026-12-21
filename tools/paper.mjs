// Rebuild the article and its print counterpart from the same Markdown and CSVs.
import {readFile, writeFile} from 'node:fs/promises'
import {marked} from 'marked'
import {browser, start} from './server.mjs'

const read = name => readFile(name, 'utf8')
const source = await read('paper/paper-zh.md')
const sections = source.trim().split(/^##? (?=\d+ )|^### (?=\d+\.\d+ )/m)
const [title, subtitle, meta] = sections.shift().trim().replace(/^# /,'').split(/\n\n+/)
const parts = new Map(), toc = []
for (const section of sections) {
  const [,key,heading,body] = section.match(/^([\d.]+) (.+)\n([\s\S]*)/)
  const level = key.includes('.') ? 3 : 2
  if (level === 2) toc.push([key,heading])
  let n=0
  const text = marked.parse(body.trim())
    .replace(/〔([\d，–]+)〕/g, (_,nums) => '<sup>〔'+nums.replace(/\d+/g,i=>'<a href="#ref-'+i+'">'+i+'</a>')+'〕</sup>')
    .replace(/([\u4e00-\u9fff]{2,4}。)(<sup>.+?<\/sup>)/g,'<span class="keep">$1$2</span>')
    .replace(/<\/a>。([^<]+)。<\/li>/g,'</a>。<span class="journal">$1。</span></li>')
    .replace(/<li>/g, () => key==='11' ? '<li id="ref-'+(++n)+'">' : '<li>')
  parts.set(key, '<section id="s'+key+'"><h'+level+'><span>'+key.padStart(2,'0')+'</span>'+heading+'</h'+level+'>'+text+'</section>')
}
const chunk = (...keys) => keys.map(k => {
  if (!parts.has(k)) throw Error('Unknown section '+k)
  const result = parts.get(k)
  parts.delete(k)
  return result
}).join('\n')

// Numeric simulation tables have no quoted fields. Never interpolate missing cases.
async function table(name) {
  const [fields, ...rows] = (await read('data/simulated/'+name+'.csv')).trim().split(/\r?\n/)
  const cols=fields.split(',')
  return rows.map(row=>{
    const arr=row.split(',')
    if (arr.length!==cols.length) throw Error('Unexpected CSV syntax')
    return Object.fromEntries(cols.map((key,i)=>[key, arr[i]]))
  })
}
const positions = (await table('posture')).filter(r=>r.posture==='standing' && r.breath==='natural' && +r.pelvis===0 && +r.trunk===0 && +r.effort===50)
const plans = (await table('fatigue')).filter(r=>r.scenario==='base' && +r.effort===50 && r.rest===r.hold && +r.duration===100).sort((a,b)=>a.hold-b.hold)
if (positions.length!==18 || plans.length!==3) throw Error('Check study design')
const lit = await read('data/literature/studies.csv')
const [,count,matches] = lit.match(/全样本,(\d+),比较六种口令,个人偏好与个人最大膀胱底上移口令一致,count,(\d+),people/)
const survey = `<figure class="survey">
  <div class="dots" aria-hidden="true">${Array.from({length:+count},(_,i)=>i<matches?'<i class="yes"></i>':'<i></i>').join('')}</div>
  <figcaption><b>图 1　人体观察</b><strong>${matches} <small>/ ${count} 人</small></strong>
  最喜欢的口令与膀胱底上移最多的口令相同。每个圆点代表一名参与者。<a href="#ref-2">〔2〕</a></figcaption>
</figure>`
const mechanics = `<figure class="mechanics">
  <svg aria-hidden="true" viewBox="0 0 260 136">
    <path d="M24 21H236M130 8V130" stroke="#acc9d0" stroke-dasharray="4 4" fill="none"/>
    <path d="M33 21L130 92L227 21" fill="none" stroke="#3373c1" stroke-width="3"/>
    <g fill="#fff" stroke="#3373c1" stroke-width="4"><circle cx="33" cy="21" r="5"/><circle cx="227" cy="21" r="5"/><circle cx="130" cy="92" r="6"/></g>
    <path d="M130 84V18M124 25L130 17L136 25" stroke="#00887e" stroke-width="3" fill="none"/>
    <path d="M130 100V127M124 120L130 128L136 120" stroke="#ae582f" stroke-width="3" fill="none"/>
    <g font-size="15" font-weight="650"><text x="144" y="40" fill="#00736c">Q</text><text x="144" y="122" fill="#ac532d">P / 4</text><text x="62" y="67" fill="#316bae">L</text></g>
  </svg>
  <figcaption><b>图 2　对称斜索模型</b><strong>Y = Q − P / 4</strong>
  横向分量相互抵消。主动上提分量 Q 与压力项 P / 4 共同决定净抬升量 Y。箭头仅表示方向。</figcaption>
</figure>`
const colors=['#107d75','#3969bd','#a75328']
const val = x => Number(x).toFixed(3)
const txt = (x,y,body,anchor='middle',color='#355269') => `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${color}">${body}</text>`
const line = (x,y,endX,endY) => `<path d="M${x} ${y}L${endX} ${endY}" stroke="#cddfe4" stroke-dasharray="4 4"/>`
const dot = (x,y,col) => `<circle cx="${x}" cy="${y}" r="4.4" fill="white" stroke="${col}" stroke-width="2.8"/>`
const anglePlot = ['high','low','base'].map((key,i)=>{
  const rows=positions.filter(r=>key===r.scenario).sort((a,b)=>a.legs-b.legs)
  const points=rows.map(r=>[16+3.93*r.legs, 100-(r.lift-rows[0].lift)*1670])
  const [endX,endY]=points.at(-1)
  const delta=rows.at(-1).lift-rows[0].lift
  return `<polyline points="${points.map(p=>p.join(',')).join(' ')}" stroke="${colors[i]}" fill="none" stroke-width="3"/>`
    +points.map(p=>dot(...p,colors[i])).join('')
    +txt(endX+16,endY+6,['反向耦合','弱耦合','基准'][i],'start',colors[i])
    +txt(533,endY+6,(delta>0?'+':'')+val(delta),'end',colors[i])
}).join('')
const angle = `<figure class="graph"><figcaption><b>图 3　模拟</b>双腿张开后，初始抬升量如何改变？</figcaption>
  <svg viewBox="0 0 536 204" role="img" aria-label="相对零度，九十度时反向耦合情景的抬升量增加，弱耦合情景不变，基准情景下降。">
  ${[0,15,30,45,60,90].map(a=>line(16+3.93*a,14,16+3.93*a,174)+txt(16+3.93*a,197,a+'°')).join('')}${anglePlot}</svg>
  <small>纵向变化为各情景相对自身 0° 时的差值，无量纲。点为计算结果，线段仅连接相邻设计点。</small>
</figure>`
const slope = plans.map((row,i)=>{
  const y1=52+1800*(.171-row.fatigue), y2=52+1800*(.171-row.residual)
  const color=colors[i]
  return line(176,y1,372,y2).replace('stroke="#cddfe4" stroke-dasharray="4 4"', 'stroke="'+color+'" stroke-width="3"')
    +dot(176,y1,color)+dot(372,y2,color)
    +txt(6,y1+6,row.hold+' 秒 × '+row.reps,'start',color)
    +txt(160,y1+6,val(row.fatigue),'end',color)
    +txt(388,y2+6,val(row.residual),'start',color)
    +txt(529,y2+6,row.hold+' 秒 × '+row.reps,'end',color)
}).join('')
const fatigue = `<figure class="graph"><figcaption><b>图 4　模拟</b>同一组计划，两次读数的排序相反</figcaption>
  <svg viewBox="0 0 536 192" role="img" aria-label="末次收缩后长周期疲劳值最高，末次放松后长周期疲劳值最低。">
  ${txt(175,23,'末次收缩后 F')}${txt(373,23,'末次放松后 f')}
  ${line(176,35,176,180)}${line(372,35,372,180)}${slope}</svg>
  <small>标签为单次收缩秒数 × 次数。每次放松与收缩等长。三组均用时 100 秒，疲劳指标无量纲。</small>
</figure>`
const heads=['研究问题与文献观察','解剖基础与静态模型','计算实验与几何假设','输入强度与收缩节奏','讨论与结论','参考文献']
const pages=[
  `<div class="lead"><h1>${title.replace('、','、<br>').replace('的肌肉','的<br class="narrow">肌肉').replace('性及','性<br class="narrow">及')}</h1><p>${marked.parseInline(subtitle)}</p><div>${meta}</div></div>`+chunk('1','2')+survey,
  chunk('3','4','4.1','4.2')+mechanics,
  chunk('4.3','5','5.1','5.2')+angle,
  chunk('5.3','5.4')+fatigue+chunk('5.5'),
  chunk('6','7','8','9','10'),
  chunk('11')
]
if(parts.size) throw Error('Unplaced sections '+[...parts.keys()])
const menu = toc.map(([key,h])=>`<a href="#s${key}"><span>${key.padStart(2,'0')}</span>${h}</a>`).join('')
const html=`<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="referrer" content="no-referrer"><meta name="theme-color" content="#f6f9fc">
<title>${title} · Project Kegel</title>
<link rel="icon" href="../website/icon.svg"><link rel="stylesheet" href="../website/main.css"><link rel="stylesheet" href="paper.css">
</head>
<body id="top">
<header><div class="bar">
  <a class="brand" href="../#train"><img alt="" src="../website/icon.svg">Project Kegel</a>
  <nav><a href="../#train" data-icon="circle">训练</a><a href="../#lab" data-icon="flask">实验室</a><a href="../#records" data-icon="chart">记录</a><a href="#top" data-icon="book" aria-current="page" class="selected">论文</a></nav>
  <div class="actions"><a href="paper.pdf" download><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="2" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></svg>下载 PDF</a></div>
</div></header>
<main>
<aside aria-label="论文目录"><details open><summary>论文目录</summary><div>${menu}</div></details></aside>
<article>
${pages.map((content,i)=>`<div class="sheet">
  <div class="mast"><div><img src="../website/icon.svg" alt="">Project Kegel</div>${heads[i]}</div>
  <div class="copy">${content}</div>
  <footer><span>计算生物力学教学实验　/　未经同行评审</span><b>${String(i+1).padStart(2,'0')}　/　0${pages.length}</b></footer>
</div>`).join('\n')}
<div class="end"><a href="../#lab">在实验室里查看模型 →</a><a href="#top">返回页首 ↑</a></div>
</article>
</main>
<script type="module" src="../website/icons.js"></script>
<script>
const compact=window.matchMedia('(max-width: 1050px)')
const list=document.querySelector('aside details')
const setMenu=()=>list.open=!compact.matches
setMenu()
compact.addEventListener('change',setMenu)
list.addEventListener('click',e=>{if(compact.matches&&e.target.closest('a')) list.open=false})
</script>
</body></html>
`
await writeFile('paper/index.html',html)
const s=await start()
let b
try {
  b=await browser()
  const p=await b.newPage()
  await p.goto(s.url+'paper/index.html')
  await p.emulateMedia({media:'print'})
  const spaces=await p.evaluate(async()=>{
    await document.fonts.ready
    return [...document.querySelectorAll('.sheet')].map(el=>
      Math.floor(el.querySelector('footer').getBoundingClientRect().top-el.querySelector('.copy').getBoundingClientRect().bottom))
  })
  console.log('Space before each footer (px)', spaces)
  if (Math.min(...spaces)<4) throw Error('Typesetting overflow. Review paper.css and the page breaks.')
  await p.pdf({path:'paper/paper.pdf', printBackground:true,preferCSSPageSize:true,displayHeaderFooter:false,tagged:true,outline:true})
} finally {
  if (b) await b.close()
  s.close()
}
