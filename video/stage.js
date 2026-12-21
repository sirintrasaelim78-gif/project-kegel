import { Anatomy } from '../visualization/anatomy.js'
import { simulate, fatigueSeries } from '../simulation/model.mjs'
import { drawRing } from '../website/ring.js'
const c = document.querySelector('#stage'),
  g = c.getContext('2d', { alpha: false })
const layer = document.createElement('canvas')
layer.width = 1040
layer.height = 800
const ring = document.createElement('canvas')
ring.width = ring.height = 760
const body = new Anatomy(layer)
const sea = '#60f7cf',
  blue = '#72c9ff',
  red = '#ff9676',
  white = '#eff7ff',
  slate = '#a1bcce',
  line = '#274556',
  deep = '#091a2b'
const clamp = (x) => Math.min(1, Math.max(0, x)),
  smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x)),
  num = (n) => n.toFixed(3)
const cuts = [0, 4, 10, 16, 23, 30, 36, 41, 45]
const chapters = [
  '肌肉识别',
  '动作对照',
  '姿势扫描',
  '强度扫描',
  '疲劳与恢复',
  '呼吸联动',
  '人体研究',
  '跟随计时',
]
const types = [
  '解剖示意',
  '动作示意',
  '计算模拟',
  '计算模拟',
  '计算模拟',
  '文献示意',
  '文献实测',
  '训练计时',
]
const captions = [
  '你以为在提肛，干活的会不会是屁股？',
  '臀肌可能跟着动。光看屁股，判不了对错。',
  '换一套几何假设，同一个角度的效果就能反过来。',
  '这条曲线由公式决定，推不出你的最佳力度。',
  '同样收缩 50 秒，换个读数时刻，排名就反了。',
  '自然呼吸，让盆底有机会松下来。',
  '最喜欢的口令，未必让膀胱底上移最多。',
  '至于你到底有没有提，我们选择相信你。',
]
function text(x, y, txt, size = 27, color = white, weight = 500, align = 'left', mono = false) {
  g.fillStyle = color
  g.font =
    weight +
    ' ' +
    size +
    'px ' +
    (mono ? '"Menlo",monospace' : '"Helvetica Neue","PingFang SC","Microsoft YaHei",sans-serif')
  g.textAlign = align
  g.textBaseline = 'middle'
  g.fillText(txt, x, y)
}
function box(x, y, w, h, color, r = 0) {
  g.fillStyle = color
  g.beginPath()
  g.roundRect(x, y, w, h, r)
  g.fill()
}
function dot(x, y, r, color) {
  g.fillStyle = color
  g.beginPath()
  g.arc(x, y, r, 0, Math.PI * 2)
  g.fill()
}
function path(points, color, width = 1) {
  g.strokeStyle = color
  g.lineWidth = width
  g.beginPath()
  points.forEach(([x, y]) => g.lineTo(x, y))
  g.stroke()
}
function disc(x, y, r, s) {
  g.strokeStyle = s
  g.lineWidth = 1
  g.beginPath()
  g.arc(x, y, r, 0, 2 * Math.PI)
  g.stroke()
}
function glow(x, y, r) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r)
  gr.addColorStop(0, '#12485bab')
  gr.addColorStop(1, '#09233400')
  box(0, 0, 1600, 900, gr)
}
function anatomy(x, y, w, o) {
  const h = w / 1.3
  body.render(o)
  g.save()
  g.beginPath()
  g.rect(0, 114, 1600, 620)
  g.clip()
  g.drawImage(layer, x - w / 2, y - h / 2, w, h)
  g.restore()
  return (key, label, tx, ty, color = sea) => {
    const [px, py] = body.project(key),
      sx = x + (px - 0.5) * w,
      sy = y + (py - 0.5) * h,
      d = tx > sx ? 1 : -1
    path(
      [
        [sx, sy],
        [tx - 40 * d, ty],
        [tx, ty],
      ],
      color,
      1.8,
    )
    dot(sx, sy, 6, color)
    disc(sx, sy, 11, color)
    const len = label.length * 26
    box(tx + (d > 0 ? 0 : -len - 26), ty - 23, len + 26, 46, '#092337f2', 8)
    text(tx + 13 * d, ty, label, 26, color, 600, d > 0 ? 'left' : 'right')
  }
}
function rhythm(t, x, y, width, color) {
  path(
    Array.from({ length: 90 }, (_, i) => [
      x + (i * width) / 89,
      y + Math.sin(i * 0.32 + t * 4) * 10 * Math.sin(i * 0.035),
    ]),
    color,
    2,
  )
}
function head(s, title, detail) {
  text(953, 185, s, 23, sea, 550, 'left', true)
  text(950, 260, title, 51, white, 680)
  text(953, 322, detail, 25, slate)
}
function track(x, y, w, label, value, amount, color = sea) {
  text(x, y, label, 29, white, 550)
  text(x + w, y, value, 29, color, 600, 'right', true)
  box(x, y + 27, w, 10, '#223f52', 6)
  box(x, y + 27, Math.max(1, w * clamp(amount)), 10, color, 6)
}
function base(t, idx) {
  g.setTransform(1.2, 0, 0, 1.2, 0, 0)
  box(0, 0, 1600, 900, '#061422')
  glow(410, 404, 606)
  if (idx === 1) glow(1200, 404, 606)
  for (let x = 0; x < 1600; x += 40) for (let y = 120; y < 765; y += 40) box(x, y, 1.5, 1.5, '#6399a932')
  for (let j = 0; j < 3; j++) {
    g.strokeStyle = sea
    g.lineWidth = 2.2
    g.beginPath()
    g.ellipse(77, 60, 24, 12, (j * Math.PI) / 3, 0, Math.PI * 2)
    g.stroke()
  }
  text(119, 60, 'Project Kegel', 31, white, 650)
  text(386, 60, '0' + (idx + 1) + '  /  08', 21, slate, 500, 'left', true)
  text(562, 60, chapters[idx], 25, white, 500)
  dot(1342, 60, 6, sea)
  text(1361, 60, types[idx], 23, sea, 550)
  text(1545, 60, String(Math.floor(t)).padStart(2, '0') + 's', 22, slate, 500, 'right', true)
  box(55, 106, 1490, 2, line)
  box(55, 106, (1490 * t) / 45, 2, sea)
  for (const sec of cuts.slice(1, -1)) box(55 + (sec / 45) * 1490, 102, 2, 10, '#6c9db2')
  box(55, 747, 1490, 1.5, line)
  text(800, 812, captions[idx], 42, white, 620, 'center')
  if (![1, 4, 7].includes(idx)) {
    path(
      [
        [888, 156],
        [888, 694],
      ],
      line,
      1.7,
    )
    for (let i = 0; i <= 18; i++)
      box(877 + (i % 3 ? 6 : 0), 156 + i * 29.85, i % 3 ? 5 : 11, 1.2, '#46667c')
  }
}
function intensity(u, t) {
  const q = smooth((u - 0.35) / 5.8),
    e = 10 + 90 * q,
    l = simulate({ effort: e }).lift
  const tag = anatomy(443, 424, 806, { t, angle: 0.4 + q * 0.54, tilt: -0.22, effort: e, contract: 1 })
  tag('floor', '盆底肌', 260, 618)
  head('03    /    INPUT', '更用力，提得更高？', '基准假设  ·  初始抬升量（无量纲）')
  text(947, 412, Math.round(e) + '%', 83, sea, 600)
  text(1505, 419, num(l), 51, white, 500, 'right', true)
  for (let i = 0; i < 3; i++) {
    const y = 674 - i * 95
    path(
      [
        [960, y],
        [1500, y],
      ],
      line,
    )
    text(1530, y, String(i / 2), 18, slate, 500, 'center')
  }
  const curve = (n) => [960 + (n - 10) * 6, 674 - 190 * simulate({ effort: n }).lift]
  path(
    Array.from({ length: 91 }, (_, i) => curve(i + 10)),
    '#305766',
    3,
  )
  path(
    Array.from({ length: 91 }, (_, i) => curve(i * q + 10)),
    sea,
    5,
  )
  for (let n = 10; n <= 100; n += 10) {
    dot(...curve(n), 5, n <= e ? sea : slate)
    text(curve(n)[0], 700, n, 18, slate, 500, 'center')
  }
  dot(...curve(e), 9, white)
}
function fatigue(u) {
  const rows = [1, 5, 10].map((h, i) => ({
    h,
    c: [blue, sea, red][i],
    s: fatigueSeries({ hold: h, rest: h, reps: 50 / h }),
  }))
  text(73, 178, '同样的 100 秒，谁更累？', 49, white, 650)
  text(74, 239, '基准模型   /   强度输入 50%   /   疲劳指数（无量纲）', 24, slate)
  const prog = clamp(u / 3.8),
    end = u >= 4.65,
    xy = (t, f) => [154 + t * 8.2, 654 - f * 1940]
  for (let j = 0; j < 5; j++) {
    const y = xy(0, j * 0.05)[1]
    path(
      [
        [154, y],
        [974, y],
      ],
      line,
    )
    text(130, y, (j * 0.05).toFixed(2), 22, slate, 500, 'right', true)
  }
  for (let j = 0; j <= 100; j += 20) text(xy(j, 0)[0], 688, j + ' s', 20, slate, 500, 'center', true)
  for (const { s, c } of rows) {
    const pts = s.filter((p) => p.t <= 100 * prog).map((p) => xy(p.t, p.fatigue))
    path(pts, c, 3.2)
    dot(...pts.at(-1), 5, c)
  }
  text(1052, 196, end ? '最后放松后' : '最后收缩末', 40, end ? sea : white, 650)
  text(1054, 255, '收缩 / 休息     ×     次数', 23, slate)
  rows.forEach(({ h, c, s }, i) => {
    const f = s.at(end ? -1 : -2).fatigue
    track(1054, 328 + i * 117, 439, h + 's / ' + h + 's × ' + 50 / h, num(f), f * 5, c)
  })
  text(1053, 680, end ? '较低   10 秒组' : '较低   1 秒组', 28, end ? red : blue, 600)
}
function frame(t) {
  const i = cuts.findIndex((end) => end > t) - 1,
    u = t - cuts[i]
  base(t, i)
  if (i === 0) {
    const q = smooth((u - 0.35) / 2.3),
      tag = anatomy(450, 423, 806, {
        t,
        height: 10.2 - 7.45 * q,
        angle: 1.24 - 0.72 * q,
        center: 0.38 - 0.28 * q,
        tilt: 0.19 - 0.28 * q,
      })
    if (q > 0.75) {
      tag('floor', '盆底肌', 270, 614)
      tag('bladder', '膀胱', 588, 289, '#ffd580')
    }
    text(949, 224, 'HUMAN CONTROL    /    01', 23, sea, 600, 'left', true)
    text(941, 337, '今天你', 82, white, 700)
    text(941, 447, '提肛了吗？', 87, sea, 700)
    text(950, 561, '4 组计算实验   +   1 项文献综述', 29, white)
    text(950, 620, '14,532 行模拟结果  ·  未采集人体数据', 25, slate)
  } else if (i === 1) {
    box(800, 150, 1.5, 550, line)
    for (let j = 0; j < 2; j++) {
      const x = 414 + j * 778,
        q = 0.5 - 0.5 * Math.cos(u * 2.8)
      const tag = anatomy(x, 432, 780, {
        t,
        angle: (j ? 2.64 : 0.54) + 0.28 * Math.sin(u),
        tilt: -0.25,
        height: 2.95,
        contract: q,
        action: j ? 'glutes' : 'target',
        effort: 92,
      })
      box(x - 170, 129, 340, 65, deep, 33)
      text(x, 162, j ? 'B   刻意夹臀' : 'A   主动上提', 35, j ? red : sea, 620, 'center')
      if (j) tag('glutes', '臀大肌', x + 185, 580, red)
      else tag('floor', '盆底肌', x - 179, 583)
      rhythm(t, x - 150, 688, 300, j ? red : sea)
    }
  } else if (i === 2) {
    const n = Math.min(4, Math.floor(u / 1.2)),
      posture = ['standing', 'seated', 'supine', 'side', 'squat'][n],
      pose = ['站立', '正坐', '仰卧', '侧卧', '半蹲'][n]
    const tag = anatomy(442, 425, 806, {
      t,
      posture,
      focus: 'body',
      angle: [0.62, 1.17, 1.18, 0.42, 0.89][n] + 0.14 * Math.sin(u * 4),
      tilt: n === 2 ? 0.42 : 0.09,
    })
    box(94, 157, 144, 66, deep, 17)
    text(166, 191, pose, 36, sea, 600, 'center')
    head('02    /    GEOMETRY', '有最佳角度吗？', '右图固定站立  ·  双腿开角 0° 到 90°')
    const a = smooth(u / 5) * 90
    for (const [j, scenario] of ['low', 'base', 'high'].entries()) {
      const l = simulate({ legs: a, scenario }).lift
      track(
        958,
        404 + 94 * j,
        528,
        ['无耦合', '基准假设', '反向耦合'][j],
        num(simulate({ scenario }).lift) + ' → ' + num(l),
        l,
        [slate, blue, sea][j],
      )
    }
    text(953, 684, '初始抬升量  /  无量纲', 24, slate)
  } else if (i === 3) intensity(u, t)
  else if (i === 4) fatigue(u)
  else if (i === 5) {
    const tag = anatomy(443, 427, 806, {
      focus: 'breath',
      angle: 0.39 + 0.18 * Math.sin(u),
      t: u,
      contract: 0,
    })
    tag('dome', '膈肌', 636, 249, blue)
    tag('floor', '盆底肌', 256, 570)
    head('CINE MRI    /    n = 8', '别忘了呼吸', '8 名健康未产女性  ·  动态磁共振')
    const phase = u % 4 < 2
    text(947, 449, phase ? '吸气  ↓' : '呼气  ↑', 74, sea, 600)
    text(953, 554, '膈肌和盆底同向移动', 33, white)
    text(954, 648, 'Talasz et al.  /  PMID 20809211', 22, slate, 400, 'left', true)
  } else if (i === 6) {
    const tag = anatomy(443, 427, 806, { angle: -0.72 + u * 0.2, t, effort: 50, tilt: 0.07 })
    tag('bladder', '膀胱', 615, 254, '#ffd580')
    tag('floor', '盆底肌', 241, 601)
    head('ULTRASOUND    /    n = 35', '你喜欢的口令准吗？', '35 名男性物理治疗专业学生  ·  6 种口令')
    text(950, 422, '12 / 35', 83, sea, 600)
    for (let k = 0; k < 35; k++)
      dot(963 + (k % 12) * 44, 500 + Math.floor(k / 12) * 33, 10, k < 12 && k < 24 * u ? sea : '#456379')
    text(953, 626, '最喜欢的口令也让膀胱底上移最多', 26, white)
    text(953, 684, 'Ben Ami et al.  /  PMID 36231333', 21, slate, 400, 'left', true)
  } else {
    const n = u < 3 ? 3 - Math.floor(u) : 6
    drawRing(
      ring,
      t,
      u < 3 ? clamp(u) : 4 - u,
      u < 1 ? 'contract' : u < 3 ? 'hold' : 'rest',
      u < 3 ? u / 3 : (u - 3) / 6,
    )
    g.drawImage(ring, 77, 85, 697, 697)
    text(425, 431, '00:0' + n, 102, '#0a2b44', 600, 'center')
    text(425, 338, u < 1 ? '轻轻收缩' : u < 3 ? '轻柔保持' : '彻底放松', 30, '#007970', 600, 'center')
    text(425, 534, '第 1 / 5 次', 26, '#52697e', 500, 'center')
    text(827, 250, '现在，轮到你了。', 44, white, 600)
    text(822, 364, '今天你提肛了吗？', 71, sea, 700)
    text(827, 487, 'sirintrasaelim78-gif.github.io', 34, white, 550, 'left', true)
    text(827, 543, '/project-kegel/', 34, white, 550, 'left', true)
    text(827, 632, '免登录  ·  仅本机记录  ·  无动作检测', 27, slate)
  }
  return c.toDataURL('image/jpeg', 0.95).split(',')[1]
}
window.frame = frame
frame(0)
