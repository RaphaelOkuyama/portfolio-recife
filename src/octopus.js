// The octopus of Dungeon.exe: hides in moss tones with its skin raised in lumps, then smooths, changes colour and lifts a pearl when the fish
// comes close. It lives on a rock of the reef and on a ledge of the page with every project.
import { FrontSide, MathUtils, Mesh } from 'three'
import { EYES, LIFT, PEARL } from './anatomy.js'
import { carved, vec3 } from './carved.js'
import { gouache, tones } from './gouache.js'
import { ball, V } from './shapes.js'
import { ease } from './swim.js'

const { smoothstep } = MathUtils
// den: where it lies. face: which way it looks. ground: how high the rock is there, in the space of the octopus. near: how close the fish has
// to come to wake it.
export function createOctopus({ den, face, ground, near = 9, size = 1 }) {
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
  mesh.position.copy(den)
  mesh.rotation.y = face
  mesh.scale.setScalar(size)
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
  pearl.position.set(...PEARL).setY(PEARL[1] + ground(PEARL[0], PEARL[2])).multiplyScalar(size).applyAxisAngle(V(0, 1, 0), face).add(den)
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
      const d = swim.pos.distanceTo(den)
      clock += dt
      u.uWave.value += dt * 0.75
      const wake = d < near * (awake ? 4 / 3 : 1)
      if (wake !== awake || (awake && clock > 4.5)) {
        awake = wake
        clock = 0
        u.uFrom.value = u.uTo.value
        u.uTo.value = awake ? COATS[(coat = (coat + 1) % COATS.length)] : HIDE
        u.uWave.value = 0
      }
      u.uLift.value += (awake - u.uLift.value) * ease(2.2, dt)
      u.uRough.value += (!awake - u.uRough.value) * ease(1.4, dt)
      pearl.scale.setScalar(size * Math.max(0.001, smoothstep(u.uLift.value, 0.55, 0.98)))
    },
  }
}
