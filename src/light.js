// Light that is worth a texture: shadows painted once, shafts of sun in the water, and a halo around what glows.
import {
  AddEquation, BufferGeometry, CustomBlending, DepthTexture, DoubleSide, Float32BufferAttribute, HalfFloatType, InstancedMesh, LessEqualCompare, LinearFilter, LinearMipmapLinearFilter, Mesh, NearestFilter, OneFactor, OrthographicCamera, PlaneGeometry, RedFormat, RepeatWrapping,
  Scene, ShaderMaterial, SRGBColorSpace, UnsignedByteType, UnsignedIntType, UnsignedShortType, Vector2, Vector3, WebGLRenderTarget,
} from 'three'
import { common, PASSING, shared, SHADE, wired } from './gouache.js'
import { caveDark, EDGE } from './world.js'

const CASTS = 1
const compared = (width, height) => Object.assign(new DepthTexture(width, height, UnsignedShortType), { compareFunction: LessEqualCompare, minFilter: LinearFilter, magFilter: LinearFilter })

// The sun never moves and neither does the reef, so one picture taken from the sun serves the whole visit.
// Returns the function that takes it. Later calls add what is new to the same picture: by then only the plants in sight are listed.
export function createShade(renderer, scene, size) {
  const eye = new OrthographicCamera(-SHADE.x, SHADE.x, SHADE.y, -SHADE.y, 1, SHADE.deep)
  eye.position.set(0, -15, EDGE.z).addScaledVector(shared.uSun.value, SHADE.deep / 2)
  eye.up.set(0, 0, 1)
  eye.lookAt(0, -15, EDGE.z)
  eye.layers.set(CASTS)
  eye.updateMatrixWorld()
  // Two bytes tell half a centimetre apart over the whole depth, and are looked up in half the time.
  const depthTexture = compared(size, size * 2)
  const target = new WebGLRenderTarget(size, size * 2, { depthTexture, format: RedFormat }), spare = new WebGLRenderTarget(1, 1)
  const flat = new ShaderMaterial({
    side: 2,
    vertexShader: `void main() {
      vec4 p = vec4(position, 1.0);
      #ifdef USE_INSTANCING
        p = instanceMatrix * p;
      #endif
      gl_Position = projectionMatrix * modelViewMatrix * p;
    }`,
    fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }',
  })
  // The same picture in blocks of 4 by 4: the nearest and the farthest depth in each one and right around it, two bytes for each. It is made
  // narrower first, and then lower.
  const gather = pass({ uFrom: { value: null }, uWay: { value: new Vector2() } }, /* glsl */ `uniform sampler2D uFrom; uniform vec2 uWay; void main() {
    ivec2 way = ivec2(uWay), at = ivec2(gl_FragCoord.xy) * (1 + 3 * way) - 7 * way, last = textureSize(uFrom, 0) - 1;
    vec2 d = vec2(65535.0, 0.0);
    for (int i = 0; i < 18; i++) {
      vec4 t = texelFetch(uFrom, clamp(at + i * way, ivec2(0), last), 0) * vec4(65280.0, 255.0, 65280.0, 255.0);
      vec2 here = way.x > 0 ? vec2(t.r * 1.00390625 + 0.5) : t.xz + t.yw + 0.5;
      d = vec2(min(d.x, floor(here.x)), max(d.y, floor(here.y)));
    }
    gl_FragColor = vec4(floor(d.x / 256.0), mod(d.x, 256.0), floor(d.y / 256.0), mod(d.y, 256.0)) / 255.0; }`)
  const blocks = [size * 2, size / 2].map((height) => new WebGLRenderTarget(size / 4, height, { depthBuffer: false, minFilter: NearestFilter, magFilter: NearestFilter }))
  const draw = painter(renderer, target, gather), gl = renderer.getContext(), sheet = new PlaneGeometry()
  prepare(renderer, target, new Mesh(sheet, flat), new InstancedMesh(sheet, flat, 1))
  shared.uShade.value = depthTexture
  shared.uBlocks.value = blocks[1].texture
  shared.uShadeAt.value.makeTranslation(0.5, 0.5, 0.5).scale(new Vector3(0.5, 0.5, 0.5))
    .multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse)
  let taken = false
  // The picture goes away with the graphics context, so the next one starts clean.
  renderer.domElement.addEventListener('webglcontextlost', () => { taken = false })
  return (casters) => {
    const each = (change) => { for (const root of casters) root.traverse((o) => { if (o.isMesh && !o.userData.noShade) change(o.layers) }) }
    each((layers) => layers.enable(CASTS))
    scene.overrideMaterial = flat
    // An integrated card that was at rest puts some of the first points it is given in the wrong place, and in this picture they would stay
    // for the whole visit. So one that nobody sees goes first.
    renderer.setRenderTarget(spare)
    renderer.render(scene, eye)
    renderer.setRenderTarget(target)
    renderer.autoClear = !taken
    taken = true
    renderer.render(scene, eye)
    renderer.autoClear = true
    scene.overrideMaterial = null
    // Read as plain numbers instead of compared.
    const plain = gl.createSampler()
    for (const k of ['MIN', 'MAG']) gl.samplerParameteri(plain, gl[`TEXTURE_${k}_FILTER`], gl.NEAREST)
    gl.bindSampler(0, plain)
    for (const [i, from] of [depthTexture, blocks[0].texture].entries()) {
      gather.uniforms.uFrom.value = from
      gather.uniforms.uWay.value.set(1 - i, i)
      draw(gather, blocks[i])
    }
    gl.deleteSampler(plain)
    blocks[0].dispose()
    renderer.setRenderTarget(null)
    each((layers) => layers.disable(CASTS))
  }
}

export const pass = (uniforms, body) => new ShaderMaterial({
  depthTest: false, depthWrite: false, uniforms,
  // vDir: where the lens looks through this spot, one unit deep. The third column counts when the picture is only a part of what it sees.
  vertexShader: `varying vec2 vUv; varying vec3 vDir; void main() {
    vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0);
    vDir = vec3((position.xy + projectionMatrix[2].xy) / vec2(projectionMatrix[0][0], projectionMatrix[1][1]), -1.0) * mat3(viewMatrix); }`,
  fragmentShader: `varying vec2 vUv; ${body}`,
})
// The same with everything the paints know about the sea. away: how far a spot is, from its alpha, see signal(). Below zero it glows, and does not say.
const wetPass = (uniforms, body) => Object.assign(pass({ ...wired.uniforms, ...uniforms }, `${common} varying vec3 vDir;
  float away(float a) { float k = a * 4.0 - 1.0; return a > 0.503 ? -1.0 : k * k * 64.0; } ${body}`), { uniformsGroups: wired.uniformsGroups })
// Has the driver build in the background, from now on, what these meshes take to be drawn over a target like this one.
function prepare(renderer, target, ...meshes) {
  renderer.setRenderTarget(target)
  renderer.compile(new Scene().add(...meshes), new OrthographicCamera())
  renderer.setRenderTarget(null)
}
// Draws one material over a whole target. eye: the lens, for the passes that ask about the scene. target, looks: what it will draw, and
// over what, so that it is ready by then.
export function painter(renderer, target, ...looks) {
  const sheet = new Mesh(new PlaneGeometry(2, 2)), stage = new Scene().add(sheet), flat = new OrthographicCamera()
  sheet.frustumCulled = false
  prepare(renderer, target, ...looks.map((look) => new Mesh(sheet.geometry, look)))
  return (material, target, eye = flat) => {
    sheet.material = material
    renderer.setRenderTarget(target)
    renderer.render(stage, eye)
  }
}

// The web of light that the waves focus on whatever is below. A sheet of light falls through a swell, bends wherever the water slopes and
// lands as bright as it got crowded, folds and all. The swell repeats, so one small picture per frame serves every surface, and its smaller
// copies keep it calm in the distance. Red bends least and blue most, each in a sheet of its own.
const SWELL = [[2, 1], [-1, 3], [3, -2], [4, 2], [-2, 4], [1, -5], [5, -1], [-5, 3], [3, 6], [6, -3]]
export function createWeb(renderer) {
  const target = new WebGLRenderTarget(512, 512, { depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping, anisotropy: 4 })
  const web = new ShaderMaterial({
    depthTest: false, depthWrite: false, side: DoubleSide, transparent: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor,
    uniforms: { uTime: shared.uTime },
    vertexShader: /* glsl */ `uniform float uTime; varying vec4 vLight;
      vec2 bent = vec2(0.0);
      vec3 turn = vec3(0.0); // how fast it bends along x, along y, and across
      void wave(vec2 p, vec2 way, float much, float speed, float from) {
        float at = dot(p, way) - uTime * speed + from;
        bent += way * much * cos(at);
        turn -= vec3(way.x * way.x, way.y * way.y, way.x * way.y) * much * 6.28318 * sin(at);
      }
      void main() {
        vec2 at = position.xy * 1.3 - 0.15;
        ${SWELL.map(([x, y], i) => `wave(at * 6.28318, vec2(${x}, ${y}), ${(0.14 / Math.sqrt(SWELL.length / 2) / (x * x + y * y)).toFixed(6)}, ${(0.9 * Math.hypot(x, y) ** 0.5).toFixed(3)}, ${(i * i * 1.7).toFixed(1)});`).join('\n        ')}
        float deep = 0.95 + 0.05 * position.z;
        vLight = vec4(equal(position.zzz, vec3(0.0, 1.0, 2.0)), (1.0 - deep * turn.x) * (1.0 - deep * turn.y) - deep * deep * turn.z * turn.z);
        gl_Position = vec4((at - bent * deep) * 2.0 - 1.0, 0.0, 1.0);
      }`,
    fragmentShader: 'varying vec4 vLight; void main() { gl_FragColor = vec4(vLight.rgb * 0.2 / max(abs(vLight.a), 0.08), 1.0); }',
  })
  const N = 64, at = [], index = []
  for (let i = 0; i < 3 * (N + 1) ** 2; i++) {
    const x = i % (N + 1), y = Math.floor(i / (N + 1)) % (N + 1)
    at.push(x / N, y / N, Math.floor(i / (N + 1) ** 2))
    if (x < N && y < N) index.push(i, i + 1, i + N + 1, i + 1, i + N + 2, i + N + 1)
  }
  const sheet = new Mesh(new BufferGeometry().setAttribute('position', new Float32BufferAttribute(at, 3)).setIndex(index), web), stage = new Scene().add(sheet), eye = new OrthographicCamera()
  sheet.frustumCulled = false
  prepare(renderer, target, sheet)
  stage.add(sheet)
  shared.uWeb.value = target.texture
  return () => { renderer.setRenderTarget(target); renderer.render(stage, eye); renderer.setRenderTarget(null) }
}

// Whether the card can paint numbers finer than a byte, which some browsers keep to themselves.
export const paintsFine = (renderer) => ['EXT_color_buffer_float', 'EXT_color_buffer_half_float'].some((name) => renderer.extensions.has(name))
// The colour of the open water the way the lens looks through each spot. Every paint fades into it, so it is worked out once per picture,
// at a quarter of the size, and looked up by all of them.
export function createVeil(renderer) {
  const target = new WebGLRenderTarget(1, 1, { depthBuffer: false, type: paintsFine(renderer) ? HalfFloatType : UnsignedByteType })
  const veil = wetPass({}, 'void main() { gl_FragColor = vec4(waterColor(normalize(vDir)), 1.0); }')
  // The tooth of the paper goes along: it only changes with the size of the canvas.
  const paper = new WebGLRenderTarget(1, 1, { depthBuffer: false, format: RedFormat, minFilter: NearestFilter, magFilter: NearestFilter })
  const tooth = wetPass({}, 'void main() { vec2 p = gl_FragCoord.xy; gl_FragColor = vec4(noise(vec3(p * 0.45, 1.0)) * 0.5 + noise(vec3(p * 0.16, 7.0)) * 0.5); }')
  renderer.domElement.addEventListener('webglcontextlost', () => paper.setSize(1, 1))
  const draw = painter(renderer, target, veil, tooth), size = new Vector2()
  shared.uVeil.value = target.texture
  shared.uTooth.value = paper.texture
  // Call it before each picture. width, height: of the corner it fills, if not the whole canvas.
  return (camera, width, height) => {
    renderer.getDrawingBufferSize(size)
    if (paper.width !== size.x || paper.height !== size.y) { paper.setSize(size.x, size.y); draw(tooth, paper) }
    if (width) size.set(width, height)
    target.setSize(Math.ceil(size.x / 4), Math.ceil(size.y / 4))
    shared.uPixel.value.set(1 / size.x, 1 / size.y)
    shared.uInCave.value = caveDark(camera.position)
    draw(veil, target, camera)
    renderer.setRenderTarget(null)
  }
}

// Marked as an XR target so colours are written exactly as they are for the screen, with the same shaders.
const like = (options) => {
  const target = Object.assign(new WebGLRenderTarget(1, 1, options), { isXRRenderTarget: true })
  Object.assign(target.texture, { colorSpace: SRGBColorSpace, internalFormat: 'RGBA8' })
  return target
}
// The shadows of whatever swims by, for the best level: its depth around the lens as the sun sees it, taken anew for each picture.
// among: gives those who swim. They wear their own paints, because those are what moves them, so the target takes the same colours.
export function createPassing(renderer, among) {
  const { wide, deep } = PASSING, SIZE = 1536, eye = new OrthographicCamera(-wide, wide, wide, -wide, 1, deep), stage = new Scene()
  const target = like({}), at = new Vector3(), right = new Vector3(), up = new Vector3(), { uSun, uShade, uPassing, uPassingAt } = shared
  target.setSize(SIZE, SIZE)
  target.depthTexture = compared(SIZE, SIZE)
  eye.up.set(0, 0, 1)
  eye.lookAt(at.copy(uSun.value).negate())
  eye.matrix.makeRotationFromQuaternion(eye.quaternion).extractBasis(right, up, at)
  return (camera) => {
    // Around a spot ahead of the lens, in whole points of the picture, or the edges of the shadows would crawl.
    camera.getWorldDirection(at).setY(0).setLength(wide - 7).add(camera.position)
    const step = (way) => { const d = at.dot(way), whole = (wide * 2) / SIZE; at.addScaledVector(way, Math.round(d / whole) * whole - d) }
    step(right)
    step(up)
    eye.position.copy(at).addScaledVector(uSun.value, deep * 0.6)
    eye.updateMatrixWorld()
    uPassingAt.value.makeTranslation(0.5, 0.5, 0.5).scale(at.setScalar(0.5)).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse)
    stage.children = among()
    // Nobody may read the picture that is being taken.
    uPassing.value = uShade.value
    renderer.setRenderTarget(target)
    renderer.render(stage, eye)
    renderer.setRenderTarget(null)
    uPassing.value = target.depthTexture
  }
}
// Only what the shaders mark as glowing gets a halo. A plain bright-pass would also wash out the sand.
// strong: this computer may get as far as the best levels, so what they take is built along with the rest.
export function createBloom(renderer, strong) {
  const full = like({ samples: 4, resolveDepthBuffer: false }), small = like({ depthBuffer: false })
  const soft = [4, 14].map((by) => ({ by, a: new WebGLRenderTarget(1, 1, { depthBuffer: false }), b: new WebGLRenderTarget(1, 1, { depthBuffer: false }) }))
  // uSoft: on the best level the threads of sunlight, almost white, spill a little as well.
  const pick = pass({ uFrom: { value: null }, uStep: { value: new Vector2() }, uSoft: { value: 0 } }, `uniform sampler2D uFrom; uniform vec2 uStep; uniform float uSoft; void main() {
    vec3 c = vec3(0.0);
    for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) {
      vec4 t = texture2D(uFrom, vUv + (vec2(i, j) - 1.5) * 0.25 * uStep);
      c += t.rgb * max(max(0.0, t.a * 2.0 - 1.0), uSoft * smoothstep(0.84, 1.0, dot(t.rgb, vec3(0.3, 0.5, 0.2))));
    }
    gl_FragColor = vec4(c / 16.0, 1.0); }`)
  const blur = pass({ uFrom: { value: null }, uStep: { value: new Vector2() } }, `uniform sampler2D uFrom; uniform vec2 uStep; void main() {
    vec3 c = texture2D(uFrom, vUv).rgb * 0.227;
    c += (texture2D(uFrom, vUv + uStep * 1.385).rgb + texture2D(uFrom, vUv - uStep * 1.385).rgb) * 0.316;
    c += (texture2D(uFrom, vUv + uStep * 3.231).rgb + texture2D(uFrom, vUv - uStep * 3.231).rgb) * 0.0702;
    gl_FragColor = vec4(c, 1.0); }`)
  // Volumetric light: how much sun crosses the water between the lens and the first solid thing. The waves let it through in
  // shafts and the reef stops them; both come from pictures that already exist. A quarter of the size is enough for something this soft.
  const thin = new WebGLRenderTarget(1, 1, { depthBuffer: false })
  const shafts = wetPass({ uFrom: { value: full.texture } }, /* glsl */ `uniform sampler2D uFrom; void main() {
    float much = uSunny * (1.0 - uMurk) * (1.0 - uInCave);
    if (much <= 0.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
    vec3 dir = normalize(vDir);
    ivec2 at = ivec2(gl_FragCoord.xy) * 4 + 1;
    float deep = away(texelFetch(uFrom, at, 0).a);
    // For what glows, the nearest spot that says how far it is answers. Without this, a dark line runs along every faint glow.
    for (int i = 0; i < 12 && deep < 0.0; i++) {
      int off = (8 << (i >> 2)) * ((i & 2) == 0 ? 1 : -1);
      ivec2 to = at + ((i & 1) == 0 ? ivec2(off, 0) : ivec2(0, off));
      deep = away(texelFetch(uFrom, clamp(to, ivec2(0), textureSize(uFrom, 0) - 1), 0).a);
    }
    if (deep < 0.0) deep = 12.0;
    float reach = max(0.0, min(deep, 40.0) - 5.0), sum = 0.0;
    // Four neighbours begin at different depths and are blended later, which is worth four times the steps.
    float first = 0.125 + dot(mod(floor(gl_FragCoord.xy), 2.0), vec2(0.5, 0.25));
    for (int i = 0; i < 14; i++) {
      // It begins in front of the fish: a shaft around the lens would only turn the whole picture pale.
      float t = 5.0 + reach * (float(i) + first) / 14.0;
      vec3 p = cameraPosition + dir * t;
      float up = SURFACE - p.y;
      vec2 top = p.xz + uBeam.xz / uBeam.y * up;
      float waves = noise(vec3(top * 0.2, uTime * 0.14)) * 0.65 + noise(vec3(top * 0.7, uTime * 0.3)) * 0.35, gap = smoothstep(0.56, 0.66, waves);
      float lit = textureLod(uShade, (uShadeAt * vec4(p, 1.0)).xyz - vec3(0.0, 0.0, 0.003), 0.0);
      // Less the light of an average stretch: a long look would add up to a white veil instead of shafts.
      sum += (gap * lit - 0.15) * exp(-max(up, 0.0) * 0.045 - t * 0.04) * step(0.0, up) * smoothstep(5.0, 14.0, t);
      // The three shafts that reach the deep, in strands.
      if (cameraPosition.y < -12.0 && cameraPosition.z > 115.0) sum += pooled(shaftAt(p), waves) * smoothstep(0.3, 0.68, waves) * 0.3 * exp(-t * 0.03) * smoothstep(5.0, 14.0, t);
    }
    float a = smoothstep(0.02, 0.35, 1.0 - exp(-sum * reach * 0.0086)) * 0.5;
    gl_FragColor = vec4(a * much, deep / 64.0, 0.0, 1.0); }`)
  // On the best level twice as fine, in curtains that hang from each thread of the web of light, cut by whatever swims by. The third number
  // is ambient occlusion: how much of what a spot could see is hidden by what stands close around it.
  const FAR = 'uniform highp sampler2D uDepth; float far(ivec2 p) { return 60.0 / (600.0 - 599.9 * texelFetch(uDepth, p, 0).r); }'
  const rich = wetPass({ uDepth: { value: null } }, /* glsl */ `${FAR}
    ivec2 size;
    vec3 right, up;
    vec3 spot(ivec2 p) { vec2 off = (vec2(p) + 0.5) / vec2(size) - vUv; return (vDir + right * off.x + up * off.y) * far(p); }
    void main() {
      size = textureSize(uDepth, 0);
      right = dFdx(vDir) / dFdx(vUv.x);
      up = dFdy(vDir) / dFdy(vUv.y);
      ivec2 last = size - 1, at = min(ivec2(vUv * vec2(size)), last), cell = ivec2(gl_FragCoord.xy);
      vec3 here = spot(at), dir = normalize(vDir);
      float z = far(at), deep = length(here);
      // Sixteen neighbours begin at sixteen different places and are averaged afterwards.
      int k = cell.x ^ cell.y;
      float dice = (float((k & 1) << 3 | (cell.y & 1) << 2 | (k & 2) | (cell.y & 2) >> 1) + 0.5) / 16.0, dark = 0.0;
      if (z < 60.0) {
        vec3 a = here - spot(max(at - ivec2(1, 0), ivec2(0))), b = spot(min(at + ivec2(1, 0), last)) - here, c = here - spot(max(at - ivec2(0, 1), ivec2(0))), d = spot(min(at + ivec2(0, 1), last)) - here;
        vec3 N = normalize(cross(dot(a, a) < dot(b, b) && at.x > 0 || at.x == last.x ? a : b, dot(c, c) < dot(d, d) && at.y > 0 || at.y == last.y ? c : d));
        const float REACH = 1.5;
        vec2 span = REACH / (z * vec2(length(right), length(up)));
        span *= min(1.0, 0.25 / span.y);
        for (int i = 0; i < 16; i++) {
          float t = (float(i) + dice) / 16.0, turn = (float(i) + dice) * 2.399963;
          vec3 off = spot(clamp(ivec2((vUv + vec2(cos(turn), sin(turn)) * span * t) * vec2(size)), ivec2(0), last)) - here;
          float far2 = dot(off, off);
          dark += max(0.0, dot(off, N) / sqrt(far2 + 1e-4) - 0.12) * max(0.0, 1.0 - far2 / (REACH * REACH));
        }
        dark = min(1.0, dark / 16.0 * 3.6);
      }
      float much = uSunny * (1.0 - uMurk) * (1.0 - uInCave), sum = 0.0;
      if (much > 0.0) {
        float reach = max(0.0, min(deep, 44.0) - 3.0);
        for (int i = 0; i < 16; i++) {
          float t = 3.0 + reach * (float(i) + dice) / 16.0;
          vec3 p = cameraPosition + dir * t;
          float over = SURFACE - p.y;
          vec2 top = p.xz + uBeam.xz / uBeam.y * over;
          float waves = noise(vec3(top * 0.2, uTime * 0.14)) * 0.65 + noise(vec3(top * 0.7, uTime * 0.3)) * 0.35, gap = smoothstep(0.5, 0.7, waves);
          float lit = textureLod(uShade, (uShadeAt * vec4(p, 1.0)).xyz - vec3(0.0, 0.0, 0.003), 0.0) * (1.0 - crossed(p));
          float thread = min(textureLod(uWeb, (p.xz - uSun.xz / uSun.y * p.y) / 9.0, 2.0).g * 5.0, 4.0);
          sum += (gap * lit * (0.35 + 0.65 * thread) - 0.17) * exp(-max(over, 0.0) * 0.045 - t * 0.04) * step(0.0, over) * smoothstep(3.0, 12.0, t);
          if (cameraPosition.y < -12.0 && cameraPosition.z > 115.0) sum += pooled(shaftAt(p), waves) * smoothstep(0.3, 0.68, waves) * 0.3 * exp(-t * 0.03) * smoothstep(5.0, 14.0, t);
        }
        sum = smoothstep(0.0, 0.34, 1.0 - exp(-sum * reach * 0.0095)) * 0.55 * much;
      }
      gl_FragColor = vec4(sum, deep / 64.0, dark, 1.0); }`)
  const calm = pass({ uFrom: { value: null } }, /* glsl */ `uniform highp sampler2D uFrom; void main() {
    ivec2 at = ivec2(gl_FragCoord.xy), last = textureSize(uFrom, 0) - 1;
    float deep = texelFetch(uFrom, at, 0).g;
    vec3 sum = vec3(0.0);
    for (int i = 0; i < 16; i++) {
      vec3 s = texelFetch(uFrom, clamp(at + ivec2(i & 3, i >> 2) - 2, ivec2(0), last), 0).rgb;
      sum += vec3(s.r, s.b, 1.0) / (0.05 + abs(s.g - deep) / deep);
    }
    gl_FragColor = vec4(sum.x / sum.z, deep, sum.y / sum.z, 1.0); }`)
  const fine = [0, 1].map(() => new WebGLRenderTarget(1, 1, { depthBuffer: false, type: HalfFloatType }))
  const join = wetPass({ uFrom: { value: full.texture }, uNear: { value: soft[0].a.texture }, uWide: { value: soft[1].a.texture }, uThin: { value: thin.texture }, uStep: { value: new Vector2() }, uDepth: { value: null } }, /* glsl */ `
    ${FAR} uniform sampler2D uFrom, uNear, uWide; uniform highp sampler2D uThin; uniform vec2 uStep;
    vec3 near(int x, int y) { return texelFetch(uFrom, clamp(ivec2(gl_FragCoord.xy) + ivec2(x, y), ivec2(0), textureSize(uFrom, 0) - 1), 0).rgb; }
    void main() {
    vec3 halo = (texture2D(uNear, vUv).rgb * 0.6 + texture2D(uWide, vUv).rgb * 1.1) * (0.55 + 0.45 * uGlow);
    // Only the neighbours that are as far away as this spot count, so the light keeps the outline of what stands before it.
    // What glows takes from all of them.
    vec4 here = texture2D(uFrom, vUv);
    // Painted with more points than the canvas has, each of those takes the average of what it covers.
    if (uRich > 0.0) {
      vec2 off = 0.5 * (vec2(dFdx(vUv.x), dFdy(vUv.y)) - 1.0 / vec2(textureSize(uFrom, 0)));
      here = 0.25 * (textureLod(uFrom, vUv + off, 0.0) + textureLod(uFrom, vUv - off, 0.0) + textureLod(uFrom, vUv + vec2(off.x, -off.y), 0.0) + textureLod(uFrom, vUv - vec2(off.x, -off.y), 0.0));
    }
    // To be enlarged, see below: a little sharper first, as far as no spot gets darker or lighter than those around it.
    if (uMask > 0.5) {
      vec3 up = near(0, 1), left = near(-1, 0), right = near(1, 0), down = near(0, -1), low = min(min(up, down), min(left, right)), high = max(max(up, down), max(left, right));
      vec3 room = max(-min(low, here.rgb) / (4.0 * high + 1e-4), (1.0 - max(high, here.rgb)) / (4.0 * low - 4.0001));
      float k = 0.4 * clamp(max(room.r, max(room.g, room.b)), -0.1875, 0.0);
      here.rgb = (here.rgb + (up + left + right + down) * k) / (1.0 + 4.0 * k);
    }
    float deep = away(here.a) / 64.0, close = 0.01;
    if (uRich > 0.0) { deep = length(vDir) * far(ivec2(vUv * vec2(textureSize(uDepth, 0)))) / 64.0; close = 0.002; }
    vec3 sum = vec3(0.0);
    // Where the sun does not come there is nothing to add.
    if (uRich > 0.0 || uSunny * (1.0 - uMurk) * (1.0 - uInCave) > 0.0) {
      for (int i = 0; i < 4; i++) {
        vec3 s = textureLod(uThin, vUv + (vec2(i & 1, i >> 1) - 0.5) * uStep, 0.0).rgb;
        sum += vec3(s.r, s.b, 1.0) / (close + (deep < 0.0 ? 0.0 : abs(s.g - deep)));
      }
      sum /= sum.z;
    }
    // Less light between things that stand close, as far as the haze lets it be seen. What glows does not mind.
    if (uRich > 0.0) here.rgb *= mix(vec3(1.0), vec3(0.30, 0.30, 0.52), sum.y * exp(-pow(deep * 64.0, 1.5) * 0.0172) * (1.0 - max(0.0, here.a * 2.0 - 1.0)));
    vec3 c = mix(here.rgb, sqrt(mix(uWater[2], vec3(1.0, 0.97, 0.85), 0.45)), sum.x) * (1.0 + paper() * 0.45);
    gl_FragColor = vec4(1.0 - (1.0 - c) * (1.0 - min(halo, 1.0)), 1.0); }`)
  // Painted with fewer points than the canvas has, the picture is enlarged along its edges instead of across them, which suits flat colours:
  // four looks around a point tell which way the edge runs, two along it are taken in, and two across it make it crisp.
  const enlarge = wetPass({ uFrom: { value: small.texture } }, /* glsl */ `uniform sampler2D uFrom;
    #define T(off) textureLod(uFrom, vUv + (off) * px, 0.0).rgb
    void main() {
      vec2 px = 1.0 / vec2(textureSize(uFrom, 0));
      vec3 c = T(vec2(0.0)), a = T(vec2(-0.5)), b = T(vec2(0.5, -0.5)), d = T(vec2(-0.5, 0.5)), e = T(vec2(0.5)), low = min(min(a, b), min(d, e)), high = max(max(a, b), max(d, e)), gap = high - low;
      // Most of a picture painted in washes has no edge to follow.
      if (max(gap.r, max(gap.g, gap.b)) > 0.04) {
        vec4 light = vec3(0.5, 1.0, 0.5) * mat4x3(a, b, d, e);
        vec2 way = vec2(light.y + light.w - light.x - light.z, light.z + light.w - light.x - light.y);
        way *= inversesqrt(dot(way, way) + 1e-5);
        vec2 along = vec2(-way.y, way.x) * 0.5;
        vec3 on = (2.0 * c + T(along) + T(-along)) * 0.25;
        c = clamp(on + 0.6 * (on - 0.5 * (T(way * 1.2) + T(-way * 1.2))), min(low, c), max(high, c));
      }
      gl_FragColor = vec4(c * (1.0 + paper() * 0.45), 1.0); }`)
  const draw = painter(renderer, thin, pick, blur, shafts, ...(strong ? [rich, calm] : [])), finish = painter(renderer, null, join, enlarge)
  const whole = new Vector2(), size = new Vector2(), canvas = renderer.domElement
  // How many points a level of quality paints, in millions. The best one paints two for each one of the screen, so that the finest nets have
  // soft edges.
  const painted = ({ points, over = 1 }) => Math.min(points, (canvas.clientWidth * canvas.clientHeight * Math.min(devicePixelRatio, 2) ** 2 * over) / 1e6)
  return {
    size, painted,
    // Fits the canvas to the window. Returns how many points are painted each way for every one of the page.
    resize(level) {
      const { clientWidth: w, clientHeight: h } = canvas, best = !!level.rich
      // The canvas has as many points as the screen, up to twice those that are painted each way: past that nobody sees what enlarging adds.
      const dpr = Math.sqrt((painted(level) * 1e6) / (w * h)), wide = Math.min(devicePixelRatio, 2, dpr * 2), share = dpr / wide
      renderer.setPixelRatio(wide)
      renderer.setSize(w, h, false)
      renderer.getDrawingBufferSize(whole)
      size.copy(whole).multiplyScalar(share).ceil()
      if (best !== !!full.depthTexture) {
        full.dispose()
        full.depthTexture?.dispose()
        full.depthTexture = best ? new DepthTexture(1, 1, UnsignedIntType) : null
        full.resolveDepthBuffer = best
        join.uniforms.uDepth.value = rich.uniforms.uDepth.value = full.depthTexture
        join.uniforms.uThin.value = (best ? fine[1] : thin).texture
        shared.uRich.value = +best
      }
      full.setSize(size.x, size.y)
      small.setSize(...(share < 1 ? [size.x, size.y] : [1, 1]))
      const by = best ? 2 : 4
      for (const t of best ? fine : [thin]) t.setSize(Math.ceil(size.x / by), Math.ceil(size.y / by))
      join.uniforms.uStep.value.set(by / size.x, by / size.y)
      for (const s of soft) for (const t of [s.a, s.b]) t.setSize(Math.ceil(Math.min(size.x, whole.x) / s.by), Math.ceil(Math.min(size.y, whole.y) / s.by))
      return dpr
    },
    render(scene, camera) {
      shared.uMask.value = 1
      renderer.setRenderTarget(full)
      renderer.render(scene, camera)
      shared.uMask.value = 0
      let from = full.texture
      for (const { a, b } of soft) {
        pick.uniforms.uFrom.value = from
        pick.uniforms.uSoft.value = from === full.texture ? shared.uRich.value * 0.5 : 0
        pick.uniforms.uStep.value.set(1 / a.width, 1 / a.height)
        draw(pick, a)
        blur.uniforms.uFrom.value = a.texture
        blur.uniforms.uStep.value.set(1 / a.width, 0)
        draw(blur, b)
        blur.uniforms.uFrom.value = b.texture
        blur.uniforms.uStep.value.set(0, 1 / a.height)
        draw(blur, a)
        from = a.texture
      }
      if (shared.uRich.value) {
        draw(rich, fine[0], camera)
        calm.uniforms.uFrom.value = fine[0].texture
        draw(calm, fine[1])
      } else draw(shafts, thin, camera)
      if (size.x >= whole.x) return finish(join, null, camera)
      // The tooth of the paper goes on after everything else, because it keeps its size.
      shared.uMask.value = 1
      finish(join, small, camera)
      shared.uMask.value = 0
      finish(enlarge, null)
    },
  }
}
