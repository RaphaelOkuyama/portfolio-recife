import '@fontsource/bagel-fat-one/latin-400.css'
import '@fontsource/atkinson-hyperlegible/latin-400.css'
import '@fontsource/atkinson-hyperlegible/latin-700.css'
import './style.css'
import { projects } from './content.js'
import { progress, ready } from './loader.js'
import { openFlat, openLinked, visit } from './panels.js'

// Visits are counted by Vercel, only on the published site.
if (import.meta.env.PROD) {
  window.va = (...args) => (window.vaq ??= []).push(args)
  document.head.append(Object.assign(document.createElement('script'), { defer: true, src: '/_vercel/insights/script.js' }))
  // Panels count themselves, so the script must not count the change of address again.
  document.head.lastChild.dataset.disableAutoTrack = '1'
}

if (document.body.classList.contains('flat')) {
  // The page with every project already has its words; this gives life to the buttons.
  openFlat()
  openLinked()
  // The sea behind the words of that page, see dive.css.
  if (document.body.classList.contains('dive') && matchMedia('screen and (prefers-reduced-motion: no-preference) and (scripting: enabled)').matches) import('./descent.js').catch(console.warn)
} else {
  // iPhones also have a zoom gesture of their own, besides the one that touch-action holds in style.css. Trackpads keep theirs.
  document.addEventListener('gesturestart', (e) => { if (navigator.maxTouchPoints && !document.body.classList.contains('flat')) e.preventDefault() })
  visit('/')
  progress(0.1)
  // Whoever comes for one project reads its card while the reef is still being built.
  openLinked()
  import('./main.js').then(() => {
    // Pictures of the cards come once the reef is up, so each card opens complete.
    for (const p of projects) new Image().src = p.image[0]
  }).catch((error) => {
    // Without WebGL the portfolio is still a readable page.
    console.error(error)
    openFlat()
    openLinked()
  }).finally(ready)
}
