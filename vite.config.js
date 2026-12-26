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
    handler: (html, { bundle }) => Object.values(bundle ?? {}).flatMap(({ fileName, facadeModuleId }) => {
      const href = '/' + fileName
      if (facadeModuleId?.endsWith('src/main.js') && html.includes('id="sea"')) return [{ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href }, injectTo: 'head' }]
      if (/(bagel|400).*\.woff2$/.test(fileName)) return [{ tag: 'link', attrs: { rel: 'preload', as: 'font', type: 'font/woff2', crossorigin: true, href }, injectTo: 'head' }]
      return []
    }),
  },
}
export default { plugins: [words, hints], build: { rolldownOptions: { input: ['index.html', 'en/index.html', 'projetos/index.html', 'en/projects/index.html', '404.html'] } } }
