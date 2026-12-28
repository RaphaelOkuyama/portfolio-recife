// Picks how much to draw. The art never changes: only sharpness, reach and how many small things there are.
// points: how many are painted at most, in millions, however large the window is; the picture is enlarged from there, see light.js.
// over: up to how many for each one of the screen, or one. fine: the sand has its relief near the lens. rich: what only a strong graphics
// card can do.
export const LEVELS = [
  { points: 8.3, over: 2, reach: 1.25, specks: 2, fish: 1.6, fine: true, rich: true },
  { points: 8.3, reach: 1.25, specks: 2, fish: 1.6, fine: true, rich: true },
  { points: 8.3, reach: 1, specks: 1, fish: 1, fine: true },
  { points: 1.2, reach: 1, specks: 0.8, fish: 0.8, fine: true },
  { points: 0.8, reach: 0.9, specks: 0.6, fish: 0.65, fine: true },
  { points: 0.5, reach: 0.8, specks: 0.5, fish: 0.5 },
  { points: 0.3, reach: 0.65, specks: 0.4, fish: 0.4 },
]
// A picture that takes longer than this, in ms, is too much for the card. The best levels leave it more room, for fast screens and quiet fans.
const TOO_MUCH = 14.5, TOO_RICH = 12
const SLOW = 1000 / 48, FAST = 1000 / 55
// What a picture costs on each level, in ms on the weakest card at hand: so much for each million points, and so much whatever their number.
const load = ({ rich }, points) => (rich ? 9 + 16 * points : 6 + 7.9 * points)
const sum = (list) => list.reduce((all, one) => all + one, 0)
// An average that a single hiccup does not move.
const even = (list) => (sum(list) - Math.max(...list)) / (list.length - 1)

// Call the result before each picture with the seconds since the last one and, where the browser tells, the ms the card took for one. From
// a level that is too much it goes straight to one the card can hold. It climbs as far as best while the next level still promises 60
// pictures per second, over those that would be child's play and else one by one. A level that turns out too much after a climb is not
// tried anymore.
// points: how many a level paints in this window, in millions. early: nobody is in the water yet, so it may go faster.
export function createGovernor(start, apply, best = start, points = (level) => level.points) {
  let level = start, settle = 0, calm = 0, first = 0, climbed = false, sure = false, done = false, beats = [], costs = []
  const set = (next, rest) => {
    climbed = next < level
    level = next
    settle = rest
    calm = 0
    apply(LEVELS[level], level)
  }
  set(start, 1.5)
  const guess = (next, cost) => (cost * load(LEVELS[next], points(LEVELS[next]))) / load(LEVELS[level], points(LEVELS[level]))
  const tick = (dt, ms, early) => {
    // A long gap is a hidden tab, not a slow device.
    if (done || dt > 1) return
    if (settle > 0) { settle -= early ? dt * 3 : dt; beats = []; costs = []; return }
    beats.push(dt * 1000)
    if (ms) costs.push(ms)
    const time = sum(beats), clear = early || time > beats.length * 33 || (costs.length > 3 && even(costs) > TOO_MUCH)
    if (beats.length < 4 || time < (clear ? 500 : 1600)) return
    // Slow pictures may be the fault of the processor or of a battery saver, so the card has the last word, if the browser lets it speak.
    // Only the best levels give the processor more to do as well.
    const beat = even(beats), { rich } = LEVELS[level], told = costs.length > 1 && !(rich && beat > SLOW), cost = told ? even(costs) : beat
    beats = []
    costs = []
    sure = true
    if (told ? cost > (rich ? TOO_RICH : TOO_MUCH) : beat > SLOW) {
      first ||= cost
      if (climbed) best = level + 1
      if (level < LEVELS.length - 1) {
        let next = level + 1
        while (next < LEVELS.length - 1 && guess(next, cost) > TOO_MUCH - 1) next++
        sure = false
        return set(next, 0.5)
      }
      // Nothing helped, so the limit is elsewhere: give the picture back.
      if (cost > first * 0.92 && start < level) { done = true; set(start, 0) }
      return
    }
    first = 0
    if (level === best || beat > FAST || (told && guess(level - 1, cost) > TOO_MUCH)) { calm = 0; return }
    sure = false
    if (++calm < (early || told ? 1 : 3)) return
    let next = level - 1
    while (told && next > best && guess(next - 1, cost) < TOO_MUCH / 2) next--
    set(next, 0.5)
  }
  // Whether the last look at it left nothing to change.
  tick.sure = () => sure
  return tick
}

// How long the graphics card takes for what a function draws, in ms. The answer comes a few pictures later, and only some browsers give one.
export function createWatch(renderer) {
  const gl = renderer.getContext(), timer = gl.getExtension('EXT_disjoint_timer_query_webgl2')
  let query = null
  renderer.domElement.addEventListener('webglcontextlost', () => { query = null })
  return (work) => {
    let ms = null
    if (query && gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) {
      if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) ms = gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6
      gl.deleteQuery(query)
      query = null
    }
    const free = timer && !query
    if (free) gl.beginQuery(timer.TIME_ELAPSED_EXT, query = gl.createQuery())
    work()
    if (free) gl.endQuery(timer.TIME_ELAPSED_EXT)
    return ms
  }
}
