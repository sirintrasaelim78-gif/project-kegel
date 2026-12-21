import { icon } from './icons.js'

const KEY = 'project-kegel:records:v1'
const pad = (value) => String(value).padStart(2, '0')
const day = (date) => [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-')
const time = (date) => pad(date.getHours()) + ':' + pad(date.getMinutes())
const escapeHTML = (text) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const prettyDuration = (seconds) =>
  [
    [Math.floor(seconds / 3600), '小时'],
    [Math.floor(seconds / 60) % 60, '分'],
    [seconds % 60, '秒'],
  ]
    .filter(([value]) => value)
    .map(([value, unit]) => value + ' ' + unit)
    .join(' ') || '0 秒'

let memory = []
let temporary = false
let panel
let cursor
let filter
let limit

function valid(record) {
  return (
    record &&
    typeof record.mode === 'string' &&
    typeof record.at === 'string' &&
    Number.isFinite(Date.parse(record.at)) &&
    new Date(record.at).toISOString() === record.at &&
    typeof record.date === 'string' &&
    typeof record.time === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(record.date) &&
    /^\d{2}:\d{2}$/.test(record.time) &&
    [record.seconds, record.hold, record.rest, record.reps].every(
      (v) => Number.isSafeInteger(v) && v >= 0,
    )
  )
}

function read() {
  if (!temporary) {
    try {
      const rows = JSON.parse(localStorage.getItem(KEY) ?? '[]')
      if (!Array.isArray(rows) || !rows.every(valid)) throw new Error('Unreadable local records')
      memory = rows
    } catch {
      // Preserve the browser data if unavailable or malformed. New rows stay
      // in this tab until reload. Only an explicit clear can remove old rows.
      temporary = true
    }
  }
  return memory
}

function notify() {
  window.dispatchEvent(new Event('recordschange'))
  if (panel && !panel.hidden) draw()
}

export function saveRecord({ mode, seconds, reps, hold, rest }) {
  const now = new Date()
  const record = {
    id: globalThis.crypto?.randomUUID?.() ?? String(now.getTime()),
    at: now.toISOString(),
    date: day(now),
    time: time(now),
    mode,
    seconds,
    reps,
    hold,
    rest,
  }
  if (!valid(record)) throw new RangeError('Invalid session')
  memory = [record, ...read()]
  if (!temporary) {
    try {
      localStorage.setItem(KEY, JSON.stringify(memory))
    } catch {
      temporary = true
    }
  }
  notify()
  return { ...record, temporary }
}

function clearHistory() {
  const warning = '确认清除这台设备上所有的训练记录吗？清除后无法撤销。已下载的证书会保留。'
  if (!window.confirm(warning)) return
  try {
    localStorage.removeItem(KEY)
    temporary = false
  } catch {
    temporary = true
    window.alert('当前页面的记录已清空。浏览器拒绝访问本地存储，之前保存的数据可能仍在设备上。')
  }
  memory = []
  renderRecords(panel)
  window.dispatchEvent(new Event('recordschange'))
}

function stats(rows, now) {
  const todayKey = day(now)
  const dates = new Set(rows.map((r) => r.date))
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12)
  if (!dates.has(todayKey)) d.setDate(d.getDate() - 1)
  let streak = 0
  while (dates.has(day(d))) {
    streak++
    d.setDate(d.getDate() - 1)
  }
  return {
    today: rows.filter((r) => r.date === todayKey).length,
    total: rows.length,
    seconds: rows.reduce((sum, r) => sum + r.seconds, 0),
    streak,
  }
}

export function getStats() {
  return stats(read(), new Date())
}

window.addEventListener('storage', (event) => {
  if (!temporary && (event.key === KEY || event.key === null)) notify()
})
let lastDay = day(new Date())
function checkDay() {
  if (document.hidden) return
  const key = day(new Date())
  if (lastDay !== key) {
    lastDay = key
    if (!filter) cursor = new Date()
    notify()
  }
}
document.addEventListener('visibilitychange', checkDay)
window.setInterval(checkDay, 60000)

const arrow =
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m14 6 -6 6 6 6"/></svg>'
const download =
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m-5-5 5 5 5-5M4 15v4q0 1 1 1h14q1 0 1-1v-4"/></svg>'
const lock =
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="4.5" y="10" width="15" height="11" rx="3"/><path d="M8 10V7a4 4 0 1 1 8 0v3M12 14v3"/></svg>'

function calendar(rows, now) {
  const year = cursor.getFullYear(),
    month = cursor.getMonth()
  const prefix = year + '-' + pad(month + 1) + '-'
  const counts = new Map()
  let total = 0
  for (const r of rows) {
    if (!r.date.startsWith(prefix)) continue
    counts.set(r.date, (counts.get(r.date) || 0) + 1)
    total++
  }
  const today = day(now)
  const offset = (new Date(year, month, 1).getDay() + 6) % 7
  const days = new Date(year, month + 1, 0).getDate()
  const cells = Array.from({ length: days }, (_, i) => {
    const date = prefix + pad(i + 1)
    const count = counts.get(date) || 0
    const current = date === today ? 'aria-current="date"' : ''
    const label = date + '，' + (count ? '完成 ' + count + ' 组' : '暂无记录')
    return (
      '<button data-day="' +
      date +
      '" ' +
      current +
      ' aria-pressed="' +
      (filter === date) +
      '" aria-label="' +
      label +
      '" ' +
      (count ? 'class="done"' : 'disabled') +
      '>' +
      (i + 1) +
      '</button>'
    )
  }).join('')
  return (
    '<article class="calendar"><div class="rec-head"><h2>' +
    year +
    ' 年 ' +
    (month + 1) +
    ' 月</h2>' +
    '<div class="month-nav"><button data-prev aria-label="上个月">' +
    arrow +
    '</button>' +
    '<button data-next aria-label="下个月" ' +
    (prefix >= today.slice(0, 8) ? 'disabled' : '') +
    '>' +
    arrow +
    '</button></div></div>' +
    '<div class="dates">' +
    [...'一二三四五六日'].map((d) => '<span>' + d + '</span>').join('') +
    '<i></i>'.repeat(offset) +
    cells +
    '</div>' +
    '<p class="month-count"><b>' +
    counts.size +
    '</b> 天完成训练<i></i>共 <b>' +
    total +
    '</b> 组</p></article>'
  )
}

function history(list) {
  let heading = '历史记录'
  if (filter) heading = Number(filter.slice(5, 7)) + ' 月 ' + Number(filter.slice(8)) + ' 日'
  const entries = list
    .slice(0, limit)
    .map((r, i) => {
      const pace = r.hold ? r.hold + ' 秒收缩 · ' + r.rest + ' 秒放松 × ' + r.reps : '自然呼吸'
      const stamp = (filter ? '' : r.date.replaceAll('-', '.') + '　') + r.time
      return (
        '<li><div><strong>' +
        escapeHTML(r.mode) +
        '</strong><span>' +
        prettyDuration(r.seconds) +
        '</span>' +
        '<p><time datetime="' +
        r.at +
        '">' +
        stamp +
        '</time><br>' +
        pace +
        '</p></div>' +
        '<button data-download="' +
        i +
        '" aria-label="下载 ' +
        stamp +
        ' 的完成证书">' +
        download +
        '证书</button></li>'
      )
    })
    .join('')
  const empty =
    '<div class="empty"><div>' +
    icon('clock') +
    '</div><strong>还没有训练记录</strong>' +
    '<p>完成一组计时后，在这里查看记录、下载证书。</p><a href="#train">开始训练</a></div>'
  return (
    '<article class="history"><div class="rec-head"><h2>' +
    heading +
    '</h2>' +
    (filter ? '<button data-all>查看全部</button>' : '<span>共 ' + list.length + ' 组</span>') +
    '</div>' +
    (list.length ? '<ul>' + entries + '</ul>' : empty) +
    (list.length > limit ? '<button data-more>显示更多 ' + icon('down') + '</button>' : '') +
    '</article>'
  )
}

function draw() {
  const rows = read()
  const now = new Date()
  const { today, total, seconds, streak } = stats(rows, now)
  if (filter && !rows.some((r) => r.date === filter)) filter = null
  const list = filter ? rows.filter((r) => r.date === filter) : rows
  const tiles = [
    ['check', '今日完成', today + ' 组'],
    ['flame', '连续训练', streak + ' 天'],
    ['chart', '累计完成', total + ' 组'],
    ['clock', '累计时间', prettyDuration(seconds)],
  ]
  panel.innerHTML =
    '<div class="rec-heading"><h1>训练记录</h1><span>' +
    lock +
    '仅存于本机</span></div>' +
    (temporary
      ? '<p role="alert">无法读写本地记录。新记录仅在当前页面保留，请在离开前下载证书。</p>'
      : '') +
    '<article class="metrics">' +
    tiles
      .map(
        ([glyph, label, value]) =>
          '<div><span>' + icon(glyph) + label + '</span><b>' + value + '</b></div>',
      )
      .join('') +
    '</article>' +
    '<div class="rec-grid">' +
    calendar(rows, now) +
    history(list) +
    '</div>' +
    '<div class="rec-foot"><p>仅记录已完成的计时。连续天数按今天或昨天往前计算。</p>' +
    (total || temporary ? '<button data-clear>清除全部记录</button>' : '') +
    '</div>'
  panel.onclick = (event) => {
    const b = event.target.closest('button')
    if (!b || b.disabled) return
    const a = b.dataset
    let focus
    if ('download' in a) return certificate(list[Number(a.download)])
    if ('clear' in a) return clearHistory()
    if ('prev' in a || 'next' in a) {
      const move = 'prev' in a ? -1 : 1
      cursor = new Date(cursor.getFullYear(), cursor.getMonth() + move, 1)
      filter = null
      focus = move === -1 ? '[data-prev]' : '[data-next]:enabled'
    } else if ('day' in a) {
      filter = filter === a.day ? null : a.day
      focus = '[data-day="' + a.day + '"]'
    } else if ('all' in a) {
      focus = '[data-day="' + filter + '"]'
      filter = null
    } else if ('more' in a) {
      focus = '[data-download="' + limit + '"]'
    } else return
    limit = 'more' in a ? limit + 8 : 4
    draw()
    const focused = panel.querySelector(focus) ?? panel.querySelector('[data-prev]')
    focused?.focus({ preventScroll: true })
  }
}

export function renderRecords(el) {
  panel = el
  panel.classList.add('records')
  cursor = new Date()
  filter = null
  limit = 4
  draw()
}

// Everything on the card is drawn locally. Deliberately omit any identifying
// details, cumulative record, exact time or clues about the browser.
export function certificate(record) {
  const c = document.createElement('canvas')
  c.width = 1200
  c.height = 1500
  const ctx = c.getContext('2d')
  const ink = '#ecfffc',
    mint = '#6ff4d8',
    muted = '#a3c8d5'
  const bg = ctx.createLinearGradient(0, 0, 1200, 1500)
  bg.addColorStop(0, '#0a3042')
  bg.addColorStop(0.55, '#081e36')
  bg.addColorStop(1, '#0a2d3f')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, 1200, 1500)
  const glow = ctx.createRadialGradient(600, 722, 18, 600, 722, 595)
  glow.addColorStop(0, '#1eddc234')
  glow.addColorStop(1, '#1eddc200')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, 1200, 1500)
  for (const [inset, opacity] of [
    [39, 0.42],
    [49, 0.15],
  ]) {
    ctx.strokeStyle = 'rgba(124,229,221,' + opacity + ')'
    ctx.lineWidth = 2
    ctx.strokeRect(inset, inset, c.width - 2 * inset, c.height - 2 * inset)
  }
  const text = (label, x, y, size, color = ink, weight = 500, align = 'center', max = 1000) => {
    ctx.textAlign = align
    ctx.textBaseline = 'middle'
    ctx.fillStyle = color
    ctx.font = weight + ' ' + size + 'px "Helvetica Neue", "PingFang SC", "Microsoft YaHei", sans-serif'
    ctx.fillText(label, x, y, max)
  }
  ctx.strokeStyle = mint
  ctx.lineWidth = 3
  for (const degrees of [-42, 42, 90]) {
    ctx.beginPath()
    ctx.ellipse(131, 125, 32, 18, (degrees * Math.PI) / 180, 0, Math.PI * 2)
    ctx.stroke()
  }
  text('Project Kegel', 184, 128, 38, ink, 700, 'left')
  text('SESSION   /   COMPLETE', 1096, 126, 24, muted, 500, 'right')
  text('人类盆底肌自主控制能力', 600, 264, 41, mint, 500)
  text('训练完成证明', 600, 365, 86, ink, 650)
  ctx.save()
  ctx.translate(600, 752)
  // Superimpose analytic closed curves to form a woven time seal.
  ctx.lineWidth = 1.45
  for (let n = 0; n < 57; n++) {
    ctx.beginPath()
    for (let i = 0; i <= 720; i++) {
      const a = (Math.PI * i) / 360
      const r = 208 + n * 0.91 + 18 * Math.cos(7 * a + n * 0.095) + 6 * Math.sin(14 * a - n * 0.16)
      ctx.lineTo(r * Math.cos(a), r * Math.sin(a))
    }
    ctx.strokeStyle = 'hsla(' + (164 + n * 0.88) + ',87%,70%,.53)'
    ctx.stroke()
  }
  for (let i = 0; i < 60; i++) {
    ctx.beginPath()
    ctx.moveTo(0, -173)
    ctx.lineTo(0, i % 5 === 0 ? -190 : -179)
    ctx.strokeStyle = i % 5 === 0 ? mint : '#58a1b9'
    ctx.lineWidth = i % 5 === 0 ? 3 : 1.5
    ctx.stroke()
    ctx.rotate(Math.PI / 30)
  }
  ctx.restore()
  text('计时完成', 600, 678, 27, mint)
  text(pad(Math.floor(record.seconds / 60)) + ':' + pad(record.seconds % 60), 600, 757, 92, ink, 600)
  text('MIN    /    SEC', 600, 838, 21, muted)
  const columns = [
    ['训练日期', (record.date ?? day(new Date(record.at))).replaceAll('-', '.')],
    ['训练模式', record.mode],
    [record.hold ? '计时轮次' : '练习方式', record.hold ? record.reps + ' 次' : '自然呼吸'],
  ]
  columns.forEach(([label, value], i) => {
    const x = 255 + i * 345
    text(label, x, 1115, 27, muted)
    text(value, x, 1177, 40, ink, 600, 'center', 285)
  })
  ctx.fillStyle = '#32606d'
  ctx.fillRect(107, 1258, 986, 2)
  text(
    record.hold ? '至于你到底有没有提，我们选择相信你。' : '今天，给自己一分钟好好放松。',
    600,
    1330,
    36,
    mint,
  )
  text('本证书仅记录计时完成，无法验证动作质量。', 600, 1398, 25, muted)
  const link = document.createElement('a')
  link.download = 'Project-Kegel-' + (record.date ?? day(new Date(record.at))) + '.png'
  link.href = c.toDataURL('image/png')
  document.body.append(link)
  link.click()
  link.remove()
}
