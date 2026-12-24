// HTML panels over the scene. They work without the 3D world, so "ver tudo" survives a missing WebGL.
import { about, contacts, finds, projects, resume, secret, skills } from './content.js'
import { english, t } from './lang.js'

const el = (tag, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(tag), props)
  node.append(...kids)
  return node
}
const outside = (text, href, className = '') =>
  el('a', { href, className, textContent: text, ...(href.startsWith('mailto:') ? {} : { target: '_blank', rel: 'noopener' }) })

const picture = ([src, width, height, alt]) => el('img', { src, width, height, alt, loading: 'lazy', decoding: 'async' })

// The recording only downloads when asked for, and stops the same way.
function shot(p) {
  const see = t('Ver em movimento', 'See it moving'), button = el('button', { type: 'button', className: 'quiet', textContent: see })
  const box = el('div', { className: 'shot' }, picture(p.image), button)
  let video = null
  const stop = () => { video?.remove(); video = null; button.textContent = see }
  button.addEventListener('click', () => {
    if (video) return stop()
    video = el('video', { src: p.demo, muted: true, loop: true, playsInline: true, ariaLabel: t(`Gravação curta de ${p.name}, sem som`, `Short recording of ${p.name}, no sound`) })
    video.addEventListener('error', () => { stop(); button.textContent = t('O vídeo não abriu. Tentar de novo', 'The video failed. Try again') })
    button.before(video)
    button.textContent = t('Parar', 'Stop')
    video.play().catch(() => {})
  })
  return box
}
const plan = (rows) => el('figure', { className: 'plan' },
  el('figcaption', { textContent: t('Como funciona', 'How it works') }),
  el('ol', {}, ...rows.map((row) => el('li', {}, ...row.map(([name, text]) => el('div', {}, el('strong', { textContent: name }), el('span', { textContent: text })))))))

function project(p, heading = 'h2') {
  const fact = (name, text) => el('div', {}, el('dt', { textContent: name }), el('dd', { textContent: text }))
  return el('article', { className: 'project', id: p.id },
    shot(p),
    el('div', { className: 'words' },
      el(heading, { textContent: p.name }),
      el('p', { className: 'tag', textContent: p.tag }),
      ...(p.results.length ? [el('ul', { className: 'results' }, ...p.results.map(([value, label]) =>
        el('li', {}, el('strong', { textContent: value }), ` ${label}`)))] : []),
      el('dl', {}, fact(t('Problema', 'Problem'), p.problem), fact(t('Minha parte', 'My part'), p.part), fact(t('Decisão técnica', 'Technical decision'), p.decision)),
      el('p', { className: 'stack', textContent: `${t('Feito com', 'Built with')} ${p.stack.join(', ')}.` }),
      el('p', { className: 'links' }, ...p.links.map(([text, url], i) => outside(text, url, i ? '' : 'main')))),
    plan(p.flow))
}

function copyEmail() {
  const button = el('button', { type: 'button', className: 'quiet', textContent: t('Copiar e-mail', 'Copy email') })
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(contacts[0].text)
      button.textContent = t('E-mail copiado', 'Email copied')
    } catch { button.textContent = t('Selecione o e-mail e copie', 'Select the email and copy it') }
  })
  return button
}

function contact(id) {
  const first = contacts.find((c) => c.id === id)
  return el('article', { className: 'letter' },
    el('h2', { textContent: first.name }),
    el('p', { className: 'links' }, outside(first.text, first.url, 'main'), ...(id === 'email' ? [copyEmail()] : id === 'linkedin' ? [outside(...resume)] : [])),
    el('p', {}, t('Nos outros baús: ', 'In the other chests: '), ...contacts.filter((c) => c !== first).flatMap((c, i) => [i ? t(' e ', ' and ') : '', outside(c.name, c.url)]), '.'))
}

const letter = ({ title, text }) => el('article', { className: 'letter' },
  el('h2', { textContent: title }), ...[text].flat().map((t) => el('p', { textContent: t })))

function treasure(setHour, hour) {
  const say = (h) => `${String(Math.floor(h)).padStart(2, '0')}:${h % 1 ? '30' : '00'}`
  const out = el('output', { textContent: say(hour) })
  const slider = el('input', { type: 'range', id: 'hour', min: 0, max: 23.5, step: 0.5, value: hour })
  slider.addEventListener('input', () => {
    out.textContent = say(+slider.value)
    slider.setAttribute('aria-valuetext', out.textContent)
    setHour(+slider.value)
  })
  const box = letter(secret)
  box.append(el('p', { className: 'hour' }, el('label', { htmlFor: 'hour', textContent: t('Hora do mar', 'Hour of the sea') }), slider, out))
  return box
}

const skillList = () => el('dl', { className: 'skills' }, ...skills.map(([area, list]) =>
  el('div', {}, el('dt', { textContent: area }), el('dd', { textContent: list }))))

function everything() {
  const [work, know, me, reach] = [t('Projetos', 'Projects'), t('Habilidades', 'Skills'), t('Sobre mim', 'About me'), t('Contatos', 'Contact')]
  // Not real links: the address belongs to the projects.
  const jump = (text, id) => el('button', { type: 'button', className: 'quiet', textContent: text, onclick() {
    const to = document.getElementById(id)
    to.tabIndex = -1
    to.focus({ preventScroll: true })
    to.scrollIntoView()
  } })
  return el('div', { className: 'everything' },
    el('h1', { textContent: 'Raphael Okuyama' }),
    el('p', { className: 'lead', textContent: t('Desenvolvedor full-stack. Todos os projetos do recife, sem precisar nadar.', 'Full-stack developer. Every project in the reef, no swimming required.') }),
    el('nav', { className: 'links', ariaLabel: t('Nesta página', 'On this page') },
      jump(work, 'projetos'), jump(know, 'habilidades'), jump(me, 'sobre'), jump(reach, 'contatos'), outside(...resume, 'main')),
    el('section', { id: 'projetos', className: 'work', ariaLabel: work }, ...projects.map((p) => project(p))),
    el('section', { id: 'habilidades' }, el('h2', { textContent: know }), skillList()),
    el('section', { id: 'sobre', className: 'about' }, el('h2', { textContent: me }),
      ...about.map((a) => el('div', {}, el('h3', { textContent: a.title }), el('p', { textContent: a.text })))),
    el('section', { id: 'contatos', className: 'contacts' }, el('h2', { textContent: reach }),
      el('ul', {}, ...contacts.map((c) => el('li', {}, `${c.name}: `, outside(c.text, c.url)))),
      el('p', { className: 'links' }, outside(...resume, 'main'), copyEmail())))
}

const dialog = document.querySelector('dialog')
const body = dialog.querySelector('.body')
const listeners = { open() {}, close() {} }
export const onPanel = (open, close) => Object.assign(listeners, { open, close })
export const panelOpen = () => dialog.open

// Each panel counts as a page of its own, without cookies, so it is known which projects people open.
export const visit = (path) => window.va?.('pageview', { path: (english ? '/en' : '') + path, route: path })

// A panel is a step in the history, so the back button closes it, and each project has an address: /#imacardios.
const flat = () => document.body.classList.contains('flat')
const linked = () => projects.find((p) => `#${p.id}` === location.hash)
function remember(hash) {
  if (flat()) return
  const step = history.state?.panel || (hash && location.hash === hash) ? 'replaceState' : 'pushState'
  history[step]({ panel: true }, '', location.pathname + location.search + hash)
}
addEventListener('popstate', () => {
  if (flat()) return
  const p = linked()
  if (p) openProject(p.id)
  else if (!history.state?.panel) dialog.close()
})
// For whoever arrives by the address of a project. The clean address goes below it, so closing leads to the reef.
export function openLinked() {
  const p = linked()
  if (!p) return
  if (flat()) return document.getElementById(p.id).scrollIntoView()
  history.replaceState(null, '', location.pathname + location.search)
  openProject(p.id)
}

function show(content, kind, path, hash = '') {
  visit(path)
  remember(hash)
  body.replaceChildren(content)
  dialog.className = kind
  const title = content.querySelector('h1, h2')
  title.id = 'panel-title'
  document.body.classList.add('reading')
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = body.scrollTop = 0
  listeners.open()
}
dialog.addEventListener('close', () => {
  document.body.classList.remove('reading')
  if (history.state?.panel) history.back()
  listeners.close()
})
dialog.querySelector('.close').addEventListener('click', () => dialog.close())
// A press on the blurred scene closes the panel.
dialog.addEventListener('pointerdown', (e) => { if (e.target === dialog && !flat()) dialog.close() })

export const openProject = (id) => show(project(projects.find((p) => p.id === id)), 'wide', `/projeto/${id}`, `#${id}`)
export const openAbout = (id) => show(letter(about.find((a) => a.id === id)), 'paper', `/sobre/${id}`)
export function openMap({ big, list }) {
  const name = (id) => projects.find((p) => p.id === id)?.name ?? about.find((a) => a.id === id)?.title ?? contacts.find((c) => c.id === id)?.name ?? t('Habilidades', 'Skills')
  Object.assign(big, { role: 'img', ariaLabel: t('Mapa do recife, com os lugares numerados como na lista', 'Map of the reef, with the places numbered as in the list') })
  const found = list.filter((p) => p.seen).length
  show(el('article', { className: 'atlas' }, big, el('div', {},
    el('h2', { textContent: t('Mapa do recife', 'Map of the reef') }),
    el('p', { textContent: t(`Você visitou ${found} de ${list.length} lugares. A seta amarela é o Aka.`, `You have visited ${found} of ${list.length} places. The yellow arrow is Aka.`) }),
    el('ol', {}, ...list.map((p) => {
      const mark = el('b', { textContent: p.n })
      mark.style.background = p.color
      return el('li', {}, mark, name(p.id), ...(p.seen ? [el('small', { textContent: t('visitado', 'visited') })] : []))
    })))), 'wide', '/mapa')
}
export const openSkills = () => show(el('article', { className: 'letter' }, el('h2', { textContent: t('O que sei usar', 'What I work with') }), skillList()), 'paper', '/habilidades')
export const openContact = (id) => show(contact(id), 'paper', `/contato/${id}`)
export function openFind(id, seen) {
  const f = finds.find((x) => x.id === id), n = finds.filter((x) => seen.has(x.id)).length
  show(letter({ title: f.title, text: [f.text, t(`Projeto: ${f.project}. Tesouro ${n} de ${finds.length}.`, `Project: ${f.project}. Treasure ${n} of ${finds.length}.`)] }), 'paper', `/tesouro/${id}`)
}
export const openSecret = (setHour, hour) => show(treasure(setHour, hour), 'paper secret', '/bau-secreto')
export const openAll = () => show(everything(), 'all', '/ver-tudo')

export function openFlat() {
  document.body.classList.add('flat')
  dialog.addEventListener('cancel', (e) => e.preventDefault())
  openAll()
}
for (const button of document.querySelectorAll('.all-work')) button.addEventListener('click', openAll)
