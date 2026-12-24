// What people made and lost down here: the ship, the name, the chests, the bottles, the keys and the relic in the cave.
import {
  BoxGeometry, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, Group, Matrix4, Mesh, Euler, MathUtils,
  Quaternion, Shape, ShapePath, SphereGeometry, TorusGeometry, Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { gouache, shared, tones } from './gouache.js'
import { t as say } from './lang.js'
import { build, lathe, sweep, withGrow } from './shapes.js'
import { arches, cave, caveRing, colliders, DEN, floor, inShip, NAME_Z, pathX, random, SHIP, ship, WIDE } from './world.js'
import letters from './letters.json' with { type: 'json' }

const { lerp, smoothstep } = MathUtils
const rand = random(43)
const range = (a, b) => a + rand() * (b - a)
const ease = (rate, dt) => 1 - Math.exp(-rate * dt)
const V = (x, y, z) => new Vector3(x, y, z)
const onFloor = (x, z, up = 0) => V(x, floor(x, z) + up, z)

function part(id, g) {
  const flat = g.index ? g.toNonIndexed() : g
  // Only cloth moves with the water.
  if (id !== 5 || !flat.attributes.aGrow) withGrow(flat, () => 0)
  flat.deleteAttribute('uv')
  flat.setAttribute('aPart', new Float32BufferAttribute(new Float32Array(flat.attributes.position.count).fill(id), 1))
  return flat
}
const box = (w, h, d, x = 0, y = 0, z = 0) => new BoxGeometry(w, h, d).translate(x, y, z)
const beam = (points, r, sides = 7) => sweep(points, typeof r === 'function' ? r : () => r, sides)
const both = (make) => [make(1), make(-1)]
const PART = { vertexHead: 'attribute float aPart; varying float vRaw;', move: 'vRaw = aPart;' }
const PART_IN = 'varying float vRaw;\n#define vPart floor(vRaw + 0.5)\n'

// Small objects: parts 0 to 3 take a palette tone each, part 9 is light.
const toy = (names, lit = 0.12) => gouache({
  ...PART,
  uniforms: { uTone: { value: [0, 1, 2, 3].flatMap((i) => tones(names[i] ?? names[0]).value) } },
  head: `${PART_IN} uniform vec3 uTone[12];`,
  paint: /* glsl */ `
    light += (noise(vObj * vec3(4.0, 7.0, 4.0)) - 0.5) * 0.14 + 0.06;
    if (vPart == 9.0) { col = uPlankton; glow = uPlankton * (0.55 + 0.25 * sin(uTime * 2.2 + vObj.x * 3.0)); }
    else {
      int k = int(vPart) * 3;
      vec3 t[3] = vec3[3](uTone[k], uTone[k + 1], uTone[k + 2]);
      col = threeTones(t, light);
      glow = col * ${lit.toFixed(2)};
    }
  `,
})
const thing = (parts, material) => new Mesh(mergeGeometries(parts), material)

const SIGHT = /* glsl */ `
    // Whatever stands between the lens and the fish dissolves.
    vec3 sight = uFish - cameraPosition;
    float along = clamp(dot(vWorld - cameraPosition, sight) / dot(sight, sight), 0.0, 1.0);
    float clear = distance(vWorld, cameraPosition + sight * along) + (noise(vWorld * 4.0) - 0.5) * 0.7;
    if (along < 0.86 && clear < 1.5) discard;
`

// Planked wood. uBreak: where the hull snapped (z) and on which side the splinters are.
const wood = (at, sign) => gouache({
  ...PART,
  flex: 0.8,
  uniforms: { uWood: tones('wood'), uCloth: tones('foam'), uMoss: tones('moss'), uIron: tones('whale'), uBrass: tones('shell'), uPaint: tones('lagoon'), uTrim: tones('coral'), uBreak: { value: [at, sign] } },
  head: `${PART_IN} uniform vec3 uWood[3], uCloth[3], uMoss[3], uIron[3], uBrass[3], uPaint[3], uTrim[3]; uniform float uBreak[2];`,
  paint: /* glsl */ `
    ${SIGHT}
    if (vPart == 5.0) {
      float rag = noise(vObj * vec3(1.1, 0.8, 1.1)) + vGrow * 0.42;
      if (rag > 0.86) discard;
      col = threeTones(uCloth, light - 0.12 + (noise(vObj * vec3(6.0, 1.0, 6.0)) - 0.5) * 0.3);
    } else if (vPart == 4.0) {
      vec2 lead = abs(fract(vObj.xy * 1.6) - 0.5);
      float line = edge(0.43, max(lead.x, lead.y));
      col = mix(vec3(1.0, 0.76, 0.42), uWood[0], line);
      glow = col * 0.55 * (1.0 - line);
    } else if (vPart == 7.0 || vPart == 8.0) {
      light += (noise(vObj * 5.0) - 0.5) * 0.2 + 0.1;
      col = vPart == 7.0 ? threeTones(uIron, light) : threeTones(uBrass, light + 0.12);
      col = mix(col, threeTones(uMoss, light), edge(0.7, noise(vWorld * 1.3) * 0.8 + N.y * 0.15));
    } else if (vPart == 6.0) {
      col = vec3(1.0, 0.86, 0.58);
      glow = col * (0.5 + 0.08 * sin(uTime * 5.0 + vObj.z));
    } else {
      // x: across the planks, y: along them.
      vec2 q = vPart == 0.0 ? vec2(vObj.y, vObj.z) : vPart == 1.0 ? vec2(vObj.x, vObj.z) : vPart == 2.0 ? vec2(vObj.x, vObj.y) : vec2(0.35, vObj.y * 0.2 + 40.0);
      float row = floor(q.x / 0.7);
      float shift = hash(vec3(row, 3.0, vPart)) * 3.0;
      float cell = floor((q.y + shift) / 3.4);
      float own = hash(vec3(row, cell, vPart + 1.0));
      if (vPart < 2.0) {
        if ((vObj.z - uBreak[0]) * uBreak[1] < own * 2.6 + noise(vObj * 5.0) * 0.4 - 1.3) discard;
        if (own > 0.955 && vObj.y > 2.2) discard;
      }
      float grain = noise(vec3(q.x * 9.0, q.y * 0.9, own * 20.0));
      light += (own - 0.5) * 0.3 + (grain - 0.5) * 0.22;
      col = threeTones(uWood, light);
      if (vPart == 0.0 && uBreak[1] * uBreak[0] < 0.0) {
        // What is left of the paint: a teal band with a red line under it.
        float worn = (noise(vObj * vec3(1.0, 1.6, 0.7)) - 0.5) * 1.5 + (own - 0.5) * 0.7;
        float left = edge(-0.12, worn);
        col = mix(col, threeTones(uPaint, light), left * step(4.55, vObj.y) * step(vObj.y, 6.0));
        col = mix(col, threeTones(uTrim, light), left * step(4.2, vObj.y) * step(vObj.y, 4.55));
        // Barnacles below the waterline.
        vec2 b = vObj.yz * 3.2;
        vec2 cell2 = floor(b);
        float shell = length(fract(b) - 0.5 - (vec2(hash(vec3(cell2, 1.0)), hash(vec3(cell2, 2.0))) - 0.5) * 0.4);
        float grown = step(0.5, noise(vObj * 0.7) + 0.35 - vObj.y * 0.09) * step(0.72, hash(vec3(cell2, 5.0)));
        col = mix(col, mix(uWood[0], threeTones(uCloth, light), edge(0.09, shell)), grown * (1.0 - edge(0.27, shell)));
      }
      if (vPart < 3.0) {
        float seam = min(abs(fract(q.x / 0.7) - 0.5) * -0.7 + 0.35, abs(fract((q.y + shift) / 3.4) - 0.5) * -3.4 + 1.7);
        col = mix(uWood[0] * 0.55, col, edge(0.035, seam));
      }
      col = mix(col, threeTones(uMoss, light), edge(0.68, noise(vWorld * 0.7) * 0.75 + N.y * 0.3));
    }
  `,
})

// A sheet over (u, v) in 0..1.
function sheet(nu, nv, point, grow = () => 0) {
  const pos = [], g = [], index = []
  for (let i = 0; i <= nu; i++) {
    for (let j = 0; j <= nv; j++) {
      pos.push(...point(i / nu, j / nv))
      g.push(grow(i / nu, j / nv))
      if (i < nu && j < nv) {
        const a = i * (nv + 1) + j, b = a + nv + 1
        index.push(a, b, a + 1, a + 1, b, b + 1)
      }
    }
  }
  return build(pos, g, index)
}
// A flat wall across the hull with a round opening.
function bulkhead(z, y0, [a, b, r]) {
  const top = ship.height(z), outline = new Shape()
  const ys = Array.from({ length: 13 }, (_, i) => lerp(y0, top, i / 12))
  ys.forEach((y, i) => outline[i ? 'lineTo' : 'moveTo'](ship.half(y, z), y))
  ys.reverse().forEach((y) => outline.lineTo(-ship.half(y, z), y))
  const hole = new Shape()
  hole.absellipse(a, b, r, r, 0, Math.PI * 2)
  outline.holes.push(hole)
  return new ExtrudeGeometry(outline, { depth: 0.24, bevelEnabled: false, curveSegments: 28 }).translate(0, 0, z - 0.12)
}

function createShip() {
  const { mouth, stern, half, height } = ship
  const parts = []
  for (const s of [-1, 1]) {
    parts.push(part(0, sheet(48, 14, (u, v) => {
      const z = lerp(mouth - 2, stern, u), y = lerp(-1.5, 7.3, v)
      return [s * half(y, z), y, z]
    })))
    // The stern castle stands above the deck.
    parts.push(part(0, sheet(10, 6, (u, v) => {
      const z = lerp(7, stern, u), y = lerp(7.2, 10.2, v)
      return [s * half(y, z), y, z]
    })))
    for (let z = mouth - 2.4; z < stern; z += 2) {
      const top = z < mouth + 1 ? range(2.5, 6.8) : height(z) + 0.9
      parts.push(part(3, beam(Array.from({ length: 9 }, (_, i) => {
        const y = lerp(-1.2, top, i / 8)
        return V(s * (half(y, z) - 0.14), y, z)
      }), (t) => 0.2 - 0.06 * t, 6)))
    }
    parts.push(part(3, beam([V(s * half(7.3, mouth), 7.35, mouth), V(s * half(7.3, 0), 7.35, 0), V(s * half(7.3, 7), 7.35, 7)], 0.17)))
    parts.push(part(3, beam([V(s * half(10.2, 7), 10.25, 7), V(s * half(10.2, 11), 10.25, 11), V(s * half(10.2, stern), 10.25, stern)], 0.2)))
  }
  // Deck, cut around the hatches.
  const slab = (x0, x1, z0, z1, y) => part(1, sheet(2, Math.ceil(z1 - z0), (u, v) => {
    const z = lerp(z0, z1, v), w = half(y, z)
    return [Math.max(-w, Math.min(w, lerp(x0, x1, u))), y, z]
  }))
  const H = ship.hatch
  let from = mouth - 2
  for (const [x, z] of ship.hatches) {
    parts.push(slab(-9, 9, from, z - H, 6.4), slab(-9, x - H, z - H, z + H, 6.4), slab(x + H, 9, z - H, z + H, 6.4))
    for (const s of [-1, 1]) {
      parts.push(part(3, box(0.3, 0.45, H * 2 + 0.3, x + s * H, 6.5, z)), part(3, box(H * 2 + 0.3, 0.45, 0.3, x, 6.5, z + s * H)))
    }
    from = z + H
  }
  parts.push(slab(-9, 9, from, 7, 6.4), slab(-9, 9, 7, stern, 9.4))
  for (const z of [-7.5, -2.4, 0.4, 5.6, 9, 11, 13]) {
    const y = height(z) - 0.2, w = half(y, z)
    parts.push(part(3, box(w * 2, 0.34, 0.34, 0, y, z)))
  }
  ship.walls.forEach((z, i) => {
    parts.push(part(2, bulkhead(z + (i ? 0.13 : 0), -1, ship.doors[i])))
    const [x, y, r] = ship.doors[i]
    parts.push(part(3, new TorusGeometry(r, 0.2, 8, 32).translate(x, y, z)))
  })
  parts.push(part(2, bulkhead(stern, -1, ship.window)))
  const [wx, wy, wr] = ship.window
  parts.push(part(3, new TorusGeometry(wr, 0.24, 8, 36).translate(wx, wy, stern)))
  for (const s of [-1, 1]) {
    parts.push(part(4, new CylinderGeometry(0.85, 0.85, 0.4, 20).rotateX(Math.PI / 2).translate(s * 3.3, 6, stern)))
    parts.push(part(3, new TorusGeometry(0.88, 0.14, 8, 24).translate(s * 3.3, 6, stern + 0.12)))
  }
  // Main mast through the first wall, with its yard, torn sail and crow's nest; a stump behind it.
  const mast = (t) => V(lerp(-3.4, -5.6, t), lerp(-0.5, 18, t), lerp(-1, 1, t))
  parts.push(part(3, beam([0, 0.25, 0.5, 0.75, 1].map(mast), (t) => 0.42 - 0.2 * t, 9)))
  const yard = mast(0.68)
  parts.push(part(3, beam([V(yard.x - 4.6, yard.y - 1.2, yard.z - 0.6), yard, V(yard.x + 4.6, yard.y + 1.2, yard.z - 0.6)], (t) => 0.2 - 0.12 * Math.abs(t - 0.5), 7)))
  parts.push(part(5, sheet(16, 12, (u, v) => [
    yard.x + lerp(-4.3, 4.3, u), yard.y + lerp(-1.1, 1.1, u) - v * 4.6, yard.z - 0.6 - Math.sin(v * 3) * 0.9 * (1 - 0.4 * Math.abs(u - 0.5)),
  ], (u, v) => v)))
  const nest = mast(0.84)
  parts.push(part(3, lathe([[0, 0], [0.85, 0], [1.05, 0.95], [0.95, 0.95], [0.78, 0.12]], 14).translate(nest.x, nest.y, nest.z)))
  // The second mast snapped: its upper half leans from the stump to the sand, sail and all.
  parts.push(part(3, beam([V(2.6, 9.2, 12.4), V(2.75, 11.5, 12.5), V(2.9, 13.6, 12.6)], (t) => 0.38 - 0.1 * t, 9)))
  const fallen = (t) => V(lerp(2.9, 13.5, t), lerp(13.2, 0.4, t), lerp(12.6, 6.5, t))
  parts.push(part(3, beam([0, 0.3, 0.6, 1].map(fallen), (t) => 0.27 - 0.12 * t, 8)))
  const cross = fallen(0.55)
  parts.push(part(3, beam([V(cross.x - 2, cross.y - 2, cross.z - 2.4), cross, V(cross.x + 2, cross.y + 1.6, cross.z + 2.8)], 0.12, 6)))
  parts.push(part(5, sheet(12, 9, (u, v) => {
    const k = lerp(-1, 1, u)
    return [cross.x + k * 2 + v * 0.7, cross.y + k * 1.8 - v * 2.6 - Math.sin(u * 9) * 0.12 * v, cross.z + k * 2.5 - v * 0.4]
  }, (u, v) => v)))
  // Shrouds with their ratlines, from the mast to both rails.
  for (const s of [-1, 1]) {
    const head = mast(0.8), feet = [-3.2, -1.9, -0.6, 0.7].map((z) => V(s * (half(7.3, z) - 0.05), 7.35, z))
    const rung = (foot, t) => foot.clone().lerp(head, t)
    for (const foot of feet) parts.push(part(3, beam([foot, rung(foot, 0.5), head], 0.05, 4)))
    for (let t = 0.09; t < 0.8; t += 0.09) parts.push(part(3, beam(feet.map((foot) => rung(foot, t).add(V(0, -0.05, 0))), 0.035, 4)))
  }
  parts.push(part(3, beam([mast(0.98), V(1, 14.6, 6), V(2.8, 13.2, 12.5)], 0.045, 4)))
  // Front of the stern castle: railing, stairs, wheel and bell.
  const rail = half(9.4, 7) - 0.3
  parts.push(part(8, beam([V(-rail, 10.4, 7.1), V(rail, 10.4, 7.1)], 0.13)))
  for (let x = -rail; x <= rail; x += 0.62) if (Math.abs(x - 3.9) > 0.75) parts.push(part(3, lathe([[0.1, 9.4], [0.05, 9.6], [0.12, 9.85], [0.05, 10.1], [0.08, 10.4]], 7).translate(x, 0, 7.1)))
  for (let i = 0; i < 6; i++) parts.push(part(3, box(1.3, 0.14, 0.42, 3.9, 6.75 + i * 0.5, 4.9 + i * 0.38)))
  for (const x of [3.2, 4.6]) parts.push(part(3, beam([V(x, 6.4, 4.6), V(x, 9.4, 6.9)], 0.1, 5)))
  parts.push(part(8, new TorusGeometry(0.75, 0.08, 7, 26).translate(0, 10.75, 9.6)), part(8, new CylinderGeometry(0.14, 0.14, 0.3, 12).rotateX(Math.PI / 2).translate(0, 10.75, 9.6)))
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a)
    parts.push(part(3, beam([V(x * 0.1, 10.75 + y * 0.1, 9.6), V(x * 1.05, 10.75 + y * 1.05, 9.6)], 0.045, 5)))
  }
  parts.push(part(3, beam([V(0, 9.4, 9.9), V(0, 10.75, 9.85)], 0.18, 8)))
  // Cannons still looking out of their ports.
  for (const s of [-1, 1]) for (const z of [-5.6, -2.9, 1.2, 4.1]) {
    const x = half(3.4, z), out = new CylinderGeometry(0.24, 0.3, 1.5, 12).rotateZ(Math.PI / 2)
    parts.push(part(7, out.translate(s * (x + 0.55), 3.4, z)), part(7, new TorusGeometry(0.25, 0.07, 6, 14).rotateY(Math.PI / 2).translate(s * (x + 1.28), 3.4, z)))
    parts.push(part(8, new TorusGeometry(0.52, 0.09, 4, 4, Math.PI * 2).rotateZ(Math.PI / 4).rotateY(Math.PI / 2).translate(s * (x + 0.06), 3.4, z)))
    parts.push(part(3, box(0.1, 0.8, 0.85).rotateZ(s * 0.9).translate(s * (x + 0.38), 4.2, z)))
  }
  // Stern: mouldings, scrolls, a pair of great lanterns and what the rudder still holds.
  for (const y of [2.5, 8.1, 9.5]) parts.push(part(8, beam([V(-half(y, stern) - 0.1, y, stern + 0.18), V(0, y + 0.18, stern + 0.25), V(half(y, stern) + 0.1, y, stern + 0.18)], 0.14)))
  parts.push(part(8, beam([V(-half(10.2, stern), 10.3, stern + 0.1), V(-2.4, 11.1, stern + 0.1), V(0, 11.6, stern + 0.1), V(2.4, 11.1, stern + 0.1), V(half(10.2, stern), 10.3, stern + 0.1)], 0.17)))
  for (const s of [-1, 1]) {
    const curl = Array.from({ length: 14 }, (_, i) => V(s * (1.1 + Math.cos(i * 0.55) * (0.75 - i * 0.05)), 10.2 + Math.sin(i * 0.55) * (0.6 - i * 0.04), stern + 0.22))
    parts.push(part(8, beam(curl, (t) => 0.1 - 0.06 * t, 5)))
    const x = s * (half(10.2, stern) - 0.2)
    parts.push(part(3, beam([V(x, 10.2, stern), V(x, 11.2, stern + 0.35)], 0.07, 5)), part(6, new CylinderGeometry(0.34, 0.22, 0.62, 8).translate(x, 11.6, stern + 0.35)))
    parts.push(part(8, new CylinderGeometry(0.05, 0.44, 0.32, 8).translate(x, 12.05, stern + 0.35)), part(8, new CylinderGeometry(0.26, 0.16, 0.14, 8).translate(x, 11.24, stern + 0.35)))
  }
  parts.push(part(3, box(0.24, 3.4, 1.5, 0.15, 0.6, stern + 0.95)), ...[0, 1.5].map((y) => part(7, box(0.34, 0.16, 1.3, 0.15, y, stern + 0.75))))
  // Cargo kept against the walls, out of the way of the cabins.
  const barrel = (x, y, z, lie = 0) => {
    const at = (g) => g.rotateZ(lie).translate(x, y, z)
    parts.push(part(3, at(lathe([[0, -0.55], [0.36, -0.55], [0.47, 0], [0.36, 0.55], [0, 0.55]], 14))))
    for (const k of [-0.36, 0.36]) parts.push(part(7, at(new TorusGeometry(0.425, 0.035, 5, 18).rotateX(Math.PI / 2).translate(0, k, 0))))
  }
  const crate = (x, y, z, s, turn) => {
    const at = (g) => g.rotateY(turn).translate(x, y, z)
    parts.push(part(3, at(box(s, s, s))))
    for (const k of [-1, 1]) for (const j of [-1, 1]) parts.push(part(3, at(box(s * 1.08, s * 0.14, s * 0.14, 0, k * s * 0.47, j * s * 0.47))), part(3, at(box(s * 0.14, s * 1.08, s * 0.14, k * s * 0.47, 0, j * s * 0.47))))
  }
  barrel(4.7, 0.5, -7.2); barrel(4.6, 0.5, -5.9); crate(4.5, 0.4, -2.2, 0.9, 0.3); barrel(-4.7, 0.5, 5.9); crate(-4.5, 0.4, 0.3, 1, -0.2); crate(-4.5, 1.25, 0.35, 0.65, 0.4)
  barrel(4.2, 0.5, 8.3); crate(-4, 0.4, 13.6, 0.9, 0.2); barrel(-4.6, 6.95, 2.1); barrel(-4.4, 6.85, 3.4, 1.57); crate(4.5, 6.85, 0.1, 0.9, 0.5)
  // Lost on the sand around the hull.
  barrel(9.6, 0.25, -6, 1.2); barrel(10.8, 0.1, -3.6, 1.45); crate(8.8, 0.2, -9.6, 1.1, 0.7); crate(-9.4, 0.25, 4.6, 1.2, 0.4); barrel(-10.4, 0.2, 2.6, 1.35)
  for (let i = 0; i < 15; i++) {
    const s = i % 2 ? 1 : -1, x = s * range(7.4, 12.5), z = range(-9, 15), a = rand() * 3.1, l = range(1, 2.3)
    parts.push(part(3, box(l * 2, 0.12, 0.42).rotateZ(range(-0.12, 0.12)).rotateY(a).translate(x, range(-0.05, 0.12), z)))
  }
  // Anchor, half swallowed, with its chain back to the hull.
  const lost = (g) => g.rotateZ(0.5).rotateY(0.6).translate(-9.6, 1.1, -6)
  parts.push(part(7, lost(beam([V(0, -1.4, 0), V(0, 1.7, 0)], 0.15, 8))), part(7, lost(new TorusGeometry(0.32, 0.08, 7, 18).translate(0, 2, 0))), part(3, lost(box(2.1, 0.22, 0.22, 0, 1.25, 0))))
  parts.push(part(7, lost(beam(Array.from({ length: 9 }, (_, i) => V(Math.cos(Math.PI * (1.1 + i * 0.1)) * 1.35, -0.2 + Math.sin(Math.PI * (1.1 + i * 0.1)) * 1.25, 0)), 0.14, 7))))
  for (let i = 0; i < 17; i++) {
    const t = i / 16, link = new TorusGeometry(0.17, 0.05, 5, 12).scale(1.35, 1, 1)
    if (i % 2) link.rotateX(Math.PI / 2)
    parts.push(part(7, link.translate(lerp(-10.2, -5.9, t), 0.16 + 3.4 * t ** 5, lerp(-5.2, -7.6, t) + Math.sin(t * 7) * 0.45)))
  }
  // Lanterns.
  for (const [x, y, z] of [[-2.2, 4.6, -5], [2.2, 4.6, 3], [0, 6.4, 10.6]]) {
    parts.push(part(3, beam([V(x, height(z), z), V(x, y + 0.4, z)], 0.04, 5)), part(6, new SphereGeometry(0.3, 14, 10).translate(x, y, z)))
    parts.push(part(3, new CylinderGeometry(0.12, 0.38, 0.22, 10).translate(x, y + 0.33, z)))
  }
  // Tables for the three projects.
  for (const [x, z] of CABINS) {
    parts.push(part(3, new CylinderGeometry(0.62, 0.62, 1.1, 14).translate(x, 0.45, z)), part(3, new CylinderGeometry(0.72, 0.72, 0.1, 14).translate(x, 0.75, z)))
    colliders.push({ c: inShip(x, 1.4, z), r: 1, small: true, ship: true })
  }
  const mesh = new Mesh(mergeGeometries(parts), wood(mouth, 1))
  mesh.applyMatrix4(ship.frame)

  // The bow broke off and lies on its side.
  const HALF = (y, z) => 4.4 * (1 - (z / 8) ** 2) ** 0.7 * (0.55 + 0.45 * Math.sin(MathUtils.clamp((y + 1) / 6, 0, 1) * 1.6))
  const bowParts = []
  for (const s of [-1, 1]) {
    bowParts.push(part(0, sheet(26, 12, (u, v) => {
      const z = lerp(0, 8, u), y = lerp(-1 + (z / 8) ** 3 * 2, 6, v)
      return [s * HALF(y, z), y, z + (v * z) / 16]
    })))
    for (let z = 0.4; z < 7.4; z += 1.7) {
      bowParts.push(part(3, beam(Array.from({ length: 7 }, (_, i) => {
        const y = lerp(-0.8, 6.2, i / 6)
        return V(s * (HALF(y, z) - 0.12), y, z + ((i / 6) * z) / 16)
      }), 0.16, 6)))
    }
  }
  bowParts.push(part(3, beam([V(0, -1, 6.6), V(0, 1.5, 7.9), V(0, 6.3, 8.6)], 0.26)), part(3, beam([V(0, 5.8, 7), V(0, 7.4, 11), V(0, 8.6, 14)], (t) => 0.26 - 0.16 * t)))
  const bow = new Mesh(mergeGeometries(bowParts), wood(0, 1))
  bow.position.copy(onFloor(SHIP.x + 15, SHIP.z - 6, 1.8))
  bow.rotation.set(-0.12, 0.7, 0.95, 'YXZ')
  bow.updateMatrixWorld()
  for (const s of [-1, 1]) {
    for (let z = 1.4; z < 8; z += 1.05) {
      for (let y = -0.4; y < 6; y += 1.05) colliders.push({ c: bow.localToWorld(V(s * HALF(y, z), y, z + ((y + 1) / 7) * z / 16)), r: 0.75, small: true })
    }
  }
  return { meshes: [mesh, bow], bowKey: bow.localToWorld(V(0, 3, 3.6)), nest: inShip(nest.x, nest.y + 1.9, nest.z) }
}
const CABINS = [[-2.7, -4.6], [2.7, 3], [0, 11.6]]

const heart = () => {
  const s = new Shape().moveTo(0, -1).bezierCurveTo(-0.5, -0.5, -1.25, 0, -1.1, 0.55).bezierCurveTo(-1, 1.05, -0.25, 1.15, 0, 0.5)
    .bezierCurveTo(0.25, 1.15, 1, 1.05, 1.1, 0.55).bezierCurveTo(1.25, 0, 0.5, -0.5, 0, -1)
  const trace = [[-1.7, 0], [-0.75, 0], [-0.5, 0.18], [-0.3, 0], [-0.12, -0.25], [0.08, 0.75], [0.28, -0.5], [0.42, 0], [0.7, 0], [0.9, 0.2], [1.1, 0], [1.7, 0]]
  return thing([
    part(0, new ExtrudeGeometry(s, { depth: 0.3, bevelSize: 0.18, bevelThickness: 0.2, bevelSegments: 6, curveSegments: 14 }).translate(0, 0, -0.15)),
    ...both((k) => part(1, beam(trace.map(([x, y]) => V(x, y, k * 0.42)), 0.055, 6))),
  ], toy(['coral', 'foam'], 0.2))
}
const planet = () => thing([
  part(0, new SphereGeometry(0.8, 28, 20)),
  part(1, new TorusGeometry(1.35, 0.17, 8, 44).scale(1, 1, 0.2).rotateX(1.25)),
  part(2, new TorusGeometry(1.72, 0.06, 6, 44).scale(1, 1, 0.4).rotateX(1.25)),
  part(3, new SphereGeometry(0.2, 14, 10).translate(1.9, 0.62, 0)),
], toy(['peach', 'foam', 'lagoon', 'anemone'], 0.2))
const home = () => {
  const roof = new CylinderGeometry(0.02, 1.35, 0.85, 4).rotateY(Math.PI / 4).scale(1.05, 1, 0.85).translate(0, 1.12, 0)
  return thing([
    part(0, box(1.7, 1.4, 1.3)), part(1, roof), part(1, box(0.28, 0.6, 0.28, 0.5, 1.25, 0.1)),
    part(2, box(0.36, 0.72, 1.36, 0, -0.33, 0)),
    ...both((s) => part(9, box(0.36, 0.36, 1.36, s * 0.53, 0.1, 0))),
    ...both((s) => part(9, box(1.76, 0.36, 0.36, 0, 0.1, s * 0.3))),
  ], toy(['foam', 'coral', 'wood'], 0.2))
}

// Air compressor of a metro train, the subject of the thesis, still ticking at the end of the cave.
function relic() {
  const tank = lathe([[0, -1.7], [0.6, -1.6], [0.88, -1.25], [0.9, 1.25], [0.6, 1.6], [0, 1.7]], 26).rotateZ(Math.PI / 2)
  const g = thing([
    part(0, tank),
    ...both((s) => part(1, new TorusGeometry(0.92, 0.07, 8, 30).rotateY(Math.PI / 2).translate(s * 0.95, 0, 0))),
    ...both((s) => part(1, box(0.28, 0.9, 1.2, s * 0.95, -0.95, 0))),
    part(1, box(1.3, 0.7, 0.9, -0.2, 1.15, 0)), part(2, new CylinderGeometry(0.36, 0.36, 0.8, 18).translate(0.75, 1.2, 0)),
    part(2, beam([V(-0.85, 1.2, 0), V(-1.5, 1.25, 0), V(-1.95, 0.8, 0), V(-1.75, 0, 0)], 0.1)),
    part(3, new CylinderGeometry(0.62, 0.62, 0.16, 28).rotateX(Math.PI / 2).translate(0, 0.25, 0.98)),
    part(1, new TorusGeometry(0.62, 0.08, 8, 30).translate(0, 0.25, 1.04)),
    ...[-0.6, -0.2, 0.2].map((x) => part(9, new SphereGeometry(0.1, 12, 8).translate(x, 1.2, 0.48))),
  ], toy(['lagoon', 'whale', 'shell', 'foam'], 0.16))
  const needle = thing([part(0, box(0.07, 0.5, 0.04, 0, 0.2, 0))], toy(['coral'], 0.4))
  needle.position.set(0, 0.25, 1.1)
  g.add(needle)
  return { mesh: g, needle }
}

function chest(size) {
  const W = 1.7, D = 1.1, HB = 0.75
  const base = thing([
    part(0, box(W, 0.1, D, 0, 0.05, 0)),
    ...both((s) => part(0, box(0.1, HB, D, s * (W / 2 - 0.05), HB / 2, 0))), ...both((s) => part(0, box(W, HB, 0.1, 0, HB / 2, s * (D / 2 - 0.05)))),
    ...[-0.6, 0.6].flatMap((x) => both((s) => part(1, box(0.16, HB + 0.04, 0.04, x, HB / 2, s * (D / 2 + 0.01))))),
    part(1, box(W + 0.04, 0.1, D + 0.04, 0, 0.06, 0)),
    part(9, new SphereGeometry(0.33, 18, 12).scale(1.5, 0.75, 1).translate(0, 0.45, 0)),
  ], toy(['wood', 'shell'], 0.14))
  const arch = (r, w, x) => new CylinderGeometry(r, r, w, 18, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(x, 0, -D / 2)
  const lid = thing([
    part(0, arch(D / 2, W, 0)), ...[-0.6, 0.6].map((x) => part(1, arch(D / 2 + 0.03, 0.16, x))),
    part(1, box(0.3, 0.34, 0.08, 0, -0.06, -D - 0.03)),
  ], toy(['wood', 'shell'], 0.14))
  lid.position.set(0, HB, D / 2)
  base.add(lid)
  base.scale.setScalar(size)
  return { mesh: base, lid, open: 0 }
}
const bottle = () => thing([
  part(0, lathe([[0, -0.75], [0.36, -0.74], [0.42, -0.62], [0.42, 0.18], [0.16, 0.52], [0.15, 0.86], [0.2, 0.88], [0.2, 0.96], [0, 0.96]], 22)),
  part(1, new CylinderGeometry(0.11, 0.11, 0.62, 12).translate(0, 1.15, 0)), part(2, new TorusGeometry(0.115, 0.045, 6, 14).rotateX(Math.PI / 2).translate(0, 1.18, 0)),
  part(1, new CylinderGeometry(0.43, 0.43, 0.42, 22, 1, true).translate(0, -0.2, 0)),
], toy(['lagoon', 'foam', 'coral'], 0.22))
const key = () => thing([
  part(0, new TorusGeometry(0.3, 0.085, 8, 24).translate(0, 0.55, 0)), part(0, new CylinderGeometry(0.07, 0.07, 0.95, 10).translate(0, -0.2, 0)),
  part(0, box(0.3, 0.12, 0.09, 0.17, -0.58, 0)), part(0, box(0.22, 0.12, 0.09, 0.13, -0.36, 0)), part(9, new SphereGeometry(0.13, 12, 8).translate(0, 0.55, 0)),
], toy(['shell'], 0.45))

// Outline of one glyph, from the font of the titles.
function glyph(d) {
  const path = new ShapePath()
  let x = 0, y = 0
  for (const [, op, args] of d.matchAll(/([MLHVQCZ])([^MLHVQCZ]*)/g)) {
    const n = (args.match(/-?\d+/g) ?? []).map(Number)
    const size = { M: 2, L: 2, H: 1, V: 1, Q: 4, C: 6 }[op]
    for (let i = 0; i < n.length; i += size) {
      const a = n.slice(i, i + size)
      if (op === 'H') [x] = a
      else if (op === 'V') [y] = a
      else [x, y] = a.slice(-2)
      if (op === 'M' && !i) path.moveTo(x, y)
      else if (op === 'Q') path.quadraticCurveTo(...a)
      else if (op === 'C') path.bezierCurveTo(...a)
      else path.lineTo(x, y)
    }
  }
  return path.toShapes()
}
const inside = (p, ring) => ring.reduce((odd, a, i) => {
  const b = ring[(i + 1) % ring.length]
  return (a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x ? !odd : odd
}, false)

function createName() {
  const NAME = 'OKUYAMA', GAP = 0.75, K = (40 - GAP * 6) / [...NAME].reduce((sum, c) => sum + letters[c].w, 0)
  const parts = []
  let pen = -20
  for (const c of NAME) {
    const w = letters[c].w * K, middle = pen + w / 2
    pen += w + GAP
    const shapes = glyph(letters[c].d)
    const g = new ExtrudeGeometry(shapes, { depth: 1.5 / K, bevelSize: 0.22 / K, bevelThickness: 0.3 / K, bevelSegments: 4, curveSegments: 7 })
    // Seen by someone swimming toward +z, the word runs toward -x.
    const x = -middle, z = NAME_Z - (x / 20) ** 2 * 3.5
    // Rests on the highest sand under the letter, so no slope swallows it.
    const top = Math.max(...[-0.45, 0, 0.45].map((k) => floor(x + k * w, z)))
    const place = new Matrix4().compose(
      V(x, top - range(0.1, 0.3), z),
      new Quaternion().setFromEuler(new Euler(range(-0.1, -0.02), Math.PI + x * 0.008, range(-0.045, 0.045), 'YXZ')),
      V(K, K, K),
    ).multiply(new Matrix4().makeTranslation(-letters[c].w / 2, 0, 0))
    parts.push(withGrow(g, (_, y) => y * K).applyMatrix4(place))
    for (const s of shapes) {
      const { shape, holes } = s.extractPoints(6)
      for (let gx = 0.4; gx < w; gx += 1.1) {
        for (let gy = 0.4; gy < 9; gy += 1.1) {
          const p = { x: gx / K, y: gy / K }
          if (inside(p, shape) && !holes.some((h) => inside(p, h))) colliders.push({ c: V(p.x, p.y, 0.75 / K).applyMatrix4(place), r: 1, small: true })
        }
      }
    }
  }
  const mesh = new Mesh(mergeGeometries(parts), gouache({
    uniforms: { uTone: tones('foam'), uMoss: tones('moss'), uSand: tones('sand') },
    head: 'uniform vec3 uTone[3], uMoss[3], uSand[3];',
    paint: /* glsl */ `
      ${SIGHT}
      light += (noise(vWorld * vec3(1.4, 3.0, 1.4)) - 0.5) * 0.16;
      col = threeTones(uTone, light + 0.16);
      float grown = vGrow + (noise(vWorld * 0.8) - 0.5) * 3.2;
      vec3 moss = threeTones(uMoss, light);
      // Clean letters above, moss creeping up from the sand. The face stays pale so the word reads.
      float face = step(N.z, -0.6);
      col = mix(moss, col, edge(mix(2.4, 0.5, face), grown));
      col = mix(threeTones(uSand, light), col, edge(-0.7, grown));
      glow = col * mix(0.05, 0.34, face) * smoothstep(-12.0, -28.0, vWorld.y);
    `,
  }))
  mesh.name = 'name'
  return mesh
}

// Things lost in the ruins, one for each project.
const FINDS = {
  cadeado: () => thing([
    part(0, box(0.8, 0.66, 0.34)), part(1, new TorusGeometry(0.27, 0.075, 8, 18, Math.PI).translate(0, 0.33, 0)),
    part(9, new SphereGeometry(0.1, 10, 8).translate(0, 0.05, 0.16)), part(9, new SphereGeometry(0.1, 10, 8).translate(0, 0.05, -0.16)),
  ], toy(['shell', 'foam'], 0.3)),
  bussola: () => thing([
    part(0, new CylinderGeometry(0.52, 0.46, 0.2, 24).rotateX(1.1)), part(1, new CylinderGeometry(0.42, 0.42, 0.22, 24).rotateX(1.1)),
    part(2, new CylinderGeometry(0.01, 0.09, 0.36, 4).translate(0, 0.18, 0).rotateZ(0.6).translate(0, 0, -0.02).rotateX(-0.47).translate(0, 0.06, 0.12)),
    part(9, new SphereGeometry(0.07, 10, 8).translate(0, 0.06, 0.12)),
  ], toy(['shell', 'foam', 'coral'], 0.3)),
  engrenagem: () => thing([
    part(0, new TorusGeometry(0.42, 0.14, 8, 26)), part(9, new SphereGeometry(0.15, 12, 8)),
    ...Array.from({ length: 9 }, (_, i) => part(0, box(0.2, 0.24, 0.2, 0, 0.6, 0).rotateZ((i / 9) * Math.PI * 2))),
    ...[0, 1, 2].map((i) => part(1, box(0.08, 0.8, 0.08).rotateZ((i / 3) * Math.PI))),
  ], toy(['lagoon', 'shell'], 0.3)),
  pergaminho: () => thing([
    part(0, new CylinderGeometry(0.2, 0.2, 1.1, 16).rotateZ(1.2)), part(1, new CylinderGeometry(0.22, 0.22, 0.2, 16).rotateZ(1.2)),
    ...both((s) => part(2, new CylinderGeometry(0.09, 0.09, 0.14, 10).translate(0, s * 0.62, 0).rotateZ(1.2))), part(9, new SphereGeometry(0.1, 10, 8).translate(0.02, 0.05, 0.2)),
  ], toy(['foam', 'coral', 'shell'], 0.3)),
  vitral: () => thing([
    part(9, new SphereGeometry(0.3, 6, 4).scale(1, 1.5, 1)), ...[0, 1, 2].map((i) => part(0, new TorusGeometry(0.5, 0.05, 6, 24).rotateY((i / 3) * Math.PI))),
  ], toy(['shell'], 0.3)),
}

export function createWreck() {
  const group = new Group()
  const hull = createShip()
  group.add(...hull.meshes, createName())
  const places = [], spin = [], chests = []
  const add = (id, kind, pos, r, label, onMap = true) => places.push({ id, kind, pos, r, label, onMap })

  const show = (mesh, pos, id, label, kind = 'project', r = 5, onMap = true) => {
    mesh.position.copy(pos)
    group.add(mesh)
    spin.push({ mesh, y: pos.y, turn: 0.35 })
    add(id, kind, pos, r, label, onMap)
  }
  add('dungeon', 'project', DEN.clone().setY(DEN.y + 1.5), 7.5, say('Abrir Dungeon.exe', 'Open Dungeon.exe'))
  const cabin = ([x, z]) => inShip(x, 2.5, z)
  show(heart(), cabin(CABINS[0]), 'imacardios', say('Abrir IMACARDIOS', 'Open IMACARDIOS'))
  show(planet(), cabin(CABINS[1]), 'aether', say('Abrir AETHER', 'Open AETHER'))
  show(home(), cabin(CABINS[2]), 'apartamento', say('Abrir Apartamento 3D', 'Open 3D Apartment'))

  const lost = (x, z) => { const p = inShip(x, 0, z); return onFloor(p.x, p.z, 1.3) }
  const spots = { cadeado: inShip(...ship.finds[0]), bussola: inShip(...ship.finds[1]), engrenagem: lost(-12, -2.5), vitral: lost(12, 0), pergaminho: onFloor(SHIP.x + 21, SHIP.z, 1.3) }
  for (const [id, pos] of Object.entries(spots)) show(FINDS[id](), pos, id, say('Ver tesouro', 'See the treasure'), 'find', 2.8, false)

  const machine = relic()
  caveRing(21, 2.6, 0, machine.mesh.position).y = cave.mouth.y - 0.55
  machine.mesh.rotation.y = Math.atan2(-cave.dx, -cave.dz) + 0.35
  group.add(machine.mesh)
  colliders.push({ c: machine.mesh.position.clone(), r: 1.4, small: true })
  add('predictiq', 'project', machine.mesh.position, 5.5, say('Abrir PredictIQ', 'Open PredictIQ'))

  const notes = [['agora', pathX(15 * WIDE) - 3.6, 15 * WIDE], ['antes', pathX(41 * WIDE) + 3.6, 41 * WIDE], ['fora', pathX(76 * WIDE) + 4, 76 * WIDE], ['busca', -7 * WIDE, 136 * WIDE], ['habilidades', -39 * WIDE, 60 * WIDE]]
  for (const [id, x, z] of notes) {
    const mesh = bottle()
    mesh.position.copy(onFloor(x, z, 1.5))
    mesh.rotation.z = 0.5
    mesh.scale.setScalar(1.15)
    group.add(mesh)
    spin.push({ mesh, y: mesh.position.y, turn: 0.2 })
    add(id, id === 'habilidades' ? 'skills' : 'about', mesh.position.clone(), 3.6, say('Ler mensagem na garrafa', 'Read the message in the bottle'))
  }

  const put = (id, kind, x, z, size, label, onMap) => {
    const box = chest(size)
    box.mesh.position.copy(onFloor(x, z, -0.08))
    box.mesh.rotation.y = x * 0.03
    group.add(box.mesh)
    chests.push({ ...box, id })
    colliders.push({ c: onFloor(x, z, 0.5 * size), r: 0.75 * size, small: true })
    add(id, kind, onFloor(x, z, 1), 3.4 + size * 0.9, label, onMap)
  }
  put('email', 'contact', 11, NAME_Z - 13, 1.5, say('Abrir baú do e-mail', 'Open the email chest'))
  put('github', 'contact', 0, NAME_Z - 11, 1.5, say('Abrir baú do GitHub', 'Open the GitHub chest'))
  put('linkedin', 'contact', -11, NAME_Z - 13, 1.5, say('Abrir baú do LinkedIn', 'Open the LinkedIn chest'))
  put('secret', 'secret', 3, NAME_Z + 7, 2.1, say('Abrir baú secreto', 'Open the secret chest'), false)

  const keys = [onFloor(...arches[2], 2.2), hull.bowKey, hull.nest].map((pos) => {
    const mesh = key()
    mesh.userData.noShade = true
    mesh.position.copy(pos)
    group.add(mesh)
    spin.push({ mesh, y: pos.y, turn: 1.4 })
    return { mesh, pos, found: false }
  })

  return {
    group, places, keys,
    missing: () => keys.filter((k) => !k.found).length,
    near: (p) => places.reduce((best, a) => {
      const d = a.pos.distanceTo(p) / a.r
      return d < 1 && (!best || d < best.d) ? { place: a, d } : best
    }, null)?.place ?? null,
    update(dt, swim, onKey) {
      const t = shared.uTime.value
      spin.forEach((s, i) => {
        s.mesh.rotation.y += s.turn * dt
        s.mesh.position.y = s.y + Math.sin(t * 1.1 + i * 1.7) * 0.12
      })
      const beat = 1 + 0.07 * Math.max(0, Math.sin(t * 5)) ** 6
      spin[0].mesh.scale.setScalar(beat)
      machine.needle.rotation.z = -0.9 + Math.sin(t * 0.9) * 0.5 + Math.sin(t * 7) * 0.05
      const locked = keys.some((k) => !k.found)
      for (const c of chests) {
        const wanted = c.mesh.position.distanceTo(swim.pos) < 7.5 && !(c.id === 'secret' && locked) ? 1 : 0
        c.open += (wanted - c.open) * ease(3, dt)
        c.lid.rotation.x = c.open * 1.75
      }
      for (const k of keys) {
        if (k.found || k.pos.distanceTo(swim.pos) > 1.9) continue
        k.found = true
        k.mesh.visible = false
        onKey(k.pos)
      }
    },
  }
}
