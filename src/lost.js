// Brings 404.html to life. Without it, and for whoever asked for less motion, two still pictures take turns, see lost.css.
const calm = matchMedia('(prefers-reduced-motion: reduce)')
calm.addEventListener('change', () => location.reload())
if (!calm.matches) import('./adrift.js').catch(console.warn)
