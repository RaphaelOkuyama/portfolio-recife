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
  visit('/')
}

// Without WebGL the portfolio is still a readable page.
progress(0.1)
import('./main.js').then(() => {
  // Pictures of the cards come once the reef is up, so each card opens complete.
  for (const p of projects) new Image().src = p.image[0]
}).catch((error) => {
  console.error(error)
  openFlat()
}).finally(ready).then(openLinked)
