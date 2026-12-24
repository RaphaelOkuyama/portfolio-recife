// What happens to whoever tries to leave the bay. On the sides a giant fish swallows Aka and spits it back into the reef.
// Past the name, in the deep, Poseidon himself sends it home. No text, no penalty; the second time is shorter.
import { Group, MathUtils, Mesh, SphereGeometry, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { trident } from './deep.js'
import { gouache, night, tones } from './gouache.js'
import { giant } from './secrets.js'
import { ball, both, build, part, sweep, V, withGrow } from './shapes.js'
import { angleDiff } from './swim.js'
import { colliders, edge, EDGE, floor, LIMIT, NAME_Z, random, SURFACE } from './world.js'

const { clamp, lerp, smoothstep } = MathUtils
const rand = random(47)
const range = (a, b) => a + rand() * (b - a)
const ease = (rate, dt) => 1 - Math.exp(-rate * dt)

export const outward = (p, out = new Vector3()) => out.set(p.x / EDGE.rx ** 2, 0, (p.z - EDGE.z) / EDGE.rz ** 2).normalize()
// Open water inside the bay, as close as possible to where the visitor tried to leave.
export function refuge(p) {
  const angle = Math.atan2((p.z - EDGE.z) / EDGE.rz, p.x / EDGE.rx), big = colliders.filter((c) => !c.small)
  // Past the name the way home ends in front of it, above the chests.
  if (p.z > NAME_Z - 12 && Math.abs(p.x) < 34) return new Vector3(clamp(p.x, -12, 12), floor(0, NAME_Z - 24) + 8, NAME_Z - 24)
  for (let k = 0; k < 40; k++) {
    const a = angle + Math.ceil(k / 2) * 0.07 * (k % 2 ? 1 : -1), x = Math.cos(a) * EDGE.rx * 0.76, z = EDGE.z + Math.sin(a) * EDGE.rz * 0.76
    let top = -Infinity
    for (let i = 0; i < 8; i++) top = Math.max(top, floor(x + Math.cos(i * 0.785) * 6, z + Math.sin(i * 0.785) * 6))
    const at = new Vector3(x, top + 6.5, z)
    if (at.y < SURFACE - 4 && big.every(({ c, r }) => c.distanceTo(at) > r + 9)) return at
  }
  return new Vector3(0, floor(0, 30) + 6, 30)
}

// Looks toward +z with the lips at z = 0, so the mouth is where the mesh is.
function createGulper() {
  const L = 37, R = 5.6
  const girth = (t) => (t < 0.38 ? lerp(R, 7.4, Math.sin((t / 0.38) * Math.PI / 2)) : lerp(1.1, 7.4, Math.max(0, Math.cos(((t - 0.38) / 0.62) * Math.PI / 2)) ** 0.85))
  const fin = (points) => part(1, build(points.flat(), points.map((_, i) => (i ? 1 : 0)), points.slice(2).flatMap((_, i) => [0, i + 1, i + 2])))
  const lip = Array.from({ length: 33 }, (_, i) => V(Math.cos(i / 32 * 6.2832) * R, Math.sin(i / 32 * 6.2832) * R, 0.1))
  const geometry = mergeGeometries([
    part(0, sweep(Array.from({ length: 26 }, (_, i) => V(0, 0, -(i / 25) * L)), girth, 34, 0, 0.3)),
    part(4, sweep(lip, () => 0.62, 9)),
    part(6, sweep([V(0, 0, 0), V(0, 0, -4), V(0, 0, -9), V(0, 0, -13)], (t) => lerp(5.5, 0.4, t ** 1.6), 26)),
    ...Array.from({ length: 22 }, (_, i) => { const a = (i + 0.5) / 22 * 6.2832, c = Math.cos(a), s = Math.sin(a), k = i % 2 ? 0.7 : 0.52; return part(5, sweep([V(c * R, s * R, 0.1), V(c * R * 0.88, s * R * 0.88, 0.7), V(c * R * k, s * R * k, 0.5)], (t) => 0.42 * (1.04 - t), 6)) }),
    fin([[0, 0, -L + 3], [0, 6.4, -L - 5], [0, 7.4, -L - 9.5], [0, 2.4, -L - 8], [0, -2.4, -L - 8], [0, -7.4, -L - 9.5], [0, -6.4, -L - 5]]),
    part(1, build([...Array(17)].flatMap((_, i) => { const z = -9 - i * 1.3; return [0, girth(-z / L) * 0.9, z, 0, girth(-z / L) + (i % 2 ? 1.5 : 3.4) * (1 - i * 0.03), z - 1] }), [...Array(34)].map((_, i) => i % 2), [...Array(16)].flatMap((_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]))),
    ...both((s) => fin([[s * 7, -2, -11], [s * 10.5, 1, -13.5], [s * 13, 0, -17], [s * 13, -3, -18.5], [s * 10, -5, -17]])),
    ...both((s) => part(3, ball(1.35, s * 5.7, 4.4, -6.4, 0.75, 1, 1, 20))),
    // The lamp it only shows at night.
    part(7, sweep([V(0, 6.6, -6), V(0, 8.6, -4), V(0, 8.8, 1.5), V(0, 7.1, 4.6)], () => 0.16, 6)), part(8, ball(1.05, 0, 6.2, 5.2, 1, 1, 1, 14)),
  ])
  const uOpen = { value: 0 }
  const mesh = new Mesh(geometry, gouache({
    uniforms: { uOpen }, fixed: { uSkin: tones('moss'), uSpot: tones('shell'), uLip: tones('wine'), uTooth: tones('foam'), uGold: tones('yellow') },
    vertexHead: 'attribute float aPart; varying float vRaw; uniform float uOpen, uGlow;',
    move: /* glsl */ `
      vRaw = aPart;
      float back = max(0.0, -8.0 - p.z);
      p.x += sin(uTime * 3.4 + p.z * 0.13) * back * back * 0.0042;
      if (aPart < 7.0 && aPart != 3.0) p.y = mix(p.y, p.y * mix(0.1, 1.08, uOpen) - 1.6 * (1.0 - uOpen), smoothstep(-9.0, 0.0, p.z));
      if (aPart == 1.0 && abs(position.x) > 6.0) p.z += sin(uTime * 2.0) * (abs(position.x) - 7.0) * 0.25;
      if (aPart > 6.5) p = mix(vec3(0.0, 6.0, -7.0), p + vec3(sin(uTime * 1.4), cos(uTime * 1.1), 0.0) * 0.4 * aGrow, smoothstep(0.7, 1.0, uGlow));
    `,
    head: 'varying float vRaw; uniform float uOpen;',
    paint: /* glsl */ `
      float kind = floor(vRaw + 0.5);
      // Skin like the rocks it hides among.
      float blotch = noise(vObj * 0.34) * 0.7 + noise(vObj * 1.3) * 0.3;
      light += 0.08 + web * 0.2 + (noise(vObj * vec3(1.0, 2.4, 1.0)) - 0.5) * 0.24;
      col = mix(threeTones(uSkin, light), threeTones(uSpot, light), edge(0.52, blotch));
      col = mix(col, threeTones(uTooth, light), edge(0.7, noise(vObj * 0.8 + 30.0)) * 0.55);
      col = mix(col, col * 1.25 + 0.05, edge(0.0, -vObj.y - 3.4));
      glow = alive(uPlankton, vWorld) * (1.0 - edge(0.17, length(fract(vObj * 0.8) - 0.5))) * step(0.55, hash(floor(vObj * 0.8)));
      if (kind == 1.0) col = mix(col, threeTones(uLip, light), edge(0.55, vGrow) * 0.7);
      if (kind == 4.0) { col = threeTones(uLip, light + 0.15); glow = alive(vec3(0.9, 0.25, 0.4), vWorld) * 0.4; }
      if (kind == 5.0) { col = threeTones(uTooth, light + 0.1); glow = col * 0.08 + alive(uPlankton, vWorld) * 0.45; }
      if (kind == 6.0) {
        float ridge = sin(atan(vObj.x, vObj.y) * 12.0 + vObj.z);
        col = mix(uLip[1], vec3(0.02, 0.0, 0.03), smoothstep(-1.0, -9.0, vObj.z)) * (0.85 + 0.15 * ridge);
        glow = vec3(0.0);
      }
      if (kind == 3.0) {
        vec3 eye = normalize(cameraPosition - vWorld);
        col = mix(uGold[1], vec3(0.01, 0.005, 0.03), edge(0.72, dot(N, eye)));
        col = mix(col, vec3(1.0), edge(0.95, dot(N, normalize(eye + vec3(0.0, 0.7, 0.0)))));
        glow = uGold[1] * 0.35 * (1.0 - edge(0.72, dot(N, eye)));
      }
      if (kind == 8.0) { col = vec3(0.8, 1.0, 0.95); glow = vec3(0.5, 1.0, 0.85) * (1.4 + 0.2 * sin(uTime * 5.0)); }
    `,
  }))
  mesh.rotation.order = 'YXZ'
  return { mesh, uOpen }
}

function createBelly() {
  return new Mesh(withGrow(new SphereGeometry(8.6, 48, 32), () => 0), gouache({
    fixed: { uFlesh: tones('wine') },
    move: 'p *= 1.0 + 0.035 * sin(uTime * 4.2) + 0.05 * sin(p.y * 1.3 + uTime * 2.0);',
    paint: /* glsl */ `
      float fold = sin(vObj.y * 2.1 + noise(vObj * 0.5) * 7.0);
      col = mix(uFlesh[0] * 0.5, uFlesh[1] * 0.7, edge(0.2, fold));
      col = mix(col, uFlesh[2] * 0.6, edge(0.88, fold));
      // Everything it ever swallowed that knew how to shine.
      vec3 g = vObj * 1.5 + vec3(0.0, uTime * 0.12, 0.0), id = floor(g);
      float dot1 = 1.0 - edge(0.1 + 0.16 * hash(id), length(fract(g) - 0.5));
      glow = mix(uPlankton, vec3(1.0, 0.6, 0.85), step(0.7, hash(id + 3.0))) * dot1 * step(0.6, hash(id + 1.0)) * (0.6 + 0.4 * sin(uTime * 3.0 + hash(id) * 40.0));
    `,
  }))
}

// From the chest up, looking toward +z; the origin is at the collarbone. The face is the one of the statue by the entrance.
const HEAD = V(0, 6.6, 0.9), HAND = V(-10.4, -1.4, 8), K = 4.3
function createPoseidon() {
  const { face, crown, neck } = giant(), up = (g) => g.scale(K, K, K).translate(HEAD.x, HEAD.y, HEAD.z)
  const strand = (from, way, long, thick, curl) => part(1, sweep(Array.from({ length: 13 }, (_, i) => {
    const t = i / 12
    return from.clone().addScaledVector(way, long * t).add(V(Math.sin(t * 5.5 + curl) * t * 2, Math.cos(t * 4.6 + curl * 2) * t * 1.7, Math.cos(t * 4 + curl) * t * 1.3))
  }), (t) => thick * (1 - t) ** 0.7 + 0.05, 7))
  const body = [
    part(0, up(face)), part(2, up(crown)), part(0, up(neck)),
    part(0, sweep([-22, -16, -11, -7, -4, -1.5, 0.2, 1.4].map((y) => V(0, y, -0.6)), (t) => [5, 5, 5.4, 6.8, 7.4, 6.6, 4.4, 2.2][Math.round(t * 7)], 34).scale(1, 1, 0.62)),
    ...both((s) => part(0, ball(3.5, s * 3.2, -4.2, 2.3, 1, 0.82, 0.6))), ...both((s) => part(0, ball(3, s * 7.2, -1.5, -0.4, 1, 0.95, 0.95))),
    part(0, sweep([V(7.4, -1.6, -0.3), V(9.8, -5.4, 0.6), V(10.4, -9.6, 2), V(9, -14, 4.6), V(8, -18, 6)], (t) => 2.5 - 1.1 * t + 0.35 * Math.sin(t * 9), 14)),
    part(5, sweep([V(-7.4, -1.6, -0.3), V(-10.4, -4.6, 1.2), V(-11.6, -6.2, 3.6), V(-11.2, -4.2, 6), HAND], (t) => 2.5 - 1.2 * t + 0.35 * Math.sin(t * 9), 14)),
    part(6, ball(1.5, HAND.x, HAND.y, HAND.z, 1, 1.15, 1, 14)),
    ...[-1.1, -0.35, 0.4, 1.1].map((y) => part(6, sweep([V(-1.2, 0, 0.5), V(-0.7, 0, 1.4), V(0.4, 0, 1.55), V(1.2, 0, 0.9)].map((p) => p.add(HAND).setY(HAND.y + y)), () => 0.42, 7))),
    part(4, trident().scale(2.1, 2.1, 2.1).translate(HAND.x, HAND.y - 4.5, HAND.z + 0.5)),
    ...both((s) => part(3, ball(0.5, HEAD.x + s * 1.06, HEAD.y + 0.42, HEAD.z + 3.62, 1.25, 0.62, 0.6, 14))),
  ]
  // Beard down to the chest, two locks of moustache, and hair that floats up and back.
  for (let i = 0; i < 26; i++) {
    const a = lerp(-1.25, 1.25, i / 25), s = Math.sin(a), c = Math.cos(a)
    body.push(strand(HEAD.clone().add(V(s * 2.75, -1.9 - c * 1.7 + range(-0.3, 0.3), c * 2.5 + 0.2)), V(s * 0.45, -0.95, 0.3 + c * 0.2).normalize(), range(5, 6.5) + c * 4, range(0.5, 0.72), i))
  }
  body.push(...both((s) => strand(HEAD.clone().add(V(s * 0.4, -0.95, 3.7)), V(s * 0.8, -0.55, 0.12).normalize(), 5, 0.5, s)))
  for (let i = 0; i < 38; i++) {
    const a = lerp(0.95, 5.33, (i % 19) / 18), high = i < 19 ? 1.6 : 3.1, r = i < 19 ? 3.5 : 2.7
    body.push(strand(HEAD.clone().add(V(Math.sin(a) * r * 0.95, high + range(-0.6, 0.6), Math.cos(a) * r - 0.3)), V(Math.sin(a), range(0.25, 0.9), Math.cos(a) - 0.5).normalize(), range(6, 10), range(0.55, 0.8), i * 1.7))
  }
  const u = { uRaise: { value: 0 }, uLit: { value: 0 } }
  const mesh = new Mesh(mergeGeometries(body), gouache({
    uniforms: u, fixed: { uSkin: tones('lagoon'), uHair: tones('whale'), uGold: tones('shell'), uShell: tones('foam') },
    vertexHead: 'attribute float aPart; varying float vRaw; uniform float uRaise;',
    move: /* glsl */ `
      vRaw = aPart;
      if (aPart == 1.0) {
        float w = aGrow * aGrow;
        p.x += sin(uTime * 1.1 - aGrow * 4.0 + position.y * 0.5) * w * 1.5;
        p.y += sin(uTime * 0.8 - aGrow * 3.0 + position.x * 0.7) * w * 0.9;
        p.z += cos(uTime * 0.9 - aGrow * 3.5 + position.x) * w * 0.9;
      }
      float held = aPart == 5.0 ? smoothstep(0.1, 1.0, aGrow) : aPart == 4.0 || aPart == 6.0 ? 1.0 : 0.0;
      p += vec3(-0.5, 5.0, 1.0) * uRaise * held;
    `,
    head: 'varying float vRaw; uniform float uLit;',
    paint: /* glsl */ `
      float kind = floor(vRaw + 0.5);
      light += (noise(vObj * vec3(0.6, 1.5, 0.6)) - 0.5) * 0.22 + 0.1;
      col = threeTones(uSkin, light);
      if (kind == 1.0) col = threeTones(uHair, light + 0.12 + 0.2 * (fract(vGrow * 4.0 + vObj.x) - 0.5));
      if (kind == 2.0) col = threeTones(uShell, light);
      if (kind == 4.0) col = threeTones(uGold, light + 0.12);
      // Moss and old crusts on his shoulders: he has not moved in a long time.
      if (kind == 0.0 || kind == 5.0) col = mix(col, uSkin[0] * 0.6, edge(0.62, noise(vObj * 0.7) * 0.8 + N.y * 0.2) * 0.7);
      // The outline shines a little, so he stands out from the dark water.
      float rim = 1.0 - abs(dot(N, normalize(cameraPosition - vWorld)));
      glow = vec3(0.10, 0.42, 0.46) * edge(0.62, rim) * 0.55;
      float vein = 1.0 - edge(0.02, abs(noise(vObj * 0.8 + 7.0) - 0.5));
      if (kind == 0.0 || kind == 5.0) glow += uPlankton * vein * uLit * 0.45;
      if (kind == 1.0) glow += uPlankton * edge(0.86, vGrow) * uLit * 0.5;
      if (kind == 3.0) { col = vec3(0.6, 1.0, 0.95) * uLit; glow = vec3(0.7, 1.0, 0.95) * uLit * 1.3; }
      if (kind == 4.0) glow += vec3(1.0, 0.78, 0.35) * uLit * (0.12 + 0.6 * smoothstep(2.0, 11.0, vObj.y));
    `,
  }))
  mesh.rotation.order = 'YXZ'
  return { mesh, ...u }
}

// Ribbons of water around whoever is being carried, and the ring that runs out from the blow.
function createSwirl() {
  const tube = withGrow(new SphereGeometry(1, 48, 30).scale(3.6, 3.6, 9), (x, y, z) => (z + 9) / 18)
  const uMuch = { value: 0 }
  const mesh = new Mesh(tube, gouache({
    uniforms: { uMuch }, fixed: { uFoam: tones('foam') }, head: 'uniform float uMuch;',
    paint: /* glsl */ `
      float band = fract(atan(vObj.x, vObj.y) / 6.2832 * 4.0 + vObj.z * 0.16 - uTime * 1.9 + noise(vObj * 0.7) * 0.3);
      if (band > 0.085 * uMuch * smoothstep(0.0, 0.25, vGrow) * smoothstep(1.0, 0.75, vGrow)) discard;
      col = uFoam[2]; glow = uPlankton * 0.35;
    `,
  }))
  mesh.rotation.order = 'YXZ'
  return { mesh, uMuch }
}

const FIRST = { gulp: { near: 2.1, inside: 2, out: 2.1 }, god: { rise: 2.7, blow: 4.2, home: 3.2 } }
const AGAIN = { gulp: { near: 1.4, inside: 0.9, out: 1.5 }, god: { rise: 1.3, blow: 2, home: 2.3 } }

// hide: the parts of the scene that cannot be seen from inside a belly.
export function createEscape({ swim, look, rig, sea, sound, dusk, calm, hide = [] }) {
  const group = new Group(), gulper = createGulper(), belly = createBelly(), god = createPoseidon(), swirl = createSwirl()
  for (const { mesh } of [gulper, { mesh: belly }, god, swirl]) { mesh.visible = false; mesh.frustumCulled = false; group.add(mesh) }
  const met = { gulp: 0, god: 0 }, from = V(), home = V(), out = V(), way = V(), p = V(), aim = V()
  let kind = null, t = 0, step = null, stage = 0, dark = 0, shown = -1, leaving = 0
  const face = (yaw, pitch, rate, dt) => {
    look.idle = 0
    look.yaw += angleDiff(yaw, look.yaw) * ease(rate, dt)
    look.pitch += (pitch - look.pitch) * ease(rate, dt)
  }
  const cut = (yaw, pitch) => { look.yaw = rig.yaw = yaw; look.pitch = rig.pitch = pitch; rig.focus.copy(swim.pos) }
  const settle = (yaw, speed) => {
    swim.vel.set(Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(speed)
    Object.assign(swim, { yaw, pitch: 0, roll: 0, yawVel: 0, pitchVel: 0, rollVel: 0, leap: 0 })
  }
  const heading = (v) => Math.atan2(v.x, v.z)
  // Beating while it is carried or swept along.
  const carried = (dt, effort) => { swim.effort = effort; swim.phase += dt * (4 + effort * 14); swim.yawVel = 0 }

  function begin() {
    kind = calm() ? 'plain' : swim.pos.z > NAME_Z - 12 ? 'god' : 'gulp'
    t = stage = 0
    from.copy(swim.pos)
    home.copy(refuge(from))
    outward(from, out)
    if (kind === 'plain') return
    step = (met[kind]++ ? AGAIN : FIRST)[kind]
    if (kind === 'gulp') {
      // It comes along the rim, from the side with more room, and a little from outside.
      const sides = [1, -1].map((s) => V(-out.z * s, 0, out.x * s).addScaledVector(out, 0.25).normalize())
      const steep = (d) => Math.max(...[10, 20, 30].map((k) => floor(from.x + d.x * k, from.z + d.z * k)))
      way.copy(steep(sides[0]) < steep(sides[1]) ? sides[0] : sides[1])
      // Its belly may plough the sand, but its back never breaks the surface.
      from.y = Math.max(floor(from.x, from.z) + 2, Math.min(Math.max(swim.pos.y, steep(way) + 6.5), SURFACE - 9))
      gulper.mesh.rotation.set(0, heading(way) + Math.PI, 0)
      leaving = 0
      sound.deep()
    } else sound.deep(5)
  }

  function gulp(dt) {
    const { near, inside, out: spit } = step, yaw = heading(way)
    if (stage === 0) {
      const u = t / near, far = 52 * (1 - u ** 2.1) - 9 * smoothstep(u, 0.86, 1)
      gulper.mesh.visible = true
      gulper.mesh.position.copy(from).addScaledVector(way, far)
      gulper.uOpen.value = smoothstep(u, 0.4, 0.85)
      // Aka turns to see what is coming, too late; the water already runs into the mouth.
      swim.vel.multiplyScalar(Math.exp(-3 * dt))
      swim.pos.addScaledVector(swim.vel, dt)
      swim.pos.lerp(from, ease(2.5, dt))
      swim.yaw += angleDiff(yaw, swim.yaw) * ease(3.2, dt)
      swim.pitch += -swim.pitch * ease(4, dt)
      swim.roll = Math.sin(t * 22) * 0.12 * smoothstep(u, 0.5, 0.9)
      carried(dt, 0.35 + 0.65 * smoothstep(u, 0.45, 0.7))
      face(yaw, -0.04, 4.5, dt)
      if (u > 0.5 && Math.random() < dt * 30) sea.bubble(p.copy(swim.pos).addScaledVector(way, 2))
      dark = Math.max(0.35 * (1 - night()) * smoothstep(u, 0, 0.4), smoothstep(u, 0.94, 1))
      if (u < 1) return
      stage = 1; t = 0
      sound.gulp()
      swim.pos.copy(home)
      belly.position.copy(home)
      belly.visible = true
      gulper.mesh.visible = false
      for (const o of hide) o.visible = false
      cut(yaw, -0.05)
      settle(yaw, 0)
    } else if (stage === 1) {
      dark = Math.max(1 - t / 0.35, smoothstep(t, inside - 0.2, inside))
      swim.pos.copy(home).add(p.set(Math.sin(t * 2) * 0.5, Math.sin(t * 3.1) * 0.4, 0))
      swim.roll = Math.sin(t * 2.6) * 0.5
      swim.yaw += dt * 0.8
      carried(dt, 0.3)
      look.yaw += dt * 0.35
      look.idle = 0
      if (t < inside) return
      stage = 2; t = 0
      belly.visible = false
      for (const o of hide) o.visible = true
      // Spat toward the heart of the reef; the lens waits in front, looking into the mouth.
      outward(home, out)
      way.copy(out).negate()
      const back = heading(out)
      gulper.mesh.visible = true
      gulper.mesh.position.copy(home).addScaledVector(out, 1)
      gulper.mesh.rotation.set(0, heading(way), 0)
      gulper.uOpen.value = 1
      settle(heading(way), 17)
      cut(back, -0.06)
      sea.burst(home)
      sound.splash(1.6)
    } else {
      dark = 1 - t / 0.25
      swim.vel.copy(way).multiplyScalar(lerp(17, 6.5, smoothstep(t, 0, spit * 0.7)))
      swim.pos.addScaledVector(swim.vel, dt)
      swim.pos.y = Math.max(swim.pos.y, floor(swim.pos.x, swim.pos.z) + 1.6)
      swim.roll = (1 - smoothstep(t, 0, spit * 0.6)) * Math.PI * 4
      carried(dt, 0.8)
      if (t > spit * 0.52) face(heading(way), -0.1, 5.5, dt)
      if (t < spit) return
      settle(heading(way), 6.5)
      leaving = 9
      kind = null
    }
  }

  function poseidon(dt) {
    const { rise, blow, home: trip } = step, yaw = heading(out), high = Math.min(from.y + 7.5, SURFACE - 18)
    const u = clamp((t - blow) / trip, 0, 1), gone = smoothstep(u, 0.3, 0.75)
    god.mesh.visible = gone < 1
    god.mesh.position.copy(from).addScaledVector(out, 33).setY(high - 30 * (1 - smoothstep(t, 0.2, rise)) - 34 * gone)
    god.mesh.rotation.set(0.07, yaw + Math.PI, 0)
    god.uLit.value = smoothstep(t, rise * 0.75, rise) * (1 - gone) * (1 + (t > blow) * 1.6 * Math.exp(-(t - blow) * 2.5))
    god.uRaise.value = smoothstep(t, rise, blow - 0.35) - 1.7 * smoothstep(t, blow - 0.22, blow) * (1 - 0.6 * smoothstep(u, 0, 0.3))
    if (t < blow) {
      dark = 0.4 * smoothstep(t, 0, rise * 0.6) * (1 - god.uLit.value * 0.5)
      swim.vel.multiplyScalar(Math.exp(-2.6 * dt))
      swim.pos.addScaledVector(swim.vel, dt)
      swim.yaw += angleDiff(yaw, swim.yaw) * ease(3, dt)
      swim.pitch += (0.2 - swim.pitch) * ease(2, dt)
      swim.roll *= Math.exp(-4 * dt)
      carried(dt, 0.12)
      face(yaw, 0.36, 2.6, dt)
      if (stage === 0 && t > blow - 0.05) {
        stage = 1
        sound.blow()
        sea.burst(p.copy(swim.pos).addScaledVector(out, 5))
        aim.copy(swim.pos)
      }
      return
    }
    // A current in the shape of a screw takes it home, over the name.
    const k = u * u * (3 - 2 * u), round = Math.sin(u * Math.PI)
    dark = 0.2 * (1 - u)
    p.copy(swim.pos)
    swim.pos.lerpVectors(aim, home, k)
    swim.pos.y += round * 7
    swim.pos.x += Math.cos(u * 15) * round * 1.5
    swim.pos.y += Math.sin(u * 15) * round * 1.5
    swim.vel.copy(swim.pos).sub(p).divideScalar(Math.max(dt, 1e-3)).clampLength(0, 20)
    swim.yaw += angleDiff(yaw + Math.PI, swim.yaw) * ease(4, dt)
    swim.pitch *= Math.exp(-3 * dt)
    swim.roll = Math.sin(u * 15) * round * 0.9
    carried(dt, 0.9)
    // Looks at him until he sinks, then ahead.
    face(u < 0.45 ? yaw : yaw + Math.PI, u < 0.45 ? 0.2 : -0.12, u < 0.45 ? 3 : 3.6, dt)
    swirl.mesh.visible = u < 1
    swirl.mesh.position.copy(rig.focus)
    swirl.mesh.rotation.set(0, yaw, 0)
    swirl.uMuch.value = smoothstep(u, 0, 0.15) * (1 - smoothstep(u, 0.75, 1))
    if (Math.random() < dt * 40) sea.bubble(swim.pos)
    if (u < 1) return
    settle(yaw + Math.PI, 5)
    kind = null
  }

  // Less motion: the water darkens, and clears again back in the reef.
  function plain(dt) {
    swim.vel.multiplyScalar(Math.exp(-4 * dt))
    dark = t < 0.6 ? t / 0.6 : 1 - (t - 0.6) / 0.8
    if (stage === 0 && t > 0.6) {
      stage = 1
      const yaw = heading(out) + Math.PI
      swim.pos.copy(home)
      settle(yaw, 0)
      cut(yaw, -0.1)
    }
    if (t > 1.4) kind = null
  }

  return {
    group, gulper: gulper.mesh, god: god.mesh,
    holds: () => kind !== null,
    // free: the visitor is swimming. Returns nothing; while it holds, it moves the fish itself.
    update(dt, free) {
      if (!kind && free && !swim.leap && edge(swim.pos.x, swim.pos.z) > LIMIT) begin()
      dark = 0
      if (kind) {
        t += dt
        ;({ gulp, god: poseidon, plain })[kind](dt)
      } else if (free) dark = 0.45 * (1 - 0.5 * night()) * smoothstep(edge(swim.pos.x, swim.pos.z), 0.89, LIMIT)
      if (leaving > 0) {
        // Shuts its mouth, turns along the rim and is gone in the haze.
        leaving -= dt
        const r = gulper.mesh.rotation
        gulper.uOpen.value *= Math.exp(-2.4 * dt)
        r.y += dt * 0.42 * smoothstep(8.4 - leaving, 0, 1.5)
        const speed = 7 * smoothstep(8 - leaving, 0, 2)
        gulper.mesh.position.x += Math.sin(r.y) * speed * dt
        gulper.mesh.position.z += Math.cos(r.y) * speed * dt
        if (leaving <= 0) gulper.mesh.visible = false
      }
      const next = Math.round(clamp(dark, 0, 1) * 100) / 100
      if (next !== shown) dusk.style.opacity = shown = next
    },
  }
}
