import '@fontsource/bagel-fat-one/latin-400.css'
import '@fontsource/atkinson-hyperlegible/latin-400.css'
import '@fontsource/atkinson-hyperlegible/latin-700.css'
import './style.css'
import { openFlat } from './panels.js'

// Visits are counted by Vercel, only on the published site.
if (import.meta.env.PROD) {
  window.va = (...args) => (window.vaq ??= []).push(args)
  document.head.append(Object.assign(document.createElement('script'), { defer: true, src: '/_vercel/insights/script.js' }))
}

// Without WebGL the portfolio is still a readable page.
// The first screen shows before the sea is ready, so an early tap waits for it.
let early = false
document.querySelector('.intro button').addEventListener('click', () => { early = true })
import('./main.js').then(({ startDive }) => { if (early) startDive() }).catch((error) => {
  console.error(error)
  openFlat()
})
