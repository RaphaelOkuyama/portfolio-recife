// The page decides the language: index.html is Portuguese, en/index.html is English.
export const english = globalThis.document?.documentElement.lang === 'en'
export const t = (pt, en) => (english ? en : pt)
