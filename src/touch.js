// Thumbs: a stick to swim and two buttons to hold, which press the same keys as the keyboard.
const REACH = 46
const DEAD = 0.14

export const touching = () => document.body.classList.contains('touch')

export function createTouch(keys) {
  const stick = { x: 0, y: 0, rest }
  const base = document.querySelector('.stick')
  const nub = base.firstElementChild
  function rest() {
    stick.x = stick.y = 0
    nub.style.translate = ''
  }
  const push = (e) => {
    if (!base.hasPointerCapture(e.pointerId)) return
    const box = base.getBoundingClientRect()
    const x = (e.clientX - box.left - box.width / 2) / REACH, y = (e.clientY - box.top - box.height / 2) / REACH
    const far = Math.hypot(x, y), k = 1 / Math.max(1, far)
    nub.style.translate = `${x * k * REACH}px ${y * k * REACH}px`
    stick.x = far < DEAD ? 0 : x * k
    stick.y = far < DEAD ? 0 : -y * k
  }
  base.addEventListener('pointerdown', (e) => { base.setPointerCapture(e.pointerId); push(e) })
  base.addEventListener('pointermove', push)
  base.addEventListener('lostpointercapture', rest)

  for (const button of document.querySelectorAll('.hold')) {
    button.addEventListener('pointerdown', (e) => { button.setPointerCapture(e.pointerId); keys.add(button.dataset.key) })
    button.addEventListener('lostpointercapture', () => keys.delete(button.dataset.key))
  }
  // A long press must not open the browser menu.
  document.querySelector('.thumbs').addEventListener('contextmenu', (e) => e.preventDefault())

  // Laptops with a touch screen change side with the last thing used.
  const coarse = matchMedia('(pointer: coarse)')
  document.body.classList.toggle('touch', coarse.matches)
  addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') document.body.classList.add('touch')
    else if (!coarse.matches) document.body.classList.remove('touch')
  }, true)
  return stick
}
