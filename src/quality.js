// Picks how much to draw. The art never changes: only sharpness, reach and how many small things there are.
// dpr: at most so many points for each one of the page. share: and for each one of the screen, or level 1 would relieve nothing on the
// screens of most computers.
export const LEVELS = [
  { dpr: 2, share: 1, reach: 1, specks: 1, fish: 1, halo: true },
  { dpr: 1.5, share: 0.85, reach: 0.8, specks: 0.6, fish: 0.65, halo: true },
  { dpr: 1, share: 0.85, reach: 0.65, specks: 0.4, fish: 0.45 },
  { dpr: 0.75, share: 0.85, reach: 0.55, specks: 0.3, fish: 0.35 },
]
const SLOW = 1 / 48
const FAST = 1 / 55

// Call the result once per frame with the real frame time. It steps down while frames are slow, and back up
// once they have been fast for a while, as far as best. A level that turns slow again after such a return is not tried anymore.
export function createGovernor(start, apply, best = start) {
  let level = start, time = 0, frames = 0, first = 0, settle = 0, calm = 0, returned = false, done = false
  const set = (next) => { level = next; settle = 0.6; calm = 0; apply(LEVELS[level], level) }
  set(start)
  settle = 1.5
  return (dt) => {
    // A long gap is a hidden tab, not a slow device.
    if (done || dt > 1) return
    if (settle > 0) { settle -= dt; time = frames = 0; return }
    time += dt
    frames++
    if (time < 1.6) return
    const mean = time / frames
    time = frames = 0
    if (mean < SLOW) {
      first = 0
      calm = mean < FAST ? calm + 1 : 0
      if (calm >= 4 && level > best) { returned = true; set(level - 1) }
      return
    }
    first ||= mean
    if (level < LEVELS.length - 1) {
      if (returned) best = level + 1
      return set(level + 1)
    }
    // Nothing helped, so the limit is elsewhere (battery savers cap at 30 fps): give the picture back.
    if (mean > first * 0.92 && start < level) { done = true; set(start) }
  }
}
