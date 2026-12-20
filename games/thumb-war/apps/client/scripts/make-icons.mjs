// Rasterises public/icon.svg into the PWA PNG icons: node scripts/make-icons.mjs public/icon.svg public
import { chromium } from 'playwright';
import fs from 'node:fs';
const svg = fs.readFileSync(process.argv[2], 'utf8');
const b = await chromium.launch();
for (const s of [192, 512]) {
  const p = await b.newPage({ viewport: { width: s, height: s } });
  await p.setContent(`<html><body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${s}" height="${s}" `)}</body></html>`);
  await p.screenshot({ path: `${process.argv[3]}/icon-${s}.png`, omitBackground: true });
}
await b.close();
