// node src/platform/tools/icons.mjs: writes the placeholder app icons to public/.
// Two corners colliding (team teal and coral, ART_DIRECTION §4). No hand on purpose: final icon art
// comes with the final hands. The maskable version is full bleed with its content in the safe zone.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const pub = path.resolve(import.meta.dirname, '../../../public');
const star = Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * Math.PI * 2 - Math.PI / 2; const r = i % 2 ? 46 : 100; return `${(256 + Math.cos(a) * r).toFixed(1)},${(256 + Math.sin(a) * r).toFixed(1)}`; }).join(' ');
const art = `<g stroke="#4a2618" stroke-width="16" stroke-linejoin="round">
    <circle cx="166" cy="256" r="104" fill="#2fe3d3"/>
    <circle cx="346" cy="256" r="104" fill="#ff6a55"/>
    <polygon points="${star}" fill="#ffd978"/>
  </g>`;
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect x="12" y="12" width="488" height="488" rx="108" fill="#160f1d" stroke="#f2b33a" stroke-width="24"/>
  ${art}
</svg>
`;
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#160f1d"/><g transform="translate(46 46) scale(.82)">${art}</g></svg>`;

fs.writeFileSync(path.join(pub, 'icon.svg'), icon);
const b = await chromium.launch();
for (const [svg, size, file] of [[icon, 192, 'icon-192.png'], [icon, 512, 'icon-512.png'], [maskable, 512, 'icon-maskable-512.png']]) {
  const p = await b.newPage({ viewport: { width: size, height: size } });
  await p.setContent(`<body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${size}" height="${size}" style="display:block" `)}</body>`);
  await p.screenshot({ path: path.join(pub, file), omitBackground: true });
}
await b.close();
