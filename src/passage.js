// Where something as big as the anglerfish fits: a height map of everything solid, and routes that keep to open water.
import { MathUtils, Vector3 } from 'three'
import { colliders, floor, SURFACE } from './world.js'

export const STEP = 3
// From its middle line down to the belly and up to the spines, and how far it reaches to the sides.
const BELLY = 4.9, SPINES = 6.9, SIDE = 4.5
const CELL = 2, X0 = -150, Z0 = -120, NX = 150, NZ = 210
let tops = null
function survey() {
  const raw = new Float32Array(NX * NZ)
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) raw[j * NX + i] = floor(X0 + i * CELL, Z0 + j * CELL)
  for (const { c, r, moving } of colliders) {
    if (moving) continue
    const k = Math.ceil(r / CELL), a = Math.round((c.x - X0) / CELL), b = Math.round((c.z - Z0) / CELL)
    for (let j = b - k; j <= b + k; j++) for (let i = a - k; i <= a + k; i++) if (raw[j * NX + i] < c.y + r) raw[j * NX + i] = c.y + r
  }
  const reach = Math.ceil(SIDE / CELL)
  tops = raw.map((_, at) => {
    const i = at % NX, j = Math.floor(at / NX)
    let top = -Infinity
    for (let b = Math.max(0, j - reach); b <= Math.min(NZ - 1, j + reach); b++) for (let a = Math.max(0, i - reach); a <= Math.min(NX - 1, i + reach); a++) top = Math.max(top, raw[b * NX + a])
    return top
  })
}
export function ground(x, z) {
  if (!tops) survey()
  const i = MathUtils.clamp(Math.round((x - X0) / CELL), 0, NX - 1), j = MathUtils.clamp(Math.round((z - Z0) / CELL), 0, NZ - 1)
  return tops[j * NX + i]
}
// Whether the water is open over someone at this point, for the farewell: not in the ship, in the cave or under a rock, nor where the reef
// comes near the surface.
export const roomy = (pos) => clearing(pos.x, pos.z) < SURFACE && colliders.every(({ c, r }) => c.y - r < pos.y || Math.hypot(c.x - pos.x, c.z - pos.z) > r + 3)
// How high over (x, z) the ring of fish is free of whatever stands there: the lowest of them swims 3 under its middle, the highest 5 over it.
// Infinity where that is too near the surface.
export function clearing(x, z) {
  const y = 6.1 + Math.max(...[-2.5, 2.5].flatMap((a) => [-2.5, 2.5].map((b) => ground(x + a, z + b))))
  return y > SURFACE - 5.6 ? Infinity : y
}
// Free water around the body at this point; below 0 it touches something.
export const room = (x, y, z) => Math.min(y - BELLY - ground(x, z), SURFACE - SPINES - y)
// The height closest to y where it fits, or null.
export function level(x, y, z) {
  const low = ground(x, z) + BELLY + 0.4, high = SURFACE - SPINES - 0.4
  return low > high ? null : MathUtils.clamp(y, low, high)
}

const TURNS = [0, 0.12, -0.12, 0.28, -0.28], TILTS = [0, 0.1, -0.1, 0.22, -0.22]
// Walks n steps from a point, always toward the most open water. lean: which way it would rather turn.
export function trail(from, yaw, n, lean = 0) {
  const points = [from.clone()]
  let { x, y, z } = from, tilt = 0, worst = room(x, y, z)
  for (let i = 0; i < n; i++) {
    let best = -Infinity, turn = 0, rise = 0
    for (const a of TURNS) for (const b of TILTS) {
      const t = MathUtils.clamp(tilt * 0.8 + b, -0.5, 0.5), h = Math.cos(t), dx = Math.sin(yaw + a) * h, dy = Math.sin(t), dz = Math.cos(yaw + a) * h
      let open = Infinity
      for (const d of [3, 6, 11]) open = Math.min(open, room(x + dx * d, y + dy * d, z + dz * d))
      const score = Math.min(open, 1.2) * 3 - Math.abs(a) * 1.4 - Math.abs(t) * 0.9 + lean * a * 6
      if (score > best) { best = score; turn = a; rise = t }
    }
    yaw += turn
    tilt = rise
    x += Math.sin(yaw) * Math.cos(tilt) * STEP
    y += Math.sin(tilt) * STEP
    z += Math.cos(yaw) * Math.cos(tilt) * STEP
    points.push(new Vector3(x, y, z))
    worst = Math.min(worst, room(x, y, z))
  }
  return { points, worst }
}
