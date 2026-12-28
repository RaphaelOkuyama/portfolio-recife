import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

// The pages with every project arrive with the words already written in them.
const words = {
  name: 'words',
  transformIndexHtml: (html) => html.replace('<!--everything-->', () => execFileSync(process.execPath, [fileURLToPath(new URL('tools/page.js', import.meta.url)), html.match(/lang="([\w-]+)"/)[1]], { encoding: 'utf8' })),
}
// The browser learns of the reef and of the letters of the first screen from the page itself, without a chain of requests.
const hints = {
  name: 'hints',
  transformIndexHtml: {
    order: 'post',
    handler: (html, { bundle }) => Object.values(bundle ?? {}).flatMap(({ fileName, facadeModuleId, imports }) => {
      const link = (file, attrs) => ({ tag: 'link', attrs: { ...attrs, crossorigin: true, href: '/' + file }, injectTo: 'head' })
      // What the reef shares with 404.html is in a file of its own.
      if (facadeModuleId?.endsWith('src/main.js') && html.includes('id="sea"')) return [fileName, ...imports].filter((file) => !html.includes(file)).map((file) => link(file, { rel: 'modulepreload' }))
      if (/(bagel|400).*\.woff2$/.test(fileName)) return [link(fileName, { rel: 'preload', as: 'font', type: 'font/woff2' })]
      return []
    }),
  },
}
const pages = ['index.html', 'en/index.html', 'projetos/index.html', 'en/projects/index.html', '404.html']
// An address that does not exist leads to 404.html on the published site. On this computer Vite would show the reef instead.
const lost = ({ middlewares }) => () => middlewares.use((req, _, next) => {
  const path = req.url.slice(1).split('?')[0]
  if (req.headers.accept?.includes('text/html')) req.url = '/' + (pages.find((page) => page === path || page === `${path}/index.html`) ?? '404.html')
  next()
})
export default {
  appType: 'mpa',
  plugins: [words, hints, { name: 'lost', configureServer: lost, configurePreviewServer: lost }],
  build: { rolldownOptions: { input: pages } },
}
