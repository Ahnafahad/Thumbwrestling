import { TEAL, CORAL } from './grip.mjs';
const F = (fam, pkg, file, w) => [fam, pkg, file, w];
export const dirs = [];
const grain = (id, op = .2) => `<svg width="390" height="844" style="position:absolute;inset:0;pointer-events:none;mix-blend-mode:multiply;opacity:${op};z-index:20"><filter id="${id}"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="5"/><feColorMatrix values="0 0 0 0 .1 0 0 0 0 .07 0 0 0 0 .04 0 0 0 1.2 -.2"/></filter><rect width="390" height="844" filter="url(#${id})"/></svg>`;

// ---------- 7 70s Fight Broadcast ----------
{
  const BR = '#3b2416', OR = '#f08a24', MU = '#e7b33c', CR = '#f4e2c1';
  dirs.push({
    slug: 'seventies-broadcast', name: '70s Fight Broadcast',
    fonts: [F('Bungee', 'bungee', 'bungee-latin-400-normal'), F('Bebas Neue', 'bebas-neue', 'bebas-neue-latin-400-normal')],
    av: { bg: OR, skin: '#f2b27a', line: BR },
    g: {
      fill: { faL: 'url(#w2)', faR: 'url(#w1)', palmR: 'url(#w1)', thumbR: 'url(#w1)', fA: 'url(#w2)', fB: 'url(#w1)', backL: 'url(#w2)', thumbL: 'url(#w2)', kn: 'url(#w1)', nail: '#f8d9b8' },
      stroke: 'none', sw: 0, creaseC: '#7a3a18', creaseW: 3.5, creaseO: .55, rimW: 16,
      defs: `<linearGradient id="w1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f7c391"/><stop offset="1" stop-color="#e0904f"/></linearGradient><linearGradient id="w2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ecab6c"/><stop offset="1" stop-color="#c4743a"/></linearGradient><filter id="bl" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9"/></filter>`,
      shade: { c: '#5a2510', o: .55, dx: -18, dy: -22, filter: 'bl' }, hi: { c: '#ffe3b8', w: 14, o: .3 }, pin: { bg: BR, fg: MU, stroke: OR, font: 'Bungee', fs: 26 },
    },
    bg: (k) => `<div style="inset:0;background:repeating-linear-gradient(95deg,#4a2c1a 0 6px,#3b2416 6px 11px,#523320 11px 14px)"></div>
<div style="inset:14px;border-radius:44px/54px;overflow:hidden;background:radial-gradient(ellipse at 50% 20%,#6b4325,#2a170c 70%);box-shadow:inset 0 0 40px 10px #000c,0 0 0 4px #1d0f07">
<div style="left:50%;top:-20px;width:300px;height:640px;margin-left:-150px;background:linear-gradient(#ffe7b0aa,#f08a2418 80%,transparent);clip-path:polygon(40% 0,60% 0,100% 100%,0 100%);filter:blur(10px)"></div>
<div style="left:-40px;right:-40px;top:${k === 'home' ? 430 : 480}px;height:200px;background:radial-gradient(ellipse at 50% 30%,#e7b33c55,transparent 70%);filter:blur(8px)"></div>
<svg width="362" height="816" style="position:absolute"><g fill="#1a0d06" opacity=".85">${Array.from({ length: 22 }, (_, i) => `<circle cx="${i * 17 + 6}" cy="${k === 'home' ? 540 + (i % 3) * 10 : 600 + (i % 3) * 10}" r="9"/><rect x="${i * 17 - 1}" y="${k === 'home' ? 548 + (i % 3) * 10 : 608 + (i % 3) * 10}" width="14" height="40" rx="5"/>`).join('')}</g>
<g fill="none" stroke="${CR}" stroke-width="5" opacity=".7"><path d="M-10 ${k === 'home' ? 470 : 520}Q181 ${k === 'home' ? 520 : 570} 372 ${k === 'home' ? 470 : 520}"/><path d="M-10 ${k === 'home' ? 500 : 550}Q181 ${k === 'home' ? 550 : 600} 372 ${k === 'home' ? 500 : 550}" stroke="${OR}"/></g></svg>
<div style="inset:0;background:repeating-linear-gradient(transparent 0 2px,#0004 2px 3px)"></div></div>`,
    extra: (k) => grain('gr7') + `<div class="bug">LIVE<br><small>${k === 'home' ? 'THUMB WAR · WK 14' : 'ROUND 2 · BOUT 1'}</small></div>`,
    css: `.scr{color:${CR};font-family:'Bebas Neue';letter-spacing:1px}b{font-family:Bungee;font-weight:400;font-size:15px;color:${CR}}
.hdr{top:50px;left:28px;right:28px}.avatar{width:44px;height:44px;border:3px solid ${MU};border-radius:8px}.lvl{height:14px;background:#1d0f07;border:1px solid ${MU};width:86px}.lvl i{background:${OR}}.lvl span{font-size:12px;line-height:13px;color:${CR};letter-spacing:1px}
.cur{gap:0;flex-direction:column;align-items:flex-end;background:${CR};border-left:6px solid ${OR};padding:2px 10px;box-shadow:3px 3px 0 #0007;transform:skewX(-8deg)}.pill{font:400 19px 'Bebas Neue';color:${BR};gap:5px;letter-spacing:1px}.pill .ic{width:14px}.cur{display:grid;grid-template-columns:repeat(3,auto);column-gap:10px;align-items:center}
.sb{width:50px;height:50px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#f6d27a,${MU} 55%,#8a6410);box-shadow:inset 0 -4px 6px #0006,0 3px 5px #000a;color:${BR};font:400 11px 'Bebas Neue';justify-content:center;gap:0;border:3px solid #1d0f07;letter-spacing:.5px}.sb .ic{width:20px;height:20px}
.home .side{top:182px;right:26px;gap:12px}
.mode{top:572px;left:50%;transform:translateX(-50%);display:flex;gap:0;font:400 22px 'Bebas Neue';letter-spacing:2px;white-space:nowrap;box-shadow:3px 3px 0 #0008}.mode span{background:${OR};color:${BR};padding:2px 16px 2px 14px;transform:skewX(-10deg)}.mode em{font-style:normal;background:${CR};color:${BR};padding:2px 14px;transform:skewX(-10deg)}
.fight{top:626px;width:300px;height:98px;background:${CR};border-left:12px solid ${OR};border-right:none;justify-content:flex-start;padding-left:18px;box-shadow:5px 5px 0 #000a;transform:translateX(-50%) skewX(-6deg);overflow:hidden}
.fight::before{content:'';position:absolute;right:0;top:0;bottom:0;width:70px;background:repeating-linear-gradient(90deg,${MU} 0 10px,${OR} 10px 20px,${BR} 20px 30px);opacity:.95}
.fight::after{content:'TONIGHT\\'S MAIN EVENT';position:absolute;left:18px;bottom:6px;font:400 15px 'Bebas Neue';letter-spacing:3px;color:${OR}}
.fight span{font:400 52px Bungee;color:${BR};letter-spacing:1px;margin-top:-14px}
.tabs{left:22px;right:22px;bottom:24px;width:346px;height:62px;background:${BR};border:3px solid ${MU};border-radius:12px;box-shadow:0 0 0 3px #1d0f07;padding:3px}
.tab{font:400 14px 'Bebas Neue';color:#cdb68a;letter-spacing:.6px;gap:0}.tab .ic{width:21px;height:21px}.tab.on{background:linear-gradient(${OR},#c96a10);color:${CR};border-radius:8px;box-shadow:inset 0 2px 0 #ffc27a}
.hud .top{top:48px;left:30px;right:30px;grid-template-columns:1fr 66px 1fr;gap:6px}.pl{background:${CR};padding:3px 8px 6px;box-shadow:3px 3px 0 #000a;color:${BR};transform:skewX(-6deg)}.pl.opp{transform:skewX(6deg)}.pl.you{border-left:8px solid var(--you)}.pl.opp{border-right:8px solid var(--opp)}.pn b{color:${BR};font-size:13px}.pn span{font:400 15px 'Bebas Neue'}
.bar{height:11px;background:#d9c49c;border:1px solid ${BR}}.you .bar i{width:72%}
.clock{font:400 23px Bungee;color:${CR};text-shadow:3px 3px 0 ${BR}}.pips i{width:11px;height:11px;border:2px solid ${CR}}.rd{font-size:16px;color:${MU};letter-spacing:2px}.mid{gap:2px}
.pause{top:134px;right:30px;width:38px;height:38px;background:${OR};border-radius:50%;border:3px solid #1d0f07;color:${BR}}
.call{left:28px;top:240px;font:400 40px Bungee;color:${MU};text-shadow:4px 4px 0 ${BR};transform:rotate(-6deg);z-index:3}
.hud .swipe{bottom:36px;font:400 20px 'Bebas Neue';letter-spacing:4px;color:${CR};text-shadow:0 2px 0 #000}
.bug{left:30px;top:104px;font:400 18px Bungee;color:${BR};background:${OR};padding:1px 8px;line-height:1.1;box-shadow:3px 3px 0 #000a;transform:skewX(-8deg);z-index:3}.bug small{font:400 13px 'Bebas Neue';letter-spacing:2px;display:block;color:${CR}}
.hud .bug{top:182px;left:30px;display:none}`,
  });
}

// ---------- 8 Floating Islands ----------
{
  const GOLD = 'linear-gradient(#fff0a8,#ffc83d 45%,#c98a0c)';
  dirs.push({
    slug: 'floating-islands', name: 'Floating Islands',
    fonts: [F('Luckiest Guy', 'luckiest-guy', 'luckiest-guy-latin-400-normal')],
    av: { bg: '#f3a6d8', skin: '#ffd2b0', line: '#8a4a3a' },
    g: {
      fill: { faL: 'url(#s2)', faR: 'url(#s2)', palmR: 'url(#s1)', thumbR: 'url(#s1)', fA: 'url(#s2)', fB: 'url(#s1)', backL: 'url(#s1)', thumbL: 'url(#s1)', kn: 'url(#s1)', nail: '#fff2f6' },
      stroke: '#9a4f3a', sw: 3.5, creaseC: '#b8664a', creaseW: 3, rimW: 16,
      defs: `<linearGradient id="s1" x1="0" y1="0" x2="0.6" y2="1"><stop offset="0" stop-color="#ffe6cf"/><stop offset=".55" stop-color="#ffc9a0"/><stop offset="1" stop-color="#f4a67a"/></linearGradient><linearGradient id="s2" x1="0" y1="0" x2="0.6" y2="1"><stop offset="0" stop-color="#ffd6b3"/><stop offset="1" stop-color="#ea9468"/></linearGradient><filter id="bl" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="6"/></filter>`,
      shade: { c: '#d46a5a', o: .35, dx: -16, dy: -20, filter: 'bl' }, hi: { c: '#fff', w: 9, o: .6 }, pin: { bg: '#ffc83d', fg: '#6a2a8a', stroke: '#fff', font: 'Luckiest Guy', fs: 28 },
    },
    bg: (k) => { const cy = k === 'home' ? 566 : 620; return `<div style="inset:0;background:linear-gradient(#8a4fd8,#c06ad8 45%,#f3a6d8 80%,#ffd2e6)"></div><svg width="390" height="844"><defs><filter id="bb"><feGaussianBlur stdDeviation="2.5"/></filter></defs>
<g fill="#fff" opacity=".85" filter="url(#bb)"><ellipse cx="60" cy="230" rx="56" ry="18"/><ellipse cx="94" cy="218" rx="34" ry="20"/><ellipse cx="330" cy="300" rx="50" ry="16"/><ellipse cx="40" cy="720" rx="60" ry="18"/><ellipse cx="350" cy="760" rx="60" ry="20"/></g>
<g><polygon points="60,${cy - 250} 90,${cy - 240} 80,${cy - 215} 54,${cy - 222}" fill="#46c46a"/><polygon points="54,${cy - 222} 80,${cy - 215} 72,${cy - 190} 60,${cy - 200}" fill="#8a5a3a"/></g>
<polygon points="195,${cy + 92} 70,${cy + 40} 70,${cy + 78} 195,${cy + 150} 320,${cy + 78} 320,${cy + 40}" fill="#6b4a3a"/><polygon points="70,${cy + 78} 195,${cy + 150} 195,${cy + 215} 150,${cy + 150} 70,${cy + 100}" fill="#8a6048"/><polygon points="195,${cy + 150} 320,${cy + 78} 320,${cy + 100} 240,${cy + 150} 195,${cy + 215}" fill="#4a3228"/>
<polygon points="195,${cy - 56} 335,${cy + 8} 195,${cy + 92} 55,${cy + 8}" fill="#46c46a" stroke="#2f9a50" stroke-width="3"/><polygon points="195,${cy - 36} 295,${cy + 8} 195,${cy + 62} 95,${cy + 8}" fill="#e8f0ff" stroke="#fff" stroke-width="4"/><polygon points="195,${cy - 24} 270,${cy + 8} 195,${cy + 44} 120,${cy + 8}" fill="#ff7aa8"/>
<g stroke="#ffc83d" stroke-width="6" stroke-linecap="round"><line x1="55" y1="${cy + 8}" x2="55" y2="${cy - 70}"/><line x1="335" y1="${cy + 8}" x2="335" y2="${cy - 70}"/><line x1="195" y1="${cy + 92}" x2="195" y2="${cy + 20}"/></g><g fill="none" stroke="#fff" stroke-width="5"><path d="M55 ${cy - 55}L195 ${cy + 20}L335 ${cy - 55}"/><path d="M55 ${cy - 30}L195 ${cy + 45}L335 ${cy - 30}" stroke="#ff7aa8"/></g></svg>`; },
    extra: (k) => k === 'home' ? `<div class="nodes"><i>1</i><b class="ln"></b><i>2</i><b class="ln"></b><i>3</i><b class="ln"></b><i class="cur">4</i></div>` : '',
    css: `.scr{color:#fff;font-family:'Luckiest Guy';letter-spacing:.5px}b,span,em{font-family:'Luckiest Guy';font-weight:400;font-style:normal}
.avatar{width:50px;height:50px;border-radius:50%;border:4px solid #ffc83d;box-shadow:0 3px 0 #a86a00}.nm b{font-size:18px;text-shadow:0 2px 0 #5a2a8a;-webkit-text-stroke:3px #5a2a8a;paint-order:stroke fill}
.lvl{height:14px;border-radius:8px;background:#5a2a8a;border:2px solid #ffc83d;width:90px}.lvl i{background:#46c46a;border-radius:6px}.lvl span{font-size:10px;line-height:11px}
.cur{gap:4px}.pill{background:#5a2a8acc;border:3px solid #ffc83d;border-radius:12px;padding:2px 8px 2px 5px;font-size:15px;box-shadow:0 3px 0 #3a1a5a}.pill.coin .ic{color:#ffc83d;--icf:#ffc83d55}.pill.gem .ic{color:#7af;--icf:#7af5}
.sb{width:54px;height:54px;justify-content:center;border-radius:16px;background:${GOLD};padding:3px;gap:0;font-size:10px;color:#fff;-webkit-text-stroke:2px #8a4a00;paint-order:stroke fill;box-shadow:0 4px 0 #8a4a00;position:relative}
.sb::before{content:'';position:absolute;inset:4px;border-radius:12px;background:linear-gradient(#b27bf0,#7a3fc8);z-index:-1}.sb.s1::before{background:linear-gradient(#ff9ccc,#e0509a)}.sb.s2::before{background:linear-gradient(#7ae08a,#2f9a50)}.sb{z-index:0;isolation:isolate}.sb .ic{width:22px;height:22px;color:#fff;filter:drop-shadow(0 1px 0 #0005)}
.home .side{top:140px;left:10px;right:auto;gap:14px}.home .stage{top:250px}
.mode{top:112px;left:50%;transform:translateX(-50%);background:${GOLD};padding:3px;border-radius:14px;box-shadow:0 4px 0 #8a4a00}.mode{display:flex;gap:0}.mode span,.mode em{background:#5a2a8a;color:#fff;padding:3px 14px;font-size:16px}.mode span{border-radius:11px 0 0 11px}.mode em{color:#ffc83d;border-radius:0 11px 11px 0}
.fight{top:658px;width:268px;height:84px;border-radius:26px;background:${GOLD};box-shadow:0 7px 0 #8a4a00,0 14px 20px #3a1a5a88;isolation:isolate}
.fight::before{content:'';position:absolute;inset:6px;border-radius:20px;background:linear-gradient(#8aea7a,#46c46a 55%,#2a9a4a);z-index:-1;box-shadow:inset 0 -5px 0 #1f7a38}.fight::after{content:'';position:absolute;left:14px;right:14px;top:8px;height:26px;border-radius:16px 16px 40px 40px/16px 16px 20px 20px;background:linear-gradient(#ffffffaa,#ffffff11);z-index:-1}
.fight span{font-size:52px;color:#fff;-webkit-text-stroke:7px #1f6a30;paint-order:stroke fill;letter-spacing:2px;text-shadow:0 4px 0 #1f6a30}
.nodes{left:50%;transform:translateX(-50%);top:606px;display:flex;align-items:center;gap:0}.nodes i{font:400 17px 'Luckiest Guy';font-style:normal;width:34px;height:34px;border-radius:50%;background:${GOLD};display:grid;place-items:center;color:#fff;-webkit-text-stroke:3px #8a4a00;paint-order:stroke fill;box-shadow:0 3px 0 #8a4a00}.nodes i.cur{background:linear-gradient(#ff9ccc,#e0509a);box-shadow:0 0 0 4px #fff,0 3px 0 4px #8a4a00;transform:scale(1.15)}.nodes b.ln{width:26px;height:0;border-top:5px dotted #fff}
.tabs{height:80px;background:linear-gradient(#6a35b0,#4a2090);border-top:5px solid #ffc83d;box-shadow:0 -4px 0 #a86a00}
.tab{font-size:11px;color:#d9c0ff;gap:1px;-webkit-text-stroke:2px #2a1060;paint-order:stroke fill}.tab.on{background:${GOLD};color:#fff;-webkit-text-stroke:2px #8a4a00;border-radius:50% 50% 12px 12px/40% 40% 12px 12px;margin:-22px 3px 6px;box-shadow:0 4px 0 #8a4a00;height:auto;padding-top:4px}.tab.on .ic{width:30px;height:30px;color:#fff}
.hud .top{top:50px;grid-template-columns:1fr 80px 1fr}.pl{background:#5a2a8acc;border:3px solid #ffc83d;border-radius:16px;padding:3px 10px 7px;box-shadow:0 4px 0 #3a1a5a}.pn b{font-size:16px}.pn span{font-size:11px;color:#e8c8ff}
.bar{height:18px;border-radius:10px;background:#2a1060;border:2px solid #2a1060}.bar i{border-radius:8px;box-shadow:inset 0 5px 0 #fff5}
.clock{width:76px;height:76px;border-radius:50%;background:${GOLD};display:grid;place-items:center;font-size:30px;color:#fff;-webkit-text-stroke:5px #8a4a00;paint-order:stroke fill;box-shadow:0 5px 0 #8a4a00}.pips i{width:15px;height:15px;border:3px solid #ffc83d;background:#2a1060}.mid{gap:6px}.rd{display:none}
.pause{top:142px;right:12px;width:44px;height:44px;border-radius:14px;background:${GOLD};box-shadow:0 4px 0 #8a4a00;color:#5a2a8a}
.call{left:12px;top:250px;font-size:46px;color:#fff;-webkit-text-stroke:9px #5a2a8a;paint-order:stroke fill;transform:rotate(-8deg);text-shadow:0 5px 0 #3a1a5a;z-index:3}
.swipe{bottom:30px;font-size:17px;color:#fff;-webkit-text-stroke:4px #5a2a8a;paint-order:stroke fill}`,
  });
}

// ---------- 9 Paper Craft ----------
{
  const KR = '#c9a36b', RD = '#d8453a', TL = '#2a9d8f', MU = '#e9c46a', INK = '#3d2a18';
  const torn = (n = 28) => { let p = ['0 2%']; for (let i = 1; i < n; i++) p.push(`${(i / n * 100).toFixed(1)}% ${i % 2 ? 0 : 3}%`); p.push('100% 1%'); for (let i = n - 1; i > 0; i--) p.push(`${(i / n * 100).toFixed(1)}% ${i % 2 ? 100 : 96.5}%`); p.push('0 98%'); return `polygon(${p.join(',')})`; };
  dirs.push({
    slug: 'paper-craft', name: 'Paper Craft',
    fonts: [F('Chewy', 'chewy', 'chewy-latin-400-normal')],
    av: { bg: TL, skin: '#f2c29b', line: INK },
    g: {
      fill: { faL: '#c98a64', faR: '#e0a37a', palmR: '#e9b48b', thumbR: '#f3c9a3', fA: '#d8996f', fB: '#f0bd96', backL: '#e2a47c', thumbL: '#f0bd96', kn: '#f3c9a3', nail: '#fff6e8' },
      stroke: '#fff4e0', sw: 3, creaseC: '#9a5a38', creaseW: 3, creaseO: .6, rimW: 15, filter: 'torn',
      defs: `<filter id="torn" x="-10%" y="-10%" width="120%" height="125%"><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="3" seed="8" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="6" result="d"/><feDropShadow in="d" dx="3" dy="7" stdDeviation="3" flood-color="#2a1608" flood-opacity=".5"/></filter>`,
      shade: { c: '#b86f4a', o: .75, dx: -14, dy: -16 }, hi: { c: '#fff7e8', w: 6, o: .6 }, pin: { bg: '#fff4e0', fg: RD, stroke: RD, font: 'Chewy', fs: 30, ty: 6 },
    },
    bg: (k) => { const cy = k === 'home' ? 540 : 620; return `<div style="inset:0;background:${KR}"></div><svg width="390" height="844"><defs><filter id="fib"><feTurbulence type="fractalNoise" baseFrequency=".6 .04" numOctaves="3" seed="3"/><feColorMatrix values="0 0 0 0 .35 0 0 0 0 .22 0 0 0 0 .1 0 0 0 .8 -.15"/></filter><filter id="tr"><feTurbulence type="fractalNoise" baseFrequency=".04" numOctaves="3" seed="2" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="8" result="d"/><feDropShadow in="d" dx="0" dy="6" stdDeviation="3" flood-color="#2a1608" flood-opacity=".45"/></filter></defs><rect width="390" height="844" filter="url(#fib)" opacity=".6"/>
<g filter="url(#tr)"><path d="M-10 ${cy - 170}Q100 ${cy - 230} 200 ${cy - 190}T400 ${cy - 200}V${cy + 300}H-10Z" fill="${TL}"/><path d="M-10 ${cy - 110}Q120 ${cy - 160} 230 ${cy - 120}T400 ${cy - 140}V${cy + 300}H-10Z" fill="#e8dcc0"/>
<g fill="${INK}" opacity=".78">${Array.from({ length: 14 }, (_, i) => `<circle cx="${i * 30 + 6}" cy="${cy - 118 + (i % 3) * 6 - Math.sin(i / 2) * 10}" r="${9 + i % 2}"/><rect x="${i * 30 - 2}" y="${cy - 108 + (i % 3) * 6 - Math.sin(i / 2) * 10}" width="22" height="30" rx="8"/>`).join('')}</g></g>
<g filter="url(#tr)"><ellipse cx="195" cy="${cy + 20}" rx="250" ry="120" fill="${RD}"/><ellipse cx="195" cy="${cy + 12}" rx="214" ry="98" fill="${MU}"/><ellipse cx="195" cy="${cy + 12}" rx="150" ry="62" fill="#f4e6c4"/></g>
<g filter="url(#tr)"><rect x="-10" y="${cy - 60}" width="410" height="14" rx="3" fill="#fff4e0" transform="rotate(-2 200 ${cy})"/><rect x="-10" y="${cy - 30}" width="410" height="14" rx="3" fill="${RD}" transform="rotate(-2 200 ${cy})"/></g></svg>`; },
    extra: (k) => k === 'home' ? `<div class="tag">Week 14 · Kraft Cup</div>` : '',
    css: `.tag{left:18px;top:140px;background:#fff4e0;font:400 20px Chewy;padding:5px 18px;transform:rotate(-4deg);clip-path:${torn(12)};color:${RD}}.scr{color:${INK};font-family:Chewy}b,span,em{font-family:Chewy;font-weight:400;font-style:normal}
.pill,.sb,.tab,.pl,.avatar{position:relative}
.avatar{width:48px;height:48px;border-radius:50%;border:3px solid #fff4e0;box-shadow:0 5px 0 #0003}.nm b{font-size:21px;color:#fff4e0;text-shadow:0 2px 0 ${INK}}.lvl{height:14px;background:#fff4e0;border-radius:3px;width:88px;box-shadow:0 3px 0 #0003}.lvl i{background:${TL}}.lvl span{font-size:11px;line-height:13px;color:${INK}}
.pill{background:#fff4e0;clip-path:${torn(10)};padding:5px 10px 5px 7px;font-size:16px;filter:drop-shadow(0 3px 0 #0003)}.cur{gap:5px}.pill.coin{background:${MU}}.pill.gem{background:#bfe6df}.pill .ic{width:15px;height:15px}
.sb{width:54px;height:54px;background:#fff4e0;clip-path:${torn(10)};justify-content:center;font-size:12px;gap:0}.sb.s0{background:${RD};color:#fff4e0}.sb.s1{background:${TL};color:#fff4e0}.sb.s2{background:${MU}}.sb::after{content:'';position:absolute;right:6px;top:6px;width:7px;height:7px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff3b0,#b8871a)}
.home .side{right:10px;top:196px}.sb .ic{width:22px;height:22px}
.mode{top:592px;left:50%;transform:translateX(-50%) rotate(-1.5deg);background:#fff4e0;padding:6px 26px;clip-path:${torn(14)};display:flex;gap:10px;font-size:19px;white-space:nowrap}.mode em{color:${RD}}
.fight{top:644px;width:268px;height:92px;background:${RD};clip-path:${torn(18)};color:#fff4e0}
.fight::before{content:'';position:absolute;inset:7px;border:3px dashed #fff4e0aa;clip-path:${torn(16)}}
.fight span{font-size:56px;letter-spacing:3px;text-shadow:0 4px 0 #8a2018}
.tabs{height:84px;background:#f4e6c4;clip-path:polygon(0 8%,3% 3%,6% 8%,9% 2%,12% 7%,15% 3%,18% 8%,21% 2%,24% 6%,27% 3%,30% 8%,33% 2%,36% 7%,39% 3%,42% 8%,45% 2%,48% 6%,51% 3%,54% 8%,57% 2%,60% 7%,63% 3%,66% 8%,69% 2%,72% 6%,75% 3%,78% 8%,81% 2%,84% 7%,87% 3%,90% 8%,93% 2%,96% 6%,100% 3%,100% 100%,0 100%);padding-top:12px}
.tab{font-size:12.5px}.tab.on{background:${TL};color:#fff4e0;clip-path:${torn(8)};margin:-12px 2px 6px;height:auto;filter:none}.tab.on .ic{width:30px;height:30px}
.hud .top{top:50px;grid-template-columns:1fr 80px 1fr}.pl{background:#fff4e0;padding:4px 10px 8px;clip-path:${torn(12)}}.pl.you{border-left:0}.pn b{font-size:18px}.pn span{font-size:12px;opacity:.7}.bar{height:16px;background:#e0d0ae;border-radius:2px}
.clock{width:78px;height:70px;background:${MU};clip-path:${torn(10)};display:grid;place-items:center;font-size:34px}.mid{gap:4px}.pips i{border:2px solid ${INK};width:14px;height:14px;background:#fff4e0}.rd{display:none}
.pause{top:150px;right:12px;width:44px;height:44px;background:${TL};color:#fff4e0;clip-path:${torn(8)}}
.call{left:14px;top:252px;font-size:50px;color:#fff4e0;text-shadow:3px 3px 0 ${RD},-2px -2px 0 ${RD},3px -2px 0 ${RD},-2px 3px 0 ${RD};transform:rotate(-8deg);z-index:3}
.swipe{bottom:30px;font-size:18px;color:#fff4e0;text-shadow:0 2px 0 ${INK}}`,
  });
}

// ---------- 10 Clean Sport ----------
{
  const AC = '#ff4d00', BK = '#111';
  dirs.push({
    slug: 'clean-sport', name: 'Clean Sport',
    fonts: [],
    av: { bg: '#111', skin: '#e8c4a0' },
    g: {
      fill: { faL: '#c99a72', faR: '#e8c4a0', palmR: '#e8c4a0', thumbR: '#e8c4a0', fA: '#c99a72', fB: '#e8c4a0', backL: '#c99a72', thumbL: '#c99a72', kn: '#c99a72', nail: '#f4e4d0' },
      stroke: '#f4f2ee', sw: 2.5, crease: false, rimW: 12, noShade: [], pin: { bg: '#fff', fg: AC, stroke: AC, font: 'Inter Display', fs: 30, ty: 8 },
    },
    bg: (k) => `<div style="inset:0;background:#f4f2ee"></div><svg width="390" height="844"><circle cx="195" cy="${k === 'home' ? 480 : 540}" r="${k === 'home' ? 170 : 190}" fill="${AC}"/><g stroke="#111" stroke-width="1" opacity=".18"><line x1="20" y1="${k === 'home' ? 104 : 0}" x2="370" y2="${k === 'home' ? 104 : 0}"/></g></svg>`,
    extra: (k) => k === 'home' ? `<div class="big"><small>Trophies</small>1,284</div>` : '',
    css: `.scr{color:${BK};font-family:Inter;font-weight:500}b{font-family:'Inter Display',Inter;font-weight:900;font-size:17px;letter-spacing:-.3px}.ic{--icw:1.8}
.hdr{top:52px;left:20px;right:20px}.avatar{width:38px;height:38px;border-radius:50%}.nm{gap:2px}.lvl{width:60px;height:3px;background:#0002}.lvl i{background:${AC}}.lvl span{display:none}.nm::after{content:'Level 14';font-size:11px;color:#777}
.cur{gap:14px}.pill{font:800 13px 'Inter Display',Inter;gap:4px}.pill .ic{width:14px;height:14px}.pill.tro{display:none}
.big{left:20px;top:112px;font:900 62px/1 'Inter Display',Inter;letter-spacing:-3px;color:${BK}}.big small{display:block;font:600 12px Inter;letter-spacing:0;color:#777;margin-bottom:6px}
.sb{flex-direction:row;gap:8px;font:600 12px Inter;color:${BK};background:#f4f2eeee;border:1px solid #111;border-radius:20px;padding:5px 11px 5px 8px}.sb .ic{width:16px;height:16px}
.home .side{right:20px;top:122px;align-items:flex-end;gap:8px}
.mode{top:600px;left:20px;font:700 13px Inter;display:flex;gap:6px;transform:none;background:#f4f2ee;padding:6px 12px;border-radius:20px;border:1px solid #111}.mode em{font-style:normal;color:#777;font-weight:500}
.fight{top:648px;left:20px;right:20px;width:350px;transform:none;height:74px;border-radius:40px;background:${BK};justify-content:space-between;padding:0 8px 0 30px}
.fight span{font:900 32px 'Inter Display',Inter;color:#fff;letter-spacing:-.5px}.fight::after{content:'';width:58px;height:58px;border-radius:50%;background:${AC}}
.tabs{height:78px;background:#f4f2ee;border-top:1px solid #111;padding-top:8px}.tab{font:600 10.5px Inter;color:#888;gap:3px}.tab.on{color:${BK};font-weight:800}.tab.on::after{content:'';width:5px;height:5px;border-radius:50%;background:${AC}}.tab.on{transform:none}.tab .ic{width:22px;height:22px}.tab.on .ic{color:${AC}}
.hud .top{top:52px;left:20px;right:20px;display:block;height:300px}
.hud .pl{position:absolute;top:130px;width:150px;gap:5px}.hud .pl.you{left:0}.hud .pl.opp{right:0}.pn b{font-size:15px}.pn span{font-size:11px;color:#555}.bar{height:5px;background:#0002}.hud .pl{top:128px}
.hud .mid{position:absolute;left:0;right:0;top:80px;display:flex;gap:6px;align-items:center}.clock{font:900 88px/1 'Inter Display',Inter;letter-spacing:-5px;position:absolute;left:50%;transform:translateX(-50%);top:-20px;color:${BK};text-shadow:none;z-index:0}
.pips,.rd{display:none}
.hud .top::after{content:'';display:block}
.pause{top:62px;right:20px;width:0;height:0;display:none}
.hud .stage{top:250px}
.call{left:20px;top:330px;font:900 34px 'Inter Display',Inter;color:${BK};letter-spacing:-1px;z-index:3;background:#fff;padding:2px 12px;border-radius:6px}
.swipe{bottom:32px;font:600 12px Inter;color:#777;left:20px;text-align:left;letter-spacing:0}`,
  });
}

// ---------- 11 Pixel Arena ----------
{
  const N = '#1d2b53', M = '#7e2553', R = '#ff004d', Y = '#ffec27', B = '#29adff', W = '#fff1e8';
  const BM = { shop: ['..XXXX..', '..X..X..', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', '........'], thumbs: ['...XX...', '...XX...', '..XXXX..', 'XXXXXXX.', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXX.', '........'], fight: ['....XXX.', '...XXX..', '..XXX...', '.XXXXXX.', '...XXX..', '..XX....', '.XX.....', '........'], trophy: ['XXXXXXXX', 'XXXXXXXX', '.XXXXXX.', '..XXXX..', '...XX...', '...XX...', '..XXXX..', '.XXXXXX.'], club: ['XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', '.XXXXXX.', '..XXXX..', '...XX...', '........'], events: ['...XX...', '...XX...', 'XXXXXXXX', '.XXXXXX.', '..XXXX..', '..XXXX..', '.XX..XX.', 'XX....XX'], pass: ['........', 'XXXXXXXX', 'XXXXXXXX', 'XX.XXXXX', 'XX.XXXXX', 'XXXXXXXX', 'XXXXXXXX', '........'], mail: ['XXXXXXXX', 'XXX..XXX', 'X.XXXX.X', 'X..XX..X', 'X......X', 'X......X', 'X......X', 'XXXXXXXX'], pause: ['........', '.XX..XX.', '.XX..XX.', '.XX..XX.', '.XX..XX.', '.XX..XX.', '.XX..XX.', '........'], coin: ['..XXXX..', '.XXXXXX.', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', '.XXXXXX.', '..XXXX..'], gem: ['..XXXX..', '.XXXXXX.', 'XXXXXXXX', '.XXXXXX.', '..XXXX..', '...XX...', '........', '........'] };
  BM.cup = BM.trophy;
  const ic = (n, s = 24) => `<svg class="ic" viewBox="0 0 8 8" width="${s}" height="${s}" shape-rendering="crispEdges" fill="currentColor">${BM[n].map((r, y) => [...r].map((c, x) => c === 'X' ? `<rect x="${x}" y="${y}" width="1" height="1"/>` : '').join('')).join('')}</svg>`;
  const DIG = { 2: ['XXX', '..X', 'XXX', 'X..', 'XXX'] };
  dirs.push({
    slug: 'pixel-arena', name: 'Pixel Arena 16-bit',
    fonts: [F('Press Start 2P', 'press-start-2p', 'press-start-2p-latin-400-normal'), F('VT323', 'vt323', 'vt323-latin-400-normal')],
    ic, t: { tabs: ['SHOP', 'THUMBS', 'FIGHT', 'TROPHY ROAD', 'CLUB'], side: ['EVENT', 'PASS', 'MAIL'], fight: 'FIGHT', lvl: 'LV14', mode1: 'QUICK MATCH', mode2: 'BO3', call: 'POW!', swipe: 'SWIPE TO PUSH', round: 'ROUND 2', you: 'YOU', them: 'RIVAL', tro: '1284', coin: '2450', gem: '86' },
    av: { bg: Y, skin: '#ffccaa', line: N },
    g: {
      pixel: true,
      fill: { faL: '#ab5236', faR: '#ff9d81', palmR: '#ffccaa', thumbR: '#ffccaa', fA: '#ff9d81', fB: '#ffccaa', backL: '#ff9d81', thumbL: '#ffccaa', kn: '#ffccaa', nail: '#fff1e8' },
      stroke: '#1d0b2a', sw: 7, creaseC: '#ab5236', creaseW: 7, rimW: 16, shade: { c: '#ab5236', o: 1, dx: -20, dy: -20 }, noShade: ['nail'],
      pin: { draw: (cx, cy) => `<circle cx="${cx}" cy="${cy}" r="48" fill="none" stroke="${CORAL}" stroke-width="12" stroke-dasharray="40 20"/><rect x="${cx - 32}" y="${cy - 100}" width="64" height="64" fill="${W}" stroke="${N}" stroke-width="8"/>${DIG[2].map((r, y) => [...r].map((c, x) => c === 'X' ? `<rect x="${cx - 24 + x * 16}" y="${cy - 92 + y * 12 + 2}" width="16" height="12" fill="${M}"/>` : '').join('')).join('')}` },
    },
    vb: [-190, 0, 780, 700], w: { home: 624, hud: 624 },
    bg: (k) => { const cy = k === 'home' ? 560 : 640; let crowd = ''; const cols = [M, R, Y, B, W]; for (let r = 0; r < 4; r++) for (let i = 0; i < 26; i++) crowd += `<rect x="${i * 16 + (r % 2) * 8}" y="${cy - 170 + r * 22}" width="12" height="12" fill="${cols[(i * 3 + r * 2) % 5]}"/><rect x="${i * 16 + (r % 2) * 8}" y="${cy - 158 + r * 22}" width="12" height="8" fill="${N}"/>`; let st = ''; for (let i = 0; i < 40; i++) st += `<rect x="${(i * 61) % 390 & ~3}" y="${(i * 37) % 230 & ~3}" width="4" height="4" fill="${W}" opacity=".7"/>`; return `<div style="inset:0;background:${N}"></div><svg width="390" height="844" shape-rendering="crispEdges">${st}<rect y="${cy - 176}" width="390" height="100" fill="${N}"/>${crowd}<rect y="${cy - 80}" width="390" height="8" fill="${R}"/><rect y="${cy - 56}" width="390" height="8" fill="${W}"/><rect y="${cy - 32}" width="390" height="8" fill="${R}"/><rect y="${cy - 8}" width="390" height="300" fill="#008751"/>${Array.from({ length: 12 }, (_, i) => `<rect x="${i * 40}" y="${cy + 28}" width="20" height="20" fill="#00a864"/><rect x="${i * 40 + 20}" y="${cy + 48}" width="20" height="20" fill="#00a864"/>`).join('')}
<rect y="${cy - 8}" width="390" height="6" fill="#00e436"/><g fill="${Y}"><rect x="0" y="130" width="390" height="30" opacity=".0"/></g></svg>
<div style="inset:0;background:linear-gradient(transparent 60%,${N}) ;opacity:0"></div>`; },
    extra: (k) => k === 'home' ? `<div class="blink">PRESS FIGHT</div><div class="banner">THUMB WAR  *  WEEK 14  *</div>` : `<div class="banner">ROUND 2   *   PIN THE THUMB   *</div>`,
    css: `.scr{color:${W};font-family:VT323;font-size:22px}b{font-family:'Press Start 2P';font-weight:400;font-size:11px}.ic{}
.pixbox{}.hdr{top:60px}.avatar{width:42px;height:42px;box-shadow:0 0 0 3px ${N},0 0 0 6px ${W};margin:0 6px 0 4px}
.nm{gap:6px}.lvl{width:80px;height:10px;background:${N};box-shadow:0 0 0 3px ${W}}.lvl i{background:${Y};width:62%}.lvl span{display:none}.nm::after{content:'LV14';font:400 8px 'Press Start 2P';color:${Y}}
.cur{gap:8px}.pill{background:${N};padding:3px 6px;font:400 8px 'Press Start 2P';box-shadow:0 -3px 0 0 ${W},0 3px 0 0 ${W},-3px 0 0 0 ${W},3px 0 0 0 ${W};gap:4px;margin:3px}.pill .ic{width:14px;height:14px}.pill.tro{color:${Y}}.pill.coin{color:${Y}}.pill.gem{color:${B}}.pill.tro{color:${R}}
.banner{left:0;right:0;top:110px;height:24px;background:${R};white-space:nowrap;overflow:hidden;font:400 9px/24px 'Press Start 2P';color:${Y};box-shadow:0 -4px 0 ${N},0 4px 0 ${M};letter-spacing:2px;text-align:center}
.sb{width:54px;padding:6px 0 4px;background:${N};box-shadow:0 -3px 0 0 ${B},0 3px 0 0 ${B},-3px 0 0 0 ${B},3px 0 0 0 ${B};font:400 7px 'Press Start 2P';color:${B};gap:4px}.sb.s1{box-shadow:0 -3px 0 0 ${Y},0 3px 0 0 ${Y},-3px 0 0 0 ${Y},3px 0 0 0 ${Y};color:${Y}}.sb.s2{color:${R};box-shadow:0 -3px 0 0 ${R},0 3px 0 0 ${R},-3px 0 0 0 ${R},3px 0 0 0 ${R}}
.home .side{right:14px;top:184px;gap:18px}.home .stage{top:250px;left:-117px;right:auto;justify-content:flex-start}.hud .stage{top:262px;left:-117px;right:auto;justify-content:flex-start}
.mode{top:604px;left:50%;transform:translateX(-50%);background:${N};padding:6px 12px;font:400 9px 'Press Start 2P';box-shadow:0 -3px 0 0 ${W},0 3px 0 0 ${W},-3px 0 0 0 ${W},3px 0 0 0 ${W};display:flex;gap:10px;color:${W}}.mode em{font-style:normal;color:${Y}}
.blink{left:0;right:0;top:640px;text-align:center;font:400 12px 'Press Start 2P';color:${Y};text-shadow:3px 3px 0 ${M}}
.fight{top:666px;width:240px;height:72px;background:${R};box-shadow:0 -6px 0 0 ${W},0 6px 0 0 ${W},-6px 0 0 0 ${W},6px 0 0 0 ${W},0 12px 0 0 ${N};border:none;margin-top:0}
.fight::before{content:'';position:absolute;left:0;right:0;top:0;height:10px;background:#ff77a8}.fight span{font:400 30px 'Press Start 2P';color:${W};text-shadow:4px 4px 0 ${M}}
.tabs{height:82px;background:${N};border-top:6px solid ${W};box-shadow:0 -6px 0 0 ${M};padding-top:6px}.tab{font:400 17px VT323;color:#c2c3c7;gap:1px;line-height:1}.tab.on{background:${R};color:${W};box-shadow:0 -4px 0 0 ${W},-4px 0 0 0 ${W},4px 0 0 0 ${W};margin:-14px 6px 0;padding-top:10px}.tab .ic{width:24px;height:24px}
.hud .top{top:56px;grid-template-columns:1fr 74px 1fr}.pl{background:${N};padding:6px 8px 8px;box-shadow:0 -3px 0 0 ${W},0 3px 0 0 ${W},-3px 0 0 0 ${W},3px 0 0 0 ${W};margin:3px}.pn b{font-size:9px}.pn span{font:400 17px VT323;color:#c2c3c7}
.bar{height:12px;background:#000;box-shadow:0 0 0 2px #5f574f}.bar i{}
.clock{font:400 20px 'Press Start 2P';color:${Y};text-shadow:3px 3px 0 ${M}}.mid{gap:7px;margin-top:6px}.pips i{width:12px;height:12px;border-radius:0;border:3px solid ${W}}.rd{font:400 8px 'Press Start 2P';color:${B}}
.pause{top:150px;right:14px;width:40px;height:40px;background:${N};color:${W};box-shadow:0 -3px 0 0 ${W},0 3px 0 0 ${W},-3px 0 0 0 ${W},3px 0 0 0 ${W}}
.hud .banner{top:136px;display:none}
.call{left:16px;top:236px;font:400 28px 'Press Start 2P';color:${Y};text-shadow:4px 4px 0 ${R},0 0 0 #000;transform:none;z-index:3}
.swipe{bottom:34px;font:400 9px 'Press Start 2P';color:${W};text-shadow:2px 2px 0 ${N};background:${N};padding:6px 10px;left:50%;right:auto;transform:translateX(-50%)}`,
  });
}

// ---------- 12 Street Sticker Bomb ----------
{
  const BRK = '#8b3a2e', LIME = '#b8ff3c', PINK = '#ff2e88';
  const under = () => { const ids = ['faL', 'faR', 'palmR', 'thumbR', 'fR0', 'fR1', 'fR2', 'backL', 'thumbL']; return `<g stroke-linejoin="round" stroke-linecap="round">${ids.map(i => `<use href="#p-${i}" fill="#111" stroke="#111" stroke-width="40"/>`).join('')}${ids.map(i => `<use href="#p-${i}" fill="#fff" stroke="#fff" stroke-width="28"/>`).join('')}</g>`; };
  dirs.push({
    slug: 'street-sticker-bomb', name: 'Street Sticker Bomb',
    fonts: [F('Permanent Marker', 'permanent-marker', 'permanent-marker-latin-400-normal'), F('Rubik Mono One', 'rubik-mono-one', 'rubik-mono-one-latin-400-normal')],
    av: { bg: LIME, skin: '#ffc89a', line: '#111' },
    g: {
      fill: { faL: '#f0a070', faR: '#ffcfa5', palmR: '#ffcfa5', thumbR: '#ffcfa5', fA: '#f0a070', fB: '#ffcfa5', backL: '#f6b080', thumbL: '#ffd5ae', kn: '#ffd5ae', nail: '#fff' },
      stroke: '#111', sw: 4.5, creaseW: 3.5, rimW: 14, under, shade: { c: '#e08a58', o: 1, dx: -14, dy: -16 }, pin: { bg: LIME, fg: '#111', stroke: '#111', font: 'Rubik Mono One', fs: 24 },
    },
    bg: (k) => { const cy = k === 'home' ? 580 : 650; let br = ''; for (let r = 0; r < 20; r++) for (let c = -1; c < 8; c++) br += `<rect x="${c * 56 + (r % 2) * 28 + 2}" y="${r * 26 + 2}" width="52" height="22" fill="${['#8b3a2e', '#7d3328', '#963f32', '#85362b'][(r * 3 + c * 7) & 3]}"/>`; return `<div style="inset:0;background:#4a1d17"></div><svg width="390" height="844"><defs><pattern id="chain" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M0 11L11 0L22 11L11 22Z" fill="none" stroke="#dfe6e8" stroke-width="1.6"/></pattern></defs>${br}
<rect width="390" height="${cy - 40}" fill="url(#chain)" opacity=".35"/><g fill="#cfd6d8" opacity=".6"><rect y="${cy - 40}" width="390" height="8"/><rect x="0" y="130" width="6" height="${cy - 170}"/><rect x="384" y="130" width="6" height="${cy - 170}"/></g>
<text x="24" y="${k === 'home' ? 214 : 224}" font-family="Permanent Marker" font-size="70" fill="${PINK}" transform="rotate(-8 24 ${k === 'home' ? 214 : 224})" opacity=".92">ZAP</text><rect x="40" y="${k === 'home' ? 218 : 228}" width="5" height="26" fill="${PINK}" transform="rotate(-8 24 ${k === 'home' ? 214 : 224})"/><rect x="78" y="${k === 'home' ? 222 : 232}" width="4" height="40" fill="${PINK}" transform="rotate(-8 24 ${k === 'home' ? 214 : 224})"/>
<text x="150" y="${k === 'home' ? 152 : -200}" font-family="Permanent Marker" font-size="19" fill="${LIME}" transform="rotate(3 150 152)">king of thumbs</text>
<path d="M0 ${cy - 30}H390V844H0Z" fill="#2b2b2f"/><ellipse cx="195" cy="${cy + 40}" rx="230" ry="80" fill="none" stroke="${LIME}" stroke-width="6" stroke-dasharray="26 16"/><ellipse cx="195" cy="${cy + 40}" rx="170" ry="52" fill="#37373c"/></svg>`; },
    extra: (k) => '',
    css: `.scr{color:#fff;font-family:'Rubik Mono One'}b{font-family:'Permanent Marker';font-weight:400;font-size:21px}.stage svg{transform:rotate(-3deg)}
.stk{}.avatar{width:50px;height:50px;border-radius:50%;border:4px solid #fff;box-shadow:0 0 0 2px #111,3px 4px 0 2px #0008;transform:rotate(-6deg)}.nm b{color:${LIME};text-shadow:2px 2px 0 #111}.lvl{height:14px;background:#111;border:2px solid #fff;border-radius:3px;width:88px}.lvl i{background:${PINK}}.lvl span{font:400 8px 'Rubik Mono One';line-height:10px}
.pill{background:#fff;color:#111;border-radius:8px;border:0;padding:3px 6px 3px 4px;font:400 10px 'Rubik Mono One';box-shadow:0 0 0 2px #111,2px 4px 0 2px #0008;transform:rotate(-2deg);gap:4px}.pill.coin{background:${LIME};transform:rotate(2deg)}.pill.gem{background:#ff9cc8;transform:rotate(-1deg)}.cur{gap:6px}.pill .ic{width:13px;height:13px}
.sb{width:56px;height:56px;border-radius:14px;background:${PINK};border:4px solid #fff;box-shadow:0 0 0 2px #111,3px 5px 0 2px #0008;justify-content:center;font:400 7.5px 'Rubik Mono One';gap:2px;transform:rotate(5deg);position:relative;color:#fff}.sb.s1{background:${LIME};color:#111;transform:rotate(-4deg)}.sb.s2{background:#4cc9f0;color:#111;transform:rotate(3deg)}.sb .ic{width:20px;height:20px}
.sb::after,.fight::after{content:'';position:absolute;right:-4px;bottom:-4px;width:16px;height:16px;background:linear-gradient(135deg,#0000 50%,#ddd 50%,#999);border-radius:0 0 12px 0}
.home .side{right:12px;top:190px;gap:16px}
.mode{top:604px;left:50%;transform:translateX(-50%) rotate(-1.5deg);background:#111;border:4px solid #fff;box-shadow:0 0 0 2px #111,3px 5px 0 2px #0008;padding:5px 14px;font:400 11px 'Rubik Mono One';display:flex;gap:8px;border-radius:6px}.mode em{font-style:normal;color:${LIME}}
.fight{top:652px;width:270px;height:88px;border-radius:16px;background:${LIME};border:7px solid #fff;box-shadow:0 0 0 3px #111,4px 7px 0 3px #0009;transform:translateX(-50%) rotate(-2deg)}.fight span{font:400 40px 'Rubik Mono One';color:#111;letter-spacing:-1px}
.fight::before{content:'';position:absolute;inset:0;background:repeating-linear-gradient(115deg,transparent 0 14px,#ffffff44 14px 22px);border-radius:8px}
.tabs{height:84px;background:#1a1a1d;border-top:4px solid ${LIME};padding-top:8px}.tab{font:400 8px 'Rubik Mono One';color:#aaa;gap:5px}.tab.on{background:${PINK};color:#fff;border:4px solid #fff;border-radius:12px;box-shadow:0 0 0 2px #111;margin:-22px 3px 6px;height:auto;transform:rotate(-3deg)}.tab.on .ic{width:28px;height:28px}
.hud .top{top:50px;grid-template-columns:1fr 78px 1fr}.pl{background:#fff;color:#111;border-radius:8px;box-shadow:0 0 0 2px #111,3px 5px 0 2px #0008;padding:3px 8px 7px;transform:rotate(-1.5deg)}.pl.opp{transform:rotate(1.5deg)}.pn b{font-size:19px}.pn span{font:400 8px 'Rubik Mono One'}.bar{height:16px;background:#ddd;border:2px solid #111;border-radius:3px}
.clock{font:400 20px 'Rubik Mono One';color:#111;background:${LIME};border:4px solid #fff;box-shadow:0 0 0 2px #111;border-radius:50%;width:78px;height:78px;display:grid;place-items:center;letter-spacing:-2px;transform:rotate(4deg)}.mid{gap:6px}.pips i{width:14px;height:14px;border:3px solid #fff;background:#111}.rd{display:none}
.pause{top:150px;right:12px;width:42px;height:42px;background:${PINK};border:4px solid #fff;border-radius:12px;box-shadow:0 0 0 2px #111;color:#fff;transform:rotate(5deg)}
.call{right:14px;top:690px;font:400 54px 'Permanent Marker';color:${PINK};-webkit-text-stroke:2px #111;paint-order:stroke fill;text-shadow:4px 4px 0 #111;transform:rotate(-9deg);z-index:3}
.swipe{bottom:30px;font:400 20px 'Permanent Marker';color:${LIME};text-shadow:2px 2px 0 #111;letter-spacing:1px}`,
  });
}
