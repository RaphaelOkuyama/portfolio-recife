// Photo mode: the sea stands still, the interface leaves, and the lens goes around the fish.
import { MathUtils, Vector3 } from 'three'
import { t } from './lang.js'
import { touching } from './touch.js'
import { SURFACE } from './world.js'

const { clamp } = MathUtils
const SITE = 'portfolio-recife.vercel.app'
const TURN = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [1, 0], KeyD: [-1, 0], KeyW: [0, -1], KeyS: [0, 1] }

// Copies the canvas and signs it. Call it right after drawing, while the picture is still there.
function sign(source) {
  const sheet = Object.assign(document.createElement('canvas'), { width: source.width, height: source.height }), c = sheet.getContext('2d')
  c.drawImage(source, 0, 0)
  const k = Math.max(15, Math.min(sheet.width, sheet.height) * 0.026), pad = k * 0.8
  c.font = `400 ${k * 1.25}px 'Bagel Fat One'`
  const name = c.measureText('Raphael Okuyama').width
  c.font = `700 ${k}px 'Atkinson Hyperlegible'`
  const wide = Math.max(name, c.measureText(SITE).width) + pad * 2, high = k * 4.1, x = k * 1.4, y = sheet.height - high - k * 1.4
  c.fillStyle = '#0B2A45'
  c.beginPath()
  c.roundRect(x, y, wide, high, [k * 1.2, k, k * 1.3, k * 0.9])
  c.fill()
  c.fillStyle = '#E4F4EA'
  c.fillText(SITE, x + pad, y + high - pad * 1.1)
  c.font = `400 ${k * 1.25}px 'Bagel Fat One'`
  c.fillText('Raphael Okuyama', x + pad, y + pad * 1.05 + k)
  return new Promise((done, fail) => sheet.toBlob((blob) => (blob ? done(blob) : fail(new Error('no picture'))), 'image/jpeg', 0.94))
}

async function save(blob) {
  const file = new File([blob], 'recife-aka.jpg', { type: 'image/jpeg' })
  // On phones the share sheet is the way into the photo library.
  if (touching() && navigator.canShare?.({ files: [file] })) {
    try { return await navigator.share({ files: [file] }) } catch (e) { if (e.name === 'AbortError') return }
  }
  const url = URL.createObjectURL(blob)
  Object.assign(document.createElement('a'), { href: url, download: file.name }).click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

// frame() draws the scene once. onLeave runs when the visitor goes back to swimming.
export function createPhoto({ canvas, camera, swim, world, solid, frame, onLeave }) {
  const bar = document.querySelector('.photo'), shoot = bar.querySelector('.shoot'), note = bar.querySelector('p'), hint = note.textContent
  const from = new Vector3(), away = new Vector3(), fingers = new Map()
  let on = false, yaw = 0, pitch = 0, far = 6, spread = 0
  function aim() {
    from.set(-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch))
    camera.position.copy(swim.pos).addScaledVector(from, far)
    for (const { c, r } of solid) {
      away.copy(camera.position).sub(c)
      if (away.length() < r + 0.5) camera.position.copy(c).addScaledVector(away.normalize(), r + 0.5)
    }
    const { x, z } = camera.position, wet = swim.pos.y < SURFACE
    camera.position.y = clamp(camera.position.y, wet ? world.floor(x, z) + 0.5 : SURFACE + 0.35, wet ? SURFACE - 0.4 : Infinity)
    camera.lookAt(swim.pos)
    frame()
  }
  const turn = (dx, dy) => { yaw -= dx; pitch = clamp(pitch - dy, -1.35, 1.2); aim() }
  const zoom = (k) => { far = clamp(far * k, 2.2, 18); aim() }
  function leave() {
    if (!on) return
    on = false
    fingers.clear()
    document.body.classList.remove('shooting')
    onLeave()
  }
  canvas.addEventListener('pointerdown', (e) => { if (on) { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); spread = 0 } })
  canvas.addEventListener('lostpointercapture', (e) => { fingers.delete(e.pointerId); spread = 0 })
  canvas.addEventListener('pointermove', (e) => {
    const p = fingers.get(e.pointerId)
    if (!on || !p) return
    const dx = e.clientX - p.x, dy = e.clientY - p.y
    Object.assign(p, { x: e.clientX, y: e.clientY })
    if (fingers.size === 1) return turn(dx * 0.006, dy * 0.005)
    const [a, b] = fingers.values(), now = Math.hypot(a.x - b.x, a.y - b.y)
    if (spread) zoom(spread / Math.max(now, 1))
    spread = now
  })
  canvas.addEventListener('wheel', (e) => { if (on) { e.preventDefault(); zoom(Math.exp(clamp(e.deltaY, -120, 120) * 0.0012)) } }, { passive: false })
  addEventListener('keydown', (e) => {
    if (!on || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.code === 'Escape') leave()
    else if (TURN[e.code]) turn(TURN[e.code][0] * 0.08, TURN[e.code][1] * 0.06)
    else if (e.key === '+' || e.key === '=') zoom(0.92)
    else if (e.key === '-') zoom(1.08)
    else return
    e.preventDefault()
  })
  bar.querySelector('.leave').addEventListener('click', leave)
  bar.querySelector('.nearer').addEventListener('click', () => zoom(0.85))
  bar.querySelector('.farther').addEventListener('click', () => zoom(1.18))
  shoot.addEventListener('click', async () => {
    aim()
    try {
      await save(await sign(canvas))
      note.textContent = t('Foto pronta.', 'Photo ready.')
    } catch { note.textContent = t('A foto não saiu. Tente de novo.', 'The photo failed. Try again.') }
  })
  return {
    on: () => on,
    aim,
    enter(look) {
      on = true
      ;({ yaw, pitch } = look)
      far = 6
      note.textContent = hint
      document.body.classList.add('shooting')
      shoot.focus()
      aim()
    },
  }
}
