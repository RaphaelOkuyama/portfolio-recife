import {
  BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, FrontSide,
  Group, InstancedBufferAttribute, InstancedMesh, MathUtils, Matrix4, Mesh, Quaternion, Vector3, Euler,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { FISHY, gouache, night, shared, SOFT, tones } from './gouache.js'
import { ball, both, build, lathe, leaf, part, sweep, V } from './shapes.js'
import { EYES, LIFT, OUTLINE, PEARL, RAM, SCUTES } from './anatomy.js'
import { t } from './lang.js'
import { claw, COAT, shrimp } from './fauna.js'
import { afar, thin, view } from './reef.js'
import { angleDiff } from './swim.js'
import { cave, DEN, floor, mounds, outer, pathX, random, ship, SHIP, SURFACE, tour, WIDE } from './world.js'

const { clamp, lerp, smoothstep } = MathUtils
const rand = random(71)
const range = (a, b) => a + rand() * (b - a)
const ease = (rate, dt) => 1 - Math.exp(-rate * dt)

const bent = (points, n) => new CatmullRomCurve3(points).getPoints(n)

const PARTS = 'attribute float aPart; varying float vRaw;'
// Interpolation leaves the value slightly off, so round it before comparing.
const PART = 'varying float vRaw;\n#define vPart floor(vRaw + 0.5)\n'
// A sculpture of tools/animals.js. The shader is compiled with the rest of the reef and the shape comes later, see arm().
// vShade: how open to the water a point is, vMore: how open to the light from above.
const carved = (name, { vertexHead = '', move = '', head = '', ...rest }) => Object.assign(new Mesh(new BufferGeometry(), gouache({
  side: FrontSide,
  vertexHead: `attribute float aPart, aShade, aMore; varying float vRaw, vShade, vMore; varying vec3 vGaze; ${vertexHead}`,
  // Part 4 is always the eyes, and they follow the visitor.
  move: `vRaw = aPart; vShade = aShade; vMore = aMore; vGaze = aPart == 4.0 ? (inverse(modelMatrix) * vec4(uFish, 1.0)).xyz : vec3(0.0); ${move}`,
  head: /* glsl */ `varying float vRaw, vShade, vMore; varying vec3 vGaze;
    #define vPart floor(vRaw + 0.5)
    // This point of an eyeball seen from where the eye looks: across, and up. at: its centre, rest: where it looks when left alone.
    vec2 gaze(vec3 at, vec3 rest) {
      vec3 d = normalize(vObj - at), to = normalize(vGaze - at);
      rest = normalize(rest);
      vec3 look = normalize(rest + to * 0.8 * smoothstep(-0.3, 0.4, dot(rest, to))), across = normalize(cross(vec3(0.0, 1.0, 0.0), look));
      return vec2(dot(d, across), dot(d, cross(look, across))) + 9.0 * step(dot(d, look), 0.0);
    }
    // 1 where the lid covers the eye. up: how much this point of it looks up.
    float blink(float up) { return edge(1.05 - 2.4 * smoothstep(0.992, 1.0, sin(uTime * 1.1)), up); }
    ${head}`,
  ...rest,
  // See lighten in reef.js.
})), { name, userData: { swap: name === 'whale' ? 60 : 36 } })
const vec3 = (v) => `vec3(${v.map((n) => n.toFixed(4))})`
const pairs = (name, list) => `const vec2 ${name}[${list.length}] = vec2[${list.length}](${list.map((v) => `vec2(${v.map((n) => n.toFixed(4))})`)});`

// What the turtle tells once its tour is over, whenever they meet again.
const TALES = [
  t('Cada risco no meu casco é uma volta neste recife.', 'Each scratch on my shell is a lap around this reef.'),
  t('O maior ganhei numa tempestade, perto do navio.', 'I got the biggest one in a storm, near the ship.'),
  t('O mais novo é de hoje, o dia em que conheci Aka.', 'The newest is from today, the day I met Aka.'),
  t('O navio guarda tesouros pequenos. Olhe no convés e na areia em volta.', 'The ship keeps small treasures. Look on the deck and in the sand around it.'),
  t('De noite este recife acende sozinho. Volte para ver.', 'At night this reef lights itself up. Come back to see it.'),
  t('A leste do navio mora uma ostra maior do que eu.', 'East of the ship lives an oyster bigger than me.'),
]

// Turtle: swims ahead along the route, waits for the visitor and says a line at each stop. Then it travels on its own.
function createTurtle(say) {
  const uBeat = { value: 0 }
  const mesh = carved('turtle', {
    uniforms: { uBeat },
    fixed: { uShell: tones('shell'), uSkin: tones('skin'), uBone: tones('sand'), uMoss: tones('moss') },
    vertexHead: 'uniform float uBeat;',
    move: /* glsl */ `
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
        mark += (noise(vObj * 14.0) - 0.5) * 0.03;
        col = mix(uSkin[2], col, edge(0.022, mark));
        // Algae settle on the high middle and toward the back.
        float moss = edge(0.66, noise(vObj * 3.1 + 4.0) * 0.62 + noise(vObj * 11.0) * 0.26 + smoothstep(0.2, -1.6, q.y) * 0.2);
        col = mix(col, threeTones(uMoss, light), moss * 0.85);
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
  let along = 8, speed = 0, yaw = 0, pitch = 0, next = 0, way = -1, tale = 0, quiet = 12
  const ahead = V(), to = V()
  tour.curve.getPointAt(along / tour.length, mesh.position)
  return {
    mesh,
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
      const line = tour.says[next]
      if (line && along >= line.along - 2 && to.copy(swim.pos).distanceTo(mesh.position) < 17) {
        say(line.text)
        next++
      }
    },
  }
}

// School: every fish holds a place around a moving centre and steers away from the visitor.
// plain: for the crowds that are only seen from afar.
const smallFish = (plain = false) => {
  const zs = plain ? [0.5, 0.36, 0.1, -0.2, -0.42] : [0.5, 0.48, 0.43, 0.35, 0.24, 0.1, -0.06, -0.22, -0.34, -0.42]
  const girth = (z) => { const t = (0.5 - z) / 0.92; return t < 0.36 ? 0.01 + 0.17 * Math.sin((t / 0.72) * Math.PI) ** 0.75 : 0.18 * lerp(0.24, 1, Math.cos(((t - 0.36) / 1.28) * Math.PI)) }
  // A fin along the back or the belly: where each ray stands, how far it reaches and how far it leans toward the tail.
  const sail = (...rays) => leaf(rays.flatMap(([z, h, lean]) => { const y = Math.sign(h) * girth(z) * 0.9; return [0, y, z, 0, y + h, z - lean] }),
    rays.flatMap(() => [0.6, 1]), rays.slice(1).flatMap((_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]))
  return mergeGeometries([
    sweep(zs.map((z) => V(0, 0, z)), (t) => girth(zs[Math.round(t * (zs.length - 1))]), plain ? 8 : 10, 0, 0.3).scale(0.42, 1, 1),
    ...(plain ? [
      leaf([0, 0.03, -0.38, 0, 0.24, -0.72, 0, 0, -0.56, 0, -0.24, -0.72, 0, -0.03, -0.38], [0.8, 1, 1, 1, 0.8], [0, 1, 2, 0, 2, 4, 2, 3, 4]),
      leaf([0, 0.17, 0.2, 0, 0.3, -0.08, 0, 0.13, -0.24], [0.8, 1, 1], [0, 1, 2]),
    ] : [
      leaf([0, 0, -0.36, 0, 0.04, -0.41, 0, 0.17, -0.55, 0, 0.27, -0.76, 0, 0.12, -0.63, 0, 0, -0.57, 0, -0.12, -0.63, 0, -0.27, -0.76, 0, -0.17, -0.55, 0, -0.04, -0.41],
        [0.6, 0.7, 0.9, 1, 1, 1, 1, 1, 0.9, 0.7], [...Array(8)].flatMap((_, i) => [0, i + 1, i + 2])),
      sail([0.24, 0.05, 0.05], [0.14, 0.12, 0.09], [0.03, 0.11, 0.1], [-0.09, 0.12, 0.13], [-0.2, 0.1, 0.13], [-0.28, 0.03, 0.08]),
      sail([0.02, -0.03, 0.03], [-0.07, -0.11, 0.1], [-0.18, -0.1, 0.13], [-0.28, -0.03, 0.08]),
      ...both((s) => leaf([s * 0.07, -0.03, 0.2, s * 0.13, 0.05, 0.1, s * 0.17, 0, 0.04, s * 0.15, -0.07, 0.04, s * 0.1, -0.1, 0.1], [0.6, 1, 1, 1, 1], [0, 1, 2, 0, 2, 3, 0, 3, 4])),
    ]),
  ])
}

// Little residents that circle over their own coral head and dart away from the visitor. They live in the shader.
function createResidents(count) {
  const mesh = new InstancedMesh(smallFish(), gouache({
    uniforms: { uA: tones('coral'), uB: tones('lagoon'), uC: tones('foam'), uD: tones('yellow') },
    move: /* glsl */ `
      vec3 home = instanceMatrix[3].xyz;
      float sleep = smoothstep(0.7, 1.0, uGlow);
      float own = fract(home.x * 5.31 + home.z * 3.17), size = length(instanceMatrix[0].xyz);
      float turn = uTime * (0.35 + own * 0.5) * (own > 0.5 ? 1.0 : -1.0) + own * 60.0, wide = (0.8 + 1.7 * fract(own * 13.0)) * (1.0 - 0.6 * sleep);
      vec3 at = vec3(cos(turn), 0.0, sin(turn)) * wide + vec3(0.0, sin(uTime * (0.7 + own) + own * 40.0) * 0.45 - 0.8 * sleep, 0.0);
      vec3 off = home + at - uFish;
      float near = length(off);
      at.xz += uTide * 0.5;
      at += off / near * 2.2 * (1.0 - smoothstep(0.8, 3.6, near));
      vec3 way = vec3(-sin(turn), 0.0, cos(turn)) * (own > 0.5 ? 1.0 : -1.0);
      p.x += sin(uTime * 15.0 + own * 90.0 + p.z * 5.0) * 0.1 * (0.6 - p.z);
      p = vec3(p.x * way.z + p.z * way.x, p.y, p.z * way.z - p.x * way.x) + at / size;
      n = vec3(n.x * way.z + n.z * way.x, n.y, n.z * way.z - n.x * way.x);
    `,
    head: `${FISHY} uniform vec3 uA[3], uB[3], uC[3], uD[3];`,
    paint: /* glsl */ `
      light += 0.12 + web * 0.2;
      float kind = fract(vSeed * 11.0), fin = step(0.5, vGrow), tip = edge(0.66, vGrow);
      float belly = (1.0 - edge(-0.04, vObj.y + 0.014 * sin(vObj.z * 26.0))) * (1.0 - fin);
      // Some are coral, rosy below, with golden fins; the others blue-green, pale below and at the fins.
      if (kind < 0.45) col = mix(mix(threeTones(uA, light), threeTones(uC, light) * vec3(1.0, 0.8, 0.76), belly * 0.7), threeTones(uD, light), tip);
      else col = mix(threeTones(uB, light), threeTones(uC, light), max(tip, belly));
      col = eyed(mouth(fishy(col, vObj, N, fin, vWorld), vObj), vObj);
      glow = alive(kind < 0.45 ? vec3(0.95, 0.45, 0.4) : uPlankton, vWorld) * tip * 0.6;
    `,
  }), count)
  const m = new Matrix4(), spots = mounds.filter((k) => Math.hypot(k.x - DEN.x, k.z - DEN.z) > 3)
  for (let i = 0; i < count; i++) {
    // The last ones live on the outer rocks.
    const k = i < 300 ? spots[Math.floor(i / 12) % spots.length] : outer[i % outer.length]
    const x = k.x + range(-0.5, 0.5) * k.r, z = k.z + range(-0.5, 0.5) * k.r, s = range(0.4, 0.75)
    mesh.setMatrixAt(i, m.makeScale(s, s, s).setPosition(x, floor(x, z) + range(1.4, 3.2), z))
  }
  mesh.frustumCulled = false
  mesh.name = 'residents'
  const far = afar(mesh, smallFish(true))
  thin(mesh, 5, 75, null, true, { far, near: 18 })
  return [mesh, far]
}

// Crabs at the foot of the rocks and shrimps between the corals. Both live in the shader and answer to the visitor.
// A crab has a wide shield with teeth along the front of its edge, one pincer larger than the other, and four pairs of jointed legs. plain: from afar.
function crab(plain) {
  const sides = plain ? 10 : 40, pos = [], index = []
  const rings = plain ? [[0.02, 0.37], [0.7, 0.34], [1, 0.24], [0.02, 0.13]] : [[0.02, 0.376], [0.34, 0.374], [0.64, 0.35], [0.87, 0.302], [1, 0.24], [0.9, 0.19], [0.5, 0.14], [0.02, 0.13]]
  rings.forEach(([k, y], i) => {
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2, f = Math.cos(a), s = Math.sin(a), q = i * sides + j, w = i * sides + ((j + 1) % sides)
      const r = k * (k === 1 && j % 2 && f > -0.3 && f < 0.93 ? 1.1 : 1)
      pos.push(s * r * (0.4 + 0.07 * f), y, f * r * 0.27)
      if (i < rings.length - 1) index.push(q, w, q + sides, w, w + sides, q + sides)
    }
  })
  return mergeGeometries([
    part(0, build(pos, new Float32Array(pos.length / 3), index)),
    ...both((s) => part(3, ball(0.042, s * 0.11, 0.46, 0.25, 1, 1, 1, plain ? 4 : 9))), ...both((s) => part(0, sweep([V(s * 0.09, 0.33, 0.19), V(s * 0.11, 0.45, 0.25)], () => 0.02, plain ? 3 : 6))),
    ...both((s) => (plain ? [part(1, sweep([V(s * 0.28, 0.24, 0.14), V(s * 0.5, 0.31, 0.32), V(s * 0.44, 0.31, 0.5)], () => 0.05, 3)), part(1, ball(0.13, s * 0.37, 0.31, 0.62, 0.8, 0.6, 1.6, 6))] : claw(s, 0.52, 0.27, 0.45, s > 0 ? 0.135 : 0.105).map((g) => g.rotateY(-s * 0.32)))).flat(),
    ...[-0.21, -0.09, 0.03, 0.14].flatMap((z) => both((s) => part(2, sweep([V(s * 0.27, 0.2, z), V(s * 0.43, 0.33, z * 1.6), V(s * 0.6, 0.37, z * 2.1), V(s * 0.72, 0.18, z * 2.5), V(s * 0.79, 0, z * 2.7)], (t) => [0.038, 0.05, 0.034, 0.036, 0.005][t * 4], plain ? 3 : 6)))),
  ])
}
const CREEP = /* glsl */ `
  vRaw = aPart;
  float own = fract(instanceMatrix[3].x * 3.7 + instanceMatrix[3].z * 5.3) * 60.0;
  float close = 1.0 - smoothstep(1.6, 4.5, distance((modelMatrix * instanceMatrix[3]).xyz, uFish));
`
function createCritters(name, [geometry, plain], count, { move, paint, size, ring, tone, head = '' }) {
  const mesh = Object.assign(new InstancedMesh(geometry, gouache({
    uniforms: { uBody: tones(tone), uPale: tones('foam') },
    vertexHead: PARTS, move: CREEP + move,
    head: `${PART} uniform vec3 uBody[3], uPale[3]; ${head}`,
    paint: `light += 0.08 + web * 0.2; col = threeTones(uBody, light); ${paint} if (vPart == 3.0) col = mix(vec3(0.012, 0.006, 0.035), vec3(0.9), step(0.92, dot(N, vec3(0.28, 0.86, 0.42))));`,
  }), count), { name })
  const m = new Matrix4(), q = new Quaternion(), up = V(), UP = V(0, 1, 0)
  for (let i = 0; i < count; i++) {
    let k, x, z
    do {
      k = mounds[Math.floor(rand() * mounds.length)]
      const a = rand() * 6.28, d = k.r * range(...ring)
      x = k.x + Math.cos(a) * d
      z = k.z + Math.sin(a) * d
    } while (Math.hypot(x - DEN.x, z - DEN.z) < 5.4)
    up.set(floor(x - 0.4, z) - floor(x + 0.4, z), 0.8, floor(x, z - 0.4) - floor(x, z + 0.4)).normalize()
    q.setFromUnitVectors(UP, up).multiply(new Quaternion().setFromAxisAngle(UP, rand() * 6.28))
    const s = range(...size)
    mesh.setMatrixAt(i, m.compose(V(x, floor(x, z), z), q, V(s, s, s)))
  }
  mesh.frustumCulled = false
  const far = plain && afar(mesh, plain)
  thin(mesh, 2, 45, null, true, far && { far, near: 9 })
  return far ? [mesh, far] : [mesh]
}
const crabs = () => createCritters('crabs', [crab(), crab(true)], 90, {
  tone: 'coral', size: [0.5, 0.95], ring: [0.9, 1.3],
  // Sidesteps in short runs; raises the claws when watched from close.
  move: /* glsl */ `
    float run = uTime * 0.5 + own, step1 = floor(run) + smoothstep(0.55, 1.0, fract(run));
    float walks = smoothstep(0.55, 0.65, fract(run)) * (1.0 - smoothstep(0.9, 1.0, fract(run)));
    if (aPart == 2.0) p.y += max(0.0, sin(uTime * 16.0 + position.z * 30.0 + sign(position.x))) * 0.1 * walks * aGrow;
    if (aPart == 1.0) p += vec3(0.0, 0.38, -0.12) * close * smoothstep(0.1, 0.5, position.z) * (1.0 + 0.15 * sin(uTime * 9.0));
    p.x += sin(step1 * 2.4) * 0.6;
  `,
  // One in three is blue. Grooves across the shield, a freckled edge, pale belly, knuckles and tips of the pincers.
  paint: /* glsl */ `
    if (fract(vSeed * 17.0) < 0.34) col = col.bgr;
    vec3 pale = threeTones(uPale, light);
    if (vPart == 0.0) {
      float groove = min(abs(abs(vObj.x) - 0.08 - 1.6 * vObj.z * vObj.z) + step(0.16, abs(vObj.z)), abs(vObj.z + 0.03 - vObj.x * vObj.x * 0.9) + step(0.27, abs(vObj.x)));
      col = mix(col * 0.66, col, edge(0.006, groove));
      col = mix(col, pale, max(edge(0.72 - 0.16 * smoothstep(0.35, 0.26, vObj.y), noise(vObj * 24.0)), 1.0 - edge(0.2, vObj.y)));
    }
    if (vPart == 1.0) col = mix(col, pale, max(edge(0.7, vObj.z), edge(0.68, noise(vObj * 24.0))));
    if (vPart == 2.0) col = mix(pale, col, edge(0.1, abs(fract(vGrow * 2.0 + 0.5) - 0.5)));
  `,
})
const shrimps = () => createCritters('shrimps', [shrimp(), shrimp(true)], 130, {
  tone: 'ruby', size: [0.6, 1.1], ring: [0.15, 0.95],
  // Flicks backward out of reach.
  move: /* glsl */ `
    if (aPart == 4.0) p.xy += vec2(sin(uTime * 2.0 + own), cos(uTime * 2.7 + own)) * 0.12 * aGrow;
    if (aPart == 2.0 || (aPart == 1.0 && position.z > -0.38)) p.z += sin(uTime * 7.0 + own + position.z * 20.0) * 0.03 * step(position.y, 0.24);
    p.y += abs(sin(uTime * 1.3 + own)) * 0.05 + close * 0.35;
    p.z -= close * 1.1;
  `,
  head: COAT, paint: 'col = coat(col, threeTones(uPale, light), vObj, N, vPart, vGrow, fract(vSeed * 17.0));',
})

// Loners that go from coral to coral, nose down, and come to look at a visitor who holds still.
function createCurious(count) {
  const mesh = new InstancedMesh(smallFish(), gouache({
    uniforms: { uBody: tones('peach'), uBand: tones('wine') },
    move: 'p.x += sin(uTime * 7.0 + float(gl_InstanceID) * 2.0 + p.z * 5.0) * 0.08 * (0.6 - p.z);',
    head: `${FISHY} uniform vec3 uBody[3], uBand[3];`,
    paint: /* glsl */ `
      light += 0.12 + web * 0.2;
      col = mix(threeTones(uBand, light), threeTones(uBody, light), edge(0.05, min(abs(vObj.z - 0.33), abs(vObj.z + 0.08))) * (1.0 - edge(0.9, vGrow)));
      col = eyed(mouth(fishy(col, vObj, N, step(0.5, vGrow), vWorld), vObj), vObj);
    `,
  }), count)
  mesh.frustumCulled = false
  mesh.name = 'curious'
  const spots = mounds.filter((k) => Math.hypot(k.x - DEN.x, k.z - DEN.z) > 3)
  const pick = (f) => {
    if (!f.rock || Math.random() < 0.25) f.rock = spots[Math.floor(Math.random() * spots.length)]
    const a = Math.random() * 6.28, d = f.rock.r * Math.random() * 0.8, x = f.rock.x + Math.cos(a) * d, z = f.rock.z + Math.sin(a) * d
    f.spot.set(x, floor(x, z) + 1.3, z)
    f.stay = 4 + Math.random() * 5
  }
  const list = Array.from({ length: count }, () => {
    const f = { pos: V(), vel: V(), spot: V(), yaw: 0, pitch: 0, look: 8, size: range(1.3, 1.9) }
    pick(f)
    f.pos.copy(f.spot)
    return f
  })
  const want = V(), to = V(), m = new Matrix4(), q = new Quaternion(), e = new Euler(0, 0, 0, 'YXZ'), scale = V()
  return {
    mesh, list,
    update(dt, swim) {
      list.forEach((f, i) => {
        to.copy(swim.pos).sub(f.pos)
        const near = to.length(), rushed = swim.vel.length() > 5
        f.look = Math.min(8, f.look + dt * 0.3)
        const drawn = near < 8 && !rushed && f.look > 0 && f.shy !== true
        if (drawn) f.look -= dt * 1.3
        f.shy = f.look <= 0 || (f.shy && f.look < 5)
        if (drawn) want.copy(to).multiplyScalar(clamp(near - 2.6, -1, 1) / (near + 0.01) * 1.6)
        else {
          want.copy(f.spot).sub(f.pos)
          const d = want.length()
          if (d < 0.7 && (f.stay -= dt) < 0) pick(f)
          want.multiplyScalar(Math.min(d, 1.8) / (d + 0.01))
        }
        if (near < 3 && rushed) want.addScaledVector(to, -7 / (near + 0.01))
        f.vel.lerp(want, ease(2, dt))
        f.pos.addScaledVector(f.vel, dt)
        f.pos.y = Math.max(f.pos.y, floor(f.pos.x, f.pos.z) + 0.9)
        const v = Math.hypot(f.vel.x, f.vel.z), resting = !drawn && v < 0.4
        const face = drawn ? Math.atan2(to.x, to.z) : v > 0.3 ? Math.atan2(f.vel.x, f.vel.z) : f.yaw
        f.yaw += angleDiff(face, f.yaw) * ease(3, dt)
        const nod = drawn ? -Math.asin(clamp(to.y / (near + 0.01), -0.7, 0.7)) : resting ? 0.6 + Math.sin(shared.uTime.value * 2 + i) * 0.15 : 0
        f.pitch = lerp(f.pitch, nod, ease(3, dt))
        q.setFromEuler(e.set(f.pitch, f.yaw, 0))
        mesh.setMatrixAt(i, m.compose(f.pos, q, scale.setScalar(f.size)))
      })
      mesh.instanceMatrix.needsUpdate = true
    },
  }
}

// A school of hundreds crossing at the edge of sight. The shape ripples in the shader; only the whole moves here.
function createShoal(count) {
  const mesh = new InstancedMesh(smallFish(true), gouache({
    uniforms: { uBody: tones('whale'), uTip: tones('jelly') },
    move: /* glsl */ `
      vec3 slot = instanceMatrix[3].xyz;
      p.x += sin(uTime * 9.0 + slot.x * 7.0 + p.z * 5.0) * 0.09 * (0.6 - p.z);
      float size = instanceMatrix[0].x, k = uTime * 0.55 + slot.z * 0.13;
      p += vec3(cos(k * 0.7) * 2.2, sin(k) * 2.4 + sin(uTime * 0.9 + slot.x) * 0.5, 0.0) / size;
    `,
    head: 'uniform vec3 uBody[3], uTip[3];',
    // Bellies flash as the wave passes.
    paint: 'light += 0.1; col = mix(threeTones(uBody, light), threeTones(uTip, light), max(edge(0.0, -vObj.y), edge(0.8, sin(uTime * 1.1 + vWorld.x * 0.12 + vWorld.z * 0.12)))); glow = alive(uPlankton * 0.5, vWorld) * edge(0.8, sin(uTime * 1.1 + vWorld.x * 0.12 + vWorld.z * 0.12));',
  }), count)
  const m = new Matrix4()
  for (let i = 0; i < count; i++) {
    // Thick in the middle, thin at both ends.
    const z = (rand() + rand() - 1) * 26, w = 5.5 * (1 - (z / 27) ** 2) ** 0.6, a = rand() * 6.28, r = Math.sqrt(rand()) * w, s = range(0.9, 1.5)
    mesh.setMatrixAt(i, m.makeScale(s, s, s).setPosition(Math.cos(a) * r, Math.sin(a) * r * 0.6, z))
  }
  mesh.frustumCulled = false
  mesh.name = 'shoal'
  mesh.visible = false
  const dir = V()
  let wait = 28, travelled = 0
  return {
    mesh, count,
    pass() { wait = 0 },
    update(dt, swim) {
      if (!mesh.visible) {
        if ((wait -= dt) > 0) return
        const a = swim.yaw + (Math.random() - 0.5) * 0.4, s = Math.random() < 0.5 ? 1 : -1
        dir.set(Math.cos(a) * s, 0, -Math.sin(a) * s)
        mesh.position.set(swim.pos.x + Math.sin(a) * 36, clamp(swim.pos.y + 8, -4, SURFACE - 8), swim.pos.z + Math.cos(a) * 36).addScaledVector(dir, -78)
        mesh.rotation.y = Math.atan2(dir.x, dir.z)
        mesh.visible = true
        travelled = 0
      }
      travelled += dt * 5.5
      mesh.position.addScaledVector(dir, dt * 5.5)
      if (travelled > 156) { mesh.visible = false; wait = 90 + Math.random() * 60 }
    },
  }
}

function createSchool({ count, body, tip, route, spread, size, side }) {
  const mesh = new InstancedMesh(smallFish(), gouache({
    uniforms: { uBody: tones(body), uTip: tones(tip) },
    move: 'p.x += sin(uTime * 13.0 + float(gl_InstanceID) * 1.7 + p.z * 5.0) * 0.09 * (0.6 - p.z);',
    head: `${FISHY} uniform vec3 uBody[3], uTip[3];`,
    paint: /* glsl */ `
      light += 0.12 + web * 0.2;
      col = mix(threeTones(uBody, light), threeTones(uTip, light), max(edge(0.6, vGrow), 1.0 - edge(0.035, abs(vObj.y - 0.02))));
      col = eyed(mouth(fishy(col, vObj, N, step(0.5, vGrow), vWorld), vObj), vObj);
      glow = alive(uTip[1], vWorld) * (1.0 - edge(0.035, abs(vObj.y - 0.02))) * step(vObj.z, 0.25) * 0.45;
    `,
  }), count)
  mesh.frustumCulled = false
  const center = V(...route(0))
  const fish = Array.from({ length: count }, () => {
    const a = rand() * 6.28, r = Math.cbrt(rand()), y = range(-1, 1)
    const slot = V(Math.cos(a) * r * spread, y * spread * 0.42, Math.sin(a) * r * spread * 1.5)
    return { slot, pos: center.clone().add(slot), vel: V(0, 0, 1), size: size * range(0.75, 1.25), drift: rand() * 6.28 }
  })
  let clock = 0, follow = 0, rest = 6, turn = 0
  const tide = shared.uTide.value
  const goal = V(), sight = V(), want = V(), away = V(), old = V(), m = new Matrix4(), q = new Quaternion(), e = new Euler(0, 0, 0, 'YXZ'), scale = V()
  return {
    mesh, fish, center,
    update(dt, swim, eye) {
      // At night the school closes up, slows down and sleeps low over the corals.
      const sleep = night()
      clock += dt * (1 - 0.55 * sleep)
      rest -= dt
      sight.copy(eye).sub(swim.pos)
      const long = sight.lengthSq()
      if (follow > 0) follow -= dt
      // Now and then a school that meets the visitor tags along for a while.
      else if (rest < 0 && center.distanceTo(swim.pos) < 17) { follow = 30; rest = 45 }
      if (follow > 0) {
        // Alongside and a little ahead, each school on its own side, so the way stays in sight.
        const a = Math.cos(swim.yaw), b = Math.sin(swim.yaw)
        goal.set(swim.pos.x + b * 5 + a * side, swim.pos.y + 0.6, swim.pos.z + a * 5 - b * side)
      }
      else { goal.set(...route(clock)); goal.y -= 2.2 * sleep }
      goal.y = Math.max(goal.y, floor(goal.x, goal.z) + 3)
      old.copy(center)
      want.copy(goal).sub(center)
      const far = want.length()
      center.addScaledVector(want, far > 0 ? Math.min(1, (ease(1.2, dt) * Math.min(far, 7)) / far) : 0)
      away.copy(center).sub(old)
      if (away.lengthSq() > 1e-7) turn += angleDiff(Math.atan2(away.x, away.z), turn) * ease(1.5, dt)
      fish.forEach((f, i) => {
        if (i >= mesh.count) return
        // Those in front turn first and the turn travels back through the school.
        f.turn = (f.turn ?? turn) + angleDiff(turn, f.turn ?? turn) * ease(2.2 + f.slot.z / spread, dt)
        const c = Math.cos(f.turn), s = Math.sin(f.turn)
        const w = clock * 0.5 + f.drift
        const tight = 1 - 0.3 * sleep
        const x = f.slot.x * tight + Math.sin(w) * 0.6, y = f.slot.y * tight + Math.sin(w * 1.3) * 0.4, z = f.slot.z * tight + Math.cos(w * 0.8) * 0.7
        want.set(center.x + x * c + z * s + tide.x, center.y + y, center.z - x * s + z * c + tide.y).sub(f.pos)
        const d = want.length()
        want.multiplyScalar((Math.min(d * 1.5, 9) + 0.2) / (d + 0.01))
        away.copy(f.pos).sub(swim.pos)
        const near = away.length()
        const scare = near < 4 ? (1 - near / 4) * 30 : 0
        want.addScaledVector(away, scare / (near + 0.01))
        // Keep out of the line between the lens and the visitor.
        away.addScaledVector(sight, -clamp(away.dot(sight) / long, 0, 1.3))
        const off = away.length()
        if (off < 3.4) want.addScaledVector(away, ((1 - off / 3.4) * 26) / (off + 0.01))
        f.vel.lerp(want, ease(scare ? 9 : 3, dt))
        f.pos.addScaledVector(f.vel, dt)
        f.pos.y = clamp(f.pos.y, floor(f.pos.x, f.pos.z) + 0.6, SURFACE - 0.6)
        const flat = Math.hypot(f.vel.x, f.vel.z)
        f.yaw = (f.yaw ?? turn) + angleDiff(flat > 0.4 ? Math.atan2(f.vel.x, f.vel.z) : turn, f.yaw ?? turn) * ease(7, dt)
        q.setFromEuler(e.set(-Math.atan2(f.vel.y, flat + 1.5), f.yaw, 0))
        mesh.setMatrixAt(i, m.compose(f.pos, q, scale.setScalar(f.size)))
      })
      mesh.instanceMatrix.needsUpdate = true
    },
  }
}

// Octopus: hides in moss tones with its skin raised in lumps, then smooths, changes colour and lifts a pearl when the visitor comes close.
function createOctopus() {
  const face = Math.atan2(pathX(DEN.z) - DEN.x, 0.001)
  // How high the rock is here, in the space of the octopus.
  const ground = (x, z) => floor(DEN.x + Math.cos(face) * x + Math.sin(face) * z, DEN.z - Math.sin(face) * x + Math.cos(face) * z) - DEN.y
  const COATS = ['coral', 'lagoon', 'wine', 'peach', 'anemone'].map((n) => tones(n).value)
  const HIDE = tones('moss').value
  const u = { uFrom: { value: HIDE }, uTo: { value: HIDE }, uWave: { value: 2 }, uLift: { value: 0 }, uRough: { value: 1 } }
  const mesh = carved('octopus', {
    uniforms: u,
    fixed: { uRock: tones('rock'), uPale: tones('peach') },
    vertexHead: 'uniform float uLift, uRough;',
    move: /* glsl */ `
      bool lifted = aPart == 2.0 || aPart == 5.0;
      if (aPart == 0.0 || aPart == 2.0) {
        // Raised skin, and the slow breath of the sack.
        vec3 q = p * 9.0;
        p += n * (uRough * 0.075 * smoothstep(0.05, 0.6, abs(sin(q.x + sin(q.z)) * sin(q.y * 1.1 + 1.0) * sin(q.z + 2.0))) * (1.0 - 0.7 * aGrow)
          + (lifted ? 0.0 : 0.045 * sin(uTime * 1.6) * smoothstep(1.0, 1.6, p.y)));
      }
      if (lifted) p.y -= (1.0 - uLift) * ${LIFT.toFixed(2)} * smoothstep(0.05, 0.6, aGrow);
      float loose = aGrow * aGrow * (lifted ? 1.0 - uLift * 0.8 : 1.0);
      p.x += sin(uTime * 1.1 + position.z * 1.9 + aGrow * 5.0) * loose * 0.12;
      p.y += max(0.0, sin(uTime * 0.8 + position.x * 1.3 + aGrow * 6.0)) * loose * 0.18;
      p.z += cos(uTime * 0.9 + position.x * 1.7 + aGrow * 4.0) * loose * 0.12;
    `,
    head: 'uniform vec3 uFrom[3], uTo[3]; uniform float uWave, uRough;',
    paint: /* glsl */ `
      float near = smoothstep(24.0, 9.0, distance(cameraPosition, vWorld)), grain = noise(vObj * 10.0) - 0.5, side = sign(vObj.x);
      light += (noise(vObj * 4.0) - 0.5) * 0.24 - 0.06 + web * 0.16 - (1.0 - vShade) * 0.3 + uRough * grain * 0.45;
      // Colour cells open one by one as the wave travels out from the head.
      vec3 g = vObj * 5.0;
      float cell = length(fract(g) - 0.5), reach = uWave * 4.2 - distance(vObj, vec3(0.0, 1.2, 0.0));
      float on = edge(cell, reach * 1.1 + (hash(floor(g)) - 0.5) * 0.5);
      if (vPart == 4.0) {
        // Gold, with a bar for a pupil.
        vec2 e = gaze(${vec3(EYES.octopus)} * vec3(side, 1.0, 1.0), vec3(side * 0.75, 0.1, 1.0));
        float bar = length(max(abs(e) - vec2(0.42, 0.03), 0.0)), r = length(e);
        col = mix(vec3(1.0, 0.80, 0.36), vec3(0.78, 0.40, 0.14), edge(0.5, r * 0.75 + noise(vec3(e * 11.0, 2.0)) * 0.4)) * (0.55 + 0.45 * vShade);
        col = mix(vec3(0.012, 0.006, 0.035), col, edge(0.12, bar));
        col = mix(col, vec3(0.05, 0.02, 0.05), edge(0.86, r));
        col = mix(col, vec3(1.0), edge(0.93, dot(N, normalize(uSun + normalize(cameraPosition - vWorld)))));
        col = mix(col, mix(uFrom[1], uTo[1], on) * (0.45 + 0.55 * light), blink(N.y));
      } else {
        vec3 hidden = mix(threeTones(uFrom, light), threeTones(uRock, light), edge(0.55, noise(vObj * 2.3 + 3.0)) * uRough);
        col = mix(hidden, threeTones(uTo, light), on);
        vec3 pale = mix(mix(uFrom[2], uTo[2], on), uPale[2], 0.45) * (0.45 + 0.6 * light);
        if (vPart == 3.0 || vPart == 5.0) col = mix(pale, mix(uFrom[0], uTo[0], on) * 0.9, edge(0.72, vMore));
        else {
          // Freckles that swell and shrink, dark ones where the skin is lit, pale ones in the shade.
          float freckle = edge(0.60 + 0.04 * sin(uTime * 1.3 + vObj.y * 4.0), noise(vObj * 7.0));
          col = mix(col, light > 0.7 ? mix(uFrom[1], uTo[1], on) : mix(uFrom[2], uTo[2], on) * 0.9, freckle * 0.75);
          vec3 c = vObj * 17.0;
          float speck = 1.0 - edge(0.12 + 0.2 * hash(floor(c)), length(fract(c) - 0.5));
          col = mix(col, mix(uFrom[0], uTo[0], on), speck * near * 0.4);
          // Pale skin under the arms, wrinkles while it hides, and a dark line from each eye.
          col = mix(col, pale, smoothstep(-0.25, -0.8, N.y) * 0.7);
          col *= 1.0 - near * 0.34 * uRough * (1.0 - edge(0.04, abs(noise(vObj * vec3(6.0, 13.0, 6.0)) - 0.5)));
          vec3 at = vec3(abs(vObj.x), vObj.yz) - ${vec3(EYES.octopus)};
          col *= 1.0 - 0.45 * (1.0 - edge(0.02, abs(at.y - at.z * 0.5) - 0.025)) * step(0.2, length(at)) * step(length(at), 0.62) * step(at.z, 0.05);
          glow = alive(vec3(0.2, 0.65, 1.0), vWorld) * freckle * 0.6;
        }
        // The front of the wave shines for a moment.
        float front = (1.0 - smoothstep(0.0, 0.4, abs(reach))) * step(uWave, 1.2);
        col += uTo[2] * front * 0.3;
        glow += uTo[1] * front * 0.35;
      }
      col *= mix(vec3(0.46, 0.44, 0.62), vec3(1.0), smoothstep(0.0, 0.7, vShade));
    `,
  })
  mesh.position.copy(DEN)
  mesh.rotation.y = face
  const pearl = new Mesh(ball(0.27, 0, 0, 0), gouache({
    side: FrontSide, fixed: { uTone: tones('foam') },
    paint: /* glsl */ `
      // Mother of pearl: a sheen that runs through the rainbow as it turns away.
      vec3 eye = normalize(cameraPosition - vWorld);
      float turned = 1.0 - abs(dot(N, eye));
      col = threeTones(uTone, light * 0.82 + 0.05) * (0.86 + 0.14 * cos(vec3(0.3, 2.2, 4.0) + turned * 4.5 + light * 2.0));
      col = mix(col, vec3(1.0), edge(0.93, dot(N, normalize(uSun + eye))));
      glow = uPlankton * (0.10 + 0.10 * sin(uTime * 2.0)) * (0.3 + turned);
    `,
  }))
  pearl.position.set(...PEARL).setY(PEARL[1] + ground(PEARL[0], PEARL[2])).applyAxisAngle(new Vector3(0, 1, 0), face).add(DEN)
  let coat = -1, clock = 0, awake = false
  return {
    mesh, pearl,
    // It was sculpted on a flat floor, and here it settles over the rock.
    arm(g) {
      const { position: p, normal: n, aPart: part } = g.attributes, m = V(), e = 0.05
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), id = part.getX(i), low = id === 2 || id === 5 ? 1 : 1 - smoothstep(y, 0.5, 1.2)
        if (!low) continue
        m.fromBufferAttribute(n, i)
        m.x -= (low * m.y * (ground(x + e, z) - ground(x - e, z))) / (2 * e)
        m.z -= (low * m.y * (ground(x, z + e) - ground(x, z - e))) / (2 * e)
        n.setXYZ(i, ...m.normalize())
        p.setY(i, y + low * ground(x, z))
      }
      mesh.geometry = g
    },
    update(dt, swim) {
      const d = swim.pos.distanceTo(DEN)
      clock += dt
      u.uWave.value += dt * 0.75
      const wake = d < (awake ? 12 : 9)
      if (wake !== awake || (awake && clock > 4.5)) {
        awake = wake
        clock = 0
        u.uFrom.value = u.uTo.value
        u.uTo.value = awake ? COATS[(coat = (coat + 1) % COATS.length)] : HIDE
        u.uWave.value = 0
      }
      u.uLift.value += (awake - u.uLift.value) * ease(2.2, dt)
      u.uRough.value += (!awake - u.uRough.value) * ease(1.4, dt)
      pearl.scale.setScalar(Math.max(0.001, smoothstep(u.uLift.value, 0.55, 0.98)))
    },
  }
}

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
function createJellies(count) {
  const material = gouache({
    side: FrontSide,
    defines: { CARVED: '' },
    fixed: { uBody: tones('jelly'), uPink: tones('anemone'), uViolet: tones('mauve'), uAmber: tones('peach') },
    // aBeat: how hard it was just hit, and which one it is. vEye: where the lens is, as the jellyfish sees it.
    vertexHead: /* glsl */ `${PARTS} attribute vec2 aBeat; varying float vId; varying vec3 vEye;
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
    head: `${PART} ${SOFT} varying float vId; varying vec3 vEye;`,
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
        col = mix(col, waterColor(-eye) * 1.2, (0.25 + 0.4 * facing) * (1.0 - 0.75 * dome));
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
  // Nor in front of the ship or of the ram on its bow.
  const list = [], ram = V(...RAM.at).applyMatrix4(ship.bow), hides = (x, y, z) => Math.hypot(x - SHIP.x, z - SHIP.z) < 21 || ram.distanceTo(V(x, y, z)) < 15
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
      if (far > 110 || !view.sees(j.pos.x, j.pos.y - j.size * 1.4, j.pos.z, j.size * 3.2)) return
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
    vertexHead: `${PARTS} uniform float uBeat;`,
    move: /* glsl */ `
      vRaw = aPart;
      if (aPart == 0.0) {
        float a = abs(p.x) / 4.2, s = sin(uBeat - a * 1.5);
        p.y += s * a * a * 1.75;
        p.x *= 1.0 - 0.10 * abs(s) * a;
        n = normalize(vec3(n.x - sign(p.x) * 0.83 * a * s * n.y, n.y, n.z));
      } else p.y += sin(uBeat + p.z * 0.6) * 0.05 * min(0.0, p.z + 1.3);
    `,
    head: PART + 'uniform vec3 uTop[3], uBelly[3];',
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
  let wait = 14, travelled = 0
  const from = V(), dir = V()
  return {
    mesh,
    pass() { wait = 0 },
    update(dt, swim) {
      if (!mesh.visible) {
        if ((wait -= dt) > 0) return
        const a = (Math.random() < 0.5 ? 0 : Math.PI) + (Math.random() - 0.5) * 1.1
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
      if (travelled > HALF * 2) {
        mesh.visible = false
        wait = 35 + Math.random() * 25
        shared.uRay.value.set(0, 999, 0, 0)
      }
    },
  }
}

// Whale: a humpback that crosses ahead of the visitor once in a while.
function createWhale() {
  const uBeat = { value: 0 }
  const mesh = carved('whale', {
    uniforms: { uBeat },
    fixed: { uTop: tones('whale'), uBelly: tones('foam'), uBone: tones('sand') },
    vertexHead: 'uniform float uBeat;',
    move: /* glsl */ `
      float s = max(0.0, 5.0 - p.z);
      p.y += sin(uBeat - s * 0.13) * s * s * 0.0068 + aGrow * aGrow * sin(uBeat * 0.5) * 1.5;
      p.z += aGrow * aGrow * cos(uBeat * 0.5) * 0.7;
    `,
    paint: /* glsl */ `
      vec3 eye = normalize(cameraPosition - vWorld);
      float near = smoothstep(44.0, 14.0, distance(cameraPosition, vWorld)), side = sign(vObj.x), wild = noise(vObj * 0.9) - 0.5, fine = noise(vObj * 3.1) - 0.5;
      light += (noise(vObj * vec3(0.7, 1.4, 0.5)) - 0.5) * 0.16 + web * 0.14 - (1.0 - vShade) * 0.3;
      vec3 dark = threeTones(uTop, light * 0.94), pale = threeTones(uBelly, light * 0.8 + 0.2) * vec3(0.94, 0.98, 1.0);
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
  const from = V(), dir = V()
  let wait = 50 + Math.random() * 40, travelled = 0
  return {
    mesh,
    pass() { wait = 0 },
    update(dt, swim) {
      if (!mesh.visible) {
        if ((wait -= dt) > 0) return
        // Cross in front of where the visitor is heading, far enough to be seen whole.
        const a = swim.yaw + (Math.random() - 0.5) * 0.5, s = Math.random() < 0.5 ? 1 : -1
        dir.set(Math.cos(a) * s, 0, -Math.sin(a) * s)
        from.set(swim.pos.x + Math.sin(a) * 36, clamp(swim.pos.y + 9, 1, SURFACE - 6), swim.pos.z + Math.cos(a) * 36).addScaledVector(dir, -75)
        mesh.rotation.y = Math.atan2(dir.x, dir.z)
        mesh.visible = true
        travelled = 0
      }
      travelled += dt * 4.2
      uBeat.value += dt * 0.9
      mesh.position.copy(from).addScaledVector(dir, travelled)
      if (travelled > 150) {
        mesh.visible = false
        wait = 180 + Math.random() * 120
      }
    },
  }
}

export function createAnimals(say, touched) {
  const group = new Group()
  const turtle = createTurtle(say), octopus = createOctopus(), jelly = createJellies(25), ray = createRay(), whale = createWhale()
  const curious = createCurious(7), shoal = createShoal(700)
  const loop = (cx, cz, rx, rz, speed, lift) => (t) => {
    const a = t * speed, x = cx + Math.cos(a) * rx, z = cz + Math.sin(a) * rz
    return [x, floor(x, z) + lift + Math.sin(a * 3) * 1.5, z]
  }
  const schools = [
    createSchool({ count: 150, body: 'jelly', tip: 'lagoon', spread: 3.4, size: 0.85, side: 7, route: loop(2 * WIDE, 34 * WIDE, 15 * WIDE, 20 * WIDE, 0.1, 5.5) }),
    createSchool({ count: 60, body: 'coral', tip: 'foam', spread: 2.3, size: 0.62, side: -5.5, route: loop(-8 * WIDE, 66 * WIDE, 14 * WIDE, 14 * WIDE, -0.115, 4.5) }),
  ]
  group.add(turtle.mesh, octopus.mesh, octopus.pearl, ...jelly.meshes, ray.mesh, whale.mesh, ...createResidents(385), ...crabs(), ...shrimps(), curious.mesh, shoal.mesh, ...schools.map((s) => s.mesh))
  return {
    group, schools, ray, whale, shoal, curious: curious.list, turtle: turtle.mesh, tourDone: turtle.done, jellies: jelly.list,
    // The sculptures weigh more than the rest and arrive after it, see src/sculpt.js.
    arm(sculpt) {
      turtle.mesh.geometry = sculpt.turtle
      whale.mesh.geometry = sculpt.whale
      octopus.arm(sculpt.octopus)
    },
    crowd(share) {
      for (const s of schools) s.mesh.count = Math.round(s.fish.length * share)
      shoal.mesh.count = Math.round(shoal.count * share)
    },
    update(dt, swim, eye) {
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
