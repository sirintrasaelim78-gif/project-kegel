import { simulate, fatigueSeries, GRID, DEFAULTS } from '../simulation/model.mjs'
import { Anatomy } from '../visualization/anatomy.js'
const $ = (id) => document.getElementById(id),
  labNames = ['动作', '姿势', '强度', '疲劳', '男性解剖']
const questions = [
  '我在提肛，还是只在夹臀？',
  '双腿打开多少度才合适？',
  '越用力，抬升越多吗？',
  '同样 100 秒，哪组更累？',
  '收紧和放松，各有什么用？',
]
const explanations = [
  '这里把各肌群设成独立开关。单独夹臀时，目标驱动按定义为零。人体可能同时募集多块肌肉，不能凭臀部动作判断是否练对。忍住排气和控尿仅作意象，两项使用同一假设。',
  '热图中，每格代表一种双腿开角和骨盆倾角。切换几何假设，开角的影响可以消失或反向。角度只改变示意几何，模型没有选出适合所有人的姿势。',
  '基准假设预先加入了饱和效应。切到无耦合的线性假设，看曲线怎样改变。这里的百分数只是输入刻度，不能用来判断自己应该使多大力。',
  '试试 1 秒收、1 秒松，共 50 次。再试 10 秒收、10 秒松，共 5 次。总时长相同，最后一次收缩末与休息末的疲劳排序可能相反。曲线连接每个阶段的终点。',
  '会阴下方视角。旋转模型可对照两组成对的浅层肌肉。图形仅示意相对位置，未按影像重建。',
]
const desc = {
  target: '主动上提',
  glutes: '单独夹臀',
  brace: '单独收腹',
  tension: '放松不足',
  co: '共同收缩',
  gas: '忍住排气',
  urine: '控尿意象',
  standing: '站立',
  seated: '正坐',
  supine: '仰卧',
  side: '侧卧',
  squat: '半蹲',
  natural: '自然呼吸',
  inhale: '吸气',
  exhale: '呼气',
  hold: '屏气',
  low: '无耦合 · 线性',
  base: '基准假设',
  high: '反向耦合 · 强饱和',
}
let p = { ...DEFAULTS },
  index = 0,
  atlas,
  raf,
  host,
  angle,
  focus,
  prev = 0,
  t = 0,
  frozen = matchMedia('(prefers-reduced-motion: reduce)').matches
const fields = [
  ['effort', '输入强度', '%', 10, 100, 5],
  ['legs', '双腿开角', '°', 0, 90, 15],
  ['pelvis', '骨盆倾角', '°', -20, 20, 5],
  ['trunk', '躯干倾角', '°', -30, 30, 15],
  ['hold', '收缩', ' 秒', 1, 15, 1],
  ['rest', '放松', ' 秒', 1, 15, 1],
  ['reps', '循环次数', ' 次', 1, 100, 1],
]
const select = (key, label) =>
  '<label>' +
  label +
  '<select data-param="' +
  key +
  '">' +
  GRID[key].map((k) => '<option value="' + k + '">' + desc[k] + '</option>').join('') +
  '</select></label>'
const slider = ([key, label, unit, min, max, step]) =>
  '<label>' +
  label +
  '<output id="out-' +
  key +
  '"></output><input type="range" min="' +
  min +
  '" max="' +
  max +
  '" step="' +
  step +
  '" data-param="' +
  key +
  '"></label>'
function build() {
  host.innerHTML = `<div class="labHead"><div><h1>盆底肌实验室</h1><p>可调的教学模型，未连接传感器。模拟参数仅供探索，请勿照做。</p></div><a class="filmLink" href="video/">▶　观看 45 秒短片</a></div>
 <div class="labs">${labNames.map((n, i) => '<button data-idx="' + i + '"><small>0' + (i + 1) + '</small>' + n + '</button>').join('')}</div>
 <div class="bench">
 <div class="scan">
 <div class="viewport"><canvas id="atlas" width="920" height="724" aria-label="可左右拖动旋转的盆底解剖示意"></canvas><div class="scanTop"><span>三维示意</span><button id="freeze"></button></div><p id="fallback" hidden>设备未开启 WebGL，显示静态示意图。数值模拟可正常使用。</p></div>
 <div class="scanBase"><div id="legend"></div><div class="labTools"><button id="leftA" aria-label="向左旋转">↶</button><button id="focusA">查看全身</button><button id="rightA" aria-label="向右旋转">↷</button></div></div>
 </div>
 <div class="findings"><h2 id="question"></h2><p id="exp"></p><div id="chart"></div><div id="readouts"></div></div>
 </div>
 <div class="labParams" id="params"><div class="labHead"><h2>模拟参数</h2><button id="default">重置本实验</button></div>
 <div class="paramGrid">${select('action', '动作') + select('posture', '姿势') + select('breath', '呼吸') + select('scenario', '假设') + fields.map(slider).join('')}</div>
 <p>收缩、放松和循环次数影响疲劳曲线。初始抬升和压力与时长无关。图中颜色与动画幅度只用于区分结构。</p></div>
 <div class="labLinks"><a href="paper/">阅读论文 ↗</a><a href="data/literature/studies.csv" download>文献数据 ↓</a><a id="csv" download>实验 CSV ↓</a><a href="https://github.com/sirintrasaelim78-gif/project-kegel/tree/main/simulation">公式和代码 ↗</a></div>`
  try {
    atlas = new Anatomy($('atlas'))
  } catch {
    $('fallback').hidden = false
    $('atlas').style.background = 'url(video/cover.jpg) left center/cover'
    host.querySelector('.labTools').hidden = $('freeze').hidden = true
  }
  host.querySelectorAll('[data-idx]').forEach((b) => (b.onclick = () => activate(+b.dataset.idx)))
  host.querySelectorAll('[data-param]').forEach(
    (el) =>
      (el.oninput = () => {
        const key = el.dataset.param
        p[key] = el.tagName === 'SELECT' ? el.value : +el.value
        if (key === 'posture' || key === 'legs' || key === 'trunk') {
          focus = 'body'
          angle = undefined
        }
        if (key === 'action') {
          angle = p.action === 'glutes' ? 2.75 : undefined
          focus = p.action === 'brace' ? 'breath' : 'pelvis'
        }
        if (key === 'breath' && index !== 1) focus = 'breath'
        update()
      }),
  )
  $('default').onclick = () => activate(index)
  function rotate(d) {
    angle = (angle ?? (focus === 'body' ? 1 : 0.45)) + d
    render()
  }
  let startX
  const canvas = $('atlas')
  canvas.onpointerdown = (e) => {
    startX = e.clientX
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove = (e) => {
    if (canvas.hasPointerCapture(e.pointerId)) {
      rotate((e.clientX - startX) * 0.012)
      startX = e.clientX
    }
  }
  $('leftA').onclick = () => rotate(-0.5)
  $('rightA').onclick = () => rotate(0.5)
  $('focusA').onclick = () => {
    angle = undefined
    focus = focus === 'body' ? (index === 4 ? 'male' : 'pelvis') : 'body'
    update()
  }
  $('freeze').onclick = () => {
    frozen = !frozen
    update()
  }
  activate(0)
}
function activate(i) {
  index = i
  focus = i === 4 ? 'male' : i === 1 ? 'body' : 'pelvis'
  angle = undefined
  p = { ...DEFAULTS, ...(i === 3 ? { hold: 5, rest: 5, reps: 10 } : {}) }
  host
    .querySelectorAll('[data-idx]')
    .forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.idx === i)))
  $('params').hidden = $('csv').hidden = i === 4
  $('csv').href = 'data/simulated/' + ['actions', 'posture', 'effort', 'fatigue'][i] + '.csv'
  $('question').textContent = questions[i]
  $('exp').textContent = explanations[i]
  update()
}
const f = (x) => x.toFixed(3)
function plot(points, xLabel, title, pin) {
  const max = Math.max(0.05, ...points.map((p) => p[1])),
    min = Math.min(0, ...points.map((p) => p[1])),
    last = points.at(-1)[0]
  const point = (x, y) => [54 + (x / last) * 403, 145 - ((y - min) / (max - min)) * 120]
  let svg = '<svg viewBox="0 0 475 184" role="img" aria-label="' + title + '">'
  for (const k of [0, 0.5, 1]) {
    const y = min + (max - min) * k,
      [px, py] = point(last * k, y)
    svg +=
      '<path stroke="#d5e3e7" d="M54 ' +
      py +
      'h403"/><text x="3" y="' +
      (py + 4) +
      '">' +
      y.toFixed(2) +
      '</text><text text-anchor="middle" x="' +
      px +
      '" y="171">' +
      k * last +
      '</text>'
  }
  svg +=
    '<polyline stroke="#008a80" stroke-width="2.6" stroke-linejoin="round" fill="none" points="' +
    points.map((z) => point(...z).join(',')).join(' ') +
    '"/>'
  if (pin) {
    const [x, y] = point(...pin)
    svg += '<circle cx="' + x + '" cy="' + y + '" r="6" fill="#ff8554" stroke="white" stroke-width="2"/>'
  }
  return '<div class="cap">' + title + '<span>' + xLabel + '</span></div>' + svg + '</svg>'
}
function heat() {
  const list = [...GRID.pelvis]
    .reverse()
    .flatMap((pelvis) =>
      GRID.legs.map((legs) => ({ legs, pelvis, val: simulate({ ...p, legs, pelvis }).lift })),
    )
  const low = Math.min(...list.map((o) => o.val)),
    high = Math.max(...list.map((o) => o.val))
  let h =
    '<div class="cap">骨盆倾角 ↓　开角 →<span>抬升量 · 浅低深高</span></div><div class="heat"><span></span>' +
    GRID.legs.map((l) => '<span>' + l + '°</span>').join('')
  for (const { legs, pelvis, val } of list) {
    const q = (val - low) / (high - low || 1)
    if (!legs) h += '<span>' + pelvis + '°</span>'
    h +=
      '<button style="background:hsl(174 57% ' +
      (94 - 64 * q) +
      '%);color:' +
      (q > 0.62 ? 'white' : '#173b4a') +
      '" data-legs="' +
      legs +
      '" data-pelvis="' +
      pelvis +
      '" aria-label="开角 ' +
      legs +
      '° 骨盆 ' +
      pelvis +
      '° 抬升 ' +
      f(val) +
      '" aria-pressed="' +
      (legs === p.legs && pelvis === p.pelvis) +
      '">' +
      val.toFixed(2) +
      '</button>'
  }
  return h + '</div>'
}
function update() {
  host.querySelectorAll('[data-param]').forEach((el) => {
    el.value = p[el.dataset.param]
  })
  fields.forEach(([key, , unit]) => ($('out-' + key).textContent = p[key] + unit))
  $('focusA').textContent = focus === 'body' ? '查看骨盆' : '查看全身'
  $('freeze').textContent = frozen ? '播放动画' : '暂停动画'
  $('legend').innerHTML = (
    index === 4
      ? [
          ['#86beff', '球海绵体肌'],
          ['#ff9963', '坐骨海绵体肌'],
        ]
      : [
          ['#53f4c3', '盆底肌'],
          ['#f0c366', '膀胱'],
          ['#fe9186', '臀肌'],
          ['#65d5f5', '膈肌'],
        ]
  )
    .map(([c, n]) => '<span><b style="background:' + c + '"></b>' + n + '</span>')
    .join('')
  const v = simulate(p)
  $('chart').innerHTML = [
    () =>
      '<div class="cap">假定动作<span>初始抬升量 · 无量纲</span></div>' +
      ['target', 'glutes', 'brace', 'co']
        .map((a) => {
          const val = simulate({ ...p, action: a }).lift
          return (
            '<button data-action="' +
            a +
            '" class="compare"><span>' +
            desc[a] +
            '</span><i><b style="background:' +
            (val < 0 ? '#e07c58' : '#009b8c') +
            ';left:' +
            (30 + Math.min(0, val * 56)) +
            '%;width:' +
            Math.abs(val * 56) +
            '%"></b></i><span>' +
            f(val) +
            '</span></button>'
          )
        })
        .join(''),
    heat,
    () =>
      plot(
        Array.from({ length: 101 }, (_, e) => [e, simulate({ ...p, effort: e }).lift]),
        '输入强度 / %',
        '初始抬升量 · 无量纲',
        [p.effort, v.lift],
      ),
    () =>
      plot(
        fatigueSeries(p).map((q) => [q.t, q.fatigue]),
        '时间 / 秒',
        '疲劳指数 · 无量纲',
        [v.duration - p.rest, v.fatigue],
      ),
    () =>
      '<div class="maleCopy"><h3>力量与张力</h3>力量描述主动发力的能力，静息时的紧张程度是另一个维度。持续紧绷可能伴随疼痛、排尿困难等问题。<h3>两块肌肉的分工</h3>坐骨海绵体肌参与维持勃起硬度，球海绵体肌的节律性收缩参与射精排出。锻炼效果受个人情况影响，模型不预测性功能。<h3>也要能松开</h3>排尿、排便需要协调放松。出现不适请停止并咨询专业人员。<a href="paper/">详见论文及文献 11–13 ↗</a></div>',
  ][index]()
  $('readouts').hidden = index === 4
  const metrics =
    index === 3
      ? [
          ['末次收缩末', f(v.fatigue)],
          ['末次放松末', f(v.residual)],
          ['总时间', v.duration + ' s'],
        ]
      : index === 1
        ? [
            ['相对索长', f(v.length)],
            ['牵拉方向', v.direction + '°'],
            ['初始抬升', f(v.lift)],
          ]
        : index === 2
          ? [
              ['抬升 / 输入', f(v.efficiency)],
              ['膀胱颈标记', f(v.neck)],
              ['腹压变化', f(v.pressure)],
            ]
          : [
              ['初始抬升', f(v.lift)],
              ['腹压变化', f(v.pressure)],
              ['放松末疲劳', f(v.residual)],
            ]
  $('readouts').innerHTML =
    metrics.map(([n, x]) => '<div>' + n + '<b>' + x + '</b></div>').join('') +
    '<small>计算模拟  ·  除角度和时间外均为无量纲值</small>'
  $('chart')
    .querySelectorAll('[data-action]')
    .forEach(
      (b) =>
        (b.onclick = () => {
          const a = host.querySelector('[data-param=action]')
          a.value = b.dataset.action
          a.oninput()
        }),
    )
  $('chart')
    .querySelectorAll('[data-legs]')
    .forEach(
      (b) =>
        (b.onclick = () => {
          p.legs = +b.dataset.legs
          p.pelvis = +b.dataset.pelvis
          update()
        }),
    )
  render()
}
function render() {
  const clock = t % (p.hold + p.rest)
  const contract =
    index === 3
      ? clock < p.hold
        ? Math.min(clock / 0.5, 1)
        : Math.max(0, 1 - (clock - p.hold) / 0.5)
      : p.action === 'tension'
        ? 0.6 + 0.4 * Math.sin(t * 2) ** 2
        : undefined
  atlas?.render({ ...p, focus, angle, t, contract, zoom: focus === 'body' ? 0.95 : 0.94 })
}
function loop(now) {
  if (!document.hidden && !frozen && now - prev >= 40) {
    t += Math.min(0.1, (now - prev) / 1000)
    prev = now
    render()
  }
  raf = requestAnimationFrame(loop)
}
export function start(el) {
  if (!host) {
    host = el
    build()
  }
  stop()
  raf = requestAnimationFrame(loop)
}
export function stop() {
  cancelAnimationFrame(raf)
}
