import assert from 'node:assert/strict'
import { browser, start } from './server.mjs'
const s = await start(),
  b = await browser(),
  p = await b.newPage()
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
p.setDefaultTimeout(9000)
try {
  await p.goto(s.url)
  await p.click('#guide')
  for (let i = 1; i <= 3; i++) {
    assert.ok(await p.locator('#steps').textContent())
    await p.click('#next')
  }
  await p.click('nav a[href="#lab"]')
  await p.click('#freeze')
  await p.click('#leftA')
  await p.click('#rightA')
  await p.locator('[data-action="glutes"]').click()
  assert.equal(await p.locator('#readouts b').first().textContent(), '0.000')
  await p.click('[data-idx="1"]')
  const heat = p.locator('.heat button')
  assert.equal(await heat.count(), 54)
  for (const name of ['standing', 'seated', 'supine', 'side', 'squat'])
    await p.selectOption('[data-param=posture]', name)
  await p.click('#default')
  for (const [scenario, result] of [
    ['base', '0.626'],
    ['low', '0.500'],
    ['high', '0.831'],
  ]) {
    await p.selectOption('[data-param=scenario]', scenario)
    await p.click('[data-pelvis="0"][data-legs="90"]')
    assert.equal(await p.locator('#readouts b').last().textContent(), result)
  }
  await p.click('[data-idx="2"]')
  assert.equal(await p.locator('#chart polyline').count(), 1)
  await p.click('[data-idx="3"]')
  assert.deepEqual(await p.locator('#readouts b').allTextContents(), ['0.153', '0.119', '100 s'])
  for (const width of [320, 390, 768, 1280]) {
    await p.setViewportSize({ width, height: 780 })
    for (let i = 0; i < 5; i++) {
      await p.locator('[data-idx="' + i + '"]').click()
      assert.ok(
        await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'Overflow at ' + width + ', tab ' + i,
      )
    }
  }
  await p.click('nav a[href="paper/"]')
  await p.waitForSelector('#s11')
  await p.click('nav a[href="../#train"]')
  await p.waitForSelector('#start')
  assert.deepEqual(errors, [])
  console.log('Guide, laboratory, figures, paper and navigation passed.')
} finally {
  await b.close()
  s.close()
}
