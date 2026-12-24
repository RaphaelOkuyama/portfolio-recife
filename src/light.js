// Light that is worth a texture: shadows painted once, and a halo around what glows.
import {
  DepthTexture, LessEqualCompare, LinearFilter, LinearMipmapLinearFilter, Mesh, OrthographicCamera, PlaneGeometry, RedFormat, RepeatWrapping, Scene, ShaderMaterial,
  SRGBColorSpace, UnsignedIntType, Vector2, Vector3, WebGLRenderTarget,
} from 'three'
import { shared, SHADE } from './gouache.js'
import { EDGE } from './world.js'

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
  const depthTexture = new DepthTexture(size, size * 2, UnsignedIntType)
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
  shared.uShade.value = depthTexture
  shared.uShadeAt.value.makeTranslation(0.5, 0.5, 0.5).scale(new Vector3(0.5, 0.5, 0.5))
    .multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse)
  let taken = false
  return (casters) => {
    const each = (change) => { for (const root of casters) root.traverse((o) => { if (o.isMesh && !o.userData.noShade) change(o.layers) }) }
    each((layers) => layers.enable(CASTS))
    scene.overrideMaterial = flat
    renderer.setRenderTarget(target)
    renderer.autoClear = !taken
    taken = true
    renderer.render(scene, eye)
    renderer.setRenderTarget(null)
    renderer.autoClear = true
    scene.overrideMaterial = null
    each((layers) => layers.disable(CASTS))
  }
}

const pass = (uniforms, body) => new ShaderMaterial({
  depthTest: false, depthWrite: false, uniforms,
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `varying vec2 vUv; ${body}`,
})
// Draws one material over a whole target.
function painter(renderer) {
  const sheet = new Mesh(new PlaneGeometry(2, 2)), stage = new Scene().add(sheet), flat = new OrthographicCamera()
  sheet.frustumCulled = false
  return (material, target) => {
    sheet.material = material
    renderer.setRenderTarget(target)
    renderer.render(stage, flat)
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
  const draw = painter(renderer)
  shared.uWeb.value = target.texture
  return () => { draw(web, target); renderer.setRenderTarget(null) }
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
      c += t.rgb * t.a;
    }
    gl_FragColor = vec4(c / 16.0, 1.0); }`)
  const blur = pass({ uFrom: { value: null }, uStep: { value: new Vector2() } }, `uniform sampler2D uFrom; uniform vec2 uStep; void main() {
    vec3 c = texture2D(uFrom, vUv).rgb * 0.227;
    c += (texture2D(uFrom, vUv + uStep * 1.385).rgb + texture2D(uFrom, vUv - uStep * 1.385).rgb) * 0.316;
    c += (texture2D(uFrom, vUv + uStep * 3.231).rgb + texture2D(uFrom, vUv - uStep * 3.231).rgb) * 0.0702;
    gl_FragColor = vec4(c, 1.0); }`)
  const join = pass({ uFrom: { value: full.texture }, uNear: { value: soft[0].a.texture }, uWide: { value: soft[1].a.texture }, uGlow: shared.uGlow },
    `uniform sampler2D uFrom, uNear, uWide; uniform float uGlow; void main() {
    vec3 halo = (texture2D(uNear, vUv).rgb * 0.6 + texture2D(uWide, vUv).rgb * 1.1) * (0.55 + 0.45 * uGlow);
    vec3 c = texture2D(uFrom, vUv).rgb;
    gl_FragColor = vec4(1.0 - (1.0 - c) * (1.0 - min(halo, 1.0)), 1.0); }`)
  const draw = painter(renderer)
  const size = new Vector2()
  return {
    resize() {
      renderer.getDrawingBufferSize(size)
      full.setSize(size.x, size.y)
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
      draw(join, null)
    },
  }
}
