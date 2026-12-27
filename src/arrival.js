// The first seconds. From above, the water hides the whole reef, so the first screen comes without it. The graphics card needs seconds to
// build the shaders the first time, and whatever is drawn before its own is ready holds the picture still. So they are built in the
// background, each look is drawn once where nobody sees it, and only then does it join. A dive waits for them over the water, see plunge
// in main.js, but not for long: on a slow computer the last ones join while the visitor swims.
const pause = () => new Promise((go) => setTimeout(go, 4))
// The browser paints the page with shaders too, and they stand in the same line. All at once, ours held the whole page for two seconds,
// and for nine on a weaker computer.
const LINE = Math.min(10, Math.max(2, Math.floor((navigator.hardwareConcurrency || 4) * 0.6)))
// For about so long, in ms, the driver goes on with a shader that the browser already calls ready.
const SETTLE = 1000

// Firefox does not tell when a shader is ready, and three then takes each one for ready at once. It also builds them one after the other,
// in the same line as the pictures, and whoever asks about one waits for the whole line: that held the page for twelve seconds. There a
// fence behind each one tells without holding anybody, the next one gets in line only after that one was drawn, and in between the picture
// runs for as many times as long as the last one took as rest says.
export function createArrival(renderer, scene, camera, rest) {
  const asleep = new Set(), queue = []
  const gl = renderer.getContext(), tells = renderer.extensions.has('KHR_parallel_shader_compile')
  let fence = null, began = 0, took = 0, over = 0, waited = false
  function through() {
    if (fence && gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.UNSIGNALED) {
      fence = null
      over = performance.now()
      took = over - began
    }
    return !fence
  }
  const ready = (programs) => tells ? programs.every((p) => p.isReady()) : through()
  const building = () => tells ? renderer.info.programs.filter((p) => !p.isReady()).length : queue.length + !through()
  const room = () => tells ? building() < LINE : !building() && performance.now() - over >= took * rest()
  const looks = (groups) => {
    const found = new Map()
    for (const group of groups) group.traverse((o) => { if (o.material) found.set(o.material, [...(found.get(o.material) ?? []), o]) })
    return [...found]
  }
  // Draws one piece, in sight or not, and lets its look join. The real picture of the same frame covers it.
  function rehearse(o) {
    const { visible, frustumCulled, count } = o, { mask } = o.layers
    o.visible = o.material.visible = true
    asleep.delete(o.material)
    o.frustumCulled = false
    o.layers.mask = camera.layers.mask
    if (o.isInstancedMesh) o.count = 1
    renderer.render(o, camera)
    o.visible = visible
    o.frustumCulled = frustumCulled
    o.layers.mask = mask
    if (o.isInstancedMesh) o.count = count
  }
  return {
    // For how many seconds a dive hangs over the water at most.
    patience: tells ? 4 : 8,
    // By material, because many pieces come and go for reasons of their own.
    hide(groups) { for (const [look] of looks(groups)) { look.visible = false; asleep.add(look) } },
    reveal() { for (const look of asleep) look.visible = true; asleep.clear() },
    // Lets each look of these groups join as soon as it is ready, and resolves with the last one. shapes: a promise of what they still miss.
    async call(groups, shapes) {
      let armed = false
      Promise.resolve(shapes).then(() => { armed = true })
      const waiting = looks(groups).filter(([look]) => asleep.has(look))
      // Side by side, the longest go first, or a few slow ones would keep everyone waiting at the end.
      if (tells) waiting.sort(([a], [b]) => b.fragmentShader.length - a.fragmentShader.length)
      let built = []
      while (waiting.length || built.length) {
        const now = performance.now(), busy = building()
        built = built.filter((b) => {
          if (!ready(b.programs)) return true
          b.since ||= now
          if (!armed || (busy && now - b.since < SETTLE)) return true
          queue.push(...b.pieces.map((o) => () => rehearse(o)))
        })
        if (waiting.length && room()) {
          const [look, pieces] = waiting.shift()
          began = performance.now()
          for (const o of pieces) renderer.compile(o, camera, scene)
          if (!tells) { fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush() }
          built.push({ pieces, programs: [...renderer.properties.get(look).programs.values()], since: 0 })
        }
        await pause()
      }
      await new Promise((done) => { queue.push(done) })
    },
    // Call it before each picture: a few pieces at a time. Says whether it drew.
    step() {
      const start = performance.now(), { length } = queue
      for (let i = 0; i < 12 && queue.length && performance.now() - start < 8; i++) queue.shift()()
      return queue.length < length
    },
    // Whether the last picture stood in line behind a shader, and so says nothing about how fast the card is.
    waited() {
      const before = waited
      waited = !through()
      return before || waited
    },
  }
}
