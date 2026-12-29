import { FrontSide, Mesh } from 'three'
import { gouache } from './gouache.js'
import { BLANK } from './sculpt.js'

// A sculpture of tools/animals.js. The shader is compiled with the rest of the reef and the shape comes later, see arm().
// vShade: how open to the water a point is, vMore: how open to the light from above.
export const carved = (name, { vertexHead = '', move = '', head = '', ...rest }) => Object.assign(new Mesh(BLANK, gouache({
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
export const vec3 = (v) => `vec3(${v.map((n) => n.toFixed(4))})`
