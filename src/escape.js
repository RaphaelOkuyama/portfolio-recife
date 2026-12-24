// What happens to whoever tries to leave the bay. On the sides a giant fish swallows Aka and spits it back into the reef.
// Past the name, in the deep, Poseidon himself sends it home. No text, no penalty; the second time is shorter.
import { CatmullRomCurve3, Float32BufferAttribute, Group, MathUtils, Mesh, SphereGeometry, Vector3 } from 'three'
import { trident } from './deep.js'
import { gouache, night, tones } from './gouache.js'
import { ground, level, room, STEP, trail } from './passage.js'
import { part, V, withGrow } from './shapes.js'
import { angleDiff } from './swim.js'
import { colliders, edge, EDGE, floor, LIMIT, NAME_Z, SURFACE } from './world.js'

const { clamp, lerp, smoothstep } = MathUtils
const ease = (rate, dt) => 1 - Math.exp(-rate * dt)
// Rounder than the three flat tones of the reef: these two are seen up close and have to feel alive.
const SOFT = 'vec3 soft3(vec3 t[3], float l) { return mix(mix(t[0] * 0.55, t[1], smoothstep(0.08, 0.55, l)), t[2], smoothstep(0.5, 1.0, l)); }'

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

// The grouper. Its body hangs from points along the way it came, so it bends in the turns and never leaves clear water.
const RIBS = 11, LONG = (RIBS - 1) * STEP
function createGulper(sculpt) {
  const u = { uOpen: { value: 0 }, uSeen: { value: 1 }, uSpine: { value: Array.from({ length: RIBS }, () => V()) } }
  const mesh = new Mesh(sculpt.grouper, gouache({
    uniforms: u, fixed: { uSkin: tones('hide'), uBar: tones('bars'), uLip: tones('lips'), uGullet: tones('gullet'), uTooth: tones('foam'), uGold: tones('bronze') },
    vertexHead: `attribute float aPart, aShade; varying float vShade; varying vec4 vKind; varying vec2 vEyeTooth; uniform float uOpen; uniform vec3 uSpine[${RIBS}];`,
    move: /* glsl */ `
      vShade = aShade;
      vKind = vec4(aPart == 0.0, aPart == 1.0, aPart == 4.0, aPart == 6.0);
      vEyeTooth = vec2(aPart == 3.0, aPart == 5.0);
      // Both jaws turn on a hinge behind the mouth; the lower one does most of it.
      float jaw = smoothstep(-5.5, -1.5, p.z), shut = 1.0 - uOpen;
      float a = shut * jaw * (0.56 * smoothstep(1.2, -2.6, p.y) - 0.2 * smoothstep(-1.2, 2.6, p.y));
      vec2 q = p.yz + vec2(0.6, 4.6);
      p.yz = vec2(q.x * cos(a) + q.y * sin(a), q.y * cos(a) - q.x * sin(a)) - vec2(0.6, 4.6);
      // The cheeks fold in as it closes.
      p.x *= 1.0 - 0.16 * shut * jaw;
      n.yz = vec2(n.y * cos(a) + n.z * sin(a), n.z * cos(a) - n.y * sin(a));
      // Gills that breathe, fins that ripple, a slow beat that grows toward the tail.
      p.x *= 1.0 + 0.035 * sin(uTime * 2.2) * smoothstep(3.0, 0.0, abs(p.z + 7.5));
      if (aPart == 1.0) p += (abs(p.x) > 1.0 ? vec3(0.0, 0.5, 0.9) : vec3(0.5, 0.0, 0.0)) * sin(uTime * 2.4 + p.z * 0.8 + p.y * 0.5) * aGrow * aGrow * 0.8;
      float back = max(0.0, -7.0 - p.z);
      p.x += sin(uTime * 3.0 + p.z * 0.2) * back * back * 0.0062;
      float s = -p.z / ${STEP.toFixed(1)}, f = clamp(s, 0.0, ${(RIBS - 1.001).toFixed(3)});
      int i = int(f), j = min(i + 1, ${RIBS - 1});
      f -= float(i);
      vec3 T = normalize(mix(uSpine[max(i - 1, 0)] - uSpine[j], uSpine[i] - uSpine[min(i + 2, ${RIBS - 1})], f));
      vec3 S = normalize(cross(vec3(0.0, 1.0, 0.0), T)), U = cross(T, S);
      vec3 at = mix(uSpine[i], uSpine[j], f) + T * max(0.0, -s) * ${STEP.toFixed(1)};
      p = at + S * p.x + U * p.y;
      n = S * n.x + U * n.y + T * n.z;
    `,
    head: `varying float vShade; varying vec4 vKind; varying vec2 vEyeTooth; uniform float uSeen; ${SOFT}`,
    paint: /* glsl */ `
      if (uSeen < 0.999 && noise(vObj * 1.7) * 0.7 + noise(vObj * 5.0) * 0.3 > uSeen * 1.1 - 0.05) discard;
      vec3 eye = normalize(cameraPosition - vWorld);
      float rough = noise(vObj * 3.1) * 0.5 + noise(vObj * 9.0) * 0.5 - 0.5;
      light = max(light, (0.5 + 0.5 * dot(N, normalize(eye + vec3(0.0, 0.8, 0.0)))) * 0.85) * mix(0.3, 1.0, vShade) + web * 0.25 + rough * 0.12;
      // Scales, a little bump each, fading toward the bare head.
      vec2 cell = vec2(vObj.z * 2.6, atan(vObj.y, abs(vObj.x)) * 9.0);
      cell.x += step(1.0, mod(cell.y, 2.0)) * 0.5;
      float scale = length(fract(cell) - vec2(0.35, 0.5));
      light += (0.28 - scale) * 0.16 * vKind.x * smoothstep(-6.0, -10.0, vObj.z) * smoothstep(45.0, 15.0, distance(cameraPosition, vWorld));
      // Olive hide with broken dark bars and pale freckles, lighter under the belly.
      float bar = noise(vec3(vObj.x * 0.3, vObj.y * 0.22, vObj.z * 0.55)) * 0.62 + noise(vObj * 1.4) * 0.26 + noise(vObj * 4.0) * 0.12;
      col = mix(soft3(uSkin, light), soft3(uBar, light), smoothstep(0.47, 0.58, bar));
      col = mix(col, col * 1.35 + vec3(0.05, 0.045, 0.03), smoothstep(-1.5, -4.0, vObj.y));
      vec3 g = vObj * 1.5 + noise(vObj * 1.1) * 0.8, id = floor(g);
      float freckle = (1.0 - smoothstep(0.1, 0.17 + 0.1 * hash(id), length(fract(g) - 0.5))) * step(0.45, hash(id + 2.0));
      col = mix(col, uSkin[2] * (0.35 + 0.75 * light), freckle * 0.75);
      glow = alive(uPlankton, vWorld) * freckle * 0.8;
      float lipped = smoothstep(0.75, 0.0, abs(length(vec2(vObj.x / 2.45, (vObj.y + 0.1) / 2.95)) - 1.0) * 3.0) * smoothstep(-2.2, -0.6, vObj.z + abs(vObj.x) * 0.35);
      col = mix(col, soft3(uLip, light) * (0.8 + 0.4 * noise(vObj * 2.2)), clamp(max(lipped, vKind.z) * 0.8, 0.0, 1.0));
      // Fins: rays, and light through the skin between them.
      vec3 web2 = mix(soft3(uSkin, light + 0.05), soft3(uBar, light), smoothstep(0.42, 0.55, noise(vec3(vGrow * 6.0, vObj.yz * 0.6)) + 0.2 * vGrow));
      col = mix(col, web2 * mix(0.75, 1.1, vShade) + uLip[1] * 0.12 * vGrow, vKind.y);
      // The gullet: ridged, wet, and black at the end.
      float ridge = sin(atan(vObj.x, vObj.y) * 22.0 + noise(vObj * 1.5) * 4.0);
      vec3 inner = soft3(uGullet, light * 0.8 + 0.18 + ridge * 0.07) * (0.35 + 0.65 * vShade);
      inner = mix(vec3(0.012, 0.0, 0.01), inner, smoothstep(-10.0, -2.0, vObj.z));
      col = mix(col, inner, edge(0.5, vKind.w));
      glow *= 1.0 - vKind.w;
      if (vEyeTooth.y > 0.5) col = mix(uLip[1], vec3(0.93, 0.9, 0.8), smoothstep(0.0, 0.35, vGrow)) * (0.45 + 0.65 * light);
      float shine = pow(max(0.0, dot(N, normalize(uSun + eye))), 26.0) * (0.55 + 0.45 * noise(vObj * 6.0));
      if (vEyeTooth.x > 0.5) {
        vec3 d = normalize(vObj - vec3(sign(vObj.x) * 2.2, 3.0, -2.7));
        float look = dot(d, normalize(vec3(sign(vObj.x) * 0.86, 0.12, 0.5)));
        col = mix(uGold[0] * 0.4, uGold[2], smoothstep(0.55, 0.85, look + 0.08 * noise(d * 14.0))) * (0.6 + 0.5 * light);
        col = mix(col, vec3(0.006, 0.008, 0.012), edge(0.87, look));
        shine = edge(0.965, dot(N, normalize(uSun + eye * 0.8))) * 1.6;
        glow = uGold[2] * NIGHT * 0.5 * (1.0 - edge(0.87, look));
      }
      col += vec3(0.75, 0.95, 0.92) * shine * mix(0.4, 0.75, vKind.w) * (0.25 + 0.75 * uSunny) * vShade;
    `,
  }))
  return { mesh, ...u }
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

// Poseidon, from the hips up; the rest is lost in the dark. The origin is between his eyes, looking toward +z.
const SIZE = 4.6, HAND = V(-3.7, -2.65, 2.57), EYE = V(0.3, 0, 0.63)
function createPoseidon(sculpt) {
  const u = { uRaise: { value: 0 }, uLit: { value: 0 } }
  const staff = trident().scale(0.72, 0.72, 0.72).translate(HAND.x, HAND.y - 0.5, HAND.z), count = staff.attributes.position.count
  part(4, staff)
  staff.setAttribute('aShade', new Float32BufferAttribute(new Float32Array(count).fill(1), 1))
  const material = gouache({
    uniforms: u, fixed: { uSkin: tones('flesh'), uHair: tones('beard'), uGold: tones('bronze'), uCloth: tones('linen') },
    vertexHead: 'attribute float aPart, aShade; varying float vShade; varying vec4 vKind; varying float vEye; uniform float uRaise;',
    move: /* glsl */ `
      vShade = aShade;
      vKind = vec4(aPart == 1.0, aPart == 2.0 || aPart == 4.0, aPart == 7.0, aPart == 4.0);
      vEye = float(aPart == 3.0);
      if (aPart == 1.0) {
        // Only what hangs free moves: the closer to the skull, the stiller.
        float w = aGrow * aGrow;
        p.x += sin(uTime * 0.9 + p.y * 1.7 + p.z) * w * 0.34;
        p.y += sin(uTime * 0.7 + p.x * 2.1) * w * 0.2;
        p.z += cos(uTime * 0.8 + p.y * 1.4 + p.x) * w * 0.26;
      }
      if (aPart == 7.0) p.xz *= 1.0 + 0.05 * sin(uTime * 0.8 + p.y * 1.5 + p.x) * smoothstep(-6.2, -8.0, p.y);
      // He breathes.
      p.z += 0.045 * sin(uTime * 0.9) * smoothstep(1.6, 0.0, length(p.xy - vec2(0.0, -2.9)));
      p += vec3(-0.1, 1.25, 0.25) * uRaise * (aPart == 4.0 ? 1.0 : aPart == 5.0 || aPart == 6.0 ? aGrow : 0.0);
    `,
    head: `varying float vShade; varying vec4 vKind; varying float vEye; uniform float uLit; ${SOFT}`,
    paint: /* glsl */ `
      vec3 eye = normalize(cameraPosition - vWorld);
      float open = mix(0.28, 1.0, vShade), facing = max(0.0, dot(N, eye));
      float grain = noise(vObj * 9.0) * 0.5 + noise(vObj * 23.0) * 0.5 - 0.5;
      // The light that comes back from the reef falls on his face.
      light = max(light, (0.5 + 0.5 * dot(N, normalize(eye * 0.8 + vec3(-0.75, 0.85, 0.0)))) * 0.9 - 0.02) * open + web * 0.2;
      // Skin: weathered, redder where it is thin and in the half light, with old salt on the shoulders.
      col = soft3(uSkin, light + grain * 0.12);
      col = mix(col, col * vec3(1.16, 0.86, 0.78), smoothstep(0.5, 0.62, noise(vObj * 2.3)) * 0.45);
      col += vec3(0.16, 0.035, 0.015) * smoothstep(0.2, 0.45, light) * (1.0 - smoothstep(0.45, 0.75, light));
      col = mix(col, vec3(0.72, 0.8, 0.76) * (0.35 + 0.75 * light), smoothstep(0.55, 0.75, noise(vObj * 1.6 + 4.0) * 0.6 + noise(vObj * 6.0) * 0.25 + N.y * 0.22) * 0.55);
      float shine = pow(max(0.0, dot(N, normalize(uSun + eye))), 34.0) * 0.4;
      // Hair and beard: fine strands that run down the locks.
      float strand = noise(vec3(vObj.x * 26.0, vObj.y * 2.6 + vObj.x * 3.0, vObj.z * 26.0)) * 0.65 + noise(vec3(vObj.x * 60.0, vObj.y * 5.0, vObj.z * 60.0)) * 0.35;
      vec3 hair = soft3(uHair, light + (strand - 0.5) * 0.55) * mix(0.55, 1.05, vShade);
      col = mix(col, hair, edge(0.5, vKind.x + (strand - 0.5) * 0.5));
      // Old bronze: bright where hands and water polish it, green in the corners.
      vec3 bronze = soft3(uGold, light * 0.8 + 0.6 * pow(facing, 3.0) * (0.5 + 0.5 * noise(reflect(-eye, N) * 3.0)));
      bronze = mix(bronze, vec3(0.2, 0.52, 0.46) * (0.4 + 0.7 * light), smoothstep(0.52, 0.7, noise(vObj * 4.0) * 0.8 + (1.0 - vShade) * 0.5) * 0.7);
      float metal = edge(0.5, vKind.y);
      col = mix(col, bronze, metal);
      shine = mix(shine * (1.0 - vKind.x * 0.6), pow(max(0.0, dot(N, normalize(uSun + eye))), 18.0) * 0.9, metal);
      vec3 cloth = soft3(uCloth, light + (noise(vObj * vec3(40.0, 40.0, 40.0)) - 0.5) * 0.08);
      float trim = smoothstep(0.03, 0.0, abs(abs(vObj.y + 7.0) - 0.12));
      cloth = mix(cloth, uGold[1] * (0.4 + 0.8 * light), trim);
      col = mix(col, cloth, edge(0.5, vKind.z));
      shine *= 1.0 - vKind.z;
      col += vec3(0.8, 1.0, 0.96) * shine * vShade * (0.35 + 0.65 * uSunny);
      // A cold light along his outline, so he stands out from the dark water.
      glow = vec3(0.08, 0.34, 0.38) * smoothstep(0.55, 1.0, 1.0 - facing) * 0.5 * vShade;
      float vein = 1.0 - smoothstep(0.0, 0.035, abs(noise(vObj * 1.7 + 7.0) - 0.5));
      glow += uPlankton * vein * max(0.0, uLit - 1.0) * 0.5 * (1.0 - vKind.x) * (1.0 - metal) * (1.0 - vKind.z) * step(vObj.y, -1.4);
      if (vEye > 0.5) {
        vec3 d = (vObj - vec3(sign(vObj.x) * ${EYE.x}, 0.0, ${EYE.z})) / 0.183;
        float at = dot(normalize(d), normalize(vec3(0.0, -0.1, 1.0)));
        vec3 iris = mix(vec3(0.05, 0.32, 0.36), vec3(0.55, 0.95, 0.88), smoothstep(0.9, 0.97, at + 0.03 * noise(d * 20.0)));
        col = mix(vec3(0.86, 0.87, 0.82) * (0.4 + 0.6 * light), iris, edge(0.9, at));
        col = mix(col, vec3(0.01, 0.02, 0.03), edge(0.978, at) * (1.0 - uLit));
        col += edge(0.985, dot(N, normalize(uSun * 0.7 + eye))) * 0.8;
        glow = vec3(0.45, 1.0, 0.92) * uLit * mix(0.1, 0.8, edge(0.9, at));
      }
      glow += vec3(1.0, 0.72, 0.3) * vKind.w * uLit * (0.08 + 0.7 * smoothstep(-1.5, 1.6, vObj.y));
    `,
  })
  const mesh = new Group(), face = new Mesh(sculpt.head, material)
  mesh.add(face, new Mesh(sculpt.body, material), new Mesh(staff, material))
  for (const m of mesh.children) m.frustumCulled = false
  mesh.scale.setScalar(SIZE)
  mesh.rotation.order = 'YXZ'
  return { mesh, face, ...u }
}

// Ribbons of water around whoever is being carried, and the ring that runs out from the blow.
function createSwirl() {
  const tube = withGrow(new SphereGeometry(1, 48, 30).scale(3.6, 3.6, 9), (x, y, z) => (z + 9) / 18)
  const uMuch = { value: 0 }
  const mesh = new Mesh(tube, gouache({
    uniforms: { uMuch }, fixed: { uFoam: tones('foam') }, head: 'uniform float uMuch;',
    paint: /* glsl */ `
      float band = fract(atan(vObj.x, vObj.y) / 6.2832 * 4.0 + vObj.z * 0.16 - uTime * 1.9 + noise(vObj * 0.7) * 0.3);
      if (band > 0.045 * uMuch * smoothstep(0.0, 0.25, vGrow) * smoothstep(1.0, 0.75, vGrow)) discard;
      col = uFoam[2]; glow = uPlankton * 0.35;
    `,
  }))
  mesh.rotation.order = 'YXZ'
  return { mesh, uMuch }
}

const FIRST = { gulp: { near: 2.1, inside: 2, out: 2.1 }, god: { rise: 2.7, blow: 4.2, home: 3.2 } }
const AGAIN = { gulp: { near: 1.4, inside: 0.9, out: 1.5 }, god: { rise: 1.3, blow: 2, home: 2.3 } }

const RUN = 60 // how far away the grouper starts
// Where it swallows and from which side: the way with the most open water, rather ahead of the visitor than behind.
function ambush(at, out) {
  let best = null, top = -Infinity
  for (const inward of [0, 4, 8, 12, 17]) {
    const x = at.x - out.x * inward, z = at.z - out.z * inward, y = level(x, at.y, z)
    if (y === null) continue
    for (let k = 0; k < 24; k++) {
      const yaw = (k / 24) * Math.PI * 2, way = V(Math.sin(yaw), 0, Math.cos(yaw)), from = V(x, y, z)
      const { points, worst } = trail(from, yaw, Math.ceil((RUN + LONG) / STEP) + 1)
      // Its mouth ends past the visitor.
      const past = [6, 3].map((d) => from.clone().addScaledVector(way, -d)), open = Math.min(worst, ...past.map((p) => room(p.x, p.y, p.z)))
      const score = Math.min(open, 0.6) * 6 + way.dot(out) * 1.2 - inward * 0.08
      if (score > top) { top = score; best = { from, way, open, points: [...past, ...points].reverse() } }
    }
    if (best?.open >= 0 && inward >= 4) break
  }
  return best?.open >= 0 ? best : null
}
// Where it spits: inside the bay, its whole body in open water, and a way out that turns off from the visitor's.
export function release(at) {
  const angle = Math.atan2((at.z - EDGE.z) / EDGE.rz, at.x / EDGE.rx)
  let best = null, top = -Infinity
  for (const deep of [0.76, 0.66, 0.56]) for (let k = 0; k < 9; k++) {
    const a = angle + Math.ceil(k / 2) * 0.08 * (k % 2 ? 1 : -1), x = Math.cos(a) * EDGE.rx * deep, z = EDGE.z + Math.sin(a) * EDGE.rz * deep, y = level(x, ground(x, z) + 6.5, z)
    if (y === null) continue
    const home = V(x, y, z), back = outward(home)
    for (const turn of [0, 0.35, -0.35, 0.8, -0.8, 1.3, -1.3]) {
      const yaw = Math.atan2(-back.x, -back.z) + turn, way = V(Math.sin(yaw), 0, Math.cos(yaw))
      const body = trail(home, yaw + Math.PI, RIBS)
      if (body.worst < 0) continue
      const lane = Math.min(...[4, 8, 12, 16, 20].map((d) => y - 1.5 - ground(x + way.x * d, z + way.z * d)))
      for (const lean of [1, -1]) {
        const exit = trail(home, yaw, 9, lean), rest = trail(exit.points.at(-1), Math.atan2(...['x', 'z'].map((c) => exit.points.at(-1)[c] - exit.points.at(-2)[c])), 16)
        const open = Math.min(body.worst, exit.worst, rest.worst, lane), score = Math.min(open, 0.6) * 6 - Math.abs(turn) - k * 0.1 - (0.76 - deep) * 6
        if (score > top) { top = score; best = { home, way, open, points: [...body.points.reverse(), ...exit.points.slice(1), ...rest.points.slice(1)] } }
      }
    }
    if (best?.open > 0.3) return best
  }
  return best?.open >= 0 ? best : null
}

// hide: the parts of the scene that cannot be seen from inside a belly.
export function createEscape({ sculpt, swim, look, rig, sea, sound, dusk, calm, hide = [] }) {
  const group = new Group(), gulper = sculpt && createGulper(sculpt), belly = createBelly(), god = sculpt && createPoseidon(sculpt), swirl = createSwirl()
  for (const { mesh } of [gulper, { mesh: belly }, god, swirl].filter(Boolean)) { mesh.visible = false; mesh.frustumCulled = false; group.add(mesh) }
  const met = { gulp: 0, god: 0 }, from = V(), home = V(), out = V(), way = V(), p = V(), aim = V()
  let kind = null, t = 0, step = null, stage = 0, dark = 0, shown = -1, leaving = 0
  let route = null, gone = 0, spit = null
  // Solid all along its body, so the visitor cannot swim into it either.
  const flesh = Array.from({ length: 6 }, () => ({ c: V(0, -999, 0), r: 3.3, small: true, moving: true }))
  if (sculpt) colliders.push(...flesh)
  const follow = (points) => { route = new CatmullRomCurve3(points, false, 'centripetal'); route.steps = points.length - 1 }
  // Puts the mouth this far along the way, the body behind it.
  const swimTo = (far) => {
    gone = far
    gulper.uSpine.value.forEach((v, i) => route.getPoint(clamp((far / STEP - i) / route.steps, 0, 1), v))
  }
  const show = (on) => {
    gulper.mesh.visible = on
    flesh.forEach(({ c }, i) => (on ? c.copy(gulper.uSpine.value[i + 1]) : c.set(0, -999, 0)))
  }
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
    kind = calm() || !sculpt ? 'plain' : swim.pos.z > NAME_Z - 12 ? 'god' : 'gulp'
    t = stage = 0
    from.copy(swim.pos)
    home.copy(refuge(from))
    outward(from, out)
    if (kind === 'plain') return
    if (kind === 'gulp') {
      const found = ambush(from, out)
      spit = found && release(from)
      if (!spit) { kind = 'plain'; return }
      from.copy(found.from)
      way.copy(found.way)
      home.copy(spit.home)
      follow(found.points)
    }
    step = (met[kind]++ ? AGAIN : FIRST)[kind]
    if (kind === 'gulp') {
      leaving = 0
      sound.deep()
    } else sound.deep(5)
  }

  function gulp(dt) {
    const { near, inside, out: last } = step
    let yaw = heading(way)
    if (stage === 0) {
      const u = t / near, end = route.steps * STEP
      swimTo(end - (RUN + 6) * (1 - u ** 2.1) - 6 * (1 - smoothstep(u, 0.86, 1)) * u)
      gulper.uSeen.value = smoothstep(t, 0, 0.5)
      show(true)
      gulper.uOpen.value = smoothstep(u, 0.4, 0.85)
      // Whoever watches follows it around the bend.
      p.copy(gulper.uSpine.value[0]).sub(swim.pos)
      if (p.dot(way) > 4) yaw = heading(p)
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
      show(false)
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
      way.copy(spit.way)
      const back = heading(way) + Math.PI
      follow(spit.points)
      swimTo(RIBS * STEP)
      show(true)
      gulper.uSeen.value = gulper.uOpen.value = 1
      settle(heading(way), 17)
      cut(back, -0.06)
      sea.burst(home)
      sound.splash(1.6)
    } else {
      dark = 1 - t / 0.25
      swim.vel.copy(way).multiplyScalar(lerp(17, 6.5, smoothstep(t, 0, last * 0.7)))
      swim.pos.addScaledVector(swim.vel, dt)
      swim.pos.y = Math.max(swim.pos.y, floor(swim.pos.x, swim.pos.z) + 1.6)
      swim.roll = (1 - smoothstep(t, 0, last * 0.6)) * Math.PI * 4
      carried(dt, 0.8)
      if (t > last * 0.52) face(heading(way), -0.1, 5.5, dt)
      if (t < last) return
      settle(heading(way), 6.5)
      leaving = 12
      kind = null
    }
  }

  function poseidon(dt) {
    const { rise, blow, home: trip } = step, yaw = heading(out), high = clamp(from.y + 13, -8, -4)
    const u = clamp((t - blow) / trip, 0, 1), gone = smoothstep(u, 0.3, 0.75)
    god.mesh.visible = gone < 1
    god.mesh.position.copy(from).addScaledVector(out, 42).setY(high - 45 * (1 - smoothstep(t, 0.1, rise)) - 48 * gone)
    god.mesh.rotation.set(0, yaw + Math.PI, 0)
    // Looks down at whoever came.
    god.face.rotation.x = clamp(Math.atan2(god.mesh.position.y - swim.pos.y, 42), 0, 0.3)
    god.uLit.value = smoothstep(t, rise * 0.75, rise) * (1 - gone) * (1 + (t > blow) * 1.6 * Math.exp(-(t - blow) * 2.5))
    god.uRaise.value = smoothstep(t, rise, blow - 0.35) - 1.7 * smoothstep(t, blow - 0.22, blow) * (1 - 0.6 * smoothstep(u, 0, 0.3))
    if (t < blow) {
      dark = 0.4 * smoothstep(t, 0, rise * 0.6) * (1 - god.uLit.value * 0.5)
      swim.vel.multiplyScalar(Math.exp(-2.6 * dt))
      swim.pos.addScaledVector(swim.vel, dt)
      // The water lifts it until it sees over the rim.
      swim.pos.y = lerp(swim.pos.y, Math.max(swim.pos.y, -19), ease(1.6, dt))
      swim.yaw += angleDiff(yaw, swim.yaw) * ease(3, dt)
      swim.pitch += (0.2 - swim.pitch) * ease(2, dt)
      swim.roll *= Math.exp(-4 * dt)
      carried(dt, 0.12)
      face(yaw, 0.22, 2.6, dt)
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
    group, gulper, god, flesh,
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
        // Shuts its mouth, swims off along clear water and is gone in the haze.
        leaving -= dt
        gulper.uOpen.value = 0.12 + (gulper.uOpen.value - 0.12) * Math.exp(-2.2 * dt)
        swimTo(gone + 8 * smoothstep(12 - leaving, 0.3, 2.5) * dt)
        gulper.uSeen.value = smoothstep(leaving, 0, 2)
        show(leaving > 0)
      }
      const next = Math.round(clamp(dark, 0, 1) * 100) / 100
      if (next !== shown) dusk.style.opacity = shown = next
    },
  }
}
