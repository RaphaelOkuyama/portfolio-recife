// The figures of the ship, old paint over wood: the ram of the Going Merry at the bow and gold on the stern. And those of the temple, in marble:
// horses of the sea on its gable, a throne. Sculpted by tools/carvings.js, which also says what each kind of surface is; the shapes arrive
// after the first screen, see main.js.
import { FrontSide, Mesh } from 'three'
import { RINGS } from './anatomy.js'
import { gouache, GILT, MARBLE, SIGHT, SOFT, tones } from './gouache.js'
import { BLANK } from './sculpt.js'
import { ship } from './world.js'

const paint = () => gouache({
  side: FrontSide,
  defines: { CARVED: '' },
  vertexHead: 'attribute float aPart, aShade, aMore; varying float vRaw, vShade, vMore;',
  move: 'vRaw = aPart; vShade = aShade; vMore = aMore;',
  fixed: { uWhite: tones('foam'), uHorn: tones('horn'), uInk: tones('ink'), uIron: tones('iron'), uRust: tones('shell'), uGold: tones('bronze'), uWood: tones('wood'), uMoss: tones('moss'), uStone: tones('stone') },
  head: `varying float vRaw, vShade, vMore; ${SOFT} ${GILT} ${MARBLE}
    // Rows of scales, each one over the next: x how far across its scale a point is, y from its root to its tip, z 0 in the gap.
    vec3 scales(vec2 q) {
      q.x += 0.5 * mod(floor(q.y), 2.0);
      vec2 c = fract(q) - vec2(0.5, 0.36);
      return vec3(c, 1.0 - edge(0.47, length(c * vec2(1.0, 0.86))));
    }`,
  paint: /* glsl */ `
    ${SIGHT}
    int kind = int(vRaw + 0.5);
    vec3 eye = normalize(cameraPosition - vWorld), ray = uLamp[3] - vWorld;
    float facing = max(0.0, dot(N, eye)), gleam = max(0.0, dot(N, normalize(uSun + eye))), deep = mix(0.42, 1.0, vShade);
    light = light * deep + 0.1 * facing + web * 0.12;
    // What the lantern throws on them.
    float torch = max(0.0, dot(N, normalize(ray)) * 0.75 + 0.25) / (1.0 + dot(ray, ray) * 0.16) * (kind == 1 || kind > 5 && kind != 9 ? vShade : vMore) * (0.94 + 0.06 * sin(uTime * 7.0 + sin(uTime * 3.1) * 2.0));
    float grain = noise(vObj * vec3(15.0, 2.0, 15.0)), age = noise(vObj * 3.4 + 4.0) * 0.45 + noise(vObj * 13.0) * 0.55;
    // From this age on only bare wood is left. Marble has life of its own in the dark.
    float old = 9.0, living = 0.0;
    vec3 sheen = vec3(0.0);
    if (kind == 0) {
      // Brushed along the boards, gone first from their edges and from what is low. The face was painted with more care.
      float low = 1.0 - smoothstep(6.4, 7.6, vObj.y);
      col = soft3(uWhite, light * 1.15 - 0.04 + (noise(vObj * vec3(3.0, 16.0, 3.0)) - 0.5) * mix(0.04, 0.12, low));
      sheen = vec3(pow(gleam, 22.0) * 0.12);
      age = noise(vObj * vec3(2.2, 5.0, 2.2)) * 0.7 + noise(vObj * 14.0) * 0.3;
      old = low > 0.0 ? 0.77 + 0.2 * (1.0 - low) - vGrow * vGrow * 0.12 : 9.0;
    } else if (kind == 1) {
      // A dark line between each ring and the next.
      float ring = abs(sin(vGrow * ${(RINGS * Math.PI).toFixed(4)}));
      col = soft3(uHorn, light + 0.1 + (noise(vec3(vGrow * 60.0, vMore * 9.0, 1.0)) - 0.5) * 0.3 - 0.45 * (1.0 - smoothstep(0.1, 0.55, ring)));
      sheen = vec3(1.0, 0.92, 0.8) * pow(gleam, 14.0) * 0.2 * vShade;
    } else if (kind == 2) col = soft3(uInk, light * 0.5);
    else if (kind == 6) {
      // A plate of iron with rivets along both edges.
      col = soft3(uIron, light + 0.14 + (noise(vObj * 9.0) - 0.5) * 0.16);
      vec2 q = vec2((fract(vMore * 16.0) - 0.5) * 0.26, (abs(vGrow - 0.5) - 0.36) * 0.95);
      col = mix(col, soft3(uIron, light + 0.3 + q.y * sign(vGrow - 0.5) * 5.0), 1.0 - edge(0.05, length(q)));
      col = mix(col, soft3(uRust, light - 0.05), edge(0.64, age));
      sheen = vec3(pow(gleam, 20.0) * 0.25);
    } else if (kind == 7) {
      // A white plate with a dark rim and a wide pupil that catches the light.
      float a = vMore * 6.28319;
      vec2 q = vGrow * vec2(cos(a), sin(a)), p = q - vec2(-0.12 * sign(vObj.x), -0.02);
      col = soft3(uWhite, light + 0.18);
      col = mix(col, uInk[0], max(edge(0.79, vGrow), 1.0 - edge(0.46, length(p * vec2(1.12, 1.0)))));
      float spark = max(1.0 - edge(0.13, length(p - vec2(-0.15, 0.17))), 1.0 - edge(0.06, length(p - vec2(0.15, -0.16))));
      col = mix(col, vec3(1.0), spark * 0.95);
      sheen = vec3(pow(gleam, 60.0) * 0.5);
    } else if (kind == 4) {
      col = mix(vec3(0.50, 0.62, 0.66), vec3(1.0, 0.98, 0.95), smoothstep(0.2, 0.8, light)) * (0.9 + 0.1 * cos(facing * 6.0 + vec3(0.0, 2.1, 4.2)));
      sheen = vec3(pow(gleam, 50.0) * 0.9);
    } else if (kind == 5) col = vec3(1.0, 0.86, 0.56);
    else if (kind > 8) {
      // relief: what the light has to know of a spot that the shape does not show. seam: how far the next joint is.
      float relief = 0.0, seam = 1.0;
      if (kind == 10) {
        vec3 s = scales(vec2(vMore * 12.0, vGrow * 46.0));
        relief = (0.15 - s.y) * 0.45 - 0.3 * (1.0 - s.z);
      } else if (kind == 11) {
        // Rows of blocks, each row shifted from the last and no two blocks quite alike.
        vec2 size = vec2(2.2, N.y > 0.5 ? 2.15 : 0.5), q = vec2(vGrow, vMore) / size;
        q.x += 0.5 * mod(floor(q.y), 2.0);
        vec2 far = (0.5 - abs(fract(q) - 0.5)) * size;
        seam = min(far.x, far.y);
        relief = (hash(vec3(floor(q), 3.0)) - 0.5) * 0.2 - 0.3 * (1.0 - smoothstep(0.0, 0.1, seam));
      }
      vec4 rock = marble(uWhite, uStone, uMoss, N, light + relief, max(1.0 - smoothstep(0.0, 0.35, seam), 1.0 - vShade));
      col = rock.rgb * mix(1.0, 0.45 + 0.55 * edge(0.02, seam), 1.0 - smoothstep(0.03, 0.12, fwidth(seam)));
      living = rock.w;
    } else {
      vec3 s = kind == 8 ? scales(vec2(vMore * 16.0, vGrow * 22.0)) : vec3(0.0);
      col = gilt(uGold, N, eye, light, deep, kind == 8 ? (0.15 - s.y) * 0.3 * s.z - 0.2 * (1.0 - s.z) : 0.0, edge(0.71, age + (1.0 - vShade) * 0.1) * 0.9);
      old = 0.8;
    }
    // Bare wood where the paint is gone, green where nobody looks.
    col = mix(col, threeTones(uWood, light + (grain - 0.5) * 0.35), edge(old, age));
    col = mix(col, threeTones(uMoss, light), edge(0.83, noise(vWorld * 1.5) * 0.75 + N.y * 0.2 + 0.1 * (1.0 - vShade)) * step(old, 0.82));
    col += sheen * (0.35 + 0.65 * uSunny);
    // The pearls of the temple, whose shade is 2, shine by day too.
    glow = kind == 5 ? vec3(1.0, 0.72, 0.36) * (0.25 + 0.75 * max(NIGHT, step(1.5, vShade) * 0.7)) * (0.6 + 0.4 * facing) : (col * 1.3 + 0.03) * vec3(1.0, 0.70, 0.40) * torch * (0.12 + 0.75 * NIGHT) + col * 0.05;
    if (living > 0.0) glow += alive(uPlankton * 0.4, vWorld) * living;
    if (kind == 4) glow += col * 0.25 * NIGHT;
  `,
})

let material = null
export const carving = () => (material ??= paint())
// How far away a lighter shape will do, see lighten in crowds.js.
const SWAP = { ram: 45, stern: 35, pediment: 35, throne: 30, skull: 38 }
const hung = (name) => Object.assign(new Mesh(BLANK, carving()), { name, userData: { swap: SWAP[name], line: name === 'ram' ? 2 : -1 } })
// One half and its image in the mirror.
export const halves = (name, x, y, z) => [1, -1].map((s) => { const half = hung(name); half.position.set(x, y, z); half.scale.x = s; return half })
export const createCarvings = () => ({ ram: hung('ram'), stern: halves('stern', 0, 0, ship.stern + 0.12) })
