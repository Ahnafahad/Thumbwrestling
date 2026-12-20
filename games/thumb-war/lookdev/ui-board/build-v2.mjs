import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { pageHtml } from './v2-base.mjs';
import { variants } from './v2-variants.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out-v2'), HTML = path.join(OUT, 'html');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(HTML, { recursive: true });
const only = process.argv[2];
const vs = variants.map((v, i) => ({ ...v, n: String(i + 1).padStart(2, '0') })).filter(v => !only || only.split(',').includes(v.n));
const browser = await chromium.launch();
for (const v of vs) for (const kind of ['home', 'hud']) {
  const file = path.join(HTML, `${v.n}-${v.slug}-${kind}.html`);
  fs.writeFileSync(file, pageHtml(v, kind));
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const pg = await ctx.newPage();
  await pg.goto(pathToFileURL(file).href);
  await pg.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.fonts].map(f => f.load()));
    const bad = [...document.fonts].filter(f => f.status === 'error').map(f => f.family);
    if (bad.length) throw new Error('font load error: ' + bad);
    if (!document.fonts.check('20px "Luckiest Guy"') || !document.fonts.check('20px "Lilita One"')) throw new Error('fonts missing');
  });
  await pg.screenshot({ path: path.join(OUT, `${v.n}-${v.slug}-${kind}.png`) });
  await ctx.close();
  console.log('ok', v.n, v.slug, kind);
}
if (!only) {
  const tw = 370, th = Math.round(844 * tw / 390), cols = 4, gap = 20, tile = tw * 2 + 10, W = cols * tile + (cols + 1) * gap;
  const tiles = vs.map(v => `<div><div class="p"><img src="${pathToFileURL(path.join(OUT, `${v.n}-${v.slug}-home.png`)).href}"><img src="${pathToFileURL(path.join(OUT, `${v.n}-${v.slug}-hud.png`)).href}"></div><div class="l">${v.n} ${v.name} · ${v.layout}</div></div>`).join('');
  const f = path.join(HTML, 'contact.html');
  fs.writeFileSync(f, `<!doctype html><body style="margin:0;background:#1b1c1f;width:${W}px"><style>.g{display:grid;grid-template-columns:repeat(${cols},${tile}px);gap:${gap + 8}px ${gap}px;padding:${gap}px}.p{display:flex;gap:10px}.p img{width:${tw}px;height:${th}px;border-radius:14px;display:block}.l{color:#e8e8ea;font:700 26px Inter,sans-serif;margin-top:10px;text-align:center}</style><div class="g">${tiles}</div></body>`);
  const ctx = await browser.newContext({ viewport: { width: W, height: 900 }, deviceScaleFactor: 1 });
  const pg = await ctx.newPage(); await pg.goto(pathToFileURL(f).href);
  await pg.evaluate(() => Promise.all([...document.images].map(i => i.decode())));
  await pg.screenshot({ path: path.join(OUT, 'contact-sheet.png'), fullPage: true });
  await ctx.close();
}
await browser.close();
console.log('done');
