// The turtle, the ray and the whale, and everyone together.
import { Group, MathUtils, Mesh, Vector3, Vector4 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { EYES, OUTLINE, SCUTES } from './anatomy.js'
import { carved, vec3 } from './carved.js'
import { gouache, night, PART, PART_IN, shared, tones } from './gouache.js'
import { createJellies } from './jellies.js'
import { t } from './lang.js'
import { createOctopus } from './octopus.js'
import { crabs, createCurious, createResidents, createSchool, createShoal, MOST, shrimps } from './schools.js'
import { clearing, ground } from './passage.js'
import { coarse } from './sculpt.js'
import { both, build, part, sweep, V } from './shapes.js'
import { angleDiff, ease } from './swim.js'
import { DEN, floor, pathX, SURFACE, tour, WIDE } from './world.js'

const { clamp, lerp, smoothstep } = MathUtils
const pairs = (name, list) => `const vec2 ${name}[${list.length}] = vec2[${list.length}](${list.map((v) => `vec2(${v.map((n) => n.toFixed(4))})`)});`

// What the turtle tells once its tour is over, whenever they meet again.
const TALES = [
  t('Cada risco no meu casco é uma volta neste recife.', 'Each scratch on my shell is a lap around this reef.'),
  t('O maior ganhei numa tempestade, perto do navio.', 'I got the biggest one in a storm, near the ship.'),
  t('O mais novo é de hoje, o dia em que conheci Aka.', 'The newest is from today, the day I met Aka.'),
  t('O navio guarda tesouros pequenos. Olhe no convés e na areia em volta.', 'The ship keeps small treasures. Look on the deck and in the sand around it.'),
  t('De noite este recife acende sozinho. Volte para ver.', 'At night this reef lights itself up. Come back to see it.'),
  t('A leste do navio mora uma ostra maior do que eu.', 'East of the ship lives an oyster bigger than me.'),
  t('Estes cinco nasceram na areia. Um deles sempre pede carona.', 'These five hatched in the sand. One of them always asks for a ride.'),
]

// A turtle, old or young. The young one has a large head on a short neck, wide flippers, and neither scars nor algae yet.
function turtleOf(young) {
  const uBeat = { value: 0 }
  const mesh = carved('turtle', {
    uniforms: { uBeat, uYoung: { value: young } },
    fixed: { uShell: tones('shell'), uSkin: tones('skin'), uBone: tones('sand'), uMoss: tones('moss') },
    vertexHead: 'uniform float uBeat, uYoung;',
    move: /* glsl */ `
      if (uYoung > 0.0) {
        float ahead = smoothstep(1.35, 1.95, p.z);
        p = mix(p, vec3(0.0, 0.34, 1.86) + (p - vec3(0.0, 0.24, 2.2)) * 1.55, ahead);
        p.xz *= 1.0 + 0.22 * aGrow;
        if (aPart == 6.0) p = vec3(0.0);
      }
      if (aPart == 6.0) p += aGrow * vec3(sin(uTime * 1.7 + p.x * 9.0) * 0.07, 0.0, sin(uTime * 1.3 + p.x * 5.0) * 0.05);
      else if (aGrow > 0.0) {
        if (p.z > -0.85) {
          float reach = aGrow * 1.85;
          p.y += reach * sin(uBeat - reach * 0.7) * 0.55;
          p.z += reach * cos(uBeat) * 0.28;
        } else p.y += aGrow * 0.75 * sin(uBeat + 1.2) * 0.3;
      }
    `,
    head: /* glsl */ `
      uniform float uYoung;
      ${pairs('OUTLINE', OUTLINE)} ${pairs('SCUTES', SCUTES)}
      float rimAt(float a) {
        for (int i = 0; i < 8; i++) if (a <= OUTLINE[i + 1].x) {
          float t = (a - OUTLINE[i].x) / (OUTLINE[i + 1].x - OUTLINE[i].x);
          return mix(OUTLINE[i].y, OUTLINE[i + 1].y, mix(t * t * (3.0 - 2.0 * t), t, 0.6));
        }
        return 1.8;
      }
      float stroke(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)); }
      // Uneven plates: how far from the seam between them (x) and a number of its own for each (y).
      vec2 plates(vec3 q) {
        vec3 base = floor(q - 0.5);
        float first = 9.0, second = 9.0, id = 0.0;
        for (int i = 0; i < 8; i++) {
          vec3 cell = base + vec3(i & 1, (i >> 1) & 1, i >> 2);
          float h = hash(cell);
          vec3 d = cell + 0.5 + (vec3(h, fract(h * 17.0), fract(h * 43.0)) - 0.5) * 0.7 - q;
          float far = dot(d, d);
          if (far < first) { second = first; first = far; id = h; } else second = min(second, far);
        }
        return vec2(sqrt(second) - sqrt(first), id);
      }`,
    paint: /* glsl */ `
      vec3 eye = normalize(cameraPosition - vWorld);
      float near = smoothstep(26.0, 10.0, distance(cameraPosition, vWorld)), sunk = 1.0 - vShade;
      light += (noise(vObj * vec3(3.0, 9.0, 3.0)) - 0.5) * 0.10 + web * 0.18 - sunk * 0.35;
      if (vPart == 0.0 && vObj.y > -0.05) {
        vec2 q = vObj.xz, m = vec2(abs(q.x), q.y);
        // The scute this point belongs to, and how far away the groove around it is.
        int own = 0;
        float least = 99.0, groove = 9.0;
        for (int i = 0; i < 9; i++) { vec2 d = m - SCUTES[i]; float far = dot(d, d); if (far < least) { least = far; own = i; } }
        vec2 slope = vec2(0.0);
        for (int i = 0; i < 9; i++) if (i != own) {
          vec2 d = SCUTES[i] - SCUTES[own], to = m - SCUTES[i];
          float far = (dot(to, to) - least) / (2.0 * length(d));
          if (far < groove) { groove = far; slope = d / length(d); }
        }
        float r = length(q), turn = atan(m.x, m.y), rim = r / rimAt(turn), side = (rim - 0.85) * 1.4;
        vec2 out2 = q / r;
        if (q.x < 0.0) slope.x = -slope.x;
        float ring = step(0.0, side);
        vec2 mid = vec2(SCUTES[own].x * (q.x < 0.0 ? -1.0 : 1.0), SCUTES[own].y);
        float id = float(own) + (q.x < 0.0 ? 9.0 : 0.0);
        // The scutes along the rim are a ring of their own.
        float beat = turn * 3.82, cut = min(fract(beat), 1.0 - fract(beat)) / 3.82 * r;
        if (ring > 0.5) { id = floor(beat) + (q.x < 0.0 ? 40.0 : 20.0); groove = min(side, cut); slope = -out2; mid = out2 * r * 0.4; }
        else if (-side < groove) { groove = -side; slope = out2; }
        // Its raised edge catches the light on the side of the sun.
        float bevel = 1.0 - smoothstep(0.0, 0.11, groove);
        light = light * 0.9 - 0.10 + bevel * dot(slope, uSun.xz) * 0.9;
        // Rays of amber and of dark horn that run out from its oldest corner, and growth rings.
        vec2 from = q - mid - vec2(0.0, ring > 0.5 ? 0.0 : -0.12);
        float wild = noise(vec3(q * 5.0, id)), ray = noise(vec3(atan(from.x, from.y) * 3.8 + id * 7.0 + wild * 1.6, id * 3.0, length(from) * 2.4));
        col = threeTones(uShell, light) * (0.86 + 0.24 * hash(vec3(id, 3.0, 1.0)));
        col = mix(col, vec3(0.98, 0.62, 0.24) * (0.35 + 0.75 * light), edge(0.60, ray) * 0.75);
        col = mix(col, uShell[0] * 0.62, edge(0.62, 1.0 - ray) * 0.62);
        col *= 1.0 - near * 0.16 * (1.0 - edge(0.14, abs(fract(groove * 11.0 + wild * 0.35) - 0.5))) * smoothstep(0.03, 0.08, groove);
        float seam = 1.0 - edge(0.017, groove);
        col = mix(col, uShell[0] * 0.42, seam);
        glow = alive(uPlankton * 0.55, vWorld) * seam;
        // Marks of its journeys.
        float mark = min(min(stroke(q, vec2(0.25, 0.55), vec2(0.72, 0.15)), stroke(q, vec2(0.4, 0.7), vec2(0.85, 0.32))),
          min(stroke(q, vec2(-0.5, -0.5), vec2(-0.2, -0.85)), abs(length(q - vec2(-0.45, 0.45)) - 0.15)));
        mark += (noise(vObj * 14.0) - 0.5) * 0.03 + uYoung;
        col = mix(uSkin[2], col, edge(0.022, mark));
        // Algae settle on the high middle and toward the back.
        float moss = edge(0.66, noise(vObj * 3.1 + 4.0) * 0.62 + noise(vObj * 11.0) * 0.26 + smoothstep(0.2, -1.6, q.y) * 0.2);
        col = mix(col, threeTones(uMoss, light), moss * 0.85 * (1.0 - uYoung));
        // A new shell is bright, with a pale hem.
        col = mix(col, mix(col * 1.25, threeTones(uBone, light + 0.1), edge(0.93, rim + (wild - 0.5) * 0.08)), uYoung);
      } else if (vPart == 0.0) {
        // Pale plates two by two.
        vec2 q = vObj.xz;
        float line = min(abs(q.x), abs(fract(q.y * 1.9 + 0.3) - 0.5) / 1.9);
        col = threeTones(uBone, light * 0.9 + 0.12);
        col = mix(uBone[0] * 0.8, col, edge(0.012, line));
      } else if (vPart == 3.0) {
        col = threeTones(uBone, light + 0.05) * vec3(0.93, 0.88, 0.76);
        col *= 1.0 - 0.25 * edge(0.55, noise(vObj * vec3(26.0, 6.0, 26.0)));
      } else if (vPart == 4.0) {
        float side = sign(vObj.x);
        vec2 e = gaze(${vec3(EYES.turtle)} * vec3(side, 1.0, 1.0), vec3(side, 0.02, 0.34));
        float r = length(e);
        vec3 iris = mix(vec3(0.62, 0.40, 0.12), vec3(0.16, 0.08, 0.05), edge(0.45, noise(vec3(e * 16.0, 1.0)) * 0.6 + r * 0.45));
        col = mix(vec3(0.012, 0.008, 0.02), iris, edge(0.42, r));
        col = mix(col, vec3(0.05, 0.03, 0.04), edge(0.74, r));
        col *= 0.55 + 0.45 * vShade;
        vec3 h = normalize(uSun + eye);
        col = mix(col, vec3(1.0), edge(0.93, dot(N, h)));
        col += uWater[2] * 0.25 * pow(1.0 - abs(dot(N, eye)), 3.0);
        col = mix(col, uSkin[1] * (0.4 + 0.6 * light), blink(N.y));
      } else if (vPart == 5.0) {
        col = threeTones(uBone, light + 0.12);
        // A dark mouth.
        col = mix(col, uBone[0] * 0.3, edge(0.72, vMore));
      } else if (vPart == 6.0) col = threeTones(uMoss, 0.45 + 0.5 * vGrow);
      else {
        // Dark plates with pale seams: large on the head and along the front of the flippers, small on the neck and behind.
        float wild = noise(vObj * 7.0) - 0.5, lead = vObj.z > -0.85 ? step(0.16 + wild * 0.5, vGrow) * step(mix(1.05, -0.3, smoothstep(0.35, 1.0, vGrow)) + wild * 0.3, vObj.z) : 0.0;
        float big = max(step(1.92 + wild * 0.2, vObj.z), lead);
        vec2 cell = big > 0.5 ? plates(vObj * vec3(5.6, 5.6, 5.0)) : plates(vObj * 10.0 + 3.0);
        float under = edge(0.12, -N.y + 0.15 + (noise(vObj * 6.0) - 0.5) * 0.25);
        vec3 plate = threeTones(uSkin, light * 0.76 - 0.03) * (0.78 + 0.3 * cell.y), seam = mix(uSkin[2], uBone[2], 0.55) * (0.5 + 0.55 * light);
        float gap = edge(big > 0.5 ? 0.10 : 0.12, cell.x);
        col = mix(seam, plate, gap * (1.0 - under * 0.9));
        // Each plate has a lit upper edge.
        col *= 1.0 + near * 0.16 * (1.0 - smoothstep(0.1, 0.3, cell.x)) * gap;
        glow = alive(uPlankton * 0.22, vWorld) * (1.0 - gap) * (1.0 - under);
      }
      // Folds keep a cold shadow, and the light from above fades below.
      if (vPart != 4.0) col *= mix(vec3(0.42, 0.46, 0.66), vec3(1.0), smoothstep(0.0, 0.75, vShade)) * mix(0.86, 1.0, vMore);
    `,
  })
  mesh.rotation.order = 'YXZ'
  return { mesh, uBeat }
}

// Her five young ones swim behind her in a line, except the one who rides on her shell; they take turns. When she waits they gather around
// her, look at whoever comes, and dart away from whoever comes too close.
const LINE = [[0, 0.95, -0.35], [-1.5, 0.1, -3.5], [1.3, 0.5, -4.5], [-0.6, 0.9, -5.7], [1.5, 0, -6.8]], RING = [[0, 0.95, -0.35], [-3.3, 0.9, 0.9], [3.2, 1.5, 0.5], [-3.6, 0.3, -1.6], [3.7, 0.2, -1.4]]
function createBrood(mother) {
  const young = LINE.map((_, i) => ({ ...turtleOf(1), i, size: 0.24 + 0.012 * ((i * 3) % 5), vel: V(), yaw: 0, pitch: 0, roll: 0 }))
  const to = V(), off = V(), slot = V()
  let turn = 0, clock = 0, placed = false
  for (const { mesh, size } of young) mesh.scale.setScalar(size)
  return {
    meshes: young.map((y) => y.mesh),
    update(dt, swim, speed) {
      const time = shared.uTime.value, wait = 1 - smoothstep(Math.abs(speed), 0.4, 1.8)
      if ((clock += dt) > 16) { clock = 0; turn++ }
      mother.updateMatrixWorld()
      for (const y of young) {
        const { mesh, vel, i } = y, { position: pos } = mesh, k = (i + turn) % LINE.length, rides = k === 0
        // Where it belongs, a little off, for nobody keeps a perfect line.
        slot.set(...LINE[k]).lerp(off.set(...RING[k]), wait)
        if (!rides) slot.add(off.set(Math.sin(time * 0.7 + i * 2.1), Math.sin(time * 0.9 + i * 1.3) * 0.7, Math.sin(time * 0.5 + i * 3.7)).multiplyScalar(0.55))
        to.copy(slot).applyMatrix4(mother.matrixWorld)
        if (!placed) pos.copy(to)
        const far = to.sub(pos).length(), pull = rides && far < 1.2 ? 9 : 2.4
        off.copy(pos)
        pos.addScaledVector(to, Math.min(1 - Math.exp(-pull * dt), (11 * dt) / (far + 0.001)))
        const near = slot.copy(pos).sub(swim.pos).length()
        if (near < 2.4) pos.addScaledVector(slot, ((2.4 - near) / (near + 0.01)) * (1 - Math.exp(-5 * dt)))
        pos.y = Math.max(pos.y, floor(pos.x, pos.z) + 0.9)
        if (dt > 0) vel.lerp(off.subVectors(pos, off).divideScalar(dt), ease(6, dt))
        // It looks where it swims, or at the visitor while it has nowhere to go. The one on her shell lies as she does.
        const pace = vel.length(), still = 1 - smoothstep(pace, 0.35, 1.1), stuck = rides && far < 1.2
        slot.subVectors(swim.pos, pos).normalize().multiplyScalar(still * 1.2).add(vel)
        const turned = stuck ? angleDiff(mother.rotation.y, y.yaw) : angleDiff(Math.atan2(slot.x, slot.z), y.yaw)
        y.yaw += turned * ease(4, dt)
        y.pitch = lerp(y.pitch, stuck ? -mother.rotation.x : Math.asin(clamp(slot.y / (slot.length() + 0.4), -0.7, 0.7)), ease(4, dt))
        y.roll = lerp(y.roll, stuck ? mother.rotation.z : clamp(-turned * 0.9, -0.7, 0.7), ease(4, dt))
        mesh.rotation.set(-y.pitch, y.yaw, y.roll)
        y.uBeat.value += dt * (stuck ? 0.8 : 4 + Math.min(pace, 9) * 0.9)
      }
      placed = true
    },
  }
}

// Turtle: swims ahead along the route, waits for the visitor and says a line at each stop. Then it travels on its own.
function createTurtle(say) {
  const { mesh, uBeat } = turtleOf(0), brood = createBrood(mesh)
  let along = 8, speed = 0, yaw = 0, pitch = 0, next = 0, way = -1, tale = 0, quiet = 12
  const ahead = V(), to = V()
  tour.curve.getPointAt(along / tour.length, mesh.position)
  return {
    mesh, young: brood.meshes,
    done: () => next === tour.says.length,
    update(dt, swim) {
      const { along: at, off } = tour.nearest(swim.pos, along)
      // Stay about ten units ahead. Far from the route, wait where it is.
      const goal = off > 24 ? along : clamp(at + 10.5, 6, tour.length - 1)
      const gap = goal - along, free = next === tour.says.length
      if (along < 8) way = 1
      if (along > tour.length - 4) way = -1
      const met = to.copy(swim.pos).distanceTo(mesh.position) < 9
      // On its own it cruises from end to end, and slows down for company.
      speed = lerp(speed, free ? way * (met ? 1.3 : 2.6 - night()) : clamp(gap * 1.2, -9, 9.5), ease(2, dt))
      quiet -= dt * free
      if (free && met && quiet < 0) { say(TALES[tale++ % TALES.length]); quiet = 16 }
      along = clamp(along + speed * dt, 0, tour.length)
      tour.curve.getPointAt(along / tour.length, mesh.position)
      mesh.position.y += Math.sin(shared.uTime.value * 0.8) * 0.16
      if (Math.abs(speed) > 1) tour.curve.getTangentAt(along / tour.length, ahead).multiplyScalar(Math.sign(speed))
      else ahead.copy(swim.pos).sub(mesh.position).normalize()
      const turn = angleDiff(Math.atan2(ahead.x, ahead.z), yaw)
      yaw += turn * ease(1.8, dt)
      pitch = lerp(pitch, Math.asin(clamp(ahead.y, -0.6, 0.6)), ease(2, dt))
      mesh.rotation.set(-pitch, yaw, clamp(-turn * 0.4, -0.4, 0.4))
      uBeat.value += dt * (1.5 + Math.abs(speed) * 0.42)
      brood.update(dt, swim, speed)
      const line = tour.says[next]
      if (line && along >= line.along - 2 && to.copy(swim.pos).distanceTo(mesh.position) < 17) {
        say(line.text)
        next++
      }
    },
  }
}

// Ray: glides over the visitor from time to time; its shadow is drawn by the shared shader.
function createRay() {
  const SPAN = 4.2, NU = 44, NV = 16
  const pos = [], index = []
  for (let i = 0; i <= NU; i++) {
    const k = (i / NU) * 2 - 1, a = Math.abs(k)
    const front = 1.7 - 2.1 * a ** 1.5, back = -1.5 + 0.85 * a ** 0.8 - 0.25 * a * a
    const thick = 0.44 * (1 - a) ** 0.8 + 0.015
    for (let j = 0; j < NV; j++) {
      const b = (j / NV) * Math.PI * 2
      pos.push(k * SPAN, Math.sin(b) * thick * (0.75 + 0.25 * Math.cos(b)), lerp(back, front, Math.cos(b) * 0.5 + 0.5))
      if (i < NU) {
        const p = i * NV + j, w = i * NV + ((j + 1) % NV)
        index.push(p, p + NV, w, w, p + NV, w + NV)
      }
    }
  }
  const geometry = mergeGeometries([
    part(0, build(pos, new Float32Array(pos.length / 3), index)),
    part(1, sweep([V(0, 0.05, -1.3), V(0, 0.05, -2.8), V(0, 0, -4.4), V(0, 0, -6)], (t) => lerp(0.1, 0.012, t), 6)),
    ...both((s) => part(1, sweep([V(s * 0.6, 0, 1.35), V(s * 0.66, -0.05, 1.9), V(s * 0.48, -0.16, 2.35)], (t) => lerp(0.17, 0.05, t), 7))),
  ])
  const uBeat = { value: 0 }
  const mesh = new Mesh(geometry, gouache({
    uniforms: { uBeat, uTop: tones('whale'), uBelly: tones('foam') },
    vertexHead: `${PART.vertexHead} uniform float uBeat;`,
    move: /* glsl */ `
      vRaw = aPart;
      if (aPart == 0.0) {
        float a = abs(p.x) / 4.2, s = sin(uBeat - a * 1.5);
        p.y += s * a * a * 1.75;
        p.x *= 1.0 - 0.10 * abs(s) * a;
        n = normalize(vec3(n.x - sign(p.x) * 0.83 * a * s * n.y, n.y, n.z));
      } else p.y += sin(uBeat + p.z * 0.6) * 0.05 * min(0.0, p.z + 1.3);
    `,
    head: PART_IN + 'uniform vec3 uTop[3], uBelly[3];',
    paint: /* glsl */ `
      light += (noise(vObj * vec3(1.5, 4.0, 2.5)) - 0.5) * 0.16 + web * 0.15;
      vec2 q = vec2(abs(vObj.x), vObj.z);
      vec3 top = threeTones(uTop, light);
      // Pale shoulder marks above, gill slits below.
      float mark = length((q - vec2(1.25, 0.35)) * vec2(0.8, 1.7)) + (noise(vObj * 3.0) - 0.5) * 0.3;
      top = mix(threeTones(uBelly, light), top, edge(0.62, mark));
      vec3 under = threeTones(uBelly, light + 0.22);
      float slit = max(abs(fract(q.y * 4.2) - 0.5) * 0.5 - 0.06, max(abs(q.x - 0.72 + q.y * 0.12) - 0.24, abs(q.y - 0.2) - 0.6));
      under = mix(uTop[1], under, edge(0.0, slit));
      under = mix(under, top, edge(3.1, q.x + 0.4 * noise(vObj * 2.0)));
      col = vPart == 1.0 ? threeTones(uTop, light) : mix(under, top, edge(0.0, vObj.y));
      glow = alive(vec3(0.35, 0.75, 1.0), vWorld) * (1.0 - edge(0.2, length(fract(q * 2.2) - 0.5))) * step(0.6, hash(vec3(floor(q * 2.2), 2.0))) * 0.7;
    `,
  }))
  mesh.rotation.order = 'YXZ'
  mesh.frustumCulled = false
  mesh.name = 'ray'
  mesh.visible = false
  const SPEED = 6.5, HALF = 62
  let wait = 14, travelled = 0, way = null
  const from = V(), dir = V()
  return {
    mesh,
    pass() { wait = 0 },
    // It stays away for these seconds, then it comes and heads this way.
    expect(seconds, yaw) {
      wait = seconds
      way = yaw
      mesh.visible = false
      shared.uRay.value.set(0, 999, 0, 0)
    },
    update(dt, swim) {
      if (!mesh.visible) {
        if ((wait -= dt) > 0) return
        const a = way ?? (Math.random() < 0.5 ? 0 : Math.PI) + (Math.random() - 0.5) * 1.1
        way = null
        dir.set(Math.sin(a), 0, Math.cos(a))
        from.copy(swim.pos).addScaledVector(dir, -HALF)
        from.y = Math.min(swim.pos.y + 6.5, SURFACE - 3)
        mesh.position.copy(from)
        mesh.rotation.y = a
        mesh.visible = true
        travelled = 0
      }
      travelled += SPEED * dt
      uBeat.value += dt * 1.5
      mesh.position.x = from.x + dir.x * travelled
      mesh.position.z = from.z + dir.z * travelled
      // Rise over whatever is ahead.
      let top = -Infinity
      for (let k = 0; k <= 12; k += 4) top = Math.max(top, floor(mesh.position.x + dir.x * k, mesh.position.z + dir.z * k))
      const y = Math.min(Math.max(from.y, top + 4), SURFACE - 2)
      const climb = (y - mesh.position.y) * ease(0.7, dt)
      mesh.position.y += climb
      mesh.rotation.x = dt ? clamp(-climb / dt / SPEED, -0.4, 0.4) : 0
      mesh.rotation.z = Math.sin(shared.uTime.value * 0.4) * 0.12
      shared.uRay.value.set(mesh.position.x, mesh.position.y, mesh.position.z, mesh.rotation.y)
      shared.uRayTurn.value.set(Math.cos(mesh.rotation.y), Math.sin(mesh.rotation.y))
      if (travelled > HALF * 2) {
        mesh.visible = false
        wait = 35 + Math.random() * 25
        shared.uRay.value.set(0, 999, 0, 0)
      }
    },
  }
}

// Whale: a humpback that crosses ahead of the visitor once in a while.
// uPose: how hard she beats, how far her back bends upward, how high she holds her fins, and how far they wave.
function whaleOf(young) {
  const uBeat = { value: 0 }, uPose = { value: new Vector4(1, 0, 0, 1) }
  const mesh = carved('whale', {
    uniforms: { uBeat, uPose, uYoung: { value: young } },
    fixed: { uTop: tones('whale'), uBelly: tones('foam'), uBone: tones('sand') },
    vertexHead: 'uniform float uBeat, uYoung; uniform vec4 uPose;',
    head: 'uniform float uYoung;',
    move: /* glsl */ `
      // A calf is all head, and nothing has settled on it yet.
      if (uYoung > 0.0) {
        if (aPart == 5.0) p = vec3(0.0, 0.0, 2.0);
        p.xy *= 1.0 + 0.16 * smoothstep(-6.0, 5.0, p.z) * (1.0 - aGrow);
        p.z *= p.z < 0.0 ? 0.86 : 0.96;
      }
      float s = max(0.0, 5.0 - p.z);
      p.y += sin(uBeat - s * 0.13) * s * s * 0.0068 * uPose.x + uPose.y * p.z * p.z * 0.01 + aGrow * aGrow * (sin(uBeat * 0.5) * 1.5 * uPose.w + uPose.z);
      p.z += aGrow * aGrow * cos(uBeat * 0.5) * 0.7;
    `,
    paint: /* glsl */ `
      vec3 eye = normalize(cameraPosition - vWorld);
      float near = smoothstep(44.0, 14.0, distance(cameraPosition, vWorld)), side = sign(vObj.x), wild = noise(vObj * 0.9) - 0.5, fine = noise(vObj * 3.1) - 0.5;
      light += (noise(vObj * vec3(0.7, 1.4, 0.5)) - 0.5) * 0.16 + web * 0.14 - (1.0 - vShade) * 0.3;
      vec3 dark = threeTones(uTop, light * 0.94), pale = threeTones(uBelly, light * 0.8 + 0.2) * vec3(0.94, 0.98, 1.0);
      dark = mix(dark, mix(dark, uTop[2] * (0.55 + 0.5 * light), 0.5), uYoung);
      // How white the skin is here: the throat, the underside of the fins, and splashes where both meet.
      float white = 0.0;
      if (vPart == 1.0) white = 1.0 - edge(-1.15, vObj.y + wild * 1.5 + fine * 0.35);
      else if (vPart == 2.0) white = (1.0 - step(0.0, N.y)) * edge(0.05, 0.42 + wild * 0.9 + fine * 0.4 - smoothstep(-15.2, -16.4, vObj.z) * 0.5);
      else if (vPart == 3.0) white = edge(0.0, wild * 1.4 + fine * 0.6 - N.y * 0.55 + smoothstep(0.3, 1.0, vGrow) * 0.1);
      else if (vPart == 0.0) white = 1.0 - edge(-1.7, vObj.y + wild * 1.6 + fine * 0.4 + max(0.0, -vObj.z - 1.0) * 0.12);
      col = mix(dark, pale, white);
      if (vPart == 1.0) {
        // Pleats: rosy skin down in the folds.
        float fold = 1.0 - edge(0.42, vMore + fine * 0.2);
        col = mix(col, mix(uTop[0] * 0.55, vec3(0.44, 0.25, 0.32) * (0.5 + 0.6 * light), white), fold * 0.9);
        glow = alive(uPlankton * 0.3, vWorld) * fold * white;
      }
      if (vPart < 4.0) {
        // Old scratches along the body and rings left by barnacles.
        near *= 1.0 - uYoung;
        float line = abs(noise(vec3(vObj.y * 1.7 + vObj.x, vObj.z * 0.22, 4.0)) - 0.5);
        col = mix(col, mix(uTop[2], uBelly[1], 0.5) * (0.4 + 0.6 * light), (1.0 - edge(0.007, line)) * step(0.55, noise(vObj * 0.5 + 9.0)) * 0.55 * near);
        vec3 g = vObj * 1.15, id = floor(g);
        float ring = abs(length(fract(g) - 0.5) - 0.12 - 0.12 * hash(id + 4.0));
        col = mix(col, mix(uTop[2], uBelly[0], 0.5) * (0.45 + 0.6 * light), (1.0 - edge(0.035, ring)) * step(0.80, hash(id)) * 0.6 * near);
        // Two dark slits to breathe through.
        vec2 hole = vec2(abs(vObj.x) - 0.13 - (5.7 - vObj.z) * 0.12, vObj.z - 5.55);
        col = mix(uTop[0] * 0.25, col, max(edge(1.0, length(hole / vec2(0.05, 0.3))), step(vObj.y, 1.0)));
      }
      if (vPart == 0.0) {
        // A sky of its own on the back.
        vec3 g = vObj * 1.6;
        glow = alive(uPlankton, vWorld) * (1.0 - edge(0.17, length(fract(g) - 0.5))) * step(0.62, hash(floor(g))) * edge(-0.35, vObj.y) * 0.8;
      } else if (vPart == 4.0) {
        vec2 e = gaze(${vec3(EYES.whale)} * vec3(side, 1.0, 1.0), vec3(side, -0.05, 0.3));
        float r = length(e);
        col = mix(vec3(0.012, 0.008, 0.02), mix(vec3(0.46, 0.27, 0.12), vec3(0.14, 0.07, 0.05), edge(0.5, r + (noise(vObj * 40.0) - 0.5) * 0.3)), edge(0.34, r));
        col = mix(col, vec3(0.05, 0.05, 0.08), edge(0.68, r)) * (0.6 + 0.4 * vShade);
        col = mix(col, vec3(1.0), edge(0.92, dot(N, normalize(uSun + eye))));
        col = mix(col, uTop[1] * (0.4 + 0.5 * light), blink(N.y));
      } else if (vPart == 5.0) col = mix(threeTones(uBone, light + 0.1), uBone[0] * 0.3, edge(0.72, vMore));
      else if (vPart == 6.0) col = mix(dark * 1.12, uTop[2] * (0.5 + 0.5 * light), edge(0.75, N.y + fine * 0.5));
      col *= mix(vec3(0.44, 0.5, 0.68), vec3(1.0), smoothstep(0.0, 0.7, vShade));
    `,
  })
  mesh.frustumCulled = false
  mesh.visible = false
  return { mesh, uBeat, uPose }
}

// Her calf swims where calves do, beside her and a little higher, over her back and to the other side, and rolls over for the fun of it.
// It swims at most so fast: when she races off it stays behind.
function createCalf(mother) {
  const { mesh, uBeat, uPose } = whaleOf(1), to = V(), was = V(), way = V()
  mesh.name = 'calf'
  mesh.scale.setScalar(0.42)
  mesh.rotation.order = 'YXZ'
  let time = 0, side = 1, yaw = 0, pitch = 0, roll = 0
  const place = () => {
    const a = 0.72 + 0.62 * Math.sin(time * 0.21)
    return to.set(side * Math.cos(a) * 7.6, 0.6 + Math.sin(a) * 6.1, 1.2 + 2.8 * Math.sin(time * 0.33 + 1)).applyMatrix4(mother.matrixWorld)
  }
  return {
    mesh,
    // At her side at once. s: which one, seen from her. early: seconds until it begins to rise over her back.
    join(s, early = 0) {
      side = s
      time = -early
      mother.updateMatrixWorld()
      mesh.position.copy(place())
      yaw = Math.atan2(mother.matrixWorld.elements[8], mother.matrixWorld.elements[10])
      pitch = roll = 0
      mesh.visible = true
    },
    update(dt) {
      if (!mesh.visible) return
      time += dt
      mother.updateMatrixWorld()
      const { position: pos } = mesh, far = place().sub(pos).length()
      was.copy(pos)
      pos.addScaledVector(to, Math.min(1 - Math.exp(-1.6 * dt), (9 * dt) / (far + 0.001)))
      if (dt > 0) way.lerp(was.subVectors(pos, was).divideScalar(dt), ease(3, dt))
      if (far > 70) mesh.visible = false
      const pace = way.length(), turned = angleDiff(Math.atan2(way.x, way.z), yaw)
      yaw += turned * ease(2, dt)
      pitch = lerp(pitch, Math.asin(clamp(way.y / (pace + 0.5), -0.7, 0.7)), ease(2, dt))
      // Once in a while, all the way round.
      const rolls = smoothstep(((time + 17) % 17) - 9, 0, 3.4) * Math.PI * 2
      roll = lerp(roll, clamp(-turned, -0.5, 0.5) + 0.22 * Math.sin(time * 0.5), ease(2, dt))
      mesh.rotation.set(-pitch, yaw, roll + rolls * side)
      uBeat.value += dt * (1.3 + pace * 0.16)
      uPose.value.set(1.15, 0.1 * Math.sin(time * 0.4), 0.6 * Math.sin(time * 0.37), 1.2)
    },
  }
}

function createWhale() {
  const { mesh, uBeat, uPose } = whaleOf(0), calf = createCalf(mesh), from = V(), dir = V()
  let wait = 50 + Math.random() * 40, travelled = 0, toward = null, height = 0, held = false
  return {
    mesh, uBeat, uPose, calf,
    pass() { wait = 0 },
    // Somebody else moves her until she is let go, see ride.js.
    hold() { held = mesh.visible = true },
    free() {
      held = mesh.visible = calf.mesh.visible = false
      toward = null
      wait = 180 + Math.random() * 120
      uPose.value.set(1, 0, 0, 1)
      mesh.rotation.set(0, 0, 0)
    },
    // Whether whoever is here could climb on her back.
    beside(p) {
      if (held || !mesh.visible) return false
      const { x, z } = dir, a = p.x - mesh.position.x, b = p.z - mesh.position.z, along = clamp(a * x + b * z, -12, 9)
      return Math.hypot(a - along * x, p.y - mesh.position.y, b - along * z) < 9
    },
    // The same from nearer, a little over this point, for whoever looks that way. One that is already close just goes on.
    salute(at, yaw) {
      if (mesh.visible && mesh.position.distanceTo(at) < 60) return
      mesh.visible = calf.mesh.visible = false
      wait = 0
      toward = yaw
      height = at.y + 5
    },
    update(dt, swim) {
      calf.update(dt)
      if (held) return
      if (!mesh.visible) {
        if ((wait -= dt) > 0) return
        // Cross in front of where the visitor is heading, far enough to be seen whole.
        const a = toward ?? swim.yaw + (Math.random() - 0.5) * 0.5, ahead = toward === null ? 36 : 25
        dir.set(Math.cos(a), 0, -Math.sin(a))
        from.set(swim.pos.x + Math.sin(a) * ahead, clamp(swim.pos.y + 9, 1, SURFACE - 6), swim.pos.z + Math.cos(a) * ahead)
        if (toward !== null) {
          // From the side where less stands in its way, and over that.
          const [one, other] = [1, -1].map((s) => Math.max(...[-50, -40, -30, -20, -10, 0, 10].map((k) => ground(from.x + dir.x * k * s, from.z + dir.z * k * s) + 2.5)))
          if (other < one) dir.negate()
          from.y = Math.min(SURFACE - 6, height + 4, Math.max(height, Math.min(one, other)))
        } else if (Math.random() < 0.5) dir.negate()
        from.addScaledVector(dir, -75)
        mesh.rotation.y = Math.atan2(dir.x, dir.z)
        mesh.visible = true
        travelled = toward === null ? 0 : 20
        // The calf keeps to the side that whoever watches sees.
        mesh.position.copy(from).addScaledVector(dir, travelled)
        calf.join((swim.pos.x - from.x) * dir.z - (swim.pos.z - from.z) * dir.x > 0 ? 1 : -1)
      }
      travelled += dt * (toward === null ? 4.2 : 5.5)
      uBeat.value += dt * 0.9
      mesh.position.copy(from).addScaledVector(dir, travelled)
      if (travelled > 150) {
        mesh.visible = calf.mesh.visible = false
        toward = null
        // Not long: whoever wants a ride has to meet her.
        wait = 75 + Math.random() * 45
      }
    },
  }
}

// Which way the octopus looks from its rock, and how high that rock is around it, in its own space.
const lair = Math.atan2(pathX(DEN.z) - DEN.x, 0.001)
const hollow = (x, z) => floor(DEN.x + Math.cos(lair) * x + Math.sin(lair) * z, DEN.z - Math.sin(lair) * x + Math.cos(lair) * z) - DEN.y

export function createAnimals(say, touched) {
  const group = new Group()
  const turtle = createTurtle(say), octopus = createOctopus({ den: DEN, face: lair, ground: hollow }), jelly = createJellies(25), ray = createRay(), whale = createWhale()
  const curious = createCurious(7), shoal = createShoal(700)
  const loop = (cx, cz, rx, rz, speed, lift) => (t) => {
    const a = t * speed, x = cx + Math.cos(a) * rx, z = cz + Math.sin(a) * rz
    return [x, floor(x, z) + lift + Math.sin(a * 3) * 1.5, z]
  }
  const schools = [
    createSchool({ count: 150, body: 'jelly', tip: 'lagoon', spread: 3.4, size: 0.85, side: 7, route: loop(2 * WIDE, 34 * WIDE, 15 * WIDE, 20 * WIDE, 0.1, 5.5) }),
    createSchool({ count: 60, body: 'coral', tip: 'foam', spread: 2.3, size: 0.62, side: -5.5, route: loop(-8 * WIDE, 66 * WIDE, 14 * WIDE, 14 * WIDE, -0.115, 4.5) }),
  ]
  group.add(turtle.mesh, ...turtle.young, octopus.mesh, octopus.pearl, ...jelly.meshes, ray.mesh, whale.mesh, whale.calf.mesh, ...createResidents(385), ...crabs(), ...shrimps(), curious.mesh, shoal.mesh, ...schools.map((s) => s.mesh))
  const stage = new Vector3()
  let gathered = false
  const raise = (swim) => stage.copy(swim.pos).setY(Math.min(SURFACE - 5.6, Math.max(swim.pos.y, clearing(swim.pos.x, swim.pos.z))))
  return {
    group, schools, ray, whale, shoal, curious: curious.list, turtle: turtle.mesh, tourDone: turtle.done, jellies: jelly.list,
    // The sculptures weigh more than the rest and arrive after it, see src/sculpt.js.
    arm(sculpt) {
      turtle.mesh.geometry = sculpt.turtle
      const small = coarse(sculpt.turtle, 0.13)
      for (const mesh of turtle.young) mesh.geometry = small
      whale.mesh.geometry = whale.calf.mesh.geometry = sculpt.whale
      octopus.arm(sculpt.octopus)
    },
    // The farewell, in open water over whatever stands around: the schools close a ring there, the sea carries the visitor up into it, until
    // gather() lets everyone go, and the whale crosses ahead of the lens.
    gather(swim, eye, yaw) {
      gathered = !!swim
      if (gathered) whale.salute(raise(swim), yaw)
      for (const s of schools) s.gather(gathered ? stage : null, eye)
    },
    crowd(share) {
      for (const s of schools) s.crowd(Math.round((s.fish.length / MOST) * share))
      shoal.mesh.count = Math.round(shoal.count * share)
    },
    update(dt, swim, eye) {
      if (gathered && raise(swim).y > swim.pos.y && swim.vel.y < 4) swim.vel.y += Math.min(1, stage.y - swim.pos.y) * 11 * dt
      turtle.update(dt, swim)
      octopus.update(dt, swim)
      jelly.update(dt, swim, touched)
      ray.update(dt, swim)
      whale.update(dt, swim)
      shoal.update(dt, swim)
      curious.update(dt, swim)
      for (const s of schools) s.update(dt, swim, eye)
    },
  }
}
