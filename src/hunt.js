// What only the shark pup can do: it swallows whoever it catches of the two schools, its belly grows, and once it is full
// one long burp gives everyone back alive. How the schools fear it, and how the swallowed go down and come out dizzy, is in
// createSchool, src/schools.js.
import { MathUtils, Vector3 } from 'three'
import { ease, heading } from './swim.js'

const MOUTH = 0.9, REACH = 0.9 // how far ahead of its middle the mouth is, and how near it a fish is caught
const CHEW = 0.1, HEAVY = 0.5, SATED = 3 // seconds between two bites, from the last one to the burp, and without hunger after it
const PATIENCE = 4 // seconds a full belly waits for a place where the burp can be seen
const GULP = 0.4 // seconds from the mouth to the belly
const CHURN = 1.3, POUR = 2.6, CLOSE = 0.7 // the seconds of the burp: its belly churns, everyone pours out in a cloud, its mouth closes
const { clamp, smoothstep } = MathUtils
const dice = () => Math.random() - 0.5

// belly, gulp, jaw: the uniforms of its body, see src/fish.js. on: what else is seen and heard of it.
// { bite(mouth), ready() (whether there is such a place), churn(), breath(mouth, way, bubbles), burp(mouth, seconds) }
export function createHunt(schools, { belly, gulp, jaw }, on) {
  const eaten = [], way = new Vector3(), mouth = new Vector3()
  // How many fit in the belly: 20, and fewer where fewer are drawn.
  const room = () => clamp(Math.round(schools.reduce((all, { mesh }) => all + mesh.count, 0) / 10.5), 12, 20)
  // burp: the seconds into it, or null. meal: how many it gives back. bunch: how many of them come out next.
  let shut = 0, hungry = 0, heavy = 0, wobble = 0, round = 0, burp = null, meal = 0, bunch = 0
  function letOut(dizzy) {
    const f = eaten.pop()
    f.eaten = null
    f.dizzy = dizzy + Math.random()
    f.roll = Math.sign(dice()) * (3 + Math.random() * 4)
    f.pos.copy(mouth)
    f.vel.set(dice(), dice(), dice()).multiplyScalar(6).addScaledVector(way, 2.5 + Math.random() * 4.5)
  }
  return {
    eaten,
    burping: () => burp !== null,
    // shark: whether the visitor is the pup. free: whether it may bite, so not behind a panel, inside another fish or during the farewell.
    update(dt, swim, shark, free) {
      const full = eaten.length >= room()
      shut -= dt
      hungry += dt
      // How well the schools flee: worse and worse from the third second without a bite, so nobody hunts in vain. 0: there is no hunter.
      // -1: it burps.
      swim.hunts = burp !== null ? -1 : shark && free && shut <= CHEW ? clamp(1.36 - 0.12 * hungry, 0.2, 1) : 0
      mouth.copy(swim.pos).addScaledVector(heading(swim.yaw, swim.pitch, way), MOUTH)
      let prey = null, near = 2
      if (swim.hunts > 0 && !full) for (const { mesh, fish } of schools) for (let i = 0; i < mesh.count; i++) {
        const far = fish[i].eaten ? near : fish[i].pos.distanceTo(mouth)
        if (far < near) [near, prey] = [far, fish[i]]
      }
      if (near < REACH && shut < 0) {
        prey.eaten = mouth
        eaten.push(prey)
        shut = CHEW
        hungry = 0
        // One lump at a time: a bite too soon after another adds none.
        if (gulp.value > 0.4) gulp.value = 0
        on.bite(mouth)
      }
      // The mouth opens for whoever is near it and snaps shut.
      let open = shut > 0 ? 0 : 0.6 * (2 - near), rising = 1

      if (!shark) {
        // Whoever becomes another fish lets them out at once, and so does the farewell.
        if (eaten.length) { shut = SATED; on.burp(mouth) }
        while (eaten.length) letOut(0.5)
        burp = null
        heavy = 0
      } else if (free && burp === null && full && !swim.leap && (heavy += dt) > HEAVY && (on.ready() || heavy > PATIENCE)) {
        burp = heavy = 0
        meal = eaten.length
        on.churn()
      }
      if (burp !== null) {
        const before = burp
        if (free) burp += dt
        const t = burp - CHURN, pours = t > 0 && t < POUR
        // A hiccup first. Then the mouth stays wide open, trembling, with what comes up standing in the throat.
        const hiccup = Math.abs(burp - 0.5) < 0.1
        open = pours ? 1 - 0.1 * Math.abs(Math.sin(t * 17)) : hiccup ? 0.45 : 0
        rising = pours ? 0.3 + 0.12 * Math.sin(t * 21) : t < 0 ? clamp(-t / 0.6, 0.2, 1) : 1
        if (free) {
          // It stops, lifts its head and is pushed back while it lasts.
          swim.vel.multiplyScalar(Math.exp(-3 * dt)).addScaledVector(way, pours ? -3 * dt : 0)
          swim.pitch += (0.2 - swim.pitch) * ease(2.5, dt)
          if (pours || hiccup) on.breath(mouth, way, dt * (pours ? 130 : 40))
          if (pours && before <= CHURN) on.burp(mouth, POUR)
          // All of them together, little by little: several at once, most of them in the first half.
          const left = pours ? meal * (1 - smoothstep(t, -0.5, POUR * 0.9)) : t > 0 ? 0 : meal
          if (eaten.length - left > bunch || !left) {
            while (eaten.length > left) letOut(POUR - t + 0.8)
            bunch = 1 + Math.random() * 3
          }
          if (t > POUR + CLOSE) {
            burp = null
            shut = SATED
          }
        }
      }
      jaw.value = shark ? jaw.value + (open - jaw.value) * ease(16, dt) : 0
      gulp.value = Math.min(rising, gulp.value + dt / GULP)
      // The belly follows like jelly, swells before the burp and trembles more and more until it gives.
      const churns = burp !== null && burp < CHURN ? burp / CHURN : 0
      wobble += ((eaten.length / room() + (churns && 0.2) - round) * 130 - wobble * 8) * dt
      round += wobble * dt
      belly.value = round + 0.07 * churns * Math.sin(burp * 45)
    },
  }
}
