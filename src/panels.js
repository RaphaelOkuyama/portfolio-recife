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

// The recording only downloads when asked for, and stops the same way. It also comes in AV1, 40 % lighter: a browser that cannot play that,
// as on many iPhones, or fails at it, gets the plain one.
function shot(p) {
  const see = t('Ver em movimento', 'See it moving'), button = el('button', { type: 'button', className: 'quiet', textContent: see })
  const box = el('div', { className: 'shot' }, picture(p.image), button)
  let video = null
  const stop = () => { video?.remove(); video = null; button.textContent = see }
  button.addEventListener('click', () => {
    if (video) return stop()
    video = el('video', { muted: true, loop: true, playsInline: true, ariaLabel: t(`Gravação curta de ${p.name}, sem som`, `Short recording of ${p.name}, no sound`) })
    const films = [p.demo]
    if (video.canPlayType('video/mp4; codecs="av01.0.04M.10"')) films.unshift(p.demo.replace('.mp4', '-av1.mp4'))
    const play = () => { video.src = films.shift(); video.play().catch(() => {}) }
    video.addEventListener('error', () => {
      if (!video) return
      if (films.length) return play()
      stop()
      button.textContent = t('O vídeo não abriu. Tentar de novo', 'The video failed. Try again')
    })
    button.before(video)
    button.textContent = t('Parar', 'Stop')
    play()
  })
  return box
}
const plan = (rows, open) => el('details', { className: 'plan', open },
  el('summary', { textContent: t('Como funciona', 'How it works') }),
  el('ol', {}, ...rows.map((row) => el('li', {}, ...row.map(([name, text]) => el('div', {}, el('strong', { textContent: name }), el('span', { textContent: text })))))))

function project(p, open = true) {
  const fact = (name, text) => el('div', {}, el('dt', { textContent: name }), el('dd', { textContent: text }))
  return el('article', { className: 'project', id: p.id },
    shot(p),
    el('div', { className: 'words' },
      el('h2', { textContent: p.name }),
      el('p', { className: 'tag', textContent: p.tag }),
      ...(p.results.length ? [el('ul', { className: 'results' }, ...p.results.map(([value, label]) =>
        el('li', {}, el('strong', { textContent: value }), ` ${label}`)))] : []),
      el('dl', {}, fact(t('Problema', 'Problem'), p.problem), fact(t('Minha parte', 'My part'), p.part), fact(t('Decisão técnica', 'Technical decision'), p.decision)),
      el('p', { className: 'stack', textContent: `${t('Feito com', 'Built with')} ${p.stack.join(', ')}.` }),
      el('p', { className: 'links' }, ...p.links.map(([text, url], i) => outside(text, url, i ? '' : 'main')))),
    plan(p.flow, open))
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

export function everything() {
  // On a phone the drawings start folded: open, they were half of a very long page.
  const roomy = !globalThis.matchMedia?.('(max-width: 52rem)').matches
  const [work, know, me, reach] = [t('Projetos', 'Projects'), t('Habilidades', 'Skills'), t('Sobre mim', 'About me'), t('Contatos', 'Contact')]
  // Not real links: the address belongs to the projects.
  const jump = (text, id) => el('button', { type: 'button', className: 'quiet', textContent: text, onclick() {
    const to = document.getElementById(id)
    to.tabIndex = -1
    to.focus({ preventScroll: true })
    to.scrollIntoView()
  } })
  return el('div', { className: 'everything' },
    // For whoever is in a hurry this may be all that is seen of the reef.
    el('header', { className: 'banner' },
      el('img', { sizes: '(min-width: 82rem) 80rem, 100vw', srcset: '/work/recife-1280.webp 1280w, /work/recife.webp 1920w', src: '/work/recife.webp', width: 1920, height: 720, fetchPriority: 'high',
        alt: t('O recife em 3D: o Aka, um peixe roxo e amarelo, entre corais, águas-vivas e um cardume.', 'The 3D reef: Aka, a purple and yellow fish, among corals, jellyfish and a shoal.') }),
      el('h1', { id: 'panel-title', textContent: 'Raphael Okuyama' })),
    el('p', { className: 'lead', textContent: t('Desenvolvedor full-stack em São Paulo. Presencial, híbrido ou remoto. CLT, PJ ou freelance.', 'Full-stack developer in São Paulo, Brazil. On-site, hybrid or remote. Full-time, contract or freelance.') }),
    el('nav', { className: 'links', ariaLabel: t('Nesta página', 'On this page') },
      jump(work, 'projetos'), jump(know, 'habilidades'), jump(me, 'sobre'), jump(reach, 'contatos'), outside(...resume, 'main')),
    el('section', { id: 'projetos', className: 'work', ariaLabel: work }, ...projects.map((p) => project(p, roomy))),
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
// "Ver tudo" has a page of its own, projetos/index.html, with the same words and no sea.
const ALL = t('/projetos/', '/en/projects/')
const flat = () => document.body.classList.contains('flat'), alone = flat()
const linked = () => projects.find((p) => `#${p.id}` === location.hash)
function remember(address) {
  if (flat()) return
  const step = history.state?.panel || (address && location.hash === address) ? 'replaceState' : 'pushState'
  history[step]({ panel: true }, '', address.startsWith('/') ? address : location.pathname + location.search + address)
}
addEventListener('popstate', () => {
  // Reloaded with "ver tudo" open, then back: the reef is another page now.
  if (alone && location.pathname !== ALL) return location.reload()
  if (flat()) return
  const p = linked()
  if (p) openProject(p.id)
  else if (location.pathname === ALL) openAll()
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

function show(content, kind, path, address = '') {
  visit(path)
  remember(address)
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
  if (history.state?.panel && !flat()) history.back()
  listeners.close()
})
dialog.querySelector('.close').addEventListener('click', () => dialog.close())
// A press on the blurred scene closes the panel.
dialog.addEventListener('pointerdown', (e) => { if (e.target === dialog && !flat()) dialog.close() })

export const openProject = (id) => show(project(projects.find((p) => p.id === id)), 'wide', `/projeto/${id}`, `#${id}`)
export const openAbout = (id) => show(letter(about.find((a) => a.id === id)), 'paper', `/sobre/${id}`)
// The name of a place on the map and what opens it.
const place = (id) => [[projects, 'name', openProject], [about, 'title', openAbout], [contacts, 'name', openContact]]
  .flatMap(([all, name, open]) => all.filter((x) => x.id === id).map((x) => [x[name], () => open(id)]))[0] ?? [t('Habilidades', 'Skills'), openSkills]
export function openMap({ big, list }) {
  Object.assign(big, { role: 'img', ariaLabel: t('Mapa do recife, com os lugares numerados como na lista', 'Map of the reef, with the places numbered as in the list') })
  // The painted numbers open their places too. No two are closer than twice this reach.
  const under = (e) => { const k = big.width / big.clientWidth; return list.find(({ at: [x, y] }) => Math.hypot(x - e.offsetX * k, y - e.offsetY * k) < 26) }
  big.addEventListener('click', (e) => { const p = under(e); if (p) place(p.id)[1]() })
  big.addEventListener('pointermove', (e) => { big.style.cursor = under(e) ? 'pointer' : '' })
  const found = list.filter((p) => p.seen).length
  show(el('article', { className: 'atlas' }, big, el('div', {},
    el('h2', { textContent: t('Mapa do recife', 'Map of the reef') }),
    el('p', { textContent: t(`Você visitou ${found} de ${list.length} lugares. A seta amarela é o Aka. Escolha um lugar para abrir.`, `You have visited ${found} of ${list.length} places. The yellow arrow is Aka. Pick a place to open it.`) }),
    el('ol', {}, ...list.map((p) => {
      const mark = el('b', { textContent: p.n }), [name, open] = place(p.id)
      mark.style.background = p.color
      return el('li', {}, el('button', { type: 'button', onclick: open }, mark, name), ...(p.seen ? [el('small', { textContent: t('visitado', 'visited') })] : []))
    })))), 'wide', '/mapa')
}
// The characters to swim as, each with its name, its picture, whether it is the one in the water, and what choosing it does.
export const openFishes = (all) => show(el('article', { className: 'letter' },
  el('h2', { textContent: t('Escolha o seu personagem', 'Choose your character') }),
  el('p', { textContent: t('Só a aparência muda: todos nadam igual.', 'Only the looks change: they all swim alike.') }),
  el('ul', { className: 'fishes' }, ...all.map(([name, picture, current, choose]) =>
    el('li', {}, el('button', { type: 'button', ariaPressed: current, onclick() { choose(); dialog.close() } }, picture, name))))), 'wide', '/personagem')
export const openSkills = () => show(el('article', { className: 'letter' }, el('h2', { textContent: t('O que sei usar', 'What I work with') }), skillList()), 'paper', '/habilidades')
export const openContact = (id) => show(contact(id), 'paper', `/contato/${id}`)
export function openFind(id, seen) {
  const f = finds.find((x) => x.id === id), n = finds.filter((x) => seen.has(x.id)).length
  show(letter({ title: f.title, text: [f.text, t(`Projeto: ${f.project}. Tesouro ${n} de ${finds.length}.`, `Project: ${f.project}. Treasure ${n} of ${finds.length}.`)] }), 'paper', `/tesouro/${id}`)
}
export const openSecret = (setHour, hour) => show(treasure(setHour, hour), 'paper secret', '/bau-secreto')
export const openAll = () => show(everything(), 'all', '/ver-tudo', ALL)
// The end of the walk, for whoever has read every place on the map.
export function openEnd() {
  const note = letter({ title: t('Vamos conversar?', 'Shall we talk?'), text: [
    t('Você visitou o recife inteiro: os projetos, o que sei usar e de onde venho. Obrigado por nadar até aqui.', 'You have visited the whole reef: the projects, what I work with and where I come from. Thank you for swimming this far.'),
    t('Tem uma vaga ou um projeto em mente? Me escreva.', 'Do you have a job or a project in mind? Write to me.'),
  ] })
  const [email, , linkedin] = contacts
  note.append(el('p', { className: 'links' }, outside(email.text, email.url, 'main'), copyEmail(), outside(linkedin.name, linkedin.url), outside(...resume)))
  show(note, 'paper', '/fim')
}
// The graphics card can let go of the sea at any moment, and then the screen is a blank sheet.
export function openLost() {
  const note = letter({ title: t('O mar parou', 'The sea stopped'), text: t('A placa de vídeo deste aparelho desligou o 3D. As chaves e os lugares que você já achou estão guardados.', 'The graphics card of this device turned the 3D off. The keys and places you have found are kept.') })
  note.append(el('p', { className: 'links' },
    el('button', { type: 'button', className: 'quiet main', textContent: t('Voltar ao mar', 'Back to the sea'), onclick: () => location.reload() }),
    el('button', { type: 'button', className: 'quiet', textContent: t('Ver projetos', 'See projects'), onclick: openAll })))
  show(note, 'paper lost', '/sem-3d')
}

export function openFlat() {
  document.body.classList.add('flat')
  dialog.addEventListener('cancel', (e) => e.preventDefault())
  openAll()
}
// Real links, so they work before the scripts arrive and still open in a new tab.
for (const way of document.querySelectorAll('.all-work')) way.addEventListener('click', (e) => {
  if (e.ctrlKey || e.metaKey || e.shiftKey) return
  e.preventDefault()
  openAll()
})
