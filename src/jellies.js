// The jellyfish.
import { CatmullRomCurve3, Euler, Float32BufferAttribute, FrontSide, InstancedBufferAttribute, InstancedMesh, MathUtils, Matrix4, Quaternion } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RAM } from './anatomy.js'
import { view } from './crowds.js'
import { gouache, PART, PART_IN, shared, SOFT, tones } from './gouache.js'
import { rand, range } from './schools.js'
import { build, lathe, part, V } from './shapes.js'
import { cave, floor, pathX, ship, SHIP, tour, WIDE } from './world.js'

const { smoothstep } = MathUtils
const bent = (points, n) => new CatmullRomCurve3(points).getPoints(n)

// Jellyfish: touching one bounces the visitor gently back. Parts: 0 bell, 1 threads, 2 arms of lace. The last two are ribbons that turn to
// the lens, and what comes after the point says how far across them a point is, up to 0.4 to each side.
function jellyfish(fine) {
  // Inside out: the front of the bell is left away as if it were glass, and one sees its far wall and the dome inside.
  const profile = bent([V(0, 1, 0), V(0.32, 0.965, 0), V(0.61, 0.845, 0), V(0.83, 0.62, 0), V(0.96, 0.33, 0), V(1, 0.1, 0), V(0.965, -0.04, 0), V(0.88, 0.02, 0), V(0.76, 0.26, 0), V(0.46, 0.5, 0), V(0, 0.58, 0)], fine ? 24 : 9)
  const bell = lathe(profile.map((p) => [Math.max(0, p.x), p.y]), fine ? 32 : 16), at = bell.attributes.position
  // Eight lobes along the rim.
  for (let i = 0; i < at.count; i++) at.setY(i, at.getY(i) - 0.1 * (1 - smoothstep(at.getY(i), -0.02, 0.3)) * Math.cos(4 * Math.atan2(at.getX(i), at.getZ(i))) ** 2)
  bell.computeVertexNormals()
  const pos = [], grow = [], kind = [], index = []
  const ribbon = (id, steps, line) => {
    for (let s = 0; s <= steps; s++) for (const side of [-0.4, 0.4]) {
      const i = grow.length
      pos.push(...line(s / steps))
      grow.push(s / steps)
      kind.push(id + side)
      if (s < steps && side > 0) index.push(i - 1, i + 1, i, i, i + 1, i + 2)
    }
  }
  const threads = fine ? 22 : 9, arms = 5
  for (let i = 0; i < threads; i++) {
    const a = ((i + rand() * 0.6) / threads) * 6.283, long = range(2, 4.2)
    ribbon(1, fine ? 15 : 5, (t) => [Math.cos(a) * (0.93 - t * 0.3), -t * long, Math.sin(a) * (0.93 - t * 0.3)])
  }
  for (let i = 0; i < arms; i++) {
    const a = (i / arms) * 6.283, long = range(1.9, 2.7)
    ribbon(2, fine ? 34 : 6, (t) => [Math.cos(a) * (0.2 + 0.12 * Math.sin(t * 4)), 0.5 - t * long, Math.sin(a) * (0.2 + 0.12 * Math.sin(t * 4))])
  }
  const ribbons = build(pos, grow, index)
  ribbons.setAttribute('aPart', new Float32BufferAttribute(kind, 1))
  return mergeGeometries([part(0, bell), ribbons])
}
// homes: where each of them hangs and how large it is, for a place that is not the bay.
export function createJellies(count, homes) {
  const material = gouache({
    side: FrontSide,
    defines: { CARVED: '' },
    fixed: { uBody: tones('jelly'), uPink: tones('anemone'), uViolet: tones('mauve'), uAmber: tones('peach') },
    // aBeat: how hard it was just hit, and which one it is. vEye: where the lens is, as the jellyfish sees it.
    vertexHead: /* glsl */ `${PART.vertexHead} attribute vec2 aBeat; varying float vId; varying vec3 vEye;
      // Closes fast, opens slowly.
      float shut(float t) { t = fract(t); return smoothstep(0.0, 0.26, t) * (1.0 - smoothstep(0.26, 1.0, t)); }`,
    move: /* glsl */ `
      vRaw = aPart;
      vId = aBeat.y;
      mat3 turn = mat3(instanceMatrix);
      vEye = (cameraPosition - instanceMatrix[3].xyz) * turn / dot(turn[0], turn[0]);
      float beat = uTime * 0.27 + aBeat.y * 0.334, hit = aBeat.x;
      if (aPart < 0.5) {
        float open = 1.0 - clamp(p.y, 0.0, 1.0), k = shut(beat - open * 0.1) * open * open;
        p.xz *= 1.0 - 0.3 * k + 0.35 * hit * open;
        p.y = p.y * (1.0 + 0.13 * shut(beat) - 0.45 * hit) - 0.12 * k;
      } else {
        float side = (aPart - floor(aPart + 0.5)) / 0.4, g = aGrow, way = position.x * 3.0 + position.z * 5.0 + aBeat.y;
        if (aPart < 1.5) p.xz *= 1.0 + (0.35 * hit - 0.3 * shut(beat - 0.1)) * (1.0 - g);
        // Waves run down them, and each beat pulls them up a little.
        p.x += (sin(uTime * 1.1 - g * 5.0 + way) * 0.3 + sin(uTime * 0.7 - g * 11.0 + way * 2.0) * 0.1) * g;
        p.z += (cos(uTime * 0.9 - g * 4.6 + way) * 0.3 + cos(uTime * 0.8 - g * 9.0 + way * 1.7) * 0.1) * g;
        p.y += shut(beat - 0.1 - g * 0.3) * g * 0.35 - 0.12 * shut(beat - 0.1) * (1.0 - g);
        vec3 to = vEye - p, across = cross(vec3(0.0, 1.0, 0.0), to);
        across /= max(length(across), 0.01);
        // A thread never gets thinner than a pixel, or it would flicker. Lace has a ruffled edge.
        p += across * side * (aPart < 1.5 ? max(mix(0.022, 0.008, g), length(to) * 0.0007) * smoothstep(0.0, 0.06, g) : (0.05 + 0.2 * sin(3.1416 * pow(g, 0.55))) * (1.0 - 0.55 * g) * (1.0 + 0.32 * sin(g * 46.0 + side * 1.2 + way)));
        n = normalize(to / length(to) + across * side * 0.9);
      }`,
    head: `${PART_IN} ${SOFT} varying float vId; varying vec3 vEye;`,
    paint: /* glsl */ `
      vec3 eye = normalize(cameraPosition - vWorld), ink;
      float facing = max(0.0, dot(N, eye)), gleam = max(0.0, dot(N, normalize(uSun + eye))), kind = fract(vId * 0.618), lit = 0.35 + 0.65 * uSunny;
      float dark = max(uGlow * uGlow, smoothstep(-10.0, -26.0, vWorld.y)), across = (vRaw - vPart) / 0.4;
      light += 0.12 + (noise(vObj * 3.0) - 0.5) * 0.14;
      // The bell lets the sun through, so it is bright from below as well.
      if (vPart == 0.0) light = max(light, 0.62 - 0.25 * vObj.y);
      if (kind < 0.55) ink = soft3(uPink, light);
      else if (kind < 0.8) ink = soft3(uViolet, light);
      else ink = soft3(uAmber, light);
      col = soft3(uBody, light - 0.1);
      if (vPart == 0.0) {
        float dome = step(dot(vObj, vObj), 0.8);
        float a = atan(vObj.x, vObj.z) / 6.28318, r = length(vObj.xz), petal = abs(fract(a * 8.0) - 0.5) * 2.0;
        float stripe = 1.0 - edge(0.16 + 0.5 * smoothstep(0.35, 1.0, r), petal + 0.14), vein = (1.0 - edge(0.06, abs(fract(a * 32.0) - 0.5))) * smoothstep(0.4, 0.8, r);
        // The far wall is almost clear.
        col = mix(col, behind() * 1.2, (0.25 + 0.4 * facing) * (1.0 - 0.75 * dome));
        col = mix(col, ink, stripe * (0.62 + 0.3 * dome));
        col = mix(col, uBody[2], vein * 0.35);
        col = mix(col, ink, 1.0 - edge(0.05, vObj.y));
        // The clover inside: found where the line of sight crosses its height.
        vec3 d = normalize(vObj - vEye);
        float far = clamp((0.46 - vObj.y) / (abs(d.y) < 0.05 ? 0.05 * sign(d.y + 0.001) : d.y), 0.0, 1.2);
        vec2 q = vObj.xz + d.xz * far;
        float leaf = mod(atan(q.y, q.x), 1.5708) - 0.7854, ring = abs(length(length(q) * vec2(cos(leaf), sin(leaf)) - vec2(0.34, 0.0)) - 0.17) + (noise(vec3(q * 14.0, vId)) - 0.5) * 0.05;
        float clover = (1.0 - edge(0.045, ring)) * dome * (0.35 + 0.65 * facing);
        col = mix(col, ink * vec3(1.05, 0.72, 0.8), clover * 0.85);
        // What the glass in front would mirror: its normal is the one of the far wall, turned to the lens.
        gleam = max(0.0, dot(reflect(-N, eye), normalize(uSun + eye)));
        col += (pow(1.0 - facing, 3.0) * 0.3 + (pow(gleam, 60.0) * 0.8 + pow(gleam, 8.0) * 0.14) * (1.0 - dome)) * lit;
        glow = mix(col, uPlankton, 0.4) * (0.08 + 0.3 * pow(1.0 - facing, 2.0)) * dark + ink * clover * (0.06 + 0.7 * dark);
      } else if (vPart == 1.0) {
        // Light runs down the threads at night and in the deep.
        float run = fract(vGrow * 0.8 - uTime * 0.3 + vId * 0.37);
        run = smoothstep(0.0, 0.06, run) * exp(-8.0 * run);
        col = mix(ink, col, smoothstep(0.0, 0.3, vGrow)) * (0.88 + 0.12 * sin(vGrow * 130.0));
        glow = mix(col, uPlankton, 0.5) * (0.12 + 0.9 * run) * dark;
      } else {
        float fold = sin(vGrow * 62.0 + across * 3.5 + vId) * 0.5 + 0.5;
        col = mix(ink * mix(0.82, 1.06, fold), col, smoothstep(0.35, 1.0, abs(across)) * 0.75);
        glow = mix(col, uPlankton, 0.3) * (0.1 + 0.28 * abs(across)) * dark;
      }
    `,
  })
  // One mesh with the full shape and one with the lighter one, for whoever is far away.
  const meshes = [true, false].map((fine) => {
    const geometry = jellyfish(fine)
    geometry.setAttribute('aBeat', new InstancedBufferAttribute(new Float32Array(count * 2), 2))
    return Object.assign(new InstancedMesh(geometry, material, count), { frustumCulled: false, name: 'jellies' })
  })
  const list = homes?.map(([x, y, z, size]) => ({ home: V(x, y, z), pos: V(x, y, z), size, drift: rand() * 6.28, shove: V(), hit: 0 })) ?? []
  // Nor in front of the ship or of the ram on its bow.
  const ram = V(...RAM.at).applyMatrix4(ship.bow), hides = (x, y, z) => Math.hypot(x - SHIP.x, z - SHIP.z) < 21 || ram.distanceTo(V(x, y, z)) < 15
  for (let tries = 0; list.length < count - 7 && tries < 3000; tries++) {
    const z = range(46, 142) * WIDE, x = pathX(z) + range(-26, 24) * WIDE
    const home = V(x, floor(x, z) + range(5.5, 13), z)
    // Never over the turtle's route, so nobody is pushed while following it.
    if (hides(x, home.y, z) || home.y > 6 || tour.nearest(home).off < 5.5 || list.some((j) => j.home.distanceTo(home) < 6)) continue
    list.push({ home, pos: home.clone(), size: range(0.8, 1.7), drift: rand() * 6.28, shove: V(), hit: 0 })
  }
  // A few more stand on both sides of the way down, like lamps.
  for (let i = 0, side = 1; i < tour.line.length && list.length < count; i += 9) {
    const p = tour.line[i], b = tour.line[Math.min(i + 1, tour.line.length - 1)]
    if (p.z < 78 * WIDE) continue
    const out = V(b.z - p.z, 0, p.x - b.x).setLength(6.5 * side).add(p)
    out.y = Math.max(p.y + 2.5, floor(out.x, out.z) + 4.5)
    if (hides(out.x, out.y, out.z) || out.distanceTo(cave.mouth) < 9 || tour.nearest(out).off < 5 || list.some((j) => j.home.distanceTo(out) < 5)) continue
    list.push({ home: out, pos: out.clone(), size: range(0.8, 1.2), drift: rand() * 6.28, shove: V(), hit: 0 })
    side = -side
  }
  const lamps = [...list], tide = shared.uTide.value
  const away = V(), m = new Matrix4(), q = new Quaternion(), e = new Euler(), scale = V()
  let clock = 0
  // Only those the lens sees are drawn.
  const draw = () => {
    const used = [0, 0]
    list.forEach((j, i) => {
      const far = j.pos.distanceTo(view.at), w = clock * 0.24 + j.drift
      if (far > 110 || !view.sees(j.pos.x, j.pos.y - j.size * 1.4, j.pos.z, j.size * 3.2 + far * 0.06)) return
      const k = far > 30 ? 1 : 0, at = used[k]++
      q.setFromEuler(e.set(Math.sin(w * 1.3) * 0.22, w, Math.cos(w) * 0.22))
      meshes[k].setMatrixAt(at, m.compose(j.pos, q, scale.setScalar(j.size)))
      meshes[k].geometry.attributes.aBeat.setXY(at, j.hit, i)
    })
    meshes.forEach((mesh, k) => {
      mesh.visible = used[k] > 0
      mesh.count = used[k]
      mesh.geometry.attributes.aBeat.needsUpdate = mesh.instanceMatrix.needsUpdate = true
    })
  }
  view.movers.push(draw)
  return {
    meshes, list,
    update(dt, swim, touched) {
      clock += dt
      list.forEach((j) => {
        const w = clock * 0.24 + j.drift
        j.shove.multiplyScalar(Math.exp(-0.9 * dt))
        j.hit *= Math.exp(-4.5 * dt)
        j.pos.set(Math.sin(w) * 1.6, Math.sin(w * 1.9) * 1.1, Math.cos(w * 0.8) * 1.6).add(j.home).add(j.shove)
        j.pos.x += tide.x * 1.6
        j.pos.z += tide.y * 1.6
        away.copy(swim.pos).sub(j.pos)
        const d = away.length(), r = j.size * 1.15 + 0.5
        if (d < r && d > 0) {
          away.divideScalar(d)
          const into = swim.vel.dot(away)
          // Replace the speed toward the bell with a soft push out of it.
          if (into < 5) swim.vel.addScaledVector(away, 5 - Math.max(into, -12))
          swim.vel.clampLength(0, 9)
          j.shove.addScaledVector(away, -0.6)
          if (j.hit < 0.3) touched?.(j.pos)
          j.hit = 1
        }
      })
      draw()
      lamps.sort((a, b) => a.pos.distanceToSquared(swim.pos) - b.pos.distanceToSquared(swim.pos))
      const night = shared.uGlow.value ** 2
      shared.uJelly.value.forEach((v, i) => {
        const { pos } = lamps[i]
        // Out by the distance where another could take its place, so none pops.
        v.set(pos.x, pos.y - 0.5, pos.z, Math.max(night, smoothstep(-pos.y, 10, 22)) * (1 - smoothstep(pos.distanceTo(swim.pos), 16, Math.max(17, Math.min(34, lamps[4].pos.distanceTo(swim.pos))))))
      })
    },
  }
}
