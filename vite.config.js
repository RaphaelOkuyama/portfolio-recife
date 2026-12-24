// The browser learns of the reef and of the letters of the first screen from the page itself, without a chain of requests.
const hints = {
  name: 'hints',
  transformIndexHtml: {
    order: 'post',
    handler: (html, { bundle }) => Object.values(bundle ?? {}).flatMap(({ fileName, facadeModuleId }) => {
      const href = '/' + fileName
      if (facadeModuleId?.endsWith('src/main.js')) return [{ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href }, injectTo: 'head' }]
      if (/(bagel|400).*\.woff2$/.test(fileName)) return [{ tag: 'link', attrs: { rel: 'preload', as: 'font', type: 'font/woff2', crossorigin: true, href }, injectTo: 'head' }]
      return []
    }),
  },
}
export default { plugins: [hints], build: { rolldownOptions: { input: ['index.html', 'en/index.html'] } } }
