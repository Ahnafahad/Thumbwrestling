import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { grip } from './grip.mjs';
import { page as renderPage } from './base.mjs';
import { dirs as d1 } from './dirs1.mjs';
import { dirs as d2 } from './dirs2.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out'), HTML = path.join(OUT, 'html');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(HTML, { recursive: true });
const only = process.argv[2];
const dirs = [...d1, ...d2].map((d, i) => ({ ...d, n: String(i + 1).padStart(2, '0') })).filter(d => !only || only.split(',').includes(d.n));

const browser = await chromium.launch();
const ready = async (pg) => {
  await pg.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.fonts].map(f => f.load().catch(() => null)));
    await document.fonts.ready;
    const bad = [...document.fonts].filter(f => f.status === 'error').map(f => f.family);
    if (bad.length) throw new Error('font load error: ' + bad.join(','));
  });
};
async function pixelImg(g, opts, wCss) {
  const q = 4, small = Math.round(wCss / q);
  const svg = grip(g, { ...opts, w: small });
  const hh = Math.round(small * (opts.vb ? opts.vb[3] / opts.vb[2] : 1.2));
  const ctx = await browser.newContext({ viewport: { width: small + 4, height: hh + 4 }, deviceScaleFactor: 1 });
  const pg = await ctx.newPage();
  await pg.setContent(`<body style="margin:0;background:transparent">${svg}</body>`);
  const buf = await pg.locator('svg.grip').screenshot({ omitBackground: true });
  await ctx.close();
  return `<img class="grip" src="data:image/png;base64,${buf.toString('base64')}" width="${wCss}" height="${wCss * (opts.vb ? opts.vb[3] / opts.vb[2] : 1.2)}" style="image-rendering:pixelated;flex:none">`;
}
for (const d of dirs) {
  for (const kind of ['home', 'hud']) {
    const hud = kind === 'hud';
    const w = (d.w || {})[kind] ?? (hud ? 320 : 264);
    const opts = { rims: hud, pin: hud, w, ...(d.vb ? { vb: d.vb } : {}) };
    const svg = d.g.pixel ? await pixelImg(d.g, opts, w) : grip(d.g, opts);
    const file = path.join(HTML, `${d.n}-${d.slug}-${kind}.html`);
    fs.writeFileSync(file, renderPage(d, kind, svg));
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    const pg = await ctx.newPage();
    await pg.goto(pathToFileURL(file).href);
    await ready(pg);
    await pg.screenshot({ path: path.join(OUT, `${d.n}-${d.slug}-${kind}.png`) });
    await ctx.close();
    console.log('ok', d.n, d.slug, kind);
  }
}
// contact sheet
if (!only) {
  const tw = 370, th = Math.round(844 * tw / 390), cols = 4, gap = 20, tile = tw * 2 + 10;
  const tiles = dirs.map(d => `<div class="t"><div class="p"><img src="${pathToFileURL(path.join(OUT, `${d.n}-${d.slug}-home.png`)).href}"><img src="${pathToFileURL(path.join(OUT, `${d.n}-${d.slug}-hud.png`)).href}"></div><div class="l">${d.n} ${d.name}</div></div>`).join('');
  const W = cols * tile + (cols + 1) * gap;
  const html = `<!doctype html><body style="margin:0;background:#1b1c1f;width:${W}px;font-family:Inter"><style>.g{display:grid;grid-template-columns:repeat(${cols},${tile}px);gap:${gap + 8}px ${gap}px;padding:${gap}px}.p{display:flex;gap:10px}.p img{width:${tw}px;height:${th}px;border-radius:14px;display:block}.l{color:#e8e8ea;font:700 26px Inter;margin-top:10px;text-align:center}</style><div class="g">${tiles}</div></body>`;
  const f = path.join(HTML, 'contact.html'); fs.writeFileSync(f, html);
  const ctx = await browser.newContext({ viewport: { width: W, height: 900 }, deviceScaleFactor: 1 });
  const pg = await ctx.newPage(); await pg.goto(pathToFileURL(f).href);
  await pg.evaluate(() => Promise.all([...document.images].map(i => i.decode())));
  await pg.screenshot({ path: path.join(OUT, 'contact-sheet.png'), fullPage: true });
  await ctx.close();
}
await browser.close();
console.log('done');
