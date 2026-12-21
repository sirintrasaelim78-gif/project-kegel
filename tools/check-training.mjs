#!/usr/bin/env node
// Run from the repository root: node tools/check-training.mjs
// Uses a fresh, disposable Chrome profile on a random local HTTP port.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { start, browser } from './server.mjs'

const plans = [
  ['初次体验', 3, 6, 5],
  ['基础训练', 3, 6, 10],
  ['慢速训练', 5, 5, 10],
  ['放松练习', 0, 60, 1],
  ['自定义', 2, 3, 4]
]
const minutes = n => [Math.floor(n/60), n%60].map(v => String(v).padStart(2,'0')).join(':')

async function check(page, url) {
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.setDefaultTimeout(7000)

  // Drive the real animation-frame and performance.now() timer with a virtual
  // clock. Advance one second per frame to keep the suspension guard active.
  await page.clock.install({time: new Date('2025-04-01T08:00:00Z')})
  await page.clock.pauseAt(new Date('2025-04-01T08:01:00Z'))
  await page.goto(url)
  await page.waitForSelector('#train #start')
  const click = selector => page.locator(selector).click()
  const expect = async (selector, value) => {
    assert.equal((await page.locator(selector).innerText()).trim(), value, 'Unexpected ' + selector)
  }
  const advance = async seconds => {
    for (let i=0; i<seconds; i++) await page.clock.fastForward(1000)
  }
  const idle = async ([name, h, r, n]) => {
    await expect('#mode b', name)
    await expect('#start', '开始训练')
    await expect('#phase', '准备就绪')
    await expect('#time', minutes(h || r))
    await expect('#rep', h ? '第 1 / '+n+' 次' : '无需收缩')
  }

  await idle(plans[0])
  await expect('#today', '0 组')
  await click('#start')
  await expect('#phase', '轻轻收缩')
  await page.clock.fastForward(1300)
  await expect('#phase', '轻柔保持')
  await expect('#time', '00:02')
  await click('#start')
  await advance(6)
  await expect('#phase', '已暂停')
  await expect('#time', '00:02')
  await expect('#start', '继续训练')
  await click('#start')
  await advance(2)
  await expect('#phase', '彻底放松')
  await expect('#time', '00:06')
  await advance(6)
  await expect('#rep', '第 2 / 5 次')
  await click('#reset')
  await idle(plans[0])
  await expect('#today', '0 组')
  console.log('✓ Pause, resume, phase transition, repetition and reset')

  // Headless Chrome keeps background tabs visible. Simulate visibility events
  // in the test page only, then exercise pagehide and a real frame gap separately.
  await click('#start')
  await page.clock.fastForward(1300)
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', {value:true, configurable:true})
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await page.clock.fastForward(60000)
  await page.evaluate(() => {
    delete document.hidden
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await page.clock.fastForward(300)
  await expect('#phase', '已暂停')
  await expect('#time', '00:02')
  await click('#start')
  await advance(1)
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide')))
  await expect('#phase', '已暂停')
  await expect('#time', '00:01')
  await click('#reset')
  await click('#start')
  await page.clock.fastForward(1300)
  await page.clock.fastForward(60000)
  await expect('#phase', '已暂停')
  await expect('#time', '00:02')
  await expect('#today', '0 组')
  await click('#reset')
  console.log('✓ Simulated visibilitychange, pagehide and suspended frame protection')

  for (const [width,height] of [[320,700],[360,800],[375,812],[390,844],[430,932],[768,1024],[1366,768]]) {
    await page.setViewportSize({width,height})
    const dimensions = await page.evaluate(() => {
      const controls = ['#mode','#start','#sound','#reset','#stats','nav']
      const clipped = controls.filter(s => {
        const b = document.querySelector(s).getBoundingClientRect()
        return b.width <= 0 || b.left < -0.5 || b.right > innerWidth+0.5
      })
      return {scrollWidth:document.documentElement.scrollWidth, clipped}
    })
    assert.deepEqual(dimensions, {scrollWidth:width, clipped:[]}, 'Layout at width '+width)
  }
  console.log('✓ No horizontal scrolling or clipped controls from 320 to 1366 px')

  await page.setViewportSize({width:390,height:844})
  let total = 0
  for (const [index, plan] of plans.entries()) {
    const [name, h, r, n] = plan
    const seconds = (h+r)*n
    await click('#mode')
    assert.equal(await page.locator('.modeItem').count(), plans.length)
    await page.locator('.modeItem').filter({hasText:name}).click()
    if (name === '自定义') {
      const fields = page.locator('#body input[type=number]')
      assert.equal(await fields.count(), 3)
      await fields.first().fill('0')
      await click('#body form button')
      assert.ok(await fields.first().isVisible(), 'Invalid duration must keep the dialog open')
      for (const [j, value] of [h,r,n].entries()) await fields.nth(j).fill(String(value))
      await click('#body form button')
    }
    await idle(plan)
    await click('#start')
    await expect('#phase', h ? '轻轻收缩' : '自然呼吸')
    // Sample after a small offset to avoid rounding near exact phase boundaries.
    await page.clock.fastForward(300)
    await advance(h)
    await expect('#phase', h ? '彻底放松' : '自然呼吸')
    await expect('#time', minutes(r))
    await advance(seconds-h-1)
    await expect('#time', '00:01')
    await expect('#today', index+' 组')
    await advance(1)
    await expect('#modalTitle', '本组计时完成')
    assert.ok((await page.locator('#body').innerText()).includes(minutes(seconds)))
    await advance(2)
    total += seconds
    await expect('#today', (index+1)+' 组')
    await expect('#streak', '1 天')
    await expect('#total', total<60 ? total+' 秒' : Math.floor(total/60)+' 分 '+total%60+' 秒')

    if (index === 0 || !h) {
      const [download] = await Promise.all([page.waitForEvent('download'),click('#cert')])
      assert.match(download.suggestedFilename(), /\.png$/i)
      const png = await readFile(await download.path())
      assert.equal(png.subarray(0,8).toString('hex'), '89504e470d0a1a0a')
      assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)], [1200,1500])
      await download.delete()
    }
    await click('#close')
    await idle(plan)
    console.log('✓ '+name+' / '+seconds+' s')
  }
  await page.reload()
  await expect('#today', plans.length+' 组')
  await expect('#total', Math.floor(total/60)+' 分 '+total%60+' 秒')
  await page.locator('#stats button').first().click()
  await page.waitForSelector('.records .history')
  await click('.records [data-more]')
  const list = page.locator('.records .history li')
  assert.equal(await list.count(), plans.length)
  for (const [i, [name,h,r,n]] of [...plans].reverse().entries()) {
    const text = await list.nth(i).innerText()
    assert.ok(text.includes(name) && text.includes(h ? h+' 秒收缩 · '+r+' 秒放松 × '+n : '自然呼吸'), text)
  }
  assert.deepEqual(errors, [], 'Uncaught browser errors')
  console.log('✓ Local history after reload and 1200 × 1500 PNG certificates')
}

const server = await start()
let chrome
try {
  chrome = await browser()
  const page = await chrome.newPage({
    reducedMotion: 'reduce', viewport:{width:390,height:844}, acceptDownloads:true
  })
  await check(page,server.url)
} finally {
  try { await chrome?.close() } finally { server.close() }
}
