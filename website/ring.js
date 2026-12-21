// Layered parametric paths. Values describe graphics only.
export function drawRing(canvas, t, amount = 0, phase = 'idle', progress = 0) {
  const ctx = canvas.getContext('2d'),
    w = canvas.width,
    pi = Math.PI,
    tau = 2 * pi
  ctx.setTransform(w / 500, 0, 0, w / 500, w / 2, w / 2)
  ctx.clearRect(-250, -250, 500, 500)
  const rest = phase === 'rest',
    hold = phase === 'hold',
    base = 1 - 0.085 * amount
  const wash = ctx.createRadialGradient(0, 0, 75, 0, 0, 233)
  wash.addColorStop(0, '#fff0')
  wash.addColorStop(0.5, rest ? '#abc8ff44' : '#6ad4c63b')
  wash.addColorStop(1, '#ccf5ff00')
  ctx.fillStyle = wash
  ctx.fillRect(-250, -250, 500, 500)
  ctx.save()
  ctx.scale(base, base)
  const gradient = ctx.createLinearGradient(-140, -154, 140, 152)
  for (const [index, color] of (rest
    ? ['#5db6ed', '#8580e5', '#247ce3', '#4cccca']
    : ['#00b9a4', '#23d8bb', '#139cdb', '#526dea']
  ).entries())
    gradient.addColorStop(index / 3, color)
  ctx.strokeStyle = gradient
  ctx.lineWidth = 1.05
  for (let i = 0; i < 68; i++) {
    const a = i / 67
    ctx.globalAlpha = 0.25 + 0.45 * Math.pow(Math.cos(a * pi), 2)
    ctx.beginPath()
    const off = t * 0.48 + a * 4.1
    for (let k = 0; k <= 230; k++) {
      const x = (k / 230) * tau
      const r =
        162 +
        a * 23 +
        11 * Math.sin(x * 3 + off) +
        7 * Math.cos(2 * x - off + a * 7) +
        4 * Math.cos(5 * x + off * 1.4)
      ctx.lineTo(Math.cos(x) * r, Math.sin(x) * r)
    }
    ctx.closePath()
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  ctx.beginPath()
  ctx.arc(0, 0, 141, 0, tau)
  const g = ctx.createLinearGradient(0, -140, 0, 140)
  g.addColorStop(0, hold ? '#d5fff2' : '#fff')
  g.addColorStop(1, rest ? '#e8f2ff' : '#f6ffff')
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#0b8e9430'
  ctx.stroke()
  for (let i = 0; i < 100; i++) {
    ctx.rotate(tau / 100)
    ctx.strokeStyle =
      i <= progress * 100 && phase !== 'idle' ? '#00948b' : i % 5 ? '#76b9c05a' : '#56919f95'
    ctx.lineWidth = i % 5 ? 1.2 : 1.9
    ctx.beginPath()
    ctx.moveTo(0, -136)
    ctx.lineTo(0, i % 5 ? -132 : -128)
    ctx.stroke()
  }
  ctx.restore()
}
