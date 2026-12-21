import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { GRID, SCENARIOS, simulate, geometry, fatigueSeries } from './model.mjs'

const close = (x, y, eps = 1e-12) => assert.ok(Math.abs(x-y) <= eps, x + ' != ' + y)

test('Task switches and breathing offsets are deliberate inputs', () => {
  close(simulate().lift, 2/3 - 1/160)
  close(simulate({action:'glutes'}).lift, 0)
  close(simulate({action:'brace'}).lift, -1/8)
  close(simulate({action:'co'}).lift, simulate().lift - 1/8)
  close(simulate({breath:'exhale'}).lift - simulate({breath:'inhale'}).lift, 0.05)
  for (const action of ['gas', 'urine']) assert.deepEqual(simulate({ action }), simulate())
  assert.equal(simulate({action:'tension'}).lift, simulate().lift)
  assert.ok(simulate({action:'tension'}).residual > simulate().residual)
})

test('Project the actual anchor vectors independently for all angles', () => {
  for (const scenario of GRID.scenario)
  for (const legs of GRID.legs)
  for (const pelvis of GRID.pelvis)
  for (const trunk of GRID.trunk) {
    const p = {scenario, legs, pelvis, trunk}
    const {anchors:[left,right]} = geometry(p)
    close(left[0] + right[0], 0)
    close(Math.hypot(...left), Math.hypot(...right))
    const response = simulate(p)
    const {k} = SCENARIOS[scenario]
    const projection = left[2] / Math.hypot(...left) * Math.SQRT2
    close(response.pull, projection * (1+k) / (2+k))
    close(response.neck, response.lift * 0.5)
  }
})

test('Published sensitivity examples and the no-coupling comparator', () => {
  const diff = scenario => simulate({scenario,legs:90}).lift - simulate({scenario}).lift
  close(diff('low'), 0)
  assert.ok(diff('base') < 0 && diff('high') > 0)
  const delta = (scenario, e) =>
    simulate({scenario,effort:e+10}).lift - simulate({scenario,effort:e}).lift
  close(delta('base', 10), 0.15076515151515155)
  close(delta('base', 90), 0.04788157894736833)
  close(delta('low', 10), delta('low', 90))
})

test('Check all 2,268 fatigue runs by an independent geometric-series solution', () => {
  let total = 0
  for (const scenario of GRID.scenario)
  for (const effort of GRID.fatigueEffort)
  for (const hold of GRID.hold)
  for (const reps of GRID.reps)
  for (const rest of GRID.rest) {
    const p = {scenario, effort, hold, reps, rest}
    const {T,R} = SCENARIOS[scenario]
    const a = Math.exp(-hold * (effort/100)**2 / T)
    const b = Math.exp(-rest / R)
    const expected = (1-a)*(1-(a*b)**reps)/(1-a*b)
    const out = simulate(p)
    close(out.fatigue, expected)
    close(out.residual, expected * b)
    const points = fatigueSeries(p)
    assert.equal(points.length, 1 + 2*reps)
    close(points.at(-1).t, out.duration)
    close(points.at(-1).fatigue, out.residual)
    close(points.at(-2).fatigue, out.fatigue)
    assert.ok(out.fatigue >= out.residual && out.residual >= 0 && out.fatigue <= 1)
    assert.ok(out.throughput >= 0 && out.throughput <= out.pull * hold/(hold+rest))
    const shortfall = points.find(pt => pt.phase === 'hold' && 1-pt.fatigue < out.drive)
    assert.equal(shortfall?.rep ?? null, out.firstShortfall)
    total += points.length
  }
  assert.equal(total, 164808)
})

test('Zero and extreme cases, no spurious fatigue from inactive target', () => {
  assert.equal(simulate({effort:0}).efficiency, null)
  assert.equal(simulate({hold:0,rest:0}).throughput, null)
  close(simulate({action:'glutes',reps:100}).fatigue, 0)
  close(simulate({hold:1,rest:0,reps:10}).fatigue, simulate({hold:10,reps:1}).fatigue)
  close(simulate({hold:3600,rest:0,reps:1000,effort:100}).residual, 1)
  for (const opts of [{reps:2.5},{scenario:'other'},{effort:NaN},{legs:100},{hold:-1}]) {
    assert.throws(() => simulate(opts), RangeError)
  }
})

test('The four data tables have complete cell counts and consistent IDs', () => {
  const seen = new Set()
  const settings = new Set()
  for (const [name,n] of Object.entries({actions:84,posture:12150,effort:30,fatigue:2268})) {
    const data = readFileSync(new URL('../data/simulated/'+name+'.csv', import.meta.url), 'utf8')
    const [header, ...lines] = data.trimEnd().split('\n')
    const fields = header.split(',')
    assert.equal(lines.length, n)
    for (const line of lines) {
      const values = line.split(',')
      assert.equal(fields.length, values.length)
      assert.equal(seen.has(values[0]), false)
      seen.add(values[0])
      settings.add(values.slice(1, fields.indexOf('drive')).join(','))
    }
  }
  assert.equal(seen.size, 14532)
  assert.equal(settings.size, 14520)
})

test('Equal duration comparison in the paper reverses after the final rest', () => {
  const runs = [1,5,10].map(hold => simulate({hold,rest:hold,reps:50/hold,effort:50}))
  assert.ok(runs.every(r => r.duration === 100))
  assert.ok(runs[0].fatigue < runs[1].fatigue && runs[1].fatigue < runs[2].fatigue)
  assert.ok(runs[0].residual > runs[1].residual && runs[1].residual > runs[2].residual)
  // Derive the integrated output from each hold's balance of fatigue.
  for (const [i, run] of runs.entries()) {
    const hold = [1,5,10][i]
    const reps = 50/hold
    const series = fatigueSeries({hold,rest:hold,reps,effort:50})
    let change = 0
    for (let i=1; i<series.length; i+=2) change += series[i].fatigue - series[i-1].fatigue
    close(run.throughput, change * 30 / 0.5**2 * run.pull / run.duration)
  }
})
