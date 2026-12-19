import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const FONTDIR = path.resolve(HERE, '../node_modules/@fontsource');

const IC = {
  shop: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8a3 3 0 0 1 6 0"/>',
  thumbs: '<path d="M8 11V21H4V11z"/><path d="M8 12l4-9c2 0 3 1.5 2.4 3.5L13.6 9H19a2 2 0 0 1 2 2.4l-1.3 7A2 2 0 0 1 17.7 20H8"/>',
  fight: '<path d="M13 2L5 13h6l-1 9 9-12h-6z"/>',
  trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H3v2a4 4 0 0 0 4 4M17 6h4v2a4 4 0 0 1-4 4M12 14v4M8 21h8M9 18h6"/>',
  club: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  events: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/><path d="M12 13l1 2 2 .3-1.5 1.5.4 2-1.9-1-1.9 1 .4-2L9 15.300l2-.3z"/>',
  pass: '<path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4z"/><path d="M14 6v12" stroke-dasharray="2 2"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 7 9-7"/>',
  pause: '<path d="M8 5v14M16 5v14" stroke-width="3.2"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M9.500 9.500h4a1.500 1.500 0 0 1 0 3h-3a1.500 1.500 0 0 0 0 3h4"/>',
  gem: '<path d="M6 4h12l4 5-10 12L2 9z"/><path d="M2 9h20M9 4l-2 5 5 12 5-12-2-5"/>',
  cup: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M12 14v4M8 21h8"/>',
};
export const icSvg = (n, s = 24) => `<svg class="ic" viewBox="0 0 24 24" width="${s}" height="${s}" fill="var(--icf,none)" stroke="currentColor" stroke-width="var(--icw,2)" stroke-linecap="round" stroke-linejoin="round">${IC[n]}</svg>`;

export const avatar = (a = {}) => `<svg class="av" viewBox="0 0 60 60" width="100%" height="100%"><rect width="60" height="60" fill="${a.bg ?? '#fc6'}"/><path d="M22 54V26c0-10 4-17 9-17s9 6 9 15v30z" fill="${a.skin ?? '#f1b58d'}" stroke="${a.line ?? 'none'}" stroke-width="2.500"/><ellipse cx="28" cy="27" rx="2.200" ry="3" fill="#222"/><ellipse cx="36" cy="27" rx="2.200" ry="3" fill="#222"/><path d="M27 36q4 4 8 0" fill="none" stroke="#222" stroke-width="2" stroke-linecap="round"/><ellipse cx="25" cy="33" rx="2.500" ry="1.600" fill="#f08a8a" opacity=".7"/><ellipse cx="39" cy="33" rx="2.500" ry="1.600" fill="#f08a8a" opacity=".7"/></svg>`;

export const T0 = {
  name: 'JUNO', opp: 'BRICK', lvl: 'Lv 14', tro: '1,284', coin: '2,450', gem: '86', mode1: 'Quick Match', mode2: 'Best of 3', fight: 'FIGHT',
  tabs: ['Shop', 'Thumbs', 'Fight', 'Trophy Road', 'Club'], side: ['Events', 'Pass', 'Mail'], clock: '0:24', call: 'POW!', swipe: 'Swipe to push', round: 'Round 2', you: 'You', them: 'Rival', grip: 'GRIP',
};
const TABIC = ['shop', 'thumbs', 'fight', 'trophy', 'club'], SIDEIC = ['events', 'pass', 'mail'];

const BASECSS = `
*{box-sizing:border-box;margin:0;padding:0}
:root{--you:#2fe3d3;--opp:#ff6a55}
html,body{width:390px;height:844px;overflow:hidden;background:#000}
.scr{position:relative;width:390px;height:844px;overflow:hidden;font-family:Inter,sans-serif}
.scr>*{position:absolute}
.bg{inset:0}.bg>svg,.bg>div{position:absolute}
.hdr{top:48px;left:12px;right:12px;display:flex;justify-content:space-between;align-items:center;gap:6px}
.who{display:flex;align-items:center;gap:8px}
.avatar{width:46px;height:46px;overflow:hidden;flex:none}
.nm{display:flex;flex-direction:column;gap:3px}
.lvl{position:relative;width:82px;height:12px;overflow:hidden}.lvl i{display:block;height:100%;width:62%}.lvl span{position:absolute;left:0;right:0;top:0;text-align:center;font-size:9px;line-height:12px}
.cur{display:flex;gap:6px}.pill{display:flex;align-items:center;gap:4px;white-space:nowrap}
.side{right:10px;top:176px;display:flex;flex-direction:column;gap:12px}
.sb{display:flex;flex-direction:column;align-items:center;gap:2px;white-space:nowrap}
.stage{left:0;right:0;display:flex;justify-content:center}
.home .stage{top:250px}.hud .stage{top:262px}
.stage svg.grip{flex:none}
.fight{left:50%;transform:translateX(-50%);display:flex;align-items:center;justify-content:center;white-space:nowrap}
.tabs{left:0;right:0;bottom:0;display:grid;grid-template-columns:repeat(5,1fr)}
.tab{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;white-space:nowrap}
.mode{white-space:nowrap}
.top{top:50px;left:10px;right:10px;display:grid;grid-template-columns:1fr 78px 1fr;gap:8px;align-items:start}
.pl{display:flex;flex-direction:column;gap:4px;min-width:0}.pl.opp{text-align:right}
.pn{display:flex;justify-content:space-between;align-items:baseline}.pl.opp .pn{flex-direction:row-reverse}
.bar{height:16px;position:relative;overflow:hidden}.bar i{display:block;height:100%}
.you .bar i{width:72%;background:var(--you)}.opp .bar i{width:46%;background:var(--opp);margin-left:auto}
.mid{display:flex;flex-direction:column;align-items:center;gap:3px;white-space:nowrap}
.pips{display:flex;gap:5px}.pips i{display:block;width:12px;height:12px;border-radius:50%;border:2px solid currentColor}
.pips i.y{background:var(--you);border-color:var(--you)}.pips i.o{background:var(--opp);border-color:var(--opp)}
.pause{display:flex;align-items:center;justify-content:center}
.call{white-space:nowrap}
.swipe{left:0;right:0;bottom:34px;text-align:center;white-space:nowrap}
`;

export function fontFaces(list) {
  return list.map(([fam, pkg, file, weight]) => `@font-face{font-family:'${fam}';font-weight:${weight ?? 400};font-style:normal;src:url('file://${FONTDIR}/${pkg}/files/${file}.woff2') format('woff2')}`).join('\n');
}

export function page(d, kind, gripSvg) {
  const t = { ...T0, ...(d.t || {}) };
  const ic = d.ic || icSvg;
  const ctx = { t, ic, grip: gripSvg, avatar: avatar(d.av) };
  const bg = d.bg ? d.bg(kind) : '';
  let body;
  if (kind === 'home') {
    body = `<div class="scr home"><div class="bg">${bg}</div>
<header class="hdr"><div class="who"><div class="avatar">${ctx.avatar}</div><div class="nm"><b>${t.name}</b><div class="lvl"><i></i><span>${t.lvl}</span></div></div></div>
<div class="cur"><div class="pill tro">${ic('cup', 16)}<span>${t.tro}</span></div><div class="pill coin">${ic('coin', 16)}<span>${t.coin}</span></div><div class="pill gem">${ic('gem', 16)}<span>${t.gem}</span></div></div></header>
<aside class="side">${t.side.map((s, i) => `<div class="sb s${i}">${ic(SIDEIC[i], 26)}<span>${s}</span></div>`).join('')}</aside>
<div class="stage">${gripSvg}</div>
<div class="mode"><span>${t.mode1}</span><em>${t.mode2}</em></div>
<button class="fight"><span>${t.fight}</span></button>
<nav class="tabs">${t.tabs.map((s, i) => `<div class="tab${i === 2 ? ' on' : ''}">${ic(TABIC[i], 24)}<span>${s}</span></div>`).join('')}</nav>
${d.extra ? d.extra('home', ctx) : ''}</div>`;
  } else {
    body = `<div class="scr hud"><div class="bg">${bg}</div>
<div class="top"><div class="pl you"><div class="pn"><b>${t.name}</b><span>${t.you}</span></div><div class="bar"><i></i></div></div>
<div class="mid"><div class="clock">${t.clock}</div><div class="pips"><i class="y"></i><i></i><i></i></div><div class="rd">${t.round}</div></div>
<div class="pl opp"><div class="pn"><b>${t.opp}</b><span>${t.them}</span></div><div class="bar"><i></i></div></div></div>
<div class="pause">${ic('pause', 20)}</div>
<div class="stage">${gripSvg}</div>
<div class="call">${t.call}</div>
<div class="swipe">${t.swipe}</div>
${d.extra ? d.extra('hud', ctx) : ''}</div>`;
  }
  return `<!doctype html><html><head><meta charset="utf-8"><style>${fontFaces(d.fonts)}\n${BASECSS}\n${d.css}\n${d.kcss?.[kind] ?? ''}</style></head><body>${body}</body></html>`;
}
