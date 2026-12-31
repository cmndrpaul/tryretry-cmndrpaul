// Draws the picture that shows when a link to the app is shared: node scripts/og.mjs. Needs Playwright.
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { brand } from '../src/brand.ts'
let chromium
try { ({ chromium } = await import('playwright')) } catch { ({ chromium } = createRequire('/')('playwright')) }
const file = process.argv[2] ?? 'public/og.png', W = 1600, H = 800
const font = (name, family) => `@font-face{font-family:${name};src:url(data:font/woff2;base64,${readFileSync(`node_modules/@fontsource-variable/${family}/files/${family}-latin-wght-normal.woff2`, 'base64')});font-weight:100 900}`
const photo = (n) => `data:image/webp;base64,${readFileSync(`src/photos/${n}.webp`, 'base64')}`
// The same dots as the site, only at the edges.
let dots = ''
for (let y = 22; y < H; y += 31) for (let x = 20; x < W; x += 31) {
  const v = (Math.sin(x * .011 + 1) + Math.sin(y * .008) + Math.sin((x + y) * .007 + 2) + 3) / 6, out = Math.max(0, 96 - y, y - (H - 84)) / 84
  const o = Math.min(.6, out * (.25 + v * .75)); if (o > .04) dots += `<text x="${x}" y="${y}" opacity="${o.toFixed(2)}">${'··:+=*#'[Math.floor(v * 6.99)]}</text>`
}
const mark = (color, width, extra = '') => `<path d="${brand.mark}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`
const line = (q) => `<code><b>SELECT</b> name <b>FROM</b> products<br><b>WHERE</b> category = <i>${q}</i></code>`
const html = `<!DOCTYPE html><style>${font('Head', 'gabarito')}${font('Body', 'figtree')}${font('Mono', 'jetbrains-mono')}
*{box-sizing:border-box;margin:0}body{width:${W}px;height:${H}px;position:relative;overflow:hidden;background:#f4f4ed;color:#0b1e3f;font:600 30px/1.3 Body}
.dots{position:absolute;inset:0;font:500 19px Mono;fill:#805a14;text-anchor:middle}
.left{position:absolute;left:96px;top:0;bottom:0;width:760px;display:flex;flex-direction:column;justify-content:center}
.logo{display:flex;align-items:center;gap:18px;font:700 46px Head;margin-bottom:44px}
h1{font:700 118px/.95 Head;letter-spacing:-3.500px}h1 em{font-style:normal;color:#805a14}
p.sub{margin-top:38px;font-size:34px;line-height:1.35;color:#46526b}
.arrow{position:absolute;inset:0}
.card{position:absolute;background:#fffffb;border:3px solid #d0d3d3;border-radius:26px;padding:26px 30px;box-shadow:0 34px 60px -34px #0b1e3f80}
code{display:block;font:600 27px/1.55 Mono;font-variant-ligatures:none}code b{color:#1d4f9c;font-weight:700}code i{font-style:normal;border-radius:8px;padding:2px 8px;margin-left:-6px}
.note{display:flex;gap:14px;align-items:center;margin-top:16px;font-size:27px;line-height:1.25}.note svg{flex:none}
.bad{left:866px;top:104px;width:566px;transform:rotate(-2deg);border-color:#b3261e}.bad i{background:#f7d9d6;color:#93201a}.bad .note{color:#93201a}
.good{left:938px;top:400px;width:566px;border-color:#1f7a4d}.good i{background:#d8eee1;color:#155c39}.good .note{color:#155c39}
.rows{display:flex;gap:12px;margin-top:20px}.rows img{width:158px;height:112px;border-radius:14px;object-fit:cover;display:block}
</style><svg class="dots" viewBox="0 0 ${W} ${H}">${dots}</svg>
<div class="left"><div class="logo"><svg width="68" height="68" viewBox="0 0 30 30"><rect width="30" height="30" rx="8" fill="#0b1e3f"/>${mark('#f6d673', 2.8)}</svg>${brand.name}</div>
<h1>Get it wrong.<br>See why.<br><em>Try again.</em></h1><p class="sub">Free coding courses in SQL, PostgreSQL,<br>MySQL and Python, with unlimited tries.</p></div>
<div class="card bad">${line('"Tea"')}<div class="note"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>Double quotes mean a column name.</div></div>
<div class="card good">${line("'Tea'")}<div class="note"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>Right. Text goes in single quotes.</div>
<div class="rows">${[6, 7, 8].map((n) => `<img src="${photo(n)}">`).join('')}</div></div>
<svg class="arrow" viewBox="0 0 ${W} ${H}" fill="none" stroke="#f6d673" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"><path d="M1436 196C1560 196 1552 300 1476 372M1546 366L1472 376L1470 302"/></svg>`
const b = await chromium.launch(), page = await b.newPage({ viewport: { width: W, height: H } })
await page.setContent(html); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(200); await page.screenshot({ path: file }); await b.close()
