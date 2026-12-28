// The giant anglerfish. Whoever tries to leave the bay meets it, see escape.js, and so does whoever opens an address that does not exist, see
// adrift.js. Its body hangs from points along the way it came, so it bends in the turns and never leaves clear water.
import { Mesh } from 'three'
import { gouache, shared, SOFT, tones } from './gouache.js'
import { STEP } from './passage.js'
import { V } from './shapes.js'

// The light at the end of the rod, seen from the mouth, and how it swings.
const LIGHT = V(0, 3.3, 4.8), SWING = '0.55 * sin(uTime * 1.3), 0.3 * sin(uTime * 1.9)'
const swing = (t) => [0.55 * Math.sin(t * 1.3), 0.3 * Math.sin(t * 1.9)]
export const RIBS = 11
export function createGulper(sculpt) {
  const u = { uOpen: { value: 0 }, uStare: { value: 0 }, uShown: { value: 1 }, uSeen: { value: 1 }, uSpine: { value: Array.from({ length: RIBS }, () => V()) } }
  const mesh = new Mesh(sculpt.angler, gouache({
    uniforms: u, fixed: { uSkin: tones('hide'), uBar: tones('bars'), uLip: tones('lips'), uGullet: tones('gullet') },
    vertexHead: `attribute float aPart, aShade; varying float vShade; varying vec4 vKind; varying vec3 vEyeTooth; uniform float uOpen; uniform vec3 uSpine[${RIBS}];`,
    move: /* glsl */ `
      vShade = aShade;
      vKind = vec4(aPart == 0.0, aPart == 1.0, aPart == 4.0, aPart == 6.0);
      bool rod = aPart == 2.0 || aPart == 7.0;
      vEyeTooth = vec3(aPart == 3.0, aPart == 5.0, aPart == 2.0);
      // Both jaws turn on a hinge behind the mouth; the lower one does most of it.
      float jaw = rod ? 0.0 : smoothstep(-5.5, -1.5, p.z), shut = 1.0 - uOpen;
      // A tooth turns whole, with the bone it stands on.
      float high = aPart == 5.0 ? aShade * 8.4 - 4.2 : p.y;
      float a = shut * jaw * (0.68 * smoothstep(1.2, -3.0, high) - 0.26 * smoothstep(-1.2, 3.0, high));
      vec2 q = p.yz + vec2(0.6, 4.6);
      p.yz = vec2(q.x * cos(a) + q.y * sin(a), q.y * cos(a) - q.x * sin(a)) - vec2(0.6, 4.6);
      // The cheeks fold in as it closes.
      p.x *= 1.0 - 0.16 * shut * jaw;
      n.yz = vec2(n.y * cos(a) + n.z * sin(a), n.z * cos(a) - n.y * sin(a));
      // Gills that breathe, fins that ripple, a slow beat that grows toward the tail.
      p.x *= 1.0 + 0.035 * sin(uTime * 2.2) * smoothstep(3.0, 0.0, abs(p.z + 7.5));
      if (aPart == 1.0) p += (abs(p.x) > 1.0 ? vec3(0.0, 0.5, 0.9) : vec3(0.5, 0.0, 0.0)) * sin(uTime * 2.4 + p.z * 0.8 + p.y * 0.5) * aGrow * aGrow * 0.8;
      // The threads under the light wave like those of a jellyfish.
      if (rod) p += vec3(vec2(${SWING}) * aGrow * aGrow, 0.0) + vec3(sin(uTime * 1.7 + p.y * 1.8), 0.0, sin(uTime * 1.3 + p.y * 1.8)) * 0.17 * max(0.0, 2.9 - p.y);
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
    head: `varying float vShade; varying vec4 vKind; varying vec3 vEyeTooth; uniform float uSeen, uStare, uShown; ${SOFT}`,
    paint: /* glsl */ `
      if (uSeen < 0.999 && noise(vObj * 1.7) * 0.7 + noise(vObj * 5.0) * 0.3 > uSeen * 1.1 - 0.05) discard;
      vec3 eye = normalize(cameraPosition - vWorld);
      float rough = noise(vObj * 3.1) * 0.5 + noise(vObj * 9.0) * 0.5 - 0.5;
      light = max(light, (0.5 + 0.5 * dot(N, normalize(eye + vec3(0.0, 0.8, 0.0)))) * 0.85) * mix(0.3, 1.0, vShade) + web * 0.25 + rough * 0.12;
      // In the murk the lure is the only lamp.
      vec3 beam3 = uLure.xyz - vWorld;
      light = mix(light, (0.08 + 0.92 * max(0.0, dot(N, normalize(beam3)))) * mix(0.35, 1.0, vShade) + rough * 0.14, uMurk);
      // Scales, a little bump each, fading toward the bare head.
      vec2 cell = vec2(vObj.z * 2.6, atan(vObj.y, abs(vObj.x)) * 9.0);
      cell.x += step(1.0, mod(cell.y, 2.0)) * 0.5;
      float scale = length(fract(cell) - vec2(0.35, 0.5));
      light += (0.28 - scale) * 0.05 * vKind.x * smoothstep(-6.0, -10.0, vObj.z) * smoothstep(45.0, 15.0, distance(cameraPosition, vWorld));
      // Slack, almost black skin with worn patches and a scatter of living lights.
      float bar = noise(vec3(vObj.x * 0.3, vObj.y * 0.22, vObj.z * 0.55)) * 0.62 + noise(vObj * 1.4) * 0.26 + noise(vObj * 4.0) * 0.12;
      col = mix(soft3(uSkin, light), soft3(uBar, light), smoothstep(0.47, 0.58, bar));
      col = mix(col, col * 1.35 + vec3(0.05, 0.045, 0.03), smoothstep(-1.5, -4.0, vObj.y));
      vec3 g = vObj * 1.5 + noise(vObj * 1.1) * 0.8, id = floor(g);
      float freckle = (1.0 - smoothstep(0.1, 0.17 + 0.1 * hash(id), length(fract(g) - 0.5))) * step(0.45, hash(id + 2.0));
      col = mix(col, uSkin[2] * (0.35 + 0.75 * light), freckle * 0.3);
      // One row of lamps along each flank, lit in waves from head to tail.
      vec2 port = vec2(fract(vObj.z * 0.8) - 0.5, (vObj.y + 0.9 + 0.5 * sin(vObj.z * 0.35)) * 1.25);
      float row = (1.0 - smoothstep(0.12, 0.2, length(port))) * smoothstep(-5.0, -6.5, vObj.z) * vKind.x;
      float dark3 = max(NIGHT, uMurk);
      glow = uPlankton * dark3 * (row * (0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * 2.0 + floor(vObj.z * 0.8) * 0.5), 3.0)) + freckle * 0.12);
      // Just enough outline to feel how big it is.
      glow += vec3(0.012, 0.06, 0.075) * pow(1.0 - max(0.0, dot(N, eye)), 2.5) * uMurk * vShade;
      float lipped = smoothstep(0.75, 0.0, abs(length(vec2(vObj.x / 3.15, (vObj.y + 0.25) / 3.65)) - 1.0) * 3.0) * smoothstep(-2.2, -0.6, vObj.z + abs(vObj.x) * 0.35);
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
      // Teeth like dirty glass: they catch the lamp behind them.
      if (vEyeTooth.y > 0.5) { col = mix(uLip[1], vec3(0.86, 0.88, 0.74), smoothstep(0.0, 0.25, vGrow)) * (0.5 + 0.6 * light); glow = vec3(0.1, 0.16, 0.14) * uLure.w * uMurk * vGrow * exp(-dot(beam3, beam3) / 90.0); }
      float shine = pow(max(0.0, dot(N, normalize(uSun + eye))), 26.0) * (0.55 + 0.45 * noise(vObj * 6.0));
      if (vEyeTooth.x > 0.5) {
        vec3 d = normalize(vObj - vec3(sign(vObj.x) * 2.62, 3.15, -2.45));
        float look = dot(d, normalize(vec3(sign(vObj.x) * 0.6, 0.05, 0.8)));
        // Clouded, like something that has never needed to see.
        col = mix(vec3(0.1, 0.14, 0.14), vec3(0.74, 0.86, 0.8), smoothstep(0.3, 0.9, look + 0.1 * noise(d * 9.0))) * (0.5 + 0.6 * light);
        col = mix(col, vec3(0.02, 0.03, 0.035), edge(0.955, look));
        shine = edge(0.965, dot(N, normalize(uSun + eye * 0.8))) * 1.6;
        glow = vec3(0.45, 0.8, 0.7) * uStare * smoothstep(0.2, 0.9, look) * (1.0 - edge(0.955, look));
      }
      if (vEyeTooth.z > 0.5) {
        col = vec3(0.12, 0.3, 0.3);
        glow = mix(vec3(0.15, 0.85, 0.8), vec3(0.85, 1.0, 0.92), smoothstep(0.2, 0.9, dot(N, eye))) * min(1.0, 0.04 + uLure.w * 0.8);
        shine = 0.0;
      } else { col *= uShown; glow *= uShown; shine *= uShown; }
      col += vec3(0.75, 0.95, 0.92) * shine * mix(0.4, 0.75, vKind.w) * (0.25 + 0.75 * uSunny) * vShade * (1.0 - uMurk + uMurk * uLure.w);
    `,
  }))
  const ahead = V(), side = V(), up = V(), bulb = V()
  return {
    mesh, ...u,
    // Where the light hangs, see light().
    bulb,
    // Lights the lure this much, wherever the rod holds it now.
    light(much) {
      const [head, neck] = u.uSpine.value, [x, y] = swing(shared.uTime.value)
      ahead.copy(head).sub(neck).normalize()
      side.set(ahead.z, 0, -ahead.x).normalize()
      up.crossVectors(ahead, side)
      bulb.copy(head).addScaledVector(ahead, LIGHT.z).addScaledVector(side, x).addScaledVector(up, LIGHT.y + y)
      shared.uLure.value.set(bulb.x, bulb.y, bulb.z, much)
    },
  }
}
