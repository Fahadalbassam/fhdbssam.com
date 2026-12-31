// Builds the portfolio alone, ready to publish: npm run build:portfolio
// Only the files it uses are copied, so nothing from the 3D room goes public with it.
import { cpSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { loadEnv } from 'vite'
import { ROOM } from './addresses.js'
const OUT = 'dist-portfolio'
const LICENCES = { 'Readex Pro': '@fontsource-variable/readex-pro' }
// the estimate page alone may load Cloudflare's check that a sender is a person
const HEADERS = readFileSync('public/_headers', 'utf8').trimEnd(), CHECK = 'https://challenges.cloudflare.com'
const policy = HEADERS.match(/Content-Security-Policy: (.*)/)[1].replace("script-src 'self'", `script-src 'self' ${CHECK}`).replace(/frame-src [^;]*/, `frame-src ${CHECK}`)
const FORM = `\n\n/estimate/*\n  ! Content-Security-Policy\n  Content-Security-Policy: ${policy}\n`
// a second visit should not ask for everything again: hashed files never change, pictures are kept for a day
const KEEP = '\n\n/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n' + ['bag', 'web', 'scenes'].map(d => `\n/${d}/*\n  Cache-Control: public, max-age=86400\n`).join('')
// /websites/ is the address to send to clients. It is the same page, opened at the website samples (portfolio.js), and a chat app shows this preview for it.
function websites() {
  const says = { title: 'فهد البسام | مواقع للأنشطة التجارية', description: 'نماذج مواقع جرّبها من جوالك، وأرسل لي ما تحتاجه.', url: 'https://fhdbssam.com/websites/', image: 'https://fhdbssam.com/share-websites.jpg', 'image:alt': 'ثلاثة نماذج مواقع' }
  let page = readFileSync(`${OUT}/index.html`, 'utf8')
  const put = (find, value) => { if (!find.test(page)) throw new Error(`portfolio.html has no ${find}`); page = page.replace(find, (_, a, b) => a + value + b) }
  put(/(<title>)[^<]*(<\/title>)/, says.title); put(/(<meta name="description" content=")[^"]*(")/, says.description)
  for (const [name, value] of Object.entries(says)) put(new RegExp(`(<meta property="og:${name}" content=")[^"]*(")`), value)
  mkdirSync(`${OUT}/websites`, { recursive: true }); writeFileSync(`${OUT}/websites/index.html`, page)
}
export default ({ mode }) => {
  const { VITE_SITE = '' } = loadEnv(mode, '.', 'VITE_')
  const site = {
    name: 'portfolio-site',
    transformIndexHtml: page => page.replaceAll('%VITE_SITE%', VITE_SITE),
    closeBundle() {
      renameSync(`${OUT}/portfolio.html`, `${OUT}/index.html`)
      websites()
      cpSync('site', OUT, { recursive: true }); writeFileSync(`${OUT}/_headers`, HEADERS + FORM + KEEP); writeFileSync(`${OUT}/_routes.json`, JSON.stringify({ version: 1, include: ['/api/*'], exclude: [] })); for (const all of ['web', 'cv', 'bag', 'scenes', 'demos']) cpSync(`public/${all}`, `${OUT}/${all}`, { recursive: true })
      writeFileSync(`${OUT}/licenses.txt`, Object.entries(LICENCES).map(([name, from]) => `${name}\n\n${readFileSync(`node_modules/${from}/LICENSE`, 'utf8')}`).join('\n\n----------\n\n'))
    },
  }
  return { publicDir: false, plugins: [site], define: { 'import.meta.env.VITE_ROOM': JSON.stringify(ROOM) }, build: { outDir: OUT, rolldownOptions: { input: ['portfolio.html', 'estimate/index.html'] } } }
}
