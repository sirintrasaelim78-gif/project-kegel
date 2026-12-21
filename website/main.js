import { icon } from './icons.js'
import { drawRing } from './ring.js'
import { getStats, saveRecord, certificate, renderRecords } from './records.js'
const $ = (id) => document.getElementById(id),
  pop = $('pop'),
  body = $('body')
const modes = [
  ['初次体验', 3, 6, 5],
  ['基础训练', 3, 6, 10],
  ['慢速训练', 5, 5, 10],
  ['放松练习', 0, 60, 1],
  ['自定义', 3, 6, 5],
]
const hints = [
  '臀大肌同志，请不要抢别人的工作。',
  '本次计时结束，请解除局部戒严。',
  '今天的盆底肌述职到此结束。',
  '至于你到底有没有提，我们选择相信你。',
]
const reduce = matchMedia('(prefers-reduced-motion: reduce)')
let mode = 0,
  playing = false,
  elapsed = 0,
  origin = 0,
  stage = '',
  audio,
  on = false,
  buzz = false,
  lastDraw = -1,
  lastStamp = 0,
  view = '',
  lab,
  guide,
  guideStep = 0
const safety =
  '<p class="note"><strong>练习前请先排空膀胱，留置导尿管期间不要练习。</strong> 不要反复中断排尿来锻炼。疲劳时休息，若疼痛、持续紧绷或排尿困难，请停止并咨询医疗专业人员。预设仅供体验，具体方案因人而异。</p><p class="note"><a href="https://www.niddk.nih.gov/health-information/urologic-diseases/kegel-exercises" target="_blank" rel="noopener">NIDDK 指南 ↗</a>　<a href="https://www.mskcc.org/cancer-care/patient-education/pelvic-floor-muscle-kegel-exercises-males" target="_blank" rel="noopener">MSK 男性指南 ↗</a></p>'
function show(title, html) {
  pause()
  $('modalTitle').textContent = title
  body.innerHTML = html
  if (!pop.open) pop.showModal()
  pop.scrollTop = 0
}
$('close').onclick = () => pop.close()
pop.addEventListener('click', (e) => {
  if (e.target === pop) {
    const b = pop.getBoundingClientRect()
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
      pop.close()
  }
})
pop.onclose = () => {
  guide?.dispose()
  guide = null
}
$('safety').onclick = () => show('练习须知', safety)
function selectMode(index) {
  mode = index
  const [name, hold, rest] = modes[mode]
  $('mode').querySelector('b').textContent = name
  $('config').textContent = hold ? '收缩 ' + hold + ' 秒 · 放松 ' + rest + ' 秒' : '自然呼吸 · 60 秒'
  reset()
  pop.close()
}
$('mode').onclick = () => {
  show(
    '选择训练模式',
    modes
      .map(
        ([name, h, r, n], i) =>
          '<button class="modeItem ' +
          (i === mode ? 'active' : '') +
          '"><b>' +
          name +
          '</b><small>' +
          (i === 4
            ? '设置节奏 →'
            : h
              ? h + ' 秒收缩 · ' + r + ' 秒放松 × ' + n
              : '不收缩 · 自然呼吸 60 秒') +
          '</small></button>',
      )
      .join('') + '<p class="note">切换模式会重置本组计时。预设仅作节奏示例，请按自身情况选择。</p>',
  )
  body
    .querySelectorAll('.modeItem')
    .forEach((b, i) => (b.onclick = () => (i === 4 ? custom() : selectMode(i))))
}
function custom() {
  show(
    '自定义节奏',
    '<form><div class="fields">' +
      ['收缩 / 秒', '放松 / 秒', '次数']
        .map(
          (n, i) =>
            '<label>' +
            n +
            '<input required min="1" max="' +
            [10, 30, 20][i] +
            '" type="number" value="' +
            modes[4][i + 1] +
            '"></label>',
        )
        .join('') +
      '</div><p class="note">每次都要充分放松。如果很难放松或感觉疲劳，请停止练习。</p><button class="primary">应用节奏</button></form>',
  )
  body.querySelector('form').onsubmit = (e) => {
    e.preventDefault()
    modes[4] = ['自定义', ...Array.from(body.querySelectorAll('input'), (x) => +x.value)]
    selectMode(4)
  }
}
function initAudio() {
  if (!on) return
  try {
    audio ??= new AudioContext()
    audio.resume().catch(() => {})
  } catch {
    on = false
  }
}
function cue(f = 560) {
  if (buzz) navigator.vibrate?.(65)
  if (on && audio) {
    const a = audio.createOscillator(),
      g = audio.createGain(),
      s = audio.currentTime
    a.frequency.value = f
    a.connect(g).connect(audio.destination)
    g.gain.setValueAtTime(0, s)
    g.gain.linearRampToValueAtTime(0.1, s + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, s + 0.52)
    a.start()
    a.stop(s + 0.53)
  }
}
$('sound').onclick = () => {
  show(
    '提示设置',
    '<label class="row">声音提醒<input type="checkbox" id="audio" ' +
      (on ? 'checked' : '') +
      '></label><label class="row">手机振动<input type="checkbox" id="vibrate" ' +
      (buzz ? 'checked' : '') +
      (!navigator.vibrate ? ' disabled' : '') +
      '></label><p class="note">' +
      (navigator.vibrate ? '在阶段切换时轻振一次。' : '当前浏览器不支持振动。') +
      ' 声音和振动仅在本次打开期间有效。</p>',
  )
  $('audio').onchange = (e) => {
    on = e.target.checked
    initAudio()
    if (on) cue()
    $('sound').innerHTML = icon(on ? 'volume' : 'mute')
  }
  $('vibrate').onchange = (e) => {
    buzz = e.target.checked
    if (buzz) navigator.vibrate?.(65)
  }
}
function stats() {
  const s = getStats()
  $('today').textContent = s.today + ' 组'
  $('streak').textContent = s.streak + ' 天'
  $('total').textContent =
    s.seconds < 60 ? s.seconds + ' 秒' : Math.floor(s.seconds / 60) + ' 分 ' + (s.seconds % 60) + ' 秒'
}
window.addEventListener('recordschange', stats)
$('stats')
  .querySelectorAll('button')
  .forEach((b) => (b.onclick = () => (location.hash = 'records')))
const fmt = (n) => [Math.floor(n / 60), n % 60].map((v) => String(v).padStart(2, '0')).join(':')
function pause(stamp = performance.now()) {
  if (playing) {
    elapsed = Math.max(0, stamp - origin)
    playing = false
    refresh()
  }
}
function reset() {
  playing = false
  elapsed = 0
  stage = ''
  refresh()
}
$('reset').onclick = reset
$('start').onclick = () => {
  if (playing) return pause()
  initAudio()
  playing = true
  origin = performance.now() - elapsed
  stage = ''
  refresh()
}
function finish() {
  const [name, hold, rest, reps] = modes[mode],
    seconds = (hold + rest) * reps
  reset()
  cue(882)
  const item = saveRecord({ mode: name, seconds, reps, hold, rest })
  stats()
  show(
    '本组计时完成',
    '<p class="guideText">' +
      hints[Math.floor(Math.random() * hints.length)] +
      '</p><p class="note">' +
      name +
      '　·　' +
      fmt(seconds) +
      '　·　仅记录计时</p>' +
      (item.temporary ? '<p class="note">当前只在本页保留计时记录。离开前可下载证书。</p>' : '') +
      '<button id="cert" class="primary">下载完成证书</button><button class="link" id="history">查看训练记录</button>',
  )
  $('cert').onclick = () => certificate(item)
  $('history').onclick = () => {
    pop.close()
    location.hash = 'records'
  }
}
function refresh(t = performance.now(), draw = true) {
  if (playing) elapsed = t - origin
  const [, hold, rest, reps] = modes[mode],
    cycle = hold + rest,
    sec = Math.max(0, elapsed / 1000),
    inRep = sec % cycle,
    rep = Math.floor(sec / cycle) + 1
  if (rep > reps) return finish()
  const idle = !playing && elapsed === 0,
    release = inRep >= hold,
    phase = idle ? 'idle' : release ? 'rest' : inRep < 1 ? 'contract' : 'hold'
  const progress = release ? (inRep - hold) / rest : inRep / hold
  const key = [rep, phase, playing, mode].join()
  if (stage !== key) {
    stage = key
    if (playing && phase !== 'hold') cue(release ? 392 : 587)
    $('phase').textContent = idle
      ? '准备就绪'
      : !playing
        ? '已暂停'
        : !hold
          ? '自然呼吸'
          : release
            ? '彻底放松'
            : phase === 'contract'
              ? '轻轻收缩'
              : '轻柔保持'
    $('rep').textContent = hold ? '第 ' + rep + ' / ' + reps + ' 次' : '无需收缩'
    $('start').innerHTML =
      icon(playing ? 'pause' : 'play') + (playing ? '暂停训练' : idle ? '开始训练' : '继续训练')
    $('tip').textContent = !hold
      ? '随呼吸自然舒展，不用主动收缩'
      : idle
        ? '保持自然呼吸，放松臀部和大腿'
        : !playing
          ? '已暂停，先让肌肉完全放松'
          : release
            ? '慢慢松开，给肌肉充分的休息'
            : '轻轻向内上方提起，不要屏气'
    $('dots').innerHTML =
      hold && reps <= 10
        ? Array.from(
            { length: reps },
            (_, i) => '<b class="' + (i + 1 === rep ? 'now' : i + 1 < rep ? 'on' : '') + '"></b>',
          ).join('')
        : ''
  }
  const left = fmt(Math.ceil((release ? cycle : hold) - inRep))
  if ($('time').textContent !== left) $('time').textContent = left
  if (draw) {
    const amount =
      idle || !playing || !hold
        ? 0
        : release
          ? Math.max(0, 1 - (inRep - hold) / 1.5)
          : Math.min(1, inRep)
    drawRing(
      $('orb'),
      reduce.matches ? 0 : t / 1000,
      reduce.matches ? 0 : amount,
      phase,
      idle ? 0 : progress,
    )
  }
}
function tick(t) {
  requestAnimationFrame(tick)
  if (document.hidden) return
  if (playing && lastStamp && t - lastStamp > 1800) pause(lastStamp)
  lastStamp = t
  if (view === 'train' && !pop.open && t - lastDraw > (reduce.matches ? 220 : 45)) {
    refresh(t)
    lastDraw = t
  }
  if (pop.open && guide && $('guideArt'))
    guide.render({
      t: reduce.matches ? 1 : t / 1000,
      focus: guideStep === 1 ? 'breath' : 'pelvis',
      effort: guideStep === 2 ? 20 : 65,
      release: guideStep === 2,
    })
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
window.addEventListener('pagehide', () => pause())
async function tutorial(i = 0) {
  const parts = [
    '想象忍住排气，感受身体内部轻轻向内、向上提起。青绿色区域示意盆底肌。',
    '自然呼吸，不要刻意收紧臀部、大腿和腹部。注意上方膈肌和下方盆底的移动。',
    '每次收缩后，慢慢松开，让肌肉回到舒适状态。无需向下用力。',
  ]
  guideStep = i
  if (!pop.open) {
    show(
      '动作指南',
      '<div class="tabrow">' +
        ['找到肌肉', '保持呼吸', '完全放松']
          .map((s, j) => '<button>' + (j + 1) + ' ' + s + '</button>')
          .join('') +
        '</div><canvas id="guideArt" class="guideArt" width="800" height="360"></canvas><p class="guideText" id="steps"></p><p class="note">三维动作示意，无法检测个人肌肉活动。</p><button id="next" class="primary"></button>' +
        safety,
    )
    body.querySelectorAll('.tabrow button').forEach((b, j) => (b.onclick = () => tutorial(j)))
    import('../visualization/anatomy.js')
      .then(({ Anatomy }) => {
        if (pop.open && $('guideArt')) guide = new Anatomy($('guideArt'))
      })
      .catch(() => {
        if ($('guideArt')) $('guideArt').hidden = true
      })
  }
  body.querySelectorAll('.tabrow button').forEach((b, j) => b.classList.toggle('active', j === i))
  $('steps').textContent = parts[i]
  $('next').textContent = i === 2 ? '知道了' : '下一步'
  $('next').onclick = () => (i === 2 ? pop.close() : tutorial(i + 1))
}
$('guide').onclick = () => tutorial()
async function route() {
  pause()
  pop.close()
  lab?.stop()
  view = ['lab', 'records'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'train'
  document.querySelectorAll('main>section').forEach((el) => (el.hidden = el.id !== view))
  document.querySelectorAll('nav a').forEach((el) => {
    const active = el.hash === '#' + view
    el.classList.toggle('selected', active)
    if (active) el.setAttribute('aria-current', 'page')
    else el.removeAttribute('aria-current')
  })
  window.scrollTo(0, 0)
  if (view === 'records') renderRecords($('records'))
  if (view === 'train') stats()
  if (view === 'lab') {
    lab = await import('./lab.js')
    if (view === 'lab') lab.start($('lab'))
  }
}
window.onhashchange = route
route()
reset()
requestAnimationFrame(tick)
if ('serviceWorker' in navigator && location.protocol === 'https:')
  navigator.serviceWorker.register('./sw.js').catch(() => {})
