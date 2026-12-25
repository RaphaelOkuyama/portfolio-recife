// Prints "ver tudo" as plain HTML, for search engines and for whoever reads without scripts: node tools/page.js pt-BR
// One run per language, because the words are chosen when the modules load. vite.config.js calls it.
const NAMES = { className: 'class', ariaLabel: 'aria-label' }
const safe = (text) => String(text).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt()};`)

// As much of an element as src/panels.js needs to build its cards.
class Tag {
  #name
  #kids = []
  constructor(name) { this.#name = name }
  append(...kids) { this.#kids.push(...kids) }
  addEventListener() {}
  querySelector() { return new Tag('div') }
  toString() {
    const { textContent = '', ...rest } = this
    const words = Object.entries(rest).filter(([, v]) => v && typeof v !== 'function').map(([k, v]) => ` ${NAMES[k] ?? k}${v === true ? '' : `="${safe(v)}"`}`).join('')
    if (this.#name === 'img') return `<img${words}>`
    return `<${this.#name}${words}>${safe(textContent)}${this.#kids.map((k) => (k instanceof Tag ? k : safe(k))).join('')}</${this.#name}>`
  }
}
globalThis.addEventListener = () => {}
globalThis.document = {
  documentElement: { lang: process.argv[2] }, body: { classList: { contains: () => true } },
  createElement: (name) => new Tag(name), querySelector: () => new Tag('dialog'), querySelectorAll: () => [],
}
const { everything } = await import('../src/panels.js')
process.stdout.write(String(everything()))
