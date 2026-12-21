import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { GRID, ACTIONS, POSTURES, BREATH, SCENARIOS, CONSTANTS, MODEL_VERSION,
  DEFAULTS, simulate, fatigueSeries } from './model.mjs'

const check = process.argv.includes('--check')
if (process.argv.slice(2).some(a => a !== '--check')) {
  throw new Error('Usage: node simulation/generate.mjs [--check]')
}

const root = new URL('../data/', import.meta.url)
const metadata = {}
const json = object => JSON.stringify(object, null, 2) + '\n'
const clean = value => typeof value === 'number' ? String(+value.toFixed(9)) : (value ?? '')

function output(file, contents, count) {
  const url = new URL(file, root)
  if (check) {
    if (readFileSync(url, 'utf8') !== contents) throw new Error('Reproduction mismatch in ' + file)
  } else {
    mkdirSync(new URL('.', url), {recursive: true})
    writeFileSync(url, contents)
  }
  console.log(check ? 'Verified' : 'Wrote', file, count ?? '')
  if (file !== 'simulated/manifest.json') {
    metadata[file] = { rows: count, bytes: Buffer.byteLength(contents),
      sha256: createHash('sha256').update(contents).digest('hex') }
  }
}

const designs = {
  actions: { action: GRID.action, breath: GRID.breath },
  posture: { posture: GRID.posture, legs: GRID.legs, pelvis: GRID.pelvis,
    trunk: GRID.trunk, breath: GRID.postureBreath },
  effort: { effort: GRID.effort },
  fatigue: { hold: GRID.hold, rest: GRID.rest, reps: GRID.reps, effort: GRID.fatigueEffort }
}
output('parameters/model.json', json({
  version: MODEL_VERSION, type: 'uncalibrated_simulation', defaults: DEFAULTS,
  actions: ACTIONS, breath: BREATH, postures: POSTURES, scenarios: SCENARIOS,
  constants: CONSTANTS, designs
}))

function* product(axes, row = {}) {
  if (!axes.length) {
    yield row
    return
  }
  const [[field, values], ...tail] = axes
  for (const value of values) yield* product(tail, {...row, [field]: value})
}

const columns = ['id', ...Object.keys(DEFAULTS), ...Object.keys(simulate())]
const trace = ['id,rep,phase,t,fatigue']
const summary = {}
const all = new Set()
let moduleNumber = 0

for (const [name, axes] of Object.entries(designs)) {
  moduleNumber++
  const csv = [columns.join(',')]
  const seen = new Set()
  let designPoints = 0
  for (const options of product(Object.entries(axes))) {
    designPoints++
    for (const scenario of GRID.scenario) {
      const inputs = {...DEFAULTS, ...options, scenario}
      const key = JSON.stringify(inputs)
      if (seen.has(key)) throw new Error('Repeated input in ' + name)
      seen.add(key)
      all.add(key)
      const id = [moduleNumber, String(designPoints).padStart(4, '0'), scenario].join('-')
      const row = {id, ...inputs, ...simulate(inputs)}
      if (!isDeepStrictEqual(Object.keys(row), columns)) throw new Error('Unexpected schema')
      for (const value of Object.values(row)) {
        if (typeof value === 'number' && !Number.isFinite(value)) throw new Error('Non-finite result')
      }
      csv.push(columns.map(key => clean(row[key])).join(','))
      if (name === 'fatigue') {
        for (const {rep, phase, t, fatigue} of fatigueSeries(inputs)) {
          trace.push([id, rep, phase, t, clean(fatigue)].join(','))
        }
      }
    }
  }
  summary[name] = {designPoints, rows: seen.size}
  output('simulated/' + name + '.csv', csv.join('\n') + '\n', seen.size)
}
output('simulated/trace.csv', trace.join('\n') + '\n', trace.length - 1)
const sum = key => Object.values(summary).reduce((acc, module) => acc + module[key], 0)
output('simulated/manifest.json', json({
  version: MODEL_VERSION, modules: summary, designPointsSummed: sum('designPoints'),
  scenarioCount: GRID.scenario.length, resultRows: sum('rows'),
  distinctInputVectorsAcrossModules: all.size, derivedTraceRows: trace.length - 1,
  files: metadata
}))
