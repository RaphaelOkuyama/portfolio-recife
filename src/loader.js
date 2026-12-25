// The first screen fills with water as the reef gets ready. It moves only with transforms, so it stays smooth
// while the main thread is busy building.
const loader = document.querySelector('.loader')
const count = loader?.querySelector('b')

export function progress(share) {
  loader.style.setProperty('--level', share)
  count.textContent = `${Math.round(share * 100)}%`
  // One painted frame before the next piece of work; background tabs paint none, so they do not wait for it.
  return new Promise((next) => {
    requestAnimationFrame(() => setTimeout(next))
    setTimeout(next, 120)
  })
}
export function ready() {
  loader.classList.add('done')
  setTimeout(() => loader.remove(), 1200)
}
