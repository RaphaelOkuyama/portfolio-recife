// What a visitor does, in a real Chrome, on the finished build: npm run test:browser. The shapes and the rules of the reef are in src/swim.test.js.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test, { after } from 'node:test'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { about, contacts, projects } from '../src/content.js'

// With the headers of the published site, so whatever its policy would refuse fails here first.
const headers = Object.fromEntries(JSON.parse(readFileSync('vercel.json')).headers.slice(0, 2).flatMap((rule) => rule.headers.map(({ key, value }) => [key, value])))
const server = await preview({ preview: { port: 4199, headers } })
// A computer without a graphics card, such as those of GitHub, draws in software.
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
after(async () => { await browser.close(); await server.close() })

// Opens an address as a visitor who has never been here. errors: all that the page and the browser complain about.
async function visit(path, { before, ...how } = {}) {
  const context = await browser.newContext({ viewport: { width: 640, height: 400 }, ...how }), page = await context.newPage(), errors = []
  // In software the reef moves at two pictures a second, and a dive takes a minute. Some computers of GitHub are far slower than others.
  page.setDefaultTimeout(300000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  // Even without a window, the browser would take the mouse of whoever is using this computer when a dive ends.
  await context.addInitScript(() => { Element.prototype.requestPointerLock = async () => {} })
  // Only the published site has the counter of visits.
  await page.route('**/_vercel/**', (r) => r.fulfill({ contentType: 'text/javascript', body: '' }))
  if (before) await page.addInitScript(before)
  await page.goto(new URL(path, server.resolvedUrls.local[0]).href)
  return { page, errors, leave: () => context.close() }
}
const software = (page) => page.evaluate(() => {
  const gl = document.createElement('canvas').getContext('webgl2')
  return /SwiftShader/.test(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL))
})
const ready = (page) => page.locator('.loader').waitFor({ state: 'detached' })
// The card with the keys comes when the visitor is the fish, and goes once the fish has swum for a while.
const swimming = (page) => page.locator('.card:not(.gone)').waitFor(), swum = (page) => page.locator('.card.gone').waitFor({ state: 'attached' })

test('one can dive, swim and open a project from the map', async () => {
  const { page, errors, leave } = await visit('/?qualidade=6&hora=12')
  await ready(page)
  await page.getByRole('button', { name: 'Mergulhar' }).click()
  await swimming(page)
  // What is said now stands beside the card with the keys, or above it where the window is narrow.
  await page.keyboard.press('KeyP')
  await page.getByRole('button', { name: 'Filhote de tubarão' }).click()
  for (const [width, height] of [[1280, 720], [683, 650], [500, 700]]) {
    await page.setViewportSize({ width, height })
    const [card, line] = await page.evaluate(() => ['.card', '.speech'].map((s) => document.querySelector(s).getBoundingClientRect().toJSON()))
    assert.ok((line.left > card.right || line.bottom < card.top) && line.top > 0 && line.right < width, `${width} x ${height}`)
  }
  await page.setViewportSize({ width: 640, height: 400 })
  await page.keyboard.down('KeyW')
  await swum(page)
  await page.keyboard.up('KeyW')
  await page.keyboard.press('KeyC')
  await page.getByRole('button', { name: 'IMACARDIOS' }).click()
  await page.getByRole('heading', { name: 'IMACARDIOS' }).waitFor()
  assert.equal(new URL(page.url()).hash, '#imacardios')
  await page.goBack()
  await page.locator('dialog').waitFor({ state: 'hidden' })
  assert.equal(await page.getByRole('link', { name: 'Ver tudo' }).getAttribute('href'), '/projetos/')
  await page.keyboard.press('KeyV')
  await page.waitForURL((url) => url.pathname === '/projetos/')
  assert.deepEqual(errors, [])
  await leave()
})

test('a great moment is woken by swimming there: the volcano, by whoever looks into it', async () => {
  const { page, errors, leave } = await visit('/?qualidade=6&hora=12')
  await ready(page)
  await page.getByRole('button', { name: 'Mergulhar' }).click()
  await swimming(page)
  const file = page.waitForResponse(/\/volcano-/)
  // It stands right behind whoever comes in: a drag straightens the view, and then one swims backwards.
  await page.mouse.move(300, 200)
  await page.mouse.down()
  await page.mouse.move(435, 200, { steps: 4 })
  await page.mouse.up()
  await page.keyboard.down('KeyS')
  assert.ok((await file).ok())
  // In software it needs minutes to build its paints.
  if (!await software(page)) await page.getByText('O vulcão está acordando').waitFor()
  assert.deepEqual(errors, [])
  await leave()
})

// Firefox does not tell when a shader is ready, and there the reef joins in another way, see src/arrival.js.
const silent = () => {
  const { getExtension } = WebGL2RenderingContext.prototype
  WebGL2RenderingContext.prototype.getExtension = function (name) { return name === 'KHR_parallel_shader_compile' ? null : getExtension.call(this, name) }
}

test('whoever asks for less motion gets below without the plunge, also where the browser does not tell when a shader is ready, and the last place read leads to a conversation', async () => {
  // Every place on the map was read on an earlier visit, so the next panel to close brings the end of the walk.
  const kept = JSON.stringify({ seen: [...projects, ...about, ...contacts, { id: 'habilidades' }].map(({ id }) => id), keys: [] })
  const { page, errors, leave } = await visit('/?qualidade=6&hora=12', { reducedMotion: 'reduce', before: `(${silent})(); localStorage.recife = ${JSON.stringify(kept)}` })
  await ready(page)
  await page.getByRole('button', { name: 'Mergulhar' }).click()
  await swimming(page)
  await page.keyboard.press('KeyC')
  await page.getByText('Você visitou 13 de 13 lugares').waitFor()
  await page.getByRole('button', { name: 'Fechar', exact: true }).click()
  await page.getByRole('heading', { name: 'Vamos conversar?' }).waitFor()
  assert.deepEqual(errors, [])
  await leave()
})

test('each project has an address that opens its card, with a recording that plays, and closing it leads to the reef', async () => {
  const { page, errors, leave } = await visit('/en/#aether')
  await page.getByRole('heading', { name: 'AETHER' }).waitFor()
  await page.getByRole('button', { name: 'See it moving' }).click()
  await page.waitForFunction(() => document.querySelector('.shot video')?.currentTime > 0)
  assert.match(await page.locator('.shot video').evaluate((v) => v.currentSrc), /-av1\.mp4$/)
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await page.waitForURL((address) => !address.hash)
  await page.locator('dialog').waitFor({ state: 'hidden' })
  await ready(page)
  assert.ok(await page.getByRole('button', { name: 'Dive' }).isVisible())
  assert.deepEqual(errors, [])
  await leave()
})

test('a phone shows two buttons, upright and sideways, and "Mais" brings the rest, all within the screen', async () => {
  const { page, errors, leave } = await visit('/?qualidade=6', { hasTouch: true, isMobile: true, deviceScaleFactor: 2, viewport: { width: 390, height: 844 } })
  const shown = () => page.locator('.tools :is(button, a)').evaluateAll((all) => all.filter((b) => b.checkVisibility()).map((b) => {
    const { left, top, right, bottom } = b.getBoundingClientRect()
    return b.innerText + (left < 0 || top < 0 || right > innerWidth || bottom > innerHeight ? ', cut off' : '')
  }))
  await ready(page)
  await page.getByRole('button', { name: 'Mergulhar' }).tap()
  for (const [width, height] of [[390, 844], [844, 390], [360, 640], [640, 360]]) {
    await page.setViewportSize({ width, height })
    assert.deepEqual(await shown(), ['Ver tudo', 'Mais'], `${width} x ${height}`)
    await page.getByRole('button', { name: 'Mais' }).tap()
    assert.deepEqual(await shown(), ['Ver tudo', 'Mais', 'Som desligado', 'Foto', 'Personagem', 'English'], `${width} x ${height}`)
    await page.getByRole('button', { name: 'Mais' }).tap()
  }
  assert.deepEqual(errors, [])
  await leave()
})

test('without JavaScript every project and contact can still be read', async () => {
  const { page, errors, leave } = await visit('/projetos/', { javaScriptEnabled: false })
  const words = await page.locator('body').innerText()
  for (const { name } of projects) assert.ok(words.includes(name), name)
  for (const { url } of contacts) assert.ok(await page.locator(`a[href="${url}"]`).count(), url)
  assert.deepEqual(errors, [])
  await leave()
})

// Without a graphics card a scene of a page would not even start.
const drawn = () => {
  const { getContext } = HTMLCanvasElement.prototype
  HTMLCanvasElement.prototype.getContext = function (kind, how) { return getContext.call(this, kind, { ...how, failIfMajorPerformanceCaveat: false }) }
}

test('the first screen leads to the page with every project, where scrolling dives from the light down to the open chest', async () => {
  const { page, errors, leave } = await visit('/', { before: drawn })
  await ready(page)
  // Both lead there, so the first screen shows only one of them.
  assert.equal(await page.getByRole('link', { name: 'Ver tudo' }).count(), 0)
  await page.getByRole('link', { name: 'Ver projetos' }).click()
  await page.waitForURL((url) => url.pathname === '/projetos/')
  await page.getByRole('heading', { name: 'IMACARDIOS' }).waitFor()
  // In software the scene needs minutes to build its paints. It only has to start there.
  await page.locator(await software(page) ? 'canvas' : 'body.alive').waitFor()
  await page.getByRole('button', { name: 'Contatos' }).click()
  await page.waitForFunction(() => scrollY > document.documentElement.scrollHeight - innerHeight * 1.5)
  assert.deepEqual(errors, [])
  await leave()
})

test('whoever asks for less motion reads every project on a still page', async () => {
  const { page, errors, leave } = await visit('/projetos/', { reducedMotion: 'reduce', before: drawn })
  await page.getByRole('img', { name: 'O recife em 3D' }).waitFor()
  assert.equal(await page.locator('canvas').count(), 0)
  assert.deepEqual(errors, [])
  await leave()
})

test('without a graphics card the reef gives way to the page with every project', async () => {
  const { page, leave } = await visit('/', { before: () => { HTMLCanvasElement.prototype.getContext = () => null } })
  await ready(page)
  await page.getByRole('heading', { name: 'IMACARDIOS' }).waitFor()
  // There the page itself has no sea behind it either.
  await page.goto(new URL('/projetos/', page.url()).href)
  await page.locator('body.flat:not(.dive)').waitFor()
  await page.getByRole('img', { name: 'O recife em 3D' }).waitFor()
  await leave()
})

test('an address that does not exist leads back, without a scene for whoever asked for less motion', async () => {
  const { page, errors, leave } = await visit('/nada/aqui', { reducedMotion: 'reduce' })
  await page.getByRole('heading', { name: 'fora do mapa' }).waitFor()
  assert.equal(await page.getByRole('link', { name: 'Voltar ao recife' }).getAttribute('href'), '/')
  assert.equal(await page.locator('canvas').count(), 0)
  await page.getByRole('link', { name: 'Ver projetos' }).click()
  await page.getByRole('heading', { name: 'IMACARDIOS' }).waitFor()
  assert.deepEqual(errors, [])
  await leave()
})

test('past the edge of the map the giant is alive, and swallows whoever goes back to the reef', async () => {
  const { page, errors, leave } = await visit('/nada/aqui', { before: `(${drawn})(); addEventListener('pagehide', () => { sessionStorage.left ??= document.body.className })` })
  await page.locator('body.alive').waitFor()
  await page.mouse.move(300, 120)
  await page.getByRole('link', { name: 'Voltar ao recife' }).click()
  await page.waitForURL((url) => url.pathname === '/')
  assert.match(await page.evaluate(() => sessionStorage.left), /swallowed/)
  assert.deepEqual(errors, [])
  await leave()
})
