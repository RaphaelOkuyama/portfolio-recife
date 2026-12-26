// Light that is worth a texture: shadows painted once, shafts of sun in the water, and a halo around what glows.
import {
  DepthTexture, HalfFloatType, InstancedMesh, LessEqualCompare, LinearFilter, LinearMipmapLinearFilter, Mesh, NearestFilter, OrthographicCamera, PlaneGeometry, RedFormat, RepeatWrapping,
  Scene, ShaderMaterial, SRGBColorSpace, UnsignedByteType, UnsignedShortType, Vector2, Vector3, WebGLRenderTarget,
} from 'three'
import { common, shared, SHADE, wired } from './gouache.js'
import { caveDark, EDGE } from './world.js'

const CASTS = 1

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
  const depthTexture = new DepthTexture(size, size * 2, UnsignedShortType)
  depthTexture.compareFunction = LessEqualCompare
  depthTexture.minFilter = depthTexture.magFilter = LinearFilter
  const target = new WebGLRenderTarget(size, size * 2, { depthTexture, format: RedFormat })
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
  // vDir: where the lens looks through this spot, one unit deep.
  vertexShader: `varying vec2 vUv; varying vec3 vDir; void main() {
    vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0);
    vDir = vec3(position.xy / vec2(projectionMatrix[0][0], projectionMatrix[1][1]), -1.0) * mat3(viewMatrix); }`,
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

// The web of light that the waves focus on whatever is below. It repeats, so one small picture per frame
// serves every surface, and its smaller copies keep it calm in the distance.
export function createWeb(renderer) {
  const target = new WebGLRenderTarget(384, 384, { depthBuffer: false, format: RedFormat, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping, anisotropy: 4 })
  const web = pass({ uTime: shared.uTime }, /* glsl */ `uniform float uTime; void main() {
    vec2 p = vUv * 6.28318 - 250.0, i = p;
    float c = 0.0;
    for (int n = 0; n < 3; n++) {
      float t = uTime * 0.45 * (1.0 - 3.5 / float(n + 1));
      i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
      c += 1.0 / length(vec2(p.x * 0.005 / sin(i.x + t), p.y * 0.005 / cos(i.y + t)));
    }
    gl_FragColor = vec4(pow(abs(1.17 - pow(c / 3.0, 1.4)), 8.0)); }`)
  const draw = painter(renderer, target, web)
  shared.uWeb.value = target.texture
  return () => { draw(web, target); renderer.setRenderTarget(null) }
}

// The colour of the open water the way the lens looks through each spot. Every paint fades into it, so it is worked out once per picture,
// at a quarter of the size, and looked up by all of them.
export function createVeil(renderer) {
  const fine = ['EXT_color_buffer_float', 'EXT_color_buffer_half_float'].some((name) => renderer.extensions.has(name))
  const target = new WebGLRenderTarget(1, 1, { depthBuffer: false, type: fine ? HalfFloatType : UnsignedByteType })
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

// Only what the shaders mark as glowing gets a halo. A plain bright-pass would also wash out the sand.
export function createBloom(renderer) {
  // Marked as an XR target so colours are written exactly as they are for the screen, with the same shaders.
  const full = Object.assign(new WebGLRenderTarget(1, 1, { samples: 4, resolveDepthBuffer: false }), { isXRRenderTarget: true })
  full.texture.colorSpace = SRGBColorSpace
  full.texture.internalFormat = 'RGBA8'
  const soft = [4, 14].map((by) => ({ by, a: new WebGLRenderTarget(1, 1, { depthBuffer: false }), b: new WebGLRenderTarget(1, 1, { depthBuffer: false }) }))
  const pick = pass({ uFrom: { value: null }, uStep: { value: new Vector2() } }, `uniform sampler2D uFrom; uniform vec2 uStep; void main() {
    vec3 c = vec3(0.0);
    for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) {
      vec4 t = texture2D(uFrom, vUv + (vec2(i, j) - 1.5) * 0.25 * uStep);
      c += t.rgb * max(0.0, t.a * 2.0 - 1.0);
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
  const join = wetPass({ uFrom: { value: full.texture }, uNear: { value: soft[0].a.texture }, uWide: { value: soft[1].a.texture }, uThin: { value: thin.texture }, uStep: { value: new Vector2() } }, /* glsl */ `
    uniform sampler2D uFrom, uNear, uWide, uThin; uniform vec2 uStep; void main() {
    vec3 halo = (texture2D(uNear, vUv).rgb * 0.6 + texture2D(uWide, vUv).rgb * 1.1) * (0.55 + 0.45 * uGlow);
    // Only the neighbours that are as far away as this spot count, so the light keeps the outline of what stands before it.
    // What glows takes from all of them.
    vec4 here = texture2D(uFrom, vUv);
    float deep = away(here.a) / 64.0;
    vec2 sum = vec2(0.0);
    for (int i = 0; i < 4; i++) {
      vec2 s = texture2D(uThin, vUv + (vec2(i & 1, i >> 1) - 0.5) * uStep).rg;
      sum += vec2(s.r, 1.0) / (0.01 + (deep < 0.0 ? 0.0 : abs(s.g - deep)));
    }
    vec3 c = mix(here.rgb, sqrt(mix(uWater[2], vec3(1.0, 0.97, 0.85), 0.45)), sum.x / sum.y) * (1.0 + paper() * 0.45);
    gl_FragColor = vec4(1.0 - (1.0 - c) * (1.0 - min(halo, 1.0)), 1.0); }`)
  const draw = painter(renderer, thin, pick, blur, shafts), toScreen = painter(renderer, null, join)
  const size = new Vector2()
  return {
    resize() {
      renderer.getDrawingBufferSize(size)
      full.setSize(size.x, size.y)
      thin.setSize(Math.ceil(size.x / 4), Math.ceil(size.y / 4))
      join.uniforms.uStep.value.set(1 / thin.width, 1 / thin.height)
      for (const s of soft) for (const t of [s.a, s.b]) t.setSize(Math.ceil(size.x / s.by), Math.ceil(size.y / s.by))
    },
    render(scene, camera) {
      shared.uMask.value = 1
      renderer.setRenderTarget(full)
      renderer.render(scene, camera)
      shared.uMask.value = 0
      let from = full.texture
      for (const { a, b } of soft) {
        pick.uniforms.uFrom.value = from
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
      draw(shafts, thin, camera)
      toScreen(join, null, camera)
    },
  }
}
