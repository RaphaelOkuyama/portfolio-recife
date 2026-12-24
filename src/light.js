// Light that is worth a texture: shadows painted once, and a halo around what glows.
import {
  DepthTexture, LessEqualCompare, LinearFilter, Mesh, OrthographicCamera, PlaneGeometry, RedFormat, Scene, ShaderMaterial,
  SRGBColorSpace, UnsignedIntType, Vector2, Vector3, WebGLRenderTarget,
} from 'three'
import { shared, SHADE } from './gouache.js'
import { EDGE } from './world.js'

const CASTS = 1

// The sun never moves and neither does the reef, so one picture taken from the sun serves the whole visit.
export function bakeShade(renderer, scene, casters, size) {
  for (const root of casters) root.traverse((o) => { if (o.isMesh && !o.userData.noShade) o.layers.enable(CASTS) })
  const eye = new OrthographicCamera(-SHADE.x, SHADE.x, SHADE.y, -SHADE.y, 1, SHADE.deep)
  eye.position.set(0, -15, EDGE.z).addScaledVector(shared.uSun.value, SHADE.deep / 2)
  eye.up.set(0, 0, 1)
  eye.lookAt(0, -15, EDGE.z)
  eye.layers.set(CASTS)
  const depthTexture = new DepthTexture(size, size * 2, UnsignedIntType)
  depthTexture.compareFunction = LessEqualCompare
  depthTexture.minFilter = depthTexture.magFilter = LinearFilter
  const target = new WebGLRenderTarget(size, size * 2, { depthTexture, format: RedFormat })
  scene.overrideMaterial = new ShaderMaterial({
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
  renderer.setRenderTarget(target)
  renderer.render(scene, eye)
  renderer.setRenderTarget(null)
  scene.overrideMaterial = null
  shared.uShade.value = depthTexture
  shared.uShadeAt.value.makeTranslation(0.5, 0.5, 0.5).scale(new Vector3(0.5, 0.5, 0.5))
    .multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse)
}

// Only what the shaders mark as glowing gets a halo. A plain bright-pass would also wash out the sand.
export function createBloom(renderer) {
  // Marked as an XR target so colours are written exactly as they are for the screen, with the same shaders.
  const full = Object.assign(new WebGLRenderTarget(1, 1, { samples: 4, resolveDepthBuffer: false }), { isXRRenderTarget: true })
  full.texture.colorSpace = SRGBColorSpace
  full.texture.internalFormat = 'RGBA8'
  const soft = [4, 14].map((by) => ({ by, a: new WebGLRenderTarget(1, 1, { depthBuffer: false }), b: new WebGLRenderTarget(1, 1, { depthBuffer: false }) }))
  const pass = (uniforms, body) => new ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `varying vec2 vUv; ${body}`,
  })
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
  const sheet = new Mesh(new PlaneGeometry(2, 2), join)
  sheet.frustumCulled = false
  const stage = new Scene().add(sheet)
  const flat = new OrthographicCamera()
  const draw = (material, target) => {
    sheet.material = material
    renderer.setRenderTarget(target)
    renderer.render(stage, flat)
  }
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
