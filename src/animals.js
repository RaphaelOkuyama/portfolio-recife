// The turtle, the octopus, the ray and the whale, and everyone together.
import { FrontSide, Group, MathUtils, Mesh, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { EYES, LIFT, OUTLINE, PEARL, SCUTES } from './anatomy.js'
import { gouache, night, PART, PART_IN, shared, tones } from './gouache.js'
import { createJellies } from './jellies.js'
import { t } from './lang.js'
import { crabs, createCurious, createResidents, createSchool, createShoal, MOST, shrimps } from './schools.js'
import { clearing, ground } from './passage.js'
import { BLANK } from './sculpt.js'
import { ball, both, build, part, sweep, V } from './shapes.js'
import { angleDiff, ease } from './swim.js'
import { DEN, floor, pathX, SURFACE, tour, WIDE } from './world.js'

const { clamp, lerp, smoothstep } = MathUtils
// A sculpture of tools/animals.js. The shader is compiled with the rest of the reef and the shape comes later, see arm().
// vShade: how open to the water a point is, vMore: how open to the light from above.
const carved = (name, { vertexHead = '', move = '', head = '', ...rest }) => Object.assign(new Mesh(BLANK, gouache({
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
})), { name, userData: { folds: true } })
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
  let wait = 50 + Math.random() * 40, travelled = 0, toward = null, height = 0
  return {
    mesh,
    pass() { wait = 0 },
    // The same from nearer, a little over this point, for whoever looks that way. One that is already close just goes on.
    salute(at, yaw) {
      if (mesh.visible && mesh.position.distanceTo(at) < 60) return
      mesh.visible = false
      wait = 0
      toward = yaw
      height = at.y + 5
    },
    update(dt, swim) {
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
      }
      travelled += dt * (toward === null ? 4.2 : 5.5)
      uBeat.value += dt * 0.9
      mesh.position.copy(from).addScaledVector(dir, travelled)
      if (travelled > 150) {
        mesh.visible = false
        toward = null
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
  const stage = new Vector3()
  let gathered = false
  const raise = (swim) => stage.copy(swim.pos).setY(Math.min(SURFACE - 5.6, Math.max(swim.pos.y, clearing(swim.pos.x, swim.pos.z))))
  return {
    group, schools, ray, whale, shoal, curious: curious.list, turtle: turtle.mesh, tourDone: turtle.done, jellies: jelly.list,
    // The sculptures weigh more than the rest and arrive after it, see src/sculpt.js.
    arm(sculpt) {
      turtle.mesh.geometry = sculpt.turtle
      whale.mesh.geometry = sculpt.whale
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
