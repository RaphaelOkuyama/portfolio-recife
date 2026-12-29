// Highest pitch that gets through: everything near the surface, only the low notes at the bottom.
export const muffle = (y) => 380 * (15000 / 380) ** Math.min(1, Math.max(0, (y + 34) / 48))

// The sea, synthesised: filtered noise that swells, plus a bubble now and then. Silent until asked for.
export function createSound() {
  let ctx, master, water, noise, rush, on = false, bubble = 2
  function build() {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = 0
    // The deeper, the more the water swallows.
    water = ctx.createBiquadFilter()
    water.type = 'lowpass'
    water.frequency.value = 15000
    master.connect(water).connect(ctx.destination)
    noise = ctx.createBuffer(1, ctx.sampleRate * 6, ctx.sampleRate)
    const data = noise.getChannelData(0)
    let v = 0
    for (let i = 0; i < data.length; i++) {
      v = (v + (Math.random() * 2 - 1) * 0.02) / 1.02
      // Fade the ends into each other so the loop has no click.
      data[i] = v * 3.5 * Math.min(1, i / 4000, (data.length - i) / 4000)
    }
    const layer = (frequency, gain) => {
      const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), level = ctx.createGain()
      source.buffer = noise
      source.loop = true
      filter.type = 'lowpass'
      filter.frequency.value = frequency
      level.gain.value = gain
      source.connect(filter).connect(level).connect(master)
      source.start(0, Math.random() * 5)
      return level.gain
    }
    const deep = layer(180, 0.8)
    rush = layer(900, 0)
    const swell = ctx.createOscillator(), amount = ctx.createGain()
    swell.frequency.value = 0.08
    amount.gain.value = 0.3
    swell.connect(amount).connect(deep)
    swell.start()
  }
  function blip() {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime, f = 300 + Math.random() * 500
    o.frequency.setValueAtTime(f, t)
    o.frequency.exponentialRampToValueAtTime(f * 2.2, t + 0.09)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.05, t + 0.015)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12)
    o.connect(g).connect(master)
    o.start(t)
    o.stop(t + 0.13)
  }
  function rumble(from, to, seconds, loud, delay = 0) {
    if (!on) return
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + delay
    source.buffer = noise
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(from, t)
    filter.frequency.exponentialRampToValueAtTime(to, t + seconds * 0.8)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(loud, t + 0.03)
    g.gain.exponentialRampToValueAtTime(0.0001, t + seconds)
    source.connect(filter).connect(g).connect(master)
    source.start(t, Math.random() * 2, seconds)
  }
  // A small glassy note.
  function note(from, to, seconds, loud) {
    if (!on) return
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime
    o.frequency.setValueAtTime(from, t)
    o.frequency.exponentialRampToValueAtTime(to, t + seconds * 0.9)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(loud, t + 0.05)
    g.gain.exponentialRampToValueAtTime(0.0001, t + seconds)
    o.connect(g).connect(master)
    o.start(t)
    o.stop(t + seconds + 0.05)
  }
  return {
    splash: (loud = 2.2) => rumble(2600, 500, 0.9, loud),
    // Something huge moves, a mouth shuts, a trident strikes the ground.
    deep: (long = 3) => rumble(60, 38, long, 3),
    // Each time the lure lights up.
    lure: () => note(740, 622, 0.8, 0.07),
    // A pearl lets go of its coral.
    chime: (pitch) => note(pitch, pitch * 1.01, 1.8, 0.035),
    gulp: () => rumble(700, 60, 0.8, 3),
    bite: () => rumble(1900, 260, 0.16, 2.4),
    // A full belly turns over, with a hiccup halfway.
    churn() {
      for (const [from, to, long, wait] of [[90, 200, 0.45, 0], [900, 260, 0.14, 0.45], [220, 80, 0.5, 0.55], [100, 320, 0.5, 0.95]]) rumble(from, to, long, 2.2, wait)
    },
    // A low note that flutters on its way down, slower and slower, through a throat that closes.
    burp(long) {
      if (!on) return
      rumble(260, 70, long * 1.1, 2.4)
      const o = ctx.createOscillator(), flutter = ctx.createOscillator(), much = ctx.createGain(), throat = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime
      o.type = 'sawtooth'
      o.frequency.setValueAtTime(125, t)
      o.frequency.exponentialRampToValueAtTime(58, t + long * 0.9)
      flutter.frequency.setValueAtTime(24, t)
      flutter.frequency.linearRampToValueAtTime(24 - 4 * long, t + long)
      much.gain.value = 26
      flutter.connect(much).connect(o.frequency)
      throat.Q.value = 6
      throat.frequency.setValueAtTime(760, t)
      throat.frequency.exponentialRampToValueAtTime(260, t + long * 0.9)
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.22, t + 0.05)
      g.gain.setValueAtTime(0.22, t + long * 0.6)
      g.gain.exponentialRampToValueAtTime(0.0001, t + long)
      o.connect(throat).connect(g).connect(master)
      for (const source of [o, flutter]) { source.start(t); source.stop(t + long) }
    },
    blow() { rumble(420, 40, 2.6, 3.4); rumble(1800, 200, 1.6, 1.4, 0.05) },
    // The volcano bursts, and one of its rocks comes down.
    erupt(loud) { rumble(900, 34, 5, 3.6 * loud); rumble(110, 30, 6.5, 3.2 * loud, 0.1); rumble(2400, 300, 1.1, 1.6 * loud) },
    thud: (loud) => rumble(240, 45, 0.7, 2.6 * loud),
    // A sperm whale looks for something with its ears.
    click: () => rumble(5200, 1800, 0.045, 1.5),
    thunder: () => rumble(160, 45, 3.5, 2.6, 1.1),
    // The whale: three long, sliding notes, far away.
    song() {
      if (!on) return
      for (const [i, [from, to]] of [[190, 120], [150, 260], [240, 95]].entries()) {
        const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + 2 + i * 4.5
        o.frequency.setValueAtTime(from, t)
        o.frequency.exponentialRampToValueAtTime(to, t + 3.4)
        g.gain.setValueAtTime(0.0001, t)
        g.gain.exponentialRampToValueAtTime(0.09, t + 0.9)
        g.gain.exponentialRampToValueAtTime(0.0001, t + 3.8)
        o.connect(g).connect(master)
        o.start(t)
        o.stop(t + 4)
      }
    },
    toggle() {
      on = !on
      if (on && !ctx) build()
      if (on) ctx.resume()
      master.gain.setTargetAtTime(on ? 0.7 : 0, ctx.currentTime, 0.25)
      return on
    },
    // Phones keep playing after the visitor leaves the page.
    hush(away) { if (on) ctx[away ? 'suspend' : 'resume']() },
    update(dt, speed, y) {
      if (!on) return
      water.frequency.setTargetAtTime(muffle(y), ctx.currentTime, 0.3)
      rush.setTargetAtTime(Math.min(0.55, speed * 0.04), ctx.currentTime, 0.2)
      if ((bubble -= dt) < 0) { blip(); bubble = Math.random() < 0.4 ? 0.1 : 1.5 + Math.random() * 4 }
    },
  }
}
