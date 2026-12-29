import { Color, MathUtils } from 'three'
import { shared } from './gouache.js'

const colors = (...hex) => hex.map((h) => new Color(h))
// water: deep, middle, shallow. sky: horizon, zenith. sun: rays and caustics. glow: plankton and trail.
const night = { water: colors('#050E20', '#0C2A4C', '#24557C'), sky: colors('#33558A', '#0C1A3A'), tint: new Color('#566CAE'), sun: 0.2, glow: 1 }
const dawn = { water: colors('#14304F', '#2C7C88', '#93C9B2'), sky: colors('#FFD0A8', '#7FB8C9'), tint: new Color('#FFE9DC'), sun: 0.7, glow: 0.5 }
const day = { water: colors('#0B2A45', '#12707A', '#3FB8A6'), sky: colors('#DDF3E6', '#5FBFD0'), tint: new Color('#FFFFFF'), sun: 1, glow: 0.35 }
const dusk = { water: colors('#1A1F48', '#2A6180', '#CB8C80'), sky: colors('#FF9A6B', '#6C5B9E'), tint: new Color('#FFD2B5'), sun: 0.75, glow: 0.7 }

// The full moon, which a great moment may bring at any hour.
const moonlit = { water: colors('#050F26', '#0E3158', '#2B629A'), sky: colors('#4C6FA8', '#101F45'), tint: new Color('#6A7DC2'), sun: 0.2, glow: 1 }

const KEYS = [[0, night], [5, night], [6.5, dawn], [8.5, day], [16, day], [18, dusk], [19.75, night], [24, night]]

export function skyAt(hour) {
  const i = KEYS.findIndex(([h]) => hour < h)
  const [h0, a] = KEYS[i - 1], [h1, b] = KEYS[i]
  return blend(a, b, MathUtils.smoothstep(hour, h0, h1))
}
function blend(a, b, t) {
  const mix = (x, y) => x.map((c, k) => c.clone().lerp(y[k], t))
  return {
    water: mix(a.water, b.water), sky: mix(a.sky, b.sky), tint: a.tint.clone().lerp(b.tint, t),
    sun: MathUtils.lerp(a.sun, b.sun, t), glow: MathUtils.lerp(a.glow, b.glow, t),
  }
}

// A storm seen from below: rare, short, and it never covers the text, which lives in the panels.
const storm = { water: colors('#0A1C2C', '#24505A', '#5F8C8B'), sky: colors('#7C93A0', '#3C5566'), tint: new Color('#A9BCC8') }
let clear = null, wait = 200 + Math.random() * 160, left = 0, bolt = 5, own = 0, brought = 0
export const callStorm = () => { wait = 0 }
// A great moment may bring a storm of its own, from 0 to 1.
export const gather = (k) => { brought = k }
// How much of the sun still comes through, from 1 to 0: a great moment may bring a night of its own.
let through = 1
export function veilSun(k) {
  if (k !== through) { through = k; paint() }
}
// How far the full moon has come up, from 0 to 1.
let risen = 0
export function nightfall(k) {
  if (k !== risen) { risen = k; paint() }
}

// Moves the weather on. True when lightning strikes.
export function weather(dt, calm) {
  const { uStorm, uFlash } = shared
  if (left > 0) left -= dt
  else if ((wait -= dt) < 0) { left = 45; bolt = 7; wait = 280 + Math.random() * 200 }
  if (!left && !uStorm.value && !brought) return false
  own = left > 0 ? Math.min(1, own + dt / 7) : Math.max(0, own - dt / 9)
  uStorm.value = Math.max(own, brought)
  // One soft flash at a time, seconds apart, and none for who asked for less motion.
  uFlash.value *= Math.exp(-3.5 * dt)
  paint()
  if (uStorm.value < 0.9 || (bolt -= dt) > 0) return false
  bolt = 7 + Math.random() * 8
  uFlash.value = calm ? 0 : 1
  return true
}

export function applyDaylight(hour) {
  clear = skyAt(hour)
  // The rays lean with the sun: from the east in the morning, from the west in the evening.
  shared.uBeam.value.set(-0.15 + MathUtils.clamp((hour - 12.5) / 6, -1, 1) * 0.7, -0.85, -0.21).normalize()
  paint()
}

function paint() {
  const now = risen ? blend(clear, moonlit, risen) : clear, k = shared.uStorm.value, dim = 0.35 + 0.65 * now.sun
  const under = (c, dark) => c.clone().lerp(dark.clone().multiplyScalar(dim), k * 0.8)
  const s = {
    water: now.water.map((c, i) => under(c, storm.water[i])), sky: now.sky.map((c, i) => under(c, storm.sky[i])),
    tint: under(now.tint, storm.tint), sun: now.sun * (1 - 0.85 * k) * through, glow: MathUtils.lerp(now.glow, Math.max(now.glow, 0.7), k),
  }
  shared.uWater.value = s.water
  shared.uSky.value = s.sky
  shared.uTint.value = s.tint
  shared.uSunny.value = s.sun
  shared.uGlow.value = s.glow
}
