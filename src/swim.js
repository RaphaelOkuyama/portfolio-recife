import { Vector3, MathUtils } from 'three'

export const SPEED = { slow: 2.6, cruise: 6.5, fast: 12 }
const FISH_RADIUS = 0.55
const LEAP = 7.5 // climbing speed that breaks the surface: only the fast swim reaches it
const GRAVITY = 12

const fwd = new Vector3()
const side = new Vector3()
const away = new Vector3()
const stream = new Vector3()
const { clamp } = MathUtils

export const heading = (yaw, pitch, out) =>
  out.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))

export const angleDiff = (to, from) => {
  const d = to - from
  return d - Math.PI * 2 * Math.round(d / (Math.PI * 2))
}

// How much of the way to its goal something covers in this frame.
export const ease = (rate, dt) => 1 - Math.exp(-rate * dt)

export const createSwim = (pos) => ({
  pos: pos.clone(),
  vel: new Vector3(),
  yaw: 0, pitch: 0, roll: 0,
  yawVel: 0, pitchVel: 0, rollVel: 0,
  effort: 0, // 0 gliding, 1 sprinting
  leap: 0, // 0 in the water, 1 rising to the surface, 2 in the air, 3 plunging back
  twist: 0, // spin around itself while in the air
  phase: 0, // accumulated, so changing the beat never makes the tail jump
})

// input: { dir: unit Vector3 or zero, speed: target speed }
// world: { floor(x, z), ceiling, colliders: [{ c: Vector3, r }], and two functions that write a direction
// to their second argument and return its strength: boundary(pos, out), flow(pos, out) }
export function stepSwim(s, input, dt, world) {
  const n = Math.max(1, Math.ceil(dt * 120))
  for (let i = 0; i < n; i++) substep(s, input, dt / n, world)
}

// In the air nothing steers: an arc, nose along the path, one roll on the way.
function fly(s, dt, { surface, boundary }) {
  s.vel.y -= GRAVITY * dt
  const push = boundary(s.pos, away)
  if (push) s.vel.addScaledVector(away, push * 6 * dt)
  s.pos.addScaledVector(s.vel, dt)
  s.pitch += (Math.atan2(s.vel.y, Math.hypot(s.vel.x, s.vel.z)) - s.pitch) * (1 - Math.exp(-14 * dt))
  s.roll += s.twist * dt
  s.phase += dt * 16
  if (s.vel.y > 0 || s.pos.y > surface - 0.2) return
  s.leap = 3
  s.roll = Math.atan2(Math.sin(s.roll), Math.cos(s.roll))
  s.pitchVel = s.yawVel = s.rollVel = 0
  s.vel.multiplyScalar(0.75)
}

function substep(s, { dir, speed, twirl = true }, dt, world) {
  if (s.leap === 2) return fly(s, dt, world)
  const swimming = dir.lengthSq() > 1e-6

  if (swimming) {
    const w = 5.5
    // Straight up or down has no yaw, so keep the current one.
    const flat = Math.hypot(dir.x, dir.z)
    const yawErr = flat > 0.05 ? angleDiff(Math.atan2(dir.x, dir.z), s.yaw) : 0
    s.yawVel += (w * w * yawErr - 2 * w * s.yawVel) * dt
    s.pitchVel += (w * w * (Math.asin(clamp(dir.y, -1, 1)) - s.pitch) - 2 * w * s.pitchVel) * dt
  } else {
    s.yawVel *= Math.exp(-3 * dt)
    // A resting fish levels itself, slowly.
    s.pitchVel += (-1.4 * s.pitch - 2.4 * s.pitchVel) * dt
  }
  s.yawVel = clamp(s.yawVel, -3.6, 3.6)
  s.yaw += s.yawVel * dt
  s.pitch += s.pitchVel * dt

  heading(s.yaw, s.pitch, fwd)
  let along = s.vel.dot(fwd)
  side.copy(s.vel).addScaledVector(fwd, -along)

  const target = swimming ? speed * (0.25 + 0.75 * Math.max(0, fwd.dot(dir))) : 0
  const rate = !swimming ? 0.7 : target > along ? 2 : 1
  along = target + (along - target) * Math.exp(-rate * dt)
  // Fins grip sideways, so turns carve instead of skidding.
  side.multiplyScalar(Math.exp(-2.6 * dt))
  s.vel.copy(side).addScaledVector(fwd, along)

  const v = s.vel.length()
  s.effort += ((swimming ? speed / SPEED.fast : 0) - s.effort) * (1 - Math.exp(-4 * dt))
  s.phase += dt * Math.PI * 2 * (0.6 + 2.6 * s.effort + 0.08 * v)

  const lean = clamp(-s.yawVel * 0.32 * Math.min(1, v / 4), -0.8, 0.8)
  s.rollVel += (42 * (lean - s.roll) - 9 * s.rollVel) * dt
  s.roll += s.rollVel * dt

  const pull = world.flow(s.pos, stream)
  if (pull) {
    s.vel.addScaledVector(stream, pull * 11 * dt)
    // A resting fish lets the current point it downstream.
    if (!swimming) s.yawVel += angleDiff(Math.atan2(stream.x, stream.z), s.yaw) * pull * 7 * dt
  }

  collide(s, dt, world)
  s.pos.addScaledVector(s.vel, dt)
  if (s.leap === 1 && s.pos.y > world.surface) {
    s.leap = 2
    s.vel.y *= 1.12
    // Some way ahead, so a straight climb still draws an arc.
    const flat = Math.hypot(s.vel.x, s.vel.z), want = Math.max(4.5, flat)
    s.vel.x = Math.sin(s.yaw) * want
    s.vel.z = Math.cos(s.yaw) * want
    s.twist = twirl ? (Math.PI * GRAVITY) / s.vel.y : 0
  }
}

function collide(s, dt, { floor, ceiling, surface, boundary, colliders }) {
  let low = floor(s.pos.x, s.pos.z)
  if (s.pos.y < low + 1.3) {
    const { x, z } = s.pos, up = away.set(floor(x + 0.5, z) - floor(x - 0.5, z), 0, floor(x, z + 0.5) - floor(x, z - 0.5)).length()
    // Steeper than any rock of the bay: this is the wall behind the rim, and a wall holds instead of lifting.
    if (up > 3) {
      away.divideScalar(up)
      s.pos.addScaledVector(away, -Math.min(1, (low + 1.3 - s.pos.y) / up))
      s.vel.addScaledVector(away, -Math.max(0, s.vel.dot(away)))
      low = floor(s.pos.x, s.pos.z)
    }
  }
  // Soft cushion first, hard stop behind it.
  s.vel.y += Math.max(0, low + 1.3 - s.pos.y) * 45 * dt
  const top = s.pos.y - ceiling + 1
  if (surface !== undefined && !s.leap && top > 0 && s.vel.y > LEAP) s.leap = 1
  if (s.leap === 3 && top <= 0) s.leap = 0
  if (s.leap === 1) s.vel.y = Math.max(s.vel.y, LEAP)
  else if (s.leap === 3) s.vel.y = Math.min(s.vel.y, -5)
  else s.vel.y -= Math.max(0, top) * 45 * dt
  s.pos.y = clamp(s.pos.y, low + 0.5, s.leap ? Infinity : ceiling)

  const push = boundary(s.pos, away)
  if (push) s.vel.addScaledVector(away, push * 6 * dt)

  for (const { c, r } of colliders) {
    away.copy(s.pos).sub(c)
    const d = away.length()
    if (d >= r + FISH_RADIUS || d === 0) continue
    away.divideScalar(d)
    s.pos.copy(c).addScaledVector(away, r + FISH_RADIUS)
    s.vel.addScaledVector(away, -Math.min(0, s.vel.dot(away)))
  }
}
