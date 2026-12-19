import { TEAL, CORAL } from './grip.mjs';
const star = (n, r1, r2) => Array.from({ length: n * 2 }, (_, i) => { const a = Math.PI * i / n - Math.PI / 2, r = i % 2 ? r2 : r1; return `${(50 + r * Math.cos(a)).toFixed(1)}% ${(50 + r * Math.sin(a)).toFixed(1)}%`; }).join(',');
const rays = (cx, cy, n, c1, c2, R = 900) => Array.from({ length: n }, (_, i) => { const a1 = 2 * Math.PI * i / n, a2 = 2 * Math.PI * (i + .5) / n; return `<path d="M${cx} ${cy}L${cx + R * Math.cos(a1)} ${cy + R * Math.sin(a1)}L${cx + R * Math.cos(a2)} ${cy + R * Math.sin(a2)}Z" fill="${i % 2 ? c1 : c2}"/>`; }).join('');
const F = (fam, pkg, file, w) => [fam, pkg, file, w];
export const dirs = [];

// ---------- 1 Sunday Funnies ----------
{
  const INK = '#2a1a12';
  dirs.push({
    slug: 'sunday-funnies', name: 'Sunday Funnies',
    fonts: [F('Bangers', 'bangers', 'bangers-latin-400-normal'), F('Comic Neue', 'comic-neue', 'comic-neue-latin-700-normal', 700)],
    av: { bg: '#ffd23f', line: INK, skin: '#f3b98c' },
    g: {
      fill: { faL: '#e99a6a', faR: '#f8cfa9', palmR: '#f8cfa9', thumbR: '#f8cfa9', fA: '#eda375', fB: '#f8cfa9', backL: '#f0ae80', thumbL: '#f4bd92', kn: '#f4bd92', nail: '#fff3e0' },
      stroke: INK, sw: 5, creaseW: 3.5, rimW: 16,
      defs: `<pattern id="ht" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx="3.5" cy="3.5" r="1.9" fill="#b9553a"/></pattern>`,
      shade: { c: 'url(#ht)', dx: -15, dy: -17 }, pin: { bg: '#ffd23f', stroke: INK, fg: INK, font: 'Bangers', fs: 34, ty: 6, bsw: 6 },
    },
    bg: (k) => `<div style="inset:0;background:#f6ecd2"></div><div style="inset:0;background:radial-gradient(circle,#e2382b55 1.6px,transparent 2.2px) 0 0/9px 9px;-webkit-mask:linear-gradient(#000,transparent 28%,transparent 75%,#000)"></div>
<svg width="390" height="844" viewBox="0 0 390 844"><defs><clipPath id="pc"><polygon points="${k === 'home' ? '16,150 374,138 382,650 10,664' : '14,128 376,140 380,742 12,726'}"/></clipPath><pattern id="hd" width="8" height="8" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="2.1" fill="${INK}"/></pattern></defs>
<g clip-path="url(#pc)"><rect width="390" height="844" fill="#f6ecd2"/>${rays(195, k === 'home' ? 420 : 470, 28, '#ffd23f', '#f6ecd2')}<rect y="${k === 'home' ? 560 : 640}" width="390" height="200" fill="url(#hd)" opacity=".5"/></g>
<polygon points="${k === 'home' ? '16,150 374,138 382,650 10,664' : '14,128 376,140 380,742 12,726'}" fill="none" stroke="${INK}" stroke-width="7"/></svg>`,
    extra: (k) => k === 'home' ? `<div class="burst b1">NEW<br>BOUT!</div>` : `<div class="burst b2">${'PIN IT!'}</div>`,
    css: `body{font-family:'Comic Neue'}.scr{color:${INK};font-weight:700}
b{font-family:Bangers;font-weight:400;letter-spacing:1px;font-size:22px}
.avatar{border:4px solid ${INK};border-radius:6px;transform:rotate(-4deg);box-shadow:3px 3px 0 ${INK}}
.lvl{border:3px solid ${INK};background:#fff;height:15px;width:90px}.lvl i{background:#e2382b}.lvl span{color:${INK};font-family:Bangers;font-weight:400;font-size:11px;line-height:10px;letter-spacing:1px}
.pill{background:#f6ecd2;border:3px solid ${INK};box-shadow:3px 3px 0 ${INK};padding:2px 7px;font-family:Bangers;font-size:16px;letter-spacing:1px;transform:rotate(-2deg)}
.pill.coin{background:#ffd23f;transform:rotate(1.5deg)}.pill.gem{background:#fff;transform:rotate(-1deg)}.ic{--icw:2.6}
.sb{width:54px;padding:5px 0 3px;background:#ffd23f;border:3px solid ${INK};box-shadow:3px 3px 0 ${INK};font-family:Bangers;font-size:12px;letter-spacing:1px;transform:rotate(3deg)}.sb.s1{transform:rotate(-3deg);background:#fff}.sb.s2{background:#e2382b;color:#f6ecd2}
.home .side{top:236px;right:14px}
.mode{top:608px;left:50%;transform:translateX(-50%) rotate(-1.5deg);background:#fff;border:4px solid ${INK};border-radius:24px;padding:5px 20px;font-size:17px;display:flex;gap:8px;align-items:baseline}
.mode::after{content:'';position:absolute;left:34px;bottom:-16px;width:16px;height:16px;background:#fff;border-right:4px solid ${INK};border-bottom:4px solid ${INK};transform:skewY(30deg) rotate(10deg);clip-path:polygon(0 0,100% 0,100% 100%)}
.mode em{color:#e2382b;font-style:normal}
.fight{top:668px;width:268px;height:84px;background:#e2382b;border:6px solid ${INK};box-shadow:7px 7px 0 ${INK};transform:translateX(-50%) skewX(-8deg);cursor:pointer}
.fight span{font-family:Bangers;font-size:60px;letter-spacing:4px;color:#ffd23f;-webkit-text-stroke:2.5px ${INK};paint-order:stroke fill;text-shadow:4px 4px 0 ${INK};line-height:1;display:block;margin-top:2px}
.tabs{height:84px;background:${INK};gap:5px;padding:12px 6px 6px}
.tab{background:#f6ecd2;border:3px solid ${INK};font-family:Bangers;font-size:12.5px;letter-spacing:.5px;box-shadow:inset 0 0 0 2px #f6ecd2}
.tab.on{background:#ffd23f;transform:translateY(-16px) rotate(-3deg);box-shadow:4px 4px 0 #000,inset 0 0 0 2px #ffd23f;height:78px}.tab.on .ic{width:30px;height:30px}
.burst{width:104px;height:104px;background:${INK};clip-path:polygon(${star(11, 50, 33)});display:flex}
.burst::before{content:'';position:absolute;z-index:-1;inset:6px;background:#e2382b;clip-path:polygon(${star(11, 50, 33)})}
.burst{display:grid;place-items:center;font-family:Bangers;font-size:22px;line-height:.95;letter-spacing:1px;color:#ffd23f;text-align:center;z-index:2;isolation:isolate}
.burst{text-shadow:2px 2px 0 ${INK}}.b1{left:16px;top:164px;transform:rotate(-12deg)}.b2{left:12px;top:228px;transform:rotate(-10deg);width:112px;height:112px;font-size:25px}
.b1,.b2{position:absolute}.b1>*,.b2>*{position:relative}
.hud .top{top:52px;grid-template-columns:1fr 84px 1fr;gap:6px}
.pl{background:#f6ecd2;border:4px solid ${INK};box-shadow:4px 4px 0 ${INK};padding:3px 8px 6px;transform:rotate(-1.5deg)}.pl.opp{transform:rotate(1.5deg)}
.pn span{font-size:11px;letter-spacing:.4px}
.bar{border:3px solid ${INK};background:#fff;height:18px}
.mid{position:relative;margin-top:-6px;gap:1px}.clock{position:relative;z-index:1;width:84px;height:80px;display:grid;place-items:center;font-family:Bangers;font-size:31px;letter-spacing:0;color:${INK}}
.clock::before{content:'';position:absolute;inset:0;background:${INK};clip-path:polygon(${star(14, 50, 38)});z-index:-2}
.clock::after{content:'';position:absolute;inset:5px;background:#ffd23f;clip-path:polygon(${star(14, 50, 38)});z-index:-1}
.pips{margin-top:-4px}.pips i{border:3px solid ${INK};width:15px;height:15px;background:#fff}.rd{display:none}
.pause{top:150px;right:12px;width:42px;height:42px;background:#ffd23f;border:4px solid ${INK};box-shadow:3px 3px 0 ${INK};transform:rotate(4deg)}
.call{left:200px;top:640px;font-family:Bangers;font-size:54px;color:#e2382b;-webkit-text-stroke:2.5px ${INK};paint-order:stroke fill;text-shadow:4px 4px 0 ${INK};transform:rotate(-7deg);letter-spacing:3px;z-index:3}
.swipe{bottom:26px;font-size:15px;color:${INK}}.swipe span{}.swipe::before{content:'';}
.swipe{background:#fff;border:3px solid ${INK};width:190px;left:100px;right:auto;padding:4px 0;border-radius:20px;box-shadow:3px 3px 0 ${INK};font-family:'Comic Neue'}`,
  });
}

// ---------- 2 Vinyl Toy Box ----------
{
  dirs.push({
    slug: 'vinyl-toy-box', name: 'Vinyl Toy Box',
    fonts: [F('Lilita One', 'lilita-one', 'lilita-one-latin-400-normal')],
    av: { bg: '#ff5fa2', skin: '#ffc9a3' },
    g: {
      fill: { faL: 'url(#sk2)', faR: 'url(#sk2)', palmR: 'url(#sk1)', thumbR: 'url(#sk1)', fA: 'url(#sk2)', fB: 'url(#sk1)', backL: 'url(#sk1)', thumbL: 'url(#sk1)', kn: 'url(#sk1)', nail: '#fff0f6' },
      stroke: 'none', sw: 0, creaseC: '#e8845f', creaseW: 5, creaseO: .65, rimW: 20,
      defs: `<linearGradient id="sk1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe0c4"/><stop offset="1" stop-color="#ffb58c"/></linearGradient><linearGradient id="sk2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffcda6"/><stop offset="1" stop-color="#f59a74"/></linearGradient><filter id="bl" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="7"/></filter><filter id="dr" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="12" stdDeviation="7" flood-color="#0b3f8f" flood-opacity=".4"/></filter>`,
      shade: { c: '#d96a5a', o: .55, dx: -18, dy: -22, filter: 'bl' }, hi: { c: '#fff', w: 11, o: .85 }, filter: 'dr', pin: { bg: '#fff', fg: '#ff5fa2', font: 'Lilita One', stroke: '#ffcf2e', fs: 32, ty: 8 },
    },
    bg: (k) => `<div style="inset:0;background:linear-gradient(#2f8fe8,#6cc4ff 55%,#b9e6ff)"></div><svg width="390" height="844" viewBox="0 0 390 844"><defs><filter id="b2"><feGaussianBlur stdDeviation="3"/></filter></defs>
<g fill="#fff" opacity=".95" filter="url(#b2)"><ellipse cx="70" cy="200" rx="60" ry="22"/><ellipse cx="110" cy="188" rx="40" ry="26"/><ellipse cx="320" cy="150" rx="52" ry="18"/><ellipse cx="346" cy="140" rx="30" ry="20"/><ellipse cx="40" cy="560" rx="50" ry="16"/><ellipse cx="350" cy="520" rx="60" ry="20"/></g>
<ellipse cx="195" cy="${k === 'home' ? 540 : 640}" rx="230" ry="96" fill="#1a63b8"/><ellipse cx="195" cy="${k === 'home' ? 524 : 624}" rx="230" ry="96" fill="#ffcf2e"/><ellipse cx="195" cy="${k === 'home' ? 524 : 624}" rx="200" ry="78" fill="#ff5fa2"/><ellipse cx="195" cy="${k === 'home' ? 524 : 624}" rx="150" ry="52" fill="#ff86bb"/>
<g fill="none" stroke-linecap="round"><path d="M-30 ${k === 'home' ? 520 : 620}Q195 ${k === 'home' ? 440 : 540} 420 ${k === 'home' ? 520 : 620}" stroke="#fff" stroke-width="14"/><path d="M-30 ${k === 'home' ? 540 : 640}Q195 ${k === 'home' ? 470 : 570} 420 ${k === 'home' ? 540 : 640}" stroke="#3fa9f5" stroke-width="14"/></g></svg>`,
    css: `.scr{color:#fff}b,span,em{font-family:'Lilita One';font-weight:400;font-style:normal}
.hdr{top:50px}.avatar{width:50px;height:50px;border-radius:50%;border:4px solid #fff;box-shadow:0 5px 0 #1a63b8}
.nm b{font-size:20px;text-shadow:0 2px 0 #1a63b8}.lvl{width:92px;height:16px;border-radius:9px;background:#1a63b8;border:2px solid #fff}.lvl i{background:linear-gradient(#ffe36a,#ffb400)}.lvl span{font-size:11px;line-height:12px;text-shadow:0 1px 0 #1a63b8}
.cur{gap:4px;flex-direction:row}.pill{background:#165aa8;border-radius:20px;padding:3px 9px 3px 5px;font-size:15px;box-shadow:inset 0 -3px 0 #0e3f7f,0 3px 0 #0b2f63;border:2px solid #7fc4ff}
.pill.coin .ic{color:#ffcf2e;--icf:#ffcf2e55}.pill.gem .ic{color:#ff7ac0;--icf:#ff7ac055}.pill.tro .ic{color:#ffd96a}
.sb{width:54px;height:54px;border-radius:18px;justify-content:center;background:linear-gradient(#ff86bb,#ff5fa2);box-shadow:inset 0 3px 0 #ffd0e6,0 6px 0 #c42a76;font-size:10px;gap:0;border:2px solid #fff}.sb.s1{background:linear-gradient(#6fd6ff,#2fa6f0);box-shadow:inset 0 3px 0 #c6f0ff,0 6px 0 #1370b8}.sb.s2{background:linear-gradient(#a7f06a,#5fcb2a);box-shadow:inset 0 3px 0 #e1ffc0,0 6px 0 #348e12}
.home .side{right:12px;top:210px;gap:16px}.sb .ic{width:22px;height:22px}
.mode{top:602px;left:50%;transform:translateX(-50%);background:#165aa8;border:3px solid #fff;border-radius:22px;padding:4px 18px;display:flex;gap:10px;font-size:18px;box-shadow:0 4px 0 #0b2f63;align-items:baseline}.mode em{color:#ffe36a;font-size:16px}
.fight{top:650px;width:268px;height:94px;border-radius:34px;background:linear-gradient(#ffe45c,#ffbf00 55%,#ffab00);border:4px solid #fff;box-shadow:inset 0 6px 0 #fff4b0,inset 0 -8px 0 #e08600,0 12px 0 #a85a00,0 22px 24px #0a3a8a88}
.fight span{font-size:56px;color:#fff;-webkit-text-stroke:7px #c76a00;paint-order:stroke fill;letter-spacing:2px;text-shadow:0 5px 0 #c76a00;margin-top:-4px}
.tabs{bottom:12px;left:12px;right:12px;height:74px;width:366px;grid-template-columns:repeat(5,1fr);background:#165aa8;border-radius:34px;border:3px solid #7fc4ff;box-shadow:0 6px 0 #0b2f63;padding:0 4px}
.tab{font-size:11px;font-family:'Lilita One';color:#cfe8ff}.tab.on{background:linear-gradient(#ff86bb,#ff3f8e);color:#fff;border-radius:50%;width:78px;height:78px;margin:-24px -4px 0;border:4px solid #fff;box-shadow:inset 0 4px 0 #ffd0e6,0 7px 0 #c42a76}.tab.on .ic{width:32px;height:32px}
.hud .top{top:52px;grid-template-columns:1fr 78px 1fr}.pl{background:#165aa8;border:3px solid #fff;border-radius:22px;padding:5px 12px 8px;box-shadow:0 5px 0 #0b2f63}.pn b{font-size:19px}.pn span{font-size:12px;color:#aee0ff}
.bar{height:20px;border-radius:12px;background:#0b2f63;border:2px solid #0b2f63}.bar i{border-radius:10px;box-shadow:inset 0 5px 0 #ffffff66}
.clock{width:74px;height:74px;border-radius:50%;background:linear-gradient(#ffe45c,#ffbf00);border:4px solid #fff;box-shadow:0 6px 0 #a85a00;display:grid;place-items:center;font-family:'Lilita One';font-size:30px;color:#fff;-webkit-text-stroke:5px #c76a00;paint-order:stroke fill}
.mid{gap:7px}.pips i{width:16px;height:16px;border:3px solid #fff;background:#0b2f63}.rd{display:none}
.pause{top:142px;left:14px;width:46px;height:46px;border-radius:16px;background:linear-gradient(#6fd6ff,#2fa6f0);box-shadow:inset 0 3px 0 #c6f0ff,0 5px 0 #1370b8;border:2px solid #fff}
.call{left:12px;top:250px;font-family:'Lilita One';font-size:50px;color:#fff;-webkit-text-stroke:9px #ff3f8e;paint-order:stroke fill;transform:rotate(8deg);text-shadow:0 6px 0 #a21a5a;letter-spacing:2px;z-index:3}
.swipe{bottom:28px;font-family:'Lilita One';font-size:17px;color:#fff;text-shadow:0 2px 0 #1a63b8}`,
  });
}

// ---------- 3 Neon Night Arcade ----------
{
  const strokes = {}; ['faL', 'backL', 'thumbL', 'fL0', 'fL1', 'fL2', 'fL3'].forEach(i => strokes[i] = TEAL); ['faR', 'palmR', 'thumbR', 'fR0', 'fR1', 'fR2', 'fR3'].forEach(i => strokes[i] = CORAL);
  const cut = (c) => `background:${c};clip-path:polygon(10px 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,0 100%,0 10px)`;
  dirs.push({
    slug: 'neon-night-arcade', name: 'Neon Night Arcade',
    fonts: [F('Orbitron', 'orbitron', 'orbitron-latin-700-normal', 700), F('Orbitron', 'orbitron', 'orbitron-latin-900-normal', 900), F('Rajdhani', 'rajdhani', 'rajdhani-latin-600-normal', 600), F('Rajdhani', 'rajdhani', 'rajdhani-latin-700-normal', 700)],
    av: { bg: '#1c0f3c', skin: '#0a0b1e', line: TEAL },
    g: {
      fill: { faL: '#0a0b24', faR: '#0a0b24', palmR: '#10102e', thumbR: '#10102e', fA: '#0a0b24', fB: '#12123a', backL: '#0c0d28', thumbL: '#0c0d28', kn: '#12123a', nail: '#05061a' },
      strokes, sw: 5, creaseC: '#7b2cff', creaseW: 3, rimW: 16, rimTop: 5, rimFilter: 'glow', filter: 'glow',
      defs: `<filter id="glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`, pin: { bg: '#0a0b1e', fg: '#fff', stroke: CORAL, font: 'Orbitron', fs: 28, ty: 3 },
    },
    bg: (k) => { const hz = k === 'home' ? 560 : 600; let grid = ''; for (let i = -12; i <= 12; i++) grid += `<path d="M${195 + i * 12} ${hz}L${195 + i * 120} 844"/>`; for (let j = 0; j < 9; j++) grid += `<path d="M0 ${hz + (j ** 2) * 4 + 6}H390"/>`; let stars = ''; for (let i = 0; i < 60; i++) stars += `<circle cx="${(i * 97) % 390}" cy="${(i * 53) % (hz - 80)}" r="${i % 7 ? .8 : 1.6}" fill="#fff" opacity="${.4 + (i % 5) / 8}"/>`; return `<div style="inset:0;background:linear-gradient(#070818,#1a0a3c 55%,#3a0d5c ${hz / 8.44}%,#0a0b1e ${hz / 8.44 + 1}%)"></div><svg width="390" height="844"><defs><linearGradient id="sun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffcf4a"/><stop offset=".5" stop-color="#ff2bd6"/><stop offset="1" stop-color="#7b2cff"/></linearGradient><clipPath id="sc"><rect x="0" y="0" width="390" height="${hz}"/></clipPath></defs>${stars}<g clip-path="url(#sc)"><circle cx="195" cy="${hz - 10}" r="120" fill="url(#sun)"/>${[0, 1, 2, 3, 4].map(i => `<rect x="60" y="${hz - 70 + i * 14}" width="270" height="${2 + i * 1.6}" fill="#1a0a3c"/>`).join('')}</g><rect y="${hz}" width="390" height="${844 - hz}" fill="#0a0b1e"/><path d="M0 ${hz}H390" stroke="#ff2bd6" stroke-width="3"/><g stroke="#ff2bd6" stroke-width="1.2" opacity=".55" fill="none">${grid}</g></svg><div style="inset:0;background:repeating-linear-gradient(transparent 0 2px,#00000055 2px 3px);pointer-events:none;z-index:9"></div>`; },
    css: `.scr{color:#e8f6ff;font-family:Rajdhani;font-weight:600}b{font-family:Orbitron;font-weight:700;font-size:15px;letter-spacing:1px}
.cut{}.avatar{width:46px;height:46px;border:2px solid ${TEAL};box-shadow:0 0 12px ${TEAL};clip-path:polygon(8px 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%,0 8px)}
.lvl{height:10px;border:1px solid ${TEAL};width:92px}.lvl i{background:${TEAL};box-shadow:0 0 8px ${TEAL}}.lvl span{display:none}
.nm b{color:#fff;text-shadow:0 0 8px ${TEAL}}.nm::after{content:'LV 14';font:700 10px Orbitron;color:${TEAL};letter-spacing:2px;margin-top:-1px}
.cur{gap:5px;flex-direction:column;align-items:flex-end}.hdr{align-items:flex-start}.cur{flex-direction:row}
.pill{border:1px solid #ff2bd6;background:#12063cb0;padding:3px 6px;font:700 11.5px Orbitron;box-shadow:0 0 10px #ff2bd666,inset 0 0 8px #ff2bd633;clip-path:polygon(7px 0,100% 0,100% calc(100% - 7px),calc(100% - 7px) 100%,0 100%,0 7px);letter-spacing:.5px}
.pill.coin{border-color:#ffd24a;color:#ffd24a;box-shadow:0 0 10px #ffd24a66}.pill.gem{border-color:${TEAL};color:${TEAL};box-shadow:0 0 10px ${TEAL}66}.pill.tro{color:#ff2bd6}.ic{--icw:2}
.sb{width:56px;padding:6px 0 4px;border:1px solid ${TEAL};background:#0a0b1ecc;color:${TEAL};font:700 9px Orbitron;letter-spacing:1px;box-shadow:0 0 12px ${TEAL}55,inset 0 0 8px ${TEAL}33;clip-path:polygon(8px 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%,0 8px)}.sb.s1{color:#ff2bd6;border-color:#ff2bd6;box-shadow:0 0 12px #ff2bd655}.sb.s2{color:#ffd24a;border-color:#ffd24a}
.home .side{top:150px;right:10px}
.mode{top:618px;left:50%;transform:translateX(-50%);font:700 13px Orbitron;letter-spacing:2px;color:${TEAL};text-shadow:0 0 8px ${TEAL};border-top:1px solid ${TEAL};border-bottom:1px solid ${TEAL};padding:5px 14px;display:flex;gap:10px;background:#0a0b1e99}.mode em{font-style:normal;color:#ff2bd6;text-shadow:0 0 8px #ff2bd6}
.fight{top:662px;width:264px;height:74px;border:2px solid #ff2bd6;background:linear-gradient(90deg,#7b2cff66,#ff2bd666);box-shadow:0 0 22px #ff2bd6,inset 0 0 22px #ff2bd699;clip-path:polygon(18px 0,100% 0,100% calc(100% - 18px),calc(100% - 18px) 100%,0 100%,0 18px)}
.fight span{font:900 38px Orbitron;letter-spacing:8px;color:#fff;text-shadow:0 0 6px #fff,0 0 16px #ff2bd6,0 0 30px #ff2bd6;margin-right:-8px}
.tabs{height:78px;background:#070818f2;border-top:1px solid #7b2cff;box-shadow:0 -10px 30px #7b2cff55}.tab{font:700 9.5px Orbitron;color:#7f86c8;letter-spacing:.5px}.tab.on{color:#fff;text-shadow:0 0 8px #ff2bd6;background:linear-gradient(transparent,#ff2bd633);border-top:3px solid #ff2bd6;margin-top:-3px}.tab.on .ic{filter:drop-shadow(0 0 6px #ff2bd6);width:30px;height:30px}
.hud .top{top:52px;grid-template-columns:1fr 84px 1fr}.pl .pn b{font-size:14px}.pn span{font:700 10px Orbitron;letter-spacing:2px;color:#9aa}
.you .pn b{color:${TEAL};text-shadow:0 0 8px ${TEAL}}.opp .pn b{color:${CORAL};text-shadow:0 0 8px ${CORAL}}
.bar{height:14px;background:#0a0b1e;border:1px solid #fff4;clip-path:polygon(6px 0,100% 0,calc(100% - 6px) 100%,0 100%)}.you .bar i{box-shadow:0 0 12px ${TEAL}}.opp .bar i{box-shadow:0 0 12px ${CORAL}}
.opp .bar{clip-path:polygon(0 0,calc(100% - 6px) 0,100% 100%,6px 100%)}
.clock{font:900 27px Orbitron;color:#fff;text-shadow:0 0 6px #fff,0 0 18px #ff2bd6;letter-spacing:1px}.mid{gap:3px}.pips i{border-radius:0;transform:skewX(-20deg);width:14px;height:8px;border-width:1px;color:#aab}.rd{font:700 10px Orbitron;letter-spacing:2px;color:#ff2bd6}
.pause{top:140px;right:12px;width:40px;height:40px;border:1px solid #ff2bd6;color:#ff2bd6;box-shadow:0 0 12px #ff2bd666;clip-path:polygon(8px 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%,0 8px);background:#12063c99}
.call{left:12px;top:230px;font:900 34px Orbitron;font-style:italic;color:#fff;text-shadow:0 0 8px #ffd24a,0 0 22px #ffd24a,0 0 40px #ff2bd6;transform:rotate(-6deg);z-index:3}
.swipe{font:700 12px Orbitron;letter-spacing:5px;color:${TEAL};text-shadow:0 0 8px ${TEAL};bottom:30px;opacity:.85}`,
  });
}

// ---------- 4 Lucha Fiesta ----------
{
  const INK = '#2b0a26';
  const mask = (id, x0, x1, col, trim, eyes) => { let z = ''; for (let x = x0; x < x1; x += 12) z += `L${x + 6} 126L${x + 12} 116`; return `<clipPath id="mk${id}"><use href="#p-thumb${id}"/></clipPath><g clip-path="url(#mk${id})"><path d="M${x0} 70H${x1}V160${z.split('').reverse().length ? '' : ''}${Array.from({ length: Math.ceil((x1 - x0) / 12) }, (_, i) => `L${x1 - i * 12 - 6} 170L${x1 - i * 12 - 12} 160`).join('')}Z" fill="${col}" stroke="${INK}" stroke-width="4"/><path d="M${x0} 100H${x1}" stroke="${trim}" stroke-width="12"/><path d="M${x0} 148H${x1}" stroke="${trim}" stroke-width="7"/>${eyes.map(e => `<path d="M${e - 10} 122Q${e} 108 ${e + 10} 122Q${e} 132 ${e - 10} 122Z" fill="#fff" stroke="${INK}" stroke-width="3.5"/><circle cx="${e}" cy="121" r="3.5" fill="${INK}"/>`).join('')}<path d="M${(x0 + x1) / 2 - 8} 142q8 6 16 0" fill="none" stroke="${INK}" stroke-width="3.500" stroke-linecap="round"/><polygon transform="translate(${(x0 + x1) / 2} 106) scale(.8)" points="0,-12 3.500,-4 12,-4 5,2 8,11 0,6 -8,11 -5,2 -12,-4 -3.500,-4" fill="${trim}" stroke="${INK}" stroke-width="2.500"/></g><use href="#p-thumb${id}" fill="none" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`; };
  const bunting = (y, cols) => { let z = ''; for (let i = 0; i < 13; i++) { const x = i * 32 - 6; z += `<path d="M${x} ${y + Math.sin(i / 12 * Math.PI) * 18 - 14}l${14} 0l-7 30z" fill="${cols[i % cols.length]}" stroke="${INK}" stroke-width="2.5" transform="translate(0 ${Math.sin(i / 12 * Math.PI) * 14})"/>`; } return z; };
  dirs.push({
    slug: 'lucha-fiesta', name: 'Lucha Fiesta',
    fonts: [F('Alfa Slab One', 'alfa-slab-one', 'alfa-slab-one-latin-400-normal'), F('Rye', 'rye', 'rye-latin-400-normal')],
    av: { bg: '#00b26b', skin: '#ffc58d', line: INK },
    g: {
      fill: { faL: '#f2a35c', faR: '#ffcf9b', palmR: '#ffcf9b', thumbR: '#ffcf9b', fA: '#f2a35c', fB: '#ffcf9b', backL: '#f7b374', thumbL: '#f7b374', kn: '#ffc58d', nail: '#fff' },
      stroke: INK, sw: 4.5, creaseW: 3, rimW: 16, shade: { c: '#e0803c', o: .6, dx: -12, dy: -14 },
      defs: '',
      over: () => mask('L', 116, 190, '#00b26b', '#ffcc00', [142, 166]) + mask('R', 214, 280, '#ff8a00', '#ffcc00', [235, 259]),
      pin: { bg: '#ffcc00', fg: INK, stroke: INK, font: 'Alfa Slab One', fs: 28, ty: 3 },
    },
    bg: (k) => `<div style="inset:0;background:linear-gradient(#ff3d7f,#e51d6a)"></div><svg width="390" height="844"><defs><pattern id="zz" width="24" height="12" patternUnits="userSpaceOnUse"><path d="M0 10L6 2L12 10L18 2L24 10" fill="none" stroke="#ffcc00" stroke-width="3"/></pattern></defs>
<rect y="0" width="390" height="130" fill="#b3124f"/>${bunting(56, ['#ffcc00', '#00b26b', '#ff8a00', '#fff', '#7b2cff'])}<path d="M-10 36Q195 96 400 36" stroke="${INK}" stroke-width="3" fill="none"/>
${Array.from({ length: 11 }, (_, i) => `<circle cx="${20 + i * 35}" cy="${70 + Math.sin(i / 10 * Math.PI) * 26}" r="5" fill="#ffe680"/><circle cx="${20 + i * 35}" cy="${70 + Math.sin(i / 10 * Math.PI) * 26}" r="11" fill="#ffe680" opacity=".25"/>`).join('')}
<ellipse cx="195" cy="${k === 'home' ? 590 : 650}" rx="260" ry="120" fill="#ff8a00" stroke="${INK}" stroke-width="5"/><ellipse cx="195" cy="${k === 'home' ? 590 : 650}" rx="214" ry="92" fill="#ffcc00" stroke="${INK}" stroke-width="4"/>
<path d="M-20 ${k === 'home' ? 380 : 440}L40 ${k === 'home' ? 600 : 660}M410 ${k === 'home' ? 380 : 440}L350 ${k === 'home' ? 600 : 660}" stroke="${INK}" stroke-width="8"/><g fill="none" stroke-width="10" stroke-linecap="round"><path d="M-6 ${k === 'home' ? 430 : 490}L396 ${k === 'home' ? 430 : 490}" stroke="#fff"/><path d="M-6 ${k === 'home' ? 480 : 540}L396 ${k === 'home' ? 480 : 540}" stroke="#00b26b"/></g>
<rect y="${k === 'home' ? 150 : 140}" width="390" height="14" fill="url(#zz)"/></svg>`,
    extra: (k) => k === 'home' ? `<div class="star">★<br>Rookie<br>League</div>` : `<div class="star">★<br>Final<br>Pin!</div>`,
    css: `.scr{color:#fff4dc;font-family:'Alfa Slab One'}b{font-weight:400;font-family:'Alfa Slab One';font-size:17px;color:#ffcc00;text-shadow:2px 2px 0 ${INK}}
.hdr{top:112px}.avatar{width:50px;height:50px;border:4px solid ${INK};border-radius:50%;box-shadow:0 0 0 3px #ffcc00}.lvl{height:14px;background:${INK};border:2px solid #ffcc00;border-radius:8px;width:90px}.lvl i{background:#00b26b}.lvl span{font:400 9px Rye;color:#fff;line-height:10px}
.pill{font:400 13px 'Alfa Slab One';background:${INK};border:3px solid #ffcc00;border-radius:4px;padding:2px 5px;color:#fff;box-shadow:3px 3px 0 #00000055}.cur{gap:4px}.pill .ic{width:15px}
.side{top:200px;left:10px;right:auto}.sb{width:56px;background:#00b26b;border:3px solid ${INK};box-shadow:0 0 0 3px #ffcc00;font:400 10px Rye;padding:4px 0;transform:rotate(-4deg)}.sb.s1{background:#7b2cff;transform:rotate(3deg)}.sb.s2{background:#ff8a00;transform:rotate(-2deg)}
.home .stage{top:250px}
.star{right:14px;top:210px;width:94px;height:94px;display:grid;place-items:center;text-align:center;font:400 11px/1.05 Rye;color:${INK};background:#ffcc00;clip-path:polygon(${star(8, 50, 40)});transform:rotate(12deg);z-index:3;padding-top:2px}
.mode{top:582px;left:50%;transform:translateX(-50%);display:flex;gap:8px;align-items:center;background:${INK};border:3px solid #ffcc00;padding:4px 14px;font:400 14px Rye;white-space:nowrap}.mode em{color:#00ff9d;font-style:normal}
.fight{top:632px;width:288px;height:96px;background:#ff8a00;border:5px solid ${INK};box-shadow:0 0 0 5px #ffcc00,0 0 0 9px ${INK};flex-direction:column;border-radius:6px;transform:translateX(-50%)}
.fight::before{content:'WRESTLING  BOUT';position:absolute;top:5px;font:400 10px Rye;letter-spacing:4px;color:${INK}}.fight span{font:400 52px 'Alfa Slab One';color:#fff;-webkit-text-stroke:2px ${INK};paint-order:stroke fill;text-shadow:4px 4px 0 ${INK};letter-spacing:3px;margin-top:10px}
.tabs{height:80px;background:${INK};border-top:5px solid #ffcc00;background-image:linear-gradient(135deg,#ffcc00 25%,transparent 25%),linear-gradient(225deg,#ffcc00 25%,transparent 25%);background-size:16px 16px;background-position:0 -4px;padding-top:8px}
.tab{font:400 10px Rye;color:#fff4dc;background:${INK}}.tab.on{background:#ff3d7f;border:3px solid #ffcc00;margin:-18px 3px 4px;box-shadow:0 0 0 3px ${INK};color:#fff;height:auto;border-radius:6px}.tab.on .ic{width:30px;height:30px}
.hud .top{top:104px;grid-template-columns:1fr 78px 1fr}.pl{background:${INK};border:3px solid #ffcc00;padding:3px 8px 6px;box-shadow:3px 3px 0 #0006}.pn b{font-size:15px}.pn span{font:400 10px Rye;color:#fff}.bar{border:2px solid #fff;background:#fff3;height:15px;border-radius:2px}
.clock{font:400 36px 'Alfa Slab One';color:#ffcc00;-webkit-text-stroke:2px ${INK};paint-order:stroke fill;text-shadow:3px 3px 0 ${INK}}.pips i{border:3px solid ${INK};background:#fff;transform:rotate(45deg);border-radius:2px;width:13px;height:13px}.rd{font:400 11px Rye;color:#fff;margin-top:2px}.pips{margin:4px 0 2px}
.pause{top:204px;right:12px;width:40px;height:40px;background:#00b26b;border:3px solid ${INK};box-shadow:0 0 0 3px #ffcc00;color:#fff}
.call{left:10px;top:262px;font:400 48px 'Alfa Slab One';color:#ffcc00;-webkit-text-stroke:2px ${INK};paint-order:stroke fill;text-shadow:4px 4px 0 ${INK};transform:rotate(-8deg);z-index:3}
.hud .stage{top:262px}.hud .star{display:none}
.swipe{bottom:28px;font:400 14px Rye;color:${INK};background:#ffcc00;border:3px solid ${INK};left:95px;width:200px;padding:3px 0;right:auto}`,
  });
}

// ---------- 5 Clay Studio ----------
{
  const blob = '46% 54% 42% 58% / 52% 44% 56% 48%', blob2 = '58% 42% 55% 45% / 44% 58% 42% 56%';
  dirs.push({
    slug: 'clay-studio', name: 'Clay Studio',
    fonts: [F('Fredoka', 'fredoka', 'fredoka-latin-500-normal', 500), F('Fredoka', 'fredoka', 'fredoka-latin-700-normal', 700)],
    av: { bg: '#8fb07a', skin: '#e8a07c' },
    g: {
      fill: { faL: '#d98560', faR: '#e8a07c', palmR: '#f0b18e', thumbR: '#eda885', fA: '#e4906a', fB: '#ecaa86', backL: '#e4906a', thumbL: '#eba07a', kn: '#eba07a', nail: '#f6c9ae' },
      stroke: 'none', sw: 0, creaseC: '#9c4d33', creaseW: 4, creaseO: .6, rimW: 18, filter: 'lump',
      defs: `<filter id="lump" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".018" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="14"/></filter><filter id="bl" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>
<pattern id="fp" width="46" height="46" patternUnits="userSpaceOnUse" patternTransform="rotate(-20)"><g fill="none" stroke="#a4573a" stroke-width="1.4" opacity=".55">${[4, 8, 12, 16, 20].map(r => `<ellipse cx="23" cy="23" rx="${r * .9}" ry="${r}"/>`).join('')}</g></pattern>`,
      shade: { c: '#9a4a30', o: .4, dx: -12, dy: -16, filter: 'bl' }, hi: { c: '#fff', w: 10, o: .2 }, pin: { bg: '#f3e3c3', fg: '#5b3a29', stroke: '#8fb07a', font: 'Fredoka', fs: 30, ty: 5 },
      over: () => `<g opacity=".28">${['backL', 'palmR', 'thumbL', 'thumbR'].map(i => `<use href="#p-${i}" fill="url(#fp)"/>`).join('')}</g>`,
    },
    bg: (k) => `<div style="inset:0;background:#7da06a"></div><svg width="390" height="844"><defs><filter id="felt"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="3" seed="2"/><feColorMatrix values="0 0 0 0 .1  0 0 0 0 .2  0 0 0 0 .1  0 0 0 .6 0"/></filter><filter id="lm"><feTurbulence type="fractalNoise" baseFrequency=".02" numOctaves="2" seed="9"/><feDisplacementMap in="SourceGraphic" scale="14"/></filter></defs><rect width="390" height="844" fill="#8fb07a"/><rect width="390" height="844" filter="url(#felt)" opacity=".7"/>
<g filter="url(#lm)"><ellipse cx="195" cy="${k === 'home' ? 520 : 600}" rx="250" ry="150" fill="#b86238"/><ellipse cx="195" cy="${k === 'home' ? 504 : 584}" rx="248" ry="148" fill="#d9774a"/><ellipse cx="195" cy="${k === 'home' ? 504 : 584}" rx="190" ry="108" fill="#e89466"/></g>
<g filter="url(#lm)" fill="#f3e3c3"><circle cx="40" cy="170" r="30"/><circle cx="360" cy="190" r="22"/><ellipse cx="320" cy="760" rx="50" ry="24"/></g></svg>`,
    css: `.scr{color:#5b3a29;font-family:Fredoka;font-weight:500}b{font-weight:700;font-size:18px}
.avatar{width:50px;height:50px;border-radius:${blob};overflow:hidden;box-shadow:inset -3px -4px 0 #0003,0 4px 0 #5b3a2955}
.lvl{height:16px;border-radius:9px;background:#d4c196;box-shadow:inset 2px 3px 3px #5b3a2966;width:90px}.lvl i{background:#d9774a;border-radius:9px;box-shadow:inset -2px -3px 2px #0003,inset 2px 2px 2px #fff6}.lvl span{font-size:10px;font-weight:700;color:#5b3a29;line-height:16px}
.pill{background:#f3e3c3;border-radius:${blob2};padding:4px 11px 4px 7px;font-size:15px;font-weight:700;box-shadow:inset -3px -4px 4px #5b3a2933,inset 3px 3px 3px #fff9,0 5px 6px #3a4a2a66}.pill:nth-child(2){border-radius:${blob}}.cur{gap:5px}
.pill.coin .ic{color:#b9812a;--icf:#e9b04a}.pill.gem .ic{color:#4a8f9a;--icf:#8fd3d6}.pill.tro .ic{color:#d9774a}
.sb{width:56px;height:52px;background:#f3e3c3;border-radius:${blob};justify-content:center;font-size:10px;font-weight:700;box-shadow:inset -3px -4px 4px #5b3a2933,inset 3px 3px 3px #fff9,0 5px 6px #3a4a2a66}.sb.s1{border-radius:${blob2};background:#e9d7aa}.sb.s2{background:#f0c8a8}
.home .side{top:196px;right:8px;gap:14px}
.mode{top:604px;left:50%;transform:translateX(-50%) rotate(-1deg);background:#f3e3c3;border-radius:${blob2};padding:6px 22px;display:flex;gap:10px;font-weight:700;font-size:16px;box-shadow:inset -3px -4px 4px #5b3a2933,inset 3px 3px 3px #fff9,0 5px 6px #3a4a2a66}.mode em{color:#d9774a;font-style:normal}
.fight{top:652px;width:262px;height:90px;border-radius:${blob};background:#8fb07a;background:radial-gradient(circle at 30% 25%,#b5d29d,#7da06a 70%);box-shadow:inset -6px -8px 8px #3a5a2a88,inset 6px 6px 8px #e0ffd0aa,0 10px 10px #2a3a1e77}
.fight span{font:700 54px Fredoka;color:#f3e3c3;text-shadow:2px 3px 0 #4a6a3a,-1px -1px 0 #cfe8b8;letter-spacing:3px}
.fight::after{content:'';position:absolute;right:38px;top:22px;width:22px;height:14px;border-radius:50%;background:#0002;box-shadow:-30px 40px 0 -2px #0001,-190px 30px 0 0 #0001}
.tabs{bottom:10px;left:10px;right:10px;width:370px;height:78px;background:#c8814f;border-radius:${blob};box-shadow:inset 3px 4px 5px #fff5,inset -4px -5px 6px #5b3a2988,0 6px 8px #2a3a1e88;padding:0 10px;grid-template-columns:repeat(5,1fr)}
.tab{font-size:10.5px;font-weight:700;color:#f3e3c3}.tab.on{background:radial-gradient(circle at 35% 30%,#f8d9a0,#e0a456);color:#5b3a29;border-radius:${blob2};margin:-20px -2px 2px;box-shadow:inset -4px -5px 5px #5b3a2955,inset 3px 3px 4px #fff9,0 7px 8px #2a3a1e88;height:auto}.tab.on .ic{width:30px;height:30px}
.hud .top{top:54px;grid-template-columns:1fr 78px 1fr}.pl{background:#f3e3c3;border-radius:${blob2};padding:6px 14px 10px;box-shadow:inset -3px -4px 4px #5b3a2933,inset 3px 3px 3px #fff9,0 5px 6px #3a4a2a66}.pl.opp{border-radius:${blob}}.pn b{font-size:17px}.pn span{font-size:11px;opacity:.7}
.bar{height:20px;border-radius:12px;background:#d4c196;box-shadow:inset 2px 3px 3px #5b3a2966}.bar i{border-radius:12px;box-shadow:inset -2px -3px 3px #0004,inset 2px 2px 2px #fff7}
.clock{width:76px;height:70px;background:radial-gradient(circle at 35% 30%,#f8d9a0,#e0a456);border-radius:${blob};display:grid;place-items:center;font:700 30px Fredoka;box-shadow:inset -4px -5px 5px #5b3a2955,inset 3px 3px 4px #fff9,0 6px 7px #2a3a1e88}
.pips i{width:16px;height:16px;border:none;background:#d4c196;box-shadow:inset 2px 2px 3px #5b3a2966;color:#5b3a29}.pips i.y{box-shadow:inset -2px -2px 3px #0004,inset 2px 2px 2px #fff7}.rd{display:none}
.pause{top:150px;right:12px;width:46px;height:42px;background:#f3e3c3;border-radius:${blob};box-shadow:inset -3px -4px 4px #5b3a2933,inset 3px 3px 3px #fff9,0 5px 6px #3a4a2a66}
.call{left:14px;top:236px;font:700 46px Fredoka;color:#f3e3c3;text-shadow:3px 4px 0 #8a4a2a,-2px -2px 0 #fff8;transform:rotate(-8deg);z-index:3}
.swipe{bottom:28px;font-weight:700;font-size:15px;color:#f3e3c3;text-shadow:0 2px 0 #4a6a3a}`,
  });
}

// ---------- 6 Notebook Doodle ----------
{
  const PEN = '#1f3fa8', tape = 'background:#f7e48a;clip-path:polygon(0 0,4% 8%,0 16%,4% 24%,0 32%,4% 40%,0 48%,4% 56%,0 64%,4% 72%,0 80%,4% 88%,0 100%,100% 100%,96% 92%,100% 84%,96% 76%,100% 68%,96% 60%,100% 52%,96% 44%,100% 36%,96% 28%,100% 20%,96% 12%,100% 4%,100% 0)';
  const wob = (id, s = 3) => `<filter id="${id}" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="${s}"/></filter>`;
  dirs.push({
    slug: 'notebook-doodle', name: 'Notebook Doodle',
    fonts: [F('Permanent Marker', 'permanent-marker', 'permanent-marker-latin-400-normal'), F('Patrick Hand', 'patrick-hand', 'patrick-hand-latin-400-normal')],
    av: { bg: '#fbfaf4', skin: '#fbfaf4', line: PEN },
    g: {
      fill: { faL: '#fbfaf4e6', faR: '#fbfaf4e6', palmR: '#fbfaf4e6', thumbR: '#fbfaf4e6', fA: '#fbfaf4e6', fB: '#fbfaf4e6', backL: '#fbfaf4e6', thumbL: '#fbfaf4e6', kn: '#fbfaf4', nail: '#fbfaf400' },
      stroke: PEN, sw: 3.5, creaseW: 2.5, rimW: 18, filter: 'wob', nailStroke: PEN,
      defs: wob('wob', 4) + `<pattern id="hc" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><path d="M0 3.500H7" stroke="${PEN}" stroke-width="1.500"/></pattern>`,
      shade: { c: 'url(#hc)', o: .75, dx: -16, dy: -18 }, pin: { bg: '#fbfaf4', fg: PEN, stroke: PEN, font: 'Permanent Marker', fs: 28, ty: 8 },
      over: () => `<g fill="none" stroke="${PEN}" stroke-width="2" opacity=".5" transform="translate(4 -3) rotate(.7 200 200)"><use href="#p-thumbL"/><use href="#p-thumbR"/><use href="#p-backL"/><use href="#p-palmR"/></g>`,
    },
    bg: (k) => `<div style="inset:0;background:#fbfaf4"></div><div style="inset:0;background:repeating-linear-gradient(transparent 0 31px,#a9c7ea 31px 32px) 0 44px"></div><div style="left:50px;top:0;bottom:0;width:2px;background:#e66;opacity:.8"></div><div style="left:50px;top:0;bottom:0;width:2px;background:#e66;opacity:.5;margin-left:3px"></div>
<svg width="390" height="844">${'<defs>' + wob('wb2', 5) + '</defs>'}<g fill="#e8e4d4" stroke="#cfc9b0" stroke-width="2">${[130, 410, 700].map(y => `<circle cx="18" cy="${y}" r="9"/>`).join('')}</g>
<g fill="none" stroke="#8a5a3a" opacity=".28" stroke-width="5"><circle cx="330" cy="${k === 'home' ? 700 : 770}" r="36"/><path d="M296 ${k === 'home' ? 690 : 760}a38 38 0 0 1 20 -30" stroke-width="3"/></g>
<g filter="url(#wb2)" fill="none" stroke="${PEN}" stroke-width="3.5" stroke-linecap="round"><ellipse cx="200" cy="${k === 'home' ? 520 : 600}" rx="190" ry="90"/><ellipse cx="200" cy="${k === 'home' ? 530 : 610}" rx="186" ry="88" opacity=".5"/><path d="M14 ${k === 'home' ? 430 : 510}Q200 ${k === 'home' ? 395 : 475} 380 ${k === 'home' ? 430 : 510}" stroke="#e66"/><path d="M14 ${k === 'home' ? 455 : 535}Q200 ${k === 'home' ? 420 : 500} 380 ${k === 'home' ? 455 : 535}" stroke="#e66"/>
${(k === 'home' ? [] : [70, 130, 190, 250, 310]).map((x, i) => `<g transform="translate(${x} ${k === 'home' ? 600 : 690})"><circle r="9" cy="0"/><path d="M0 9V32M0 16L-12 26M0 16L12 ${i % 2 ? 6 : 26}M0 32L-8 46M0 32L8 46"/></g>`).join('')}
<path d="M300 200l10 -20l10 20l-20 -12h20z" stroke-width="2.5"/></g></svg>`,
    extra: (k) => k === 'home' ? `<div class="note">best of 3, no cheating!</div>` : `<div class="note">PIN HIM!!</div>`,
    css: `.scr{color:${PEN};font-family:'Patrick Hand';font-size:17px}b{font-family:'Permanent Marker';font-weight:400;font-size:19px}
.hdr{left:62px}.avatar{width:46px;height:46px;border:3px solid ${PEN};border-radius:50% 45% 52% 48%;transform:rotate(-4deg)}
.lvl{width:84px;height:14px;border:2.5px solid ${PEN};border-radius:6px 3px 7px 3px;background:transparent}.lvl i{background:repeating-linear-gradient(135deg,${PEN} 0 2px,transparent 2px 5px)}.lvl span{display:none}.nm::after{content:'lvl 14';font-size:14px;margin-top:-2px}
.cur{flex-direction:column;gap:3px;align-items:flex-end}.pill{${tape};padding:0 14px;font:400 17px 'Patrick Hand';color:${PEN};transform:rotate(1.5deg);width:92px;justify-content:center}.pill.coin{background:#f4a8b8;transform:rotate(-2deg)}.pill.gem{background:#a8e0d6;transform:rotate(1deg)}.pill .ic{width:15px;stroke-width:2.2}
.hdr{align-items:flex-start;top:46px}
.sb{width:50px;font:400 14px 'Patrick Hand';border:2.5px solid ${PEN};border-radius:255px 15px 225px 15px/15px 225px 15px 255px;padding:4px 0 2px;background:#fbfaf4}.sb.s1{transform:rotate(3deg)}.sb.s0{transform:rotate(-3deg)}
.home .side{top:190px;left:10px;right:auto}
.mode{top:596px;left:50%;transform:translateX(-50%) rotate(-1.5deg);${tape};background:#a8e0d6;padding:4px 22px;font:400 19px 'Permanent Marker';display:flex;gap:10px;font-size:15px}.mode em{font-style:normal;font-family:'Patrick Hand';font-size:18px}
.fight{top:650px;width:262px;height:84px;border:3.5px solid ${PEN};border-radius:255px 15px 225px 15px/15px 225px 15px 255px;background:#fbfaf4d0;transform:translateX(-50%) rotate(-1.5deg)}
.fight::before{content:'';position:absolute;inset:-9px -7px;border:2.5px solid ${PEN};border-radius:15px 225px 15px 255px/225px 15px 255px 15px;transform:rotate(1.4deg)}
.fight::after{content:'X';position:absolute;left:-10px;top:-14px;font:400 22px 'Permanent Marker';color:#e66}
.fight span{font:400 54px 'Permanent Marker';letter-spacing:2px;text-decoration:underline wavy #e66 3px;text-underline-offset:6px}
.tabs{height:80px;background:#fbfaf4;border-top:3px solid ${PEN};padding-top:6px;background-image:repeating-linear-gradient(90deg,transparent 0 77px,${PEN}55 77px 78px)}.tab{font:400 14px 'Patrick Hand'}.ic{--icw:2.3}.tab.on{background:#f7e48a;border:3px solid ${PEN};border-radius:20px 8px 22px 6px;margin:-24px 2px 4px;height:auto;font-family:'Permanent Marker';font-size:13px;transform:rotate(-3deg)}.tab.on .ic{width:30px;height:30px}
.note{right:18px;top:640px;font:400 15px 'Permanent Marker';color:#e66;transform:rotate(8deg);display:none}.home .note{display:block;top:754px;right:auto;left:70px;font-size:13px;color:#e66;transform:rotate(-2deg);display:none}
.hud .top{top:50px;left:60px;right:12px;grid-template-columns:1fr 76px 1fr}.pn b{font-size:17px}.pn span{font-size:13px}
.bar{height:18px;border:2.5px solid ${PEN};border-radius:7px 3px 8px 3px;background:#fbfaf4}.bar i{opacity:.9}
.clock{font:400 30px 'Permanent Marker';color:${PEN};transform:rotate(-3deg)}.clock::after{content:'';display:block;height:4px;background:#e66;border-radius:4px;transform:rotate(2deg)}
.pips i{border:2.5px solid ${PEN};width:15px;height:15px;color:${PEN}}.rd{font-size:14px}
.pause{top:150px;right:12px;width:40px;height:40px;border:3px solid ${PEN};border-radius:60% 40% 55% 45%;background:#fbfaf4}
.hud .note{display:block;left:64px;top:196px;font:400 30px 'Permanent Marker';color:#e66;transform:rotate(-9deg);right:auto}
.call{right:16px;top:640px;font:400 44px 'Permanent Marker';color:#e66;transform:rotate(8deg);-webkit-text-stroke:0;z-index:3;text-shadow:2px 2px 0 #fbfaf4}
.swipe{bottom:26px;font:400 19px 'Patrick Hand';text-decoration:underline wavy ${PEN} 2px;text-underline-offset:5px}`,
  });
}
