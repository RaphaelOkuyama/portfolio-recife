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

export function createArrival(renderer, scene, camera) {
  const asleep = new Set(), queue = []
  const building = () => renderer.info.programs.filter((p) => !p.isReady()).length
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
    // By material, because many pieces come and go for reasons of their own.
    hide(groups) { for (const [look] of looks(groups)) { look.visible = false; asleep.add(look) } },
    reveal() { for (const look of asleep) look.visible = true; asleep.clear() },
    // Lets each look of these groups join as soon as it is ready, and resolves with the last one. shapes: a promise of what they still miss.
    async call(groups, shapes) {
      let armed = false
      Promise.resolve(shapes).then(() => { armed = true })
      // The longest first, or a few slow ones would keep everyone waiting at the end.
      const waiting = looks(groups).filter(([look]) => asleep.has(look)).sort(([a], [b]) => b.fragmentShader.length - a.fragmentShader.length)
      let built = []
      while (waiting.length || built.length) {
        if (waiting.length && building() < LINE) {
          const [look, pieces] = waiting.shift()
          for (const o of pieces) renderer.compile(o, camera, scene)
          built.push({ pieces, programs: [...renderer.properties.get(look).programs.values()], since: 0 })
        }
        const now = performance.now(), busy = building()
        built = built.filter((b) => {
          if (b.programs.some((p) => !p.isReady())) return true
          b.since ||= now
          if (!armed || (busy && now - b.since < SETTLE)) return true
          queue.push(...b.pieces.map((o) => () => rehearse(o)))
        })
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
  }
}
