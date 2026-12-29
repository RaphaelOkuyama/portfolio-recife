// What wakes two of the great moments, see shows.js. In the open sand before the name stand the arms of somebody who lies buried there, and
// in the garden a coral holds up a single large pearl. Whoever touches them finds out. They are gone while their moment runs, and come back.
import { FrontSide, Group, MathUtils, Matrix4, Mesh } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { gouache, PART, PART_IN, SOFT, tones } from './gouache.js'
import { ball, curve, lathe, line, part, sweep, V } from './shapes.js'
import { colliders, floor } from './world.js'

const { clamp, smoothstep } = MathUtils, { cos, sin, PI } = Math
const sand = (x, z, up = 0) => V(x, floor(x, z) + up, z)
const PIT = sand(-6.5, 191), CUP = sand(0.5, 36.5), HELD = 1.32 // how high over its foot the coral holds the pearl
const DEEP = 7 // how far down the arms go

// Parts: 0 the skin of an arm, 1 its suckers, 2 the coral, 3 pearls. Around a whole number, the part of a vertex also tells how near it is to
// the side the suckers are on, and how far it is from the middle of its sucker.
const CUPPED = lathe([[0.94, -0.1], [1, 0.24], [0.74, 0.34], [0.45, 0.02], [0, 0.08]], 9)
// Up out of the sand, over, and rolled up at its end. turn: the way it leans, and rolls, and shows its suckers.
function arm(long, thick, lean, turn, roll) {
  const N = 72, way = V(sin(turn), 0, cos(turn)), across = V(cos(turn), 0, -sin(turn)), p = way.clone().multiplyScalar(0.5).setY(-1.2), spine = [], belly = []
  for (let i = 0; i <= N; i++) {
    const u = i / N, a = lean * (1 - 1.7 * smoothstep(u, 0.05, 0.45)) + roll * smoothstep(u, 0.4, 1.04) ** 1.6
    spine.push(p.clone())
    belly.push(way.clone().multiplyScalar(cos(a)).setY(-sin(a)))
    p.addScaledVector(way, sin(a) * long / N).y += cos(a) * long / N
  }
  const girth = (u) => thick * (0.94 * (1 - u) ** 0.75 + 0.06) * (1 + 0.55 * Math.exp(-u * 14)), sides = 16
  const skin = sweep(spine, girth, sides, 0, 1, 3), { position } = skin.attributes, q = V()
  part(0, skin)
  for (let i = 0; i < position.count; i++) {
    const k = Math.min(N, Math.floor(i / sides))
    skin.attributes.aPart.setX(i, 0.4 * clamp(q.fromBufferAttribute(position, i).sub(spine[k]).normalize().dot(belly[k]), -1, 1))
  }
  const cups = []
  for (let u = 0.16; u < 0.94;) {
    const k = Math.floor(u * N), r = girth(u), along = spine[k + 1].clone().sub(spine[k]).normalize()
    for (const s of [-1, 1]) {
      const out = belly[k].clone().addScaledVector(across, 0.62 * s).normalize(), g = part(1, CUPPED.clone()), at = g.attributes.position
      for (let i = 0; i < at.count; i++) { g.attributes.aPart.setX(i, 1 + 0.4 * Math.min(1, Math.hypot(at.getX(i), at.getZ(i)))); g.attributes.aGrow.setX(i, u) }
      cups.push(g.applyMatrix4(new Matrix4().makeBasis(out.clone().cross(along), out, along).scale(V(1, 1, 1).multiplyScalar(r * 0.44)).setPosition(q.copy(spine[k]).lerp(spine[k + 1], u * N - k).addScaledVector(out, r * 0.93))))
    }
    u += r * 0.95 / long
  }
  return { shape: mergeGeometries([skin, ...cups]), spine }
}
const FINGERS = 7
const coral = () => mergeGeometries([
  part(2, ball(0.8, 0, 0, 0, 1.2, 0.6, 1.2, 18)),
  ...Array.from({ length: FINGERS }, (_, i) => {
    const turn = (i / FINGERS) * PI * 2, high = 1.3 + 0.2 * sin(i * 2.4), tip = [1.36, high, 0]
    return [part(2, sweep(curve([[0.3, 0.1, 0], [0.9, 0.24, 0], [1.24, high * 0.5, 0], tip], 14), line(0.32, 0.27, 0.18, 0.13), 10, 0, 1, 3).rotateY(turn)), part(3, ball(0.19, tip[0] + 0.02, tip[1] + 0.13, 0, 1, 1, 1, 14).rotateY(turn))]
  }).flat(),
])

export function createLures(sea) {
  // uHeld: whether the coral has its pearl. uBright: how much light is in it.
  const uHeld = { value: 1 }, uBright = { value: 1 }
  const paint = gouache({
    side: FrontSide, uniforms: { uHeld, uBright },
    fixed: { uHide: tones('ruby'), uSucker: tones('peach'), uHand: tones('murex'), uTip: tones('anemone') },
    vertexHead: PART.vertexHead,
    move: /* glsl */ `${PART.move}
      if (aPart < 1.5) {
        // They feel their way around, the ends most, and no two of them alike.
        float who = atan(p.x, p.z);
        p += vec3(sin(uTime * 0.9 + 2.0 * sin(who) - aGrow * 3.2), 0.5 * sin(uTime * 0.7 + who - aGrow * 2.0), cos(uTime * 0.76 + 2.0 * cos(who) - aGrow * 2.6)) * 0.5 * aGrow * aGrow;
      }`,
    head: `${PART_IN} uniform float uHeld, uBright; ${SOFT}`,
    paint: /* glsl */ `
      float more = (vRaw - vPart) * 2.5;
      if (vPart < 0.5) {
        vec3 g = vObj * 4.2, id = floor(g); float spot = length(fract(g) - 0.5 - (vec3(hash(id), hash(id + 1.0), hash(id + 2.0)) - 0.5) * 0.4);
        light += (noise(vObj * 1.7) - 0.5) * 0.4;
        col = mix(threeTones(uHide, light), soft3(uHide, light), 0.5);
        col = mix(col, uHide[0], smoothstep(0.36, 0.2, spot) * step(0.3, hash(id + 5.0)) * 0.6);
        col = mix(col, soft3(uSucker, light), smoothstep(0.35, 0.75, more));
        // A row of small round lights runs along its back.
        float row = vGrow * 24.0, lamp = smoothstep(0.17, 0.09, length(vec2((fract(row) - 0.5) * 0.7, acos(clamp(-more, 0.0, 1.0)) * (1.0 - 0.6 * vGrow) * 0.62))) * smoothstep(0.06, 0.14, vGrow);
        col *= 1.0 - 0.6 * lamp;
        glow = vec3(0.05, 0.62, 0.80) * lamp * (0.35 + 0.9 * pow(0.5 + 0.5 * sin(floor(row) * 0.5 - uTime * 2.4), 5.0));
      } else if (vPart < 1.5) {
        col = mix(uHide[0], soft3(uSucker, light + 0.1), smoothstep(0.38, 0.62, more));
      } else if (vPart < 2.5) {
        light += (noise(vObj * 3.2) - 0.5) * 0.36;
        col = mix(soft3(uHand, light), soft3(uTip, light + 0.08), smoothstep(0.72, 1.02, vGrow + 0.1 * noise(vObj * 6.0)));
        glow = vec3(1.0, 0.34, 0.50) * uHeld * 0.42 * smoothstep(1.6, 0.7, distance(vObj, vec3(0.0, ${HELD.toFixed(2)}, 0.0))) * (0.75 + 0.25 * sin(uTime * 1.7));
      } else {
        vec3 eye = normalize(cameraPosition - vWorld); float faces = max(0.0, dot(N, eye));
        col = mix(threeTones(uTip, light + 0.1), soft3(uTip, light + 0.1), 0.5) * (0.82 + 0.1 * cos(faces * 6.0 + vec3(0.0, 2.1, 4.2)));
        glow = vec3(1.0, 0.36, 0.52) * (length(vObj.xz) > 1.0 ? 0.6 : uBright) * (0.34 + 0.16 * sin(uTime * 1.7) + 0.5 * pow(1.0 - faces, 2.0));
        col = mix(col, vec3(1.0), edge(0.95, dot(N, normalize(eye + uSun))));
      }
    `,
  })
  const all = [arm(11.5, 0.72, 0.42, 3.4, 8), arm(8.6, 0.56, 0.62, 4.75, 7.4), arm(7.6, 0.5, 0.7, 2.1, 7.8), arm(6, 0.42, 0.75, 0.6, 7), arm(5, 0.34, 0.8, 5.9, 6.6)]
  const arms = new Mesh(mergeGeometries(all.map((a) => a.shape)), paint), hand = new Mesh(coral(), paint), pearl = new Mesh(part(3, ball(0.82, 0, 0, 0, 1, 1, 1, 40)), paint)
  arms.name = 'arms'
  arms.userData.folds = hand.userData.folds = true
  arms.position.copy(PIT)
  hand.position.copy(CUP)
  const home = CUP.clone().setY(CUP.y + HELD), group = new Group().add(arms, hand, pearl)
  pearl.userData.noShade = true
  colliders.push({ c: CUP.clone().setY(CUP.y + 0.5), r: 1, small: true })
  // Where they can be touched.
  const spots = all.flatMap(({ spine }) => spine.filter((_, i) => i % 9 === 0).map((p) => p.clone().add(PIT)))
  // From 0, when they are gone, to 1. Below 0 they stay away for a while.
  let out = 1, grown = 1, puff = 0
  return {
    group, PIT, home, pearl, uBright,
    armed: (p) => out === 1 && spots.some((s) => s.distanceTo(p) < 1.6),
    pearled: (p) => grown === 1 && home.distanceTo(p) < 2.4,
    // now: the great moment that runs, or is about to.
    update(dt, now, swim) {
      // The arms are gone before the light is.
      out = now === 'duel' ? (out > 0 ? out - dt / 0.4 : -4) : Math.min(1, out + dt / 5)
      arms.visible = out > 0
      arms.position.y = PIT.y - DEEP * (1 - smoothstep(out, 0, 1))
      // The pearl is moved by its own moment.
      uHeld.value = smoothstep(grown, 0, 1)
      if (now === 'spawning') { grown = -4; return }
      grown = Math.min(1, grown + dt / 6)
      pearl.visible = grown > 0
      pearl.scale.setScalar(Math.max(0.01, uHeld.value))
      pearl.position.copy(home).y += 0.05 * sin(swim.phase * 0.2)
      uBright.value = 1
      if (grown === 1 && (puff -= dt) < 0 && home.distanceTo(swim.pos) < 40) {
        puff = 1 + Math.random()
        sea.bubble(home, 1)
      }
    },
  }
}
