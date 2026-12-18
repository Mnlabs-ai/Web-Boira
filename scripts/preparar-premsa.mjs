// Desde la raíz de la web: node scripts/preparar-premsa.mjs
// Genera press/nota-de-premsa.pdf a partir de press/nota-de-premsa.txt y empaqueta
// el kit en press/boira-press-kit.zip. Necesita Playwright con Chromium y el comando zip.
import { readFileSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
const raiz = resolve(import.meta.dirname, '..')
const press = resolve(raiz, 'press')

const escapa = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// La nota: etiqueta, fecha, título, entradilla, apartados y datos de contacto al final.
const [etiqueta, data, titol, entrada, ...resta] = readFileSync(resolve(press, 'nota-de-premsa.txt'), 'utf8')
  .trim().split(/\n\s*\n/).map((b) => b.trim())
const cos = resta.map((b) => {
  if (b.includes('\n')) return `<p class="dades">${b.split('\n').map(escapa).join('<br>')}</p>`
  if (/^\[.*\]$/.test(b)) return `<p class="pendent">${escapa(b)}</p>`
  if (b.startsWith('«')) return `<p class="cita">${escapa(b)}</p>`
  if (!/[.:]$/.test(b) && b.length < 60) return `<h2>${escapa(b)}</h2>`
  return `<p>${escapa(b)}</p>`
}).join('\n')

// Fuentes y logo incrustados: la página se abre sin origen y no puede leer file://.
const font = (nom, fitxer, extra = '') =>
  `@font-face{font-family:${nom};src:url(data:font/woff2;base64,${readFileSync(resolve(raiz, 'fuentes', fitxer)).toString('base64')});${extra}}`
const logo = readFileSync(resolve(press, 'logos/boira-logo-color.svg'), 'utf8')
const html = `<!DOCTYPE html><html lang="ca"><head><meta charset="utf-8"><style>
${font('Geist', 'Geist400.woff2')}
${font('Geist', 'Geist700.woff2', 'font-weight:700;')}
${font('Cormorant', 'Cormorant500.woff2', 'font-style:italic;font-weight:500;')}
@page{size:A4;margin:22mm 22mm 20mm}
body{font:10.5pt/1.55 Geist,sans-serif;color:#1f1712;margin:0}
header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:1px solid #2d4f8e;padding-bottom:6mm;margin-bottom:8mm}
header .logo svg{width:44mm;height:auto;display:block}
header .meta{text-align:right;font-size:9pt;letter-spacing:.08em;text-transform:uppercase;color:#2d4f8e}
header .meta span{display:block;text-transform:none;letter-spacing:0;color:#5b4c40;margin-top:2mm}
h1{font:italic 500 25pt/1.12 Cormorant,serif;color:#a8321c;margin:0 0 5mm}
.entrada{font-weight:700;font-size:11pt;margin:0 0 7mm}
h2{font-size:10.5pt;font-weight:700;color:#2d4f8e;margin:6mm 0 2mm;break-after:avoid}
p{margin:0 0 3.2mm;text-align:left;hyphens:auto}
.pendent{background:#f4e3b8;padding:2mm 3mm}
.cita{border-left:2px solid #a8321c;padding-left:4mm;font-style:italic}
.dades{margin-top:8mm;padding-top:4mm;border-top:1px solid #2d4f8e;font-size:9.5pt}
</style></head><body>
<header><div class="logo">${logo}</div>
<div class="meta">${escapa(etiqueta)}<span>${escapa(data)}</span></div></header>
<h1>${escapa(titol)}</h1>
<p class="entrada">${escapa(entrada)}</p>
${cos}
</body></html>`

const nav = await chromium.launch()
const pagina = await nav.newPage()
await pagina.setContent(html, { waitUntil: 'load' })
await pagina.evaluate(() => document.fonts.ready)
await pagina.pdf({ path: resolve(press, 'nota-de-premsa.pdf'), format: 'A4', printBackground: true, preferCSSPageSize: true })
await nav.close()

const zip = resolve(press, 'boira-press-kit.zip')
rmSync(zip, { force: true })
execFileSync('zip', ['-r', '-X', '-q', zip, 'nota-de-premsa.txt', 'nota-de-premsa.pdf', 'fitxa.txt',
  'peus-de-foto.txt', 'credits.txt', 'imatges', 'logos'], { cwd: press, stdio: 'inherit' })
console.log('press/nota-de-premsa.pdf y press/boira-press-kit.zip listos')
