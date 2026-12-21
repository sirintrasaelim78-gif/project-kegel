/**
 * Project Kegel | A dimensionless teaching model. No sensors, fitted anatomy,
 * clinical endpoints or training prescriptions. See ./README.md for equations.
 * This file runs unchanged in a browser and in Node.
 */
function frozen(object) {
  for (const item of Object.values(object)) {
    if (typeof item === 'object' && item !== null) frozen(item)
  }
  return Object.freeze(object)
}

export const MODEL_VERSION = '1.0.0'
export const DEFAULTS = frozen({
  action: 'target', breath: 'natural', posture: 'standing',
  legs: 0, pelvis: 0, trunk: 0, effort: 50,
  hold: 3, rest: 6, reps: 5, scenario: 'base'
})

// These switches encode hypothetical tasks. They never report EMG or a
// person's probability of responding to an instruction.
export const ACTIONS = frozen({
  //                target  glutes  abdomen    rest multiplier
  target:  { target: 1, glutes: 0, abdomen: 0, recovery: 1 },
  glutes:  { target: 0, glutes: 1, abdomen: 0, recovery: 1 },
  brace:   { target: 0, glutes: 0, abdomen: 1, recovery: 1 },
  gas:     { target: 1, glutes: 0, abdomen: 0, recovery: 1 },
  urine:   { target: 1, glutes: 0, abdomen: 0, recovery: 1 },
  co:      { target: 1, glutes: 1, abdomen: 1, recovery: 1 },
  tension: { target: 1, glutes: 0, abdomen: 0, recovery: 0.25 }
})
export const BREATH = frozen({ natural: 0, inhale: 0.1, exhale: -0.1, hold: 0.2 })
export const POSTURES = frozen({
  // Hypothetical external moment arms, not muscle recruitment.
  standing: { unsupported: 1, thighAngle: 0 },
  seated:   { unsupported: 1, thighAngle: 0 },
  supine:   { unsupported: 0, thighAngle: 0 },
  side:     { unsupported: 0, thighAngle: 0 },
  squat:    { unsupported: 1, thighAngle: 45 }
})
export const SCENARIOS = frozen({
  // s sets the *sign*, not the strength, of geometric coupling.
  low:  { s: 0,  k: 0, a: 0,   T: 60, R: 10 },
  base: { s: 1,  k: 1, a: 0.1, T: 30, R: 20 },
  high: { s: -1, k: 3, a: 0.2, T: 15, R: 40 }
})
export const CONSTANTS = frozen({
  widthCoefficient: 0.15, trunkCoefficient: 0.5,
  pressureCoefficient: 0.25, markerTransfer: 0.5
})
export const GRID = frozen({
  action: Object.keys(ACTIONS),
  breath: Object.keys(BREATH),
  posture: Object.keys(POSTURES),
  legs: [0, 15, 30, 45, 60, 90],
  pelvis: [-20, -15, -10, -5, 0, 5, 10, 15, 20],
  trunk: [-30, -15, 0, 15, 30],
  postureBreath: ['natural', 'inhale', 'exhale'],
  effort: [10, 20, 30, 40, 50, 60, 70, 80, 90, 100],
  hold: [1, 2, 3, 5, 8, 10, 15],
  rest: [1, 3, 5, 8, 10, 15],
  reps: [5, 10, 20, 30, 50, 100],
  fatigueEffort: [25, 50, 75],
  scenario: Object.keys(SCENARIOS)
})

// Broader numerical domain than the published grid, for interactive sliders.
// These limits protect the computation. They are NOT safety limits.
const LIMITS = frozen({
  legs: [0, 90], pelvis: [-20, 20], trunk: [-30, 30],
  effort: [0, 100], hold: [0, 3600], rest: [0, 3600], reps: [1, 1000]
})

function parameters(options) {
  const p = { ...DEFAULTS, ...options }
  for (const key of ['action', 'breath', 'posture', 'scenario']) {
    if (!GRID[key].includes(p[key])) throw new RangeError('Unknown ' + key)
  }
  for (const [key, [min, max]] of Object.entries(LIMITS)) {
    if (!Number.isFinite(p[key]) || p[key] < min || p[key] > max) {
      throw new RangeError('Invalid ' + key + ' (expected ' + min + ' to ' + max + ')')
    }
  }
  if (!Number.isInteger(p.reps)) throw new RangeError('Expected an integer repetition count')
  return p
}

const radians = degrees => degrees * Math.PI / 180

// A symmetric pair of cables in the local pelvic frame (lateral, anterior,
// superior). Their lateral forces cancel. Geometry is schematic, not MRI.
function frame(p) {
  const { s } = SCENARIOS[p.scenario]
  const { unsupported, thighAngle } = POSTURES[p.posture]
  const width = 1 + CONSTANTS.widthCoefficient * s * Math.sin(radians(p.legs / 2))
  const direction = p.pelvis - CONSTANTS.trunkCoefficient * s * p.trunk
  const length = Math.sqrt((1 + width * width) / 2)
  const moment = unsupported * Math.abs(Math.sin(radians(p.trunk))) + Math.sin(radians(thighAngle))
  const anterior = Math.sin(radians(direction))
  const superior = Math.cos(radians(direction))
  return { width, length, direction, moment, anterior, superior }
}

export function geometry(options = {}) {
  const g = frame(parameters(options))
  return {
    ...g, node: [0, 0, 0],
    anchors: [[-g.width, g.anterior, g.superior], [g.width, g.anterior, g.superior]]
  }
}

// Piecewise analytic solution with no time-step error. The optional observer
// receives each segment boundary, so charts and exported rows agree.
function cycle(p, drive, observe) {
  const { T, R } = SCENARIOS[p.scenario]
  const rate = drive ** 2 / T
  const loaded = -Math.expm1(-rate * p.hold)
  const decay = Math.exp(-p.rest * ACTIONS[p.action].recovery / R)
  const integral = rate > 0 ? loaded / rate : p.hold
  let fatigue = 0
  let residual = 0
  let availableSeconds = 0
  let firstShortfall = null
  const period = p.hold + p.rest
  observe?.({ t: 0, fatigue: 0, phase: 'start', rep: 0 })
  for (let rep = 1; rep <= p.reps; rep++) {
    availableSeconds += (1 - residual) * integral
    fatigue = residual + (1 - residual) * loaded
    if (firstShortfall === null && 1 - fatigue < drive) firstShortfall = rep
    observe?.({ t: (rep - 1) * period + p.hold, fatigue, phase: 'hold', rep })
    residual = fatigue * decay
    observe?.({ t: rep * period, fatigue: residual, phase: 'rest', rep })
  }
  return {
    fatigue, residual, reserve: 1 - fatigue - drive, firstShortfall,
    duration: period * p.reps, availableSeconds
  }
}

/** Return initial static proxies + final cycle endpoints. No biological units. */
export function simulate(options = {}) {
  const p = parameters(options)
  const { k, a } = SCENARIOS[p.scenario]
  const action = ACTIONS[p.action]
  const e = p.effort / 100
  const drive = e * action.target
  const { length, direction, moment, superior } = frame(p)
  const pressure = BREATH[p.breath] + e * action.abdomen + a * (drive ** 2 + moment)
  const assist = e * (action.glutes + action.abdomen) + moment
  const pull = drive * (1 + k) / (1 + k * drive) * superior / length
  const lift = pull - CONSTANTS.pressureCoefficient * pressure
  const { availableSeconds, duration, ...end } = cycle(p, drive)
  return {
    drive, assist, length, direction, moment, pressure, pull, lift,
    neck: CONSTANTS.markerTransfer * lift,
    efficiency: e > 0 ? lift / e : null,
    ...end, duration,
    throughput: duration > 0 ? pull * availableSeconds / duration : null
  }
}

/** First point at rest, then one point at the end of every hold and release. */
export function fatigueSeries(options = {}) {
  const p = parameters(options)
  const trace = []
  cycle(p, p.effort / 100 * ACTIONS[p.action].target, point => trace.push(point))
  return trace
}
