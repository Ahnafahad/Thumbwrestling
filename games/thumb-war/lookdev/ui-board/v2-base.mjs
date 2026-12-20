import { hand, THUMB_TIP } from './v2-hand.mjs';
import { WORLDS } from './v2-stage.mjs';
import { icSvg, avatar, fontFaces } from './base.mjs';

const ICX = {
  chat: '<path d="M4 5h16v11H10l-5 4v-4H4z"/>', gear: '<circle cx="12" cy="12" r="3.500"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M18.400 5.600l-2.100 2.100M7.700 16.300l-2.100 2.100"/>',
  gift: '<rect x="4" y="9" width="16" height="11" rx="2"/><path d="M12 9v11M4 13h16M12 9c-2-5-6-4-5-1.500M12 9c2-5 6-4 5-1.500"/>', fist: '<path d="M5 12a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z"/><path d="M8 10V7.500a1.500 1.500 0 0 1 3 0V10M11 10V6.500a1.500 1.500 0 0 1 3 0V10M14 10V7.500a1.500 1.500 0 0 1 3 0V10M5 13h4"/>', pin: '<path d="M12 3l2.500 6 6 .5-4.500 4 1.500 6-5.500-3.500L6.500 19.500 8 13.500 3.500 9.500l6-.5z"/>',
};
const ic = (n, s = 24) => ICX[n] ? `<svg class="ic" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round">${ICX[n]}</svg>` : icSvg(n, s);
const COIN = `<svg viewBox="0 0 32 32" width="32" height="32"><defs><radialGradient id="cg" cx=".35" cy=".3"><stop offset="0" stop-color="#fff3a0"/><stop offset=".6" stop-color="#ffc83d"/><stop offset="1" stop-color="#c98a0c"/></radialGradient></defs><circle cx="16" cy="16" r="13" fill="url(#cg)" stroke="#2a1a1a" stroke-width="3"/><circle cx="16" cy="16" r="8" fill="none" stroke="#c98a0c" stroke-width="2.500"/><path d="M16 11l1.600 3.300 3.600.5-2.600 2.500.6 3.600-3.200-1.700-3.200 1.700.6-3.600-2.600-2.500 3.600-.5z" fill="#fff3a0"/></svg>`;
const GEM = `<svg viewBox="0 0 32 32" width="32" height="32"><defs><linearGradient id="gg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8a0ff"/><stop offset="1" stop-color="#8a2ad8"/></linearGradient></defs><path d="M8 5h16l5 7-13 16L3 12z" fill="url(#gg)" stroke="#2a1a1a" stroke-width="3" stroke-linejoin="round"/><path d="M3 12h26M12 5l-2 7 6 16 6-16-2-7" fill="none" stroke="#fff" stroke-width="1.800" opacity=".6"/></svg>`;
const CUP = `<svg viewBox="0 0 32 32" width="32" height="32"><defs><linearGradient id="tg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3a0"/><stop offset="1" stop-color="#e0a010"/></linearGradient></defs><path d="M9 4h14v8a7 7 0 0 1-14 0z" fill="url(#tg)" stroke="#2a1a1a" stroke-width="3" stroke-linejoin="round"/><path d="M9 7H4v3a5 5 0 0 0 5 5M23 7h5v3a5 5 0 0 1-5 5" fill="none" stroke="#2a1a1a" stroke-width="3"/><rect x="13" y="19" width="6" height="5" fill="#c98a0c" stroke="#2a1a1a" stroke-width="2.500"/><rect x="9" y="24" width="14" height="5" rx="1.500" fill="url(#tg)" stroke="#2a1a1a" stroke-width="3"/></svg>`;
const CHEST = `<svg viewBox="0 0 64 56" width="64" height="56"><path d="M4 22a28 20 0 0 1 56 0v28H4z" fill="#b8661e" stroke="#2a1a1a" stroke-width="3.500"/><path d="M4 28h56" stroke="#2a1a1a" stroke-width="3"/><rect x="2" y="26" width="60" height="9" fill="#ffc83d" stroke="#2a1a1a" stroke-width="3"/><rect x="26" y="26" width="12" height="16" rx="3" fill="#ffe27a" stroke="#2a1a1a" stroke-width="3"/><circle cx="32" cy="34" r="2.500" fill="#2a1a1a"/><path d="M12 14q10-8 22-8" stroke="#fff" stroke-width="4" opacity=".4" fill="none" stroke-linecap="round"/></svg>`;
const star = (c = '#ffd23f') => `<svg viewBox="0 0 24 24" width="22" height="22"><path d="M12 2l3 7 7 .6-5.400 4.600 1.700 7.100L12 17.600 5.700 21.300l1.700-7.100L2 9.600 9 9z" fill="${c}" stroke="#2a1a1a" stroke-width="2.500" stroke-linejoin="round"/></svg>`;

const T = { name: 'JUNO', opp: 'BRICK' };
const rp = (icon, n) => `<div class="rp"><span class="ico">${icon}</span><b class="otl">${n}</b><u>+</u></div>`;
const topbar = (v) => `<div class="tb"><div class="av"><div class="avimg">${avatar({ bg: v.pal.accent, skin: v.skin, line: '#2a1a1a' })}</div><div class="hex"><b class="otl">14</b></div></div><div class="nmx"><b class="otl">JUNO</b><div class="xp"><i></i></div></div><div class="pills">${rp(CUP, '1,284')}${rp(COIN, '2,450')}${rp(GEM, '86')}</div></div>`;
const ib = (n, lab, badge, tone) => `<div class="ib ${tone || ''}"><div class="fr">${ic(n, 26)}</div>${badge ? `<em class="bd">${badge}</em>` : ''}<span class="otl">${lab}</span></div>`;
const leftCol = () => `<div class="sc l">${ib('events', 'Events', '!', 't1')}${ib('pass', 'Pass', '', 't2')}${ib('trophy', 'Trophy Road', '2', 't3')}${ib('club', 'Club', '!', 't4')}</div>`;
const rightCol = () => `<div class="sc r">${ib('mail', 'Mail', '3', 't2')}${ib('chat', 'Chat', '', 't1')}${ib('gear', 'Settings', '', 't4')}</div>`;
const tabs = () => `<nav class="tabbar">${[['shop', 'Shop'], ['thumbs', 'Thumbs', '!'], ['fist', 'Fight'], ['trophy', 'Trophy Road'], ['club', 'Club']].map((t, i) => `<div class="tab${i === 2 ? ' on' : ''}"><div class="ti">${ic(t[0], i === 2 ? 34 : 26)}${t[2] ? `<em class="bd">${t[2]}</em>` : ''}</div><span class="otl">${t[1]}</span></div>`).join('')}</nav>`;
const cta = (label, sub, cls = '') => `<div class="cta ${cls}"><div class="ctai"><span class="t otl">${label}</span><small class="otl">${sub}</small></div></div>`;
const sec = (label, ico, cls = '') => `<div class="cta sm ${cls}"><div class="ctai">${ico}<span class="t otl">${label}</span></div></div>`;
const nodes = () => `<div class="nodes"><span class="chev l">‹</span>${[1, 2, 3, 4].map(n => `<i class="nd n${n}"><b class="otl">${n}</b></i>`).join('<s></s>')}<span class="chev r">›</span></div>`;
const plates = () => [['Trophies', '1,284', CUP], ['Wins', '312', star()], ['Best Streak', '14', ic('fight', 22)], ['Pins', '96', ic('pin', 22)]].map(([l, n, i]) => `<div class="sp"><i class="spi">${i}</i><small class="otl">${l}</small><b class="otl">${n}</b></div>`).join('');

export function screen(v, kind) {
  const hud = kind === 'hud', s = hud ? .85 : .7, w = 400 * s, Y = hud ? 520 : v.layout === 'L2' ? 470 : 440;
  const left = 195 - 200 * s, top = Y - 404 * s + 12;
  const h = hand(v.skin, v.acc, { rims: hud, pin: hud, w });
  const world = WORLDS[v.world](Y + 50);
  const heroHtml = `<div class="hero" style="left:${left}px;top:${top}px;width:${w}px">${h}</div>`;
  let ui = '';
  if (!hud) {
    if (v.layout === 'L1') ui = `${topbar(v)}${leftCol()}${rightCol()}<div class="title"><b class="otl">CHAPTER 2</b><small class="otl">Isle of Quick Bouts 3/15</small></div>${nodes()}${cta('FIGHT', 'Quick Match · Best of 3', 'big l1')}${sec('RANKED', ic('trophy', 20), 'rk')}`;
    if (v.layout === 'L2') ui = `${topbar(v)}${leftCol()}${rightCol()}<div class="slot sl"><i>+</i><small class="otl">Invite</small></div><div class="slot sr"><i>+</i><small class="otl">Invite</small></div><div class="chests"><div class="chest">${CHEST}<small class="otl">2h 10m</small></div><div class="chest">${CHEST}<small class="otl">Ready!</small></div></div><div class="evc"><span class="evi">${ic('gift', 26)}</span><div><b class="otl">Weekend Cup</b><small class="otl">Ends in 1d 4h</small></div><em class="bd">!</em></div>${cta('PLAY', 'Quick Match · Bo3', 'big l2')}`;
    if (v.layout === 'L3') ui = `${topbar(v)}${leftCol()}${rightCol()}<div class="plates">${plates()}</div>${cta('FIGHT', 'Quick Match · Best of 3', 'big l3')}`;
    ui += tabs();
  } else {
    const bx = (tip, you) => { const x = left + tip[0] * s - 37; return `<div class="gb ${you ? 'you' : 'opp'}" style="left:${x}px;top:${top + 62 * s - 48}px"><b class="otl">${you ? 36 : 23}</b><div class="bar"><i style="width:${you ? 72 : 46}%"></i></div></div>`; };
    ui = `<div class="pause"><div class="fr">${ic('pause', 22)}</div></div><div class="np you"><small class="otl">LV 14</small><b class="otl">JUNO</b></div><div class="np opp"><small class="otl">LV 15</small><b class="otl">BRICK</b></div><div class="timer"><b class="otl">0:24</b></div><div class="pips"><i class="y"></i><i></i><i></i></div>${bx(THUMB_TIP.L, true)}${bx(THUMB_TIP.R, false)}<div class="callout pow otl">POW!</div><div class="callout pin otl">PIN 2</div><div class="swipe otl"><svg viewBox="0 0 20 20" width="18" height="18"><path d="M12 4L6 10l6 6" fill="none" stroke="#fff" stroke-width="3.500"/></svg>Swipe to push<svg viewBox="0 0 20 20" width="18" height="18"><path d="M8 4l6 6-6 6" fill="none" stroke="#fff" stroke-width="3.500"/></svg></div>`;
  }
  return `<div class="scr ${hud ? 'hud' : 'home'} ${v.layout}" style="--hy:${Y}px">${world}${heroHtml}${ui}</div>`;
}

const FONTS = [['Lilita One', 'lilita-one', 'lilita-one-latin-400-normal'], ['Luckiest Guy', 'luckiest-guy', 'luckiest-guy-latin-400-normal']];
const CSS = `
*{box-sizing:border-box;margin:0;padding:0}html,body{width:390px;height:844px;overflow:hidden;background:#000}
.scr{position:relative;width:390px;height:844px;overflow:hidden;font-family:'Lilita One';color:#fff}.scr>*{position:absolute}
.otl{font-family:'Lilita One';font-weight:400;font-style:normal;color:#fff;-webkit-text-stroke:5px var(--dark);paint-order:stroke fill;text-shadow:0 2px 0 var(--dark);letter-spacing:.2px}
.hero{pointer-events:none}.hero svg{display:block}
.bd{position:absolute;right:-6px;top:-6px;min-width:18px;height:18px;border-radius:9px;background:linear-gradient(#ff7a6a,#e0281e);border:2px solid var(--dark);font:400 11px/14px 'Lilita One';font-style:normal;color:#fff;text-align:center;padding:0 3px;box-shadow:0 2px 0 #7a0e08}
/* top bar */
.tb{left:0;right:0;top:44px;height:56px}
.av{position:absolute;left:8px;top:2px;width:48px;height:48px}.avimg svg{display:block;width:100%;height:100%}.avimg{width:48px;height:48px;border:3px solid var(--dark);border-radius:6px;overflow:hidden;box-shadow:0 3px 0 var(--dark);background:#fff}
.hex{position:absolute;left:-4px;bottom:-8px;width:26px;height:28px;clip-path:polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%);background:var(--dark);display:grid;place-items:center}.hex::before{content:'';position:absolute;inset:3px;background:linear-gradient(#ffe45e,#e0a010);clip-path:polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%)}.hex b{position:relative;font-size:12px;-webkit-text-stroke:4px var(--dark);margin-top:1px}
.nmx{position:absolute;left:62px;top:0;width:88px}.nmx>b{font-size:16px;display:block;line-height:20px}.xp{margin-top:4px;height:13px;border:3px solid var(--dark);border-radius:4px;background:#2a2a40;overflow:hidden;transform:skewX(-12deg)}.xp i{display:block;width:62%;height:100%;background:linear-gradient(#ffe45e,#e0a010)}
.pills{position:absolute;left:150px;top:2px;display:flex;gap:9px}
.rp{position:relative;width:68px;height:26px;display:flex;align-items:center;padding-left:24px;margin-top:6px}.rp::before{content:'';position:absolute;inset:0;background:rgba(10,10,40,.6);border:2px solid var(--dark);transform:skewX(-14deg);border-radius:5px}
.rp .ico{position:absolute;left:-6px;top:-4px;width:32px;height:32px;display:block;filter:drop-shadow(0 2px 0 #0008)}.rp b{position:relative;font-size:12px;-webkit-text-stroke:4px var(--dark)}.rp u{position:absolute;right:-5px;top:2px;width:15px;height:22px;background:linear-gradient(#ffe45e,#e0a010);border:2px solid var(--dark);border-radius:4px;text-decoration:none;font:400 15px/18px 'Lilita One';color:var(--dark);text-align:center;transform:skewX(-14deg)}
/* side columns */
.sc{display:flex;flex-direction:column;gap:12px;padding:10px 6px 8px;background:rgba(10,10,40,.38);border:2px solid var(--dark);border-radius:10px}
.sc.l{left:6px;top:118px;width:62px}.sc.r{right:6px;top:118px;width:58px;gap:8px}
.ib{position:relative;display:flex;flex-direction:column;align-items:center;gap:2px}.ib .fr{width:42px;height:38px;border:3px solid var(--dark);border-radius:9px;display:grid;place-items:center;color:#fff;box-shadow:0 3px 0 rgba(0,0,0,.45);background:linear-gradient(#8ab8ff,#3a6ad8);position:relative;overflow:hidden}
.ib .fr::before{content:'';position:absolute;left:3px;right:3px;top:2px;height:11px;border-radius:6px;background:linear-gradient(#ffffffaa,#ffffff11)}.ib .fr svg{position:relative;filter:drop-shadow(0 2px 0 #0007)}
.ib.t2 .fr{background:linear-gradient(#ff9ccc,#e0409a)}.ib.t3 .fr{background:linear-gradient(#ffe45e,#e0a010)}.ib.t4 .fr{background:linear-gradient(#8af09a,#2eb04a)}
.ib>span{font-size:9.5px;white-space:nowrap;-webkit-text-stroke:4px var(--dark)}.sc.r .fr{width:38px;height:32px}
/* tab bar */
.tabbar{left:0;right:0;bottom:0;height:80px;display:grid;grid-template-columns:repeat(5,1fr);background:linear-gradient(#4a5468,#2e3446);border-top:4px solid var(--dark);box-shadow:0 -3px 0 rgba(255,255,255,.12) inset}
.tab{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;border-right:2px solid rgba(0,0,0,.3)}.tab:last-child{border:0}.ti{position:relative;color:#c4cede;filter:drop-shadow(0 3px 0 #0009)}.tab span{font-size:10px;color:#c4cede;white-space:nowrap}.tab:not(.on) span{display:block;-webkit-text-stroke:4px #1a1e2c}
.tab.on{margin:-24px -6px 0;border:0;border-radius:14px 14px 0 0;background:linear-gradient(var(--on1),var(--on2));border:4px solid var(--dark);border-bottom:0;box-shadow:0 -3px 0 rgba(255,255,255,.35) inset;z-index:3}.tab.on .ti{color:#fff;margin-top:-6px}.tab.on span{font-size:14px}
/* CTA */
.cta{width:238px;height:86px;transform:skewX(-9deg);background:var(--dark);border-radius:10px;padding:3px;box-shadow:0 7px 0 var(--lip),0 7px 0 3px var(--dark),0 12px 18px rgba(0,0,0,.4)}
.ctai{position:relative;width:100%;height:100%;border-radius:8px;background:linear-gradient(var(--c1),var(--c2));display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden}
.ctai::before{content:'';position:absolute;left:6px;right:6px;top:3px;height:32%;border-radius:6px;background:linear-gradient(#ffffffcc,#ffffff22)}
.cta .t{position:relative;font-family:'Luckiest Guy';font-size:44px;line-height:1;-webkit-text-stroke:7px var(--dark);letter-spacing:1px}.cta small{position:relative;font-size:12px;-webkit-text-stroke:4px var(--dark);margin-top:3px}
.cta.sm{width:92px;height:64px}.cta.sm .ctai{flex-direction:column;gap:2px;background:linear-gradient(var(--s1),var(--s2))}.cta.sm .t{font-size:16px;-webkit-text-stroke:5px var(--dark)}.cta.sm svg{position:relative;color:#fff;filter:drop-shadow(0 2px 0 #0007)}
/* L1 */
.L1 .title{left:0;right:0;top:112px;text-align:center}.L1 .title b{display:block;font-family:'Luckiest Guy';font-size:34px;line-height:1;transform:skewX(-8deg);-webkit-text-stroke:7px var(--dark);color:#bfe9ff}.L1 .title small{font-size:13px;display:block;margin-top:3px}
.nodes{left:50%;transform:translateX(-50%);top:586px;display:flex;align-items:center;gap:0}.nd{position:relative;width:32px;height:32px;transform:rotate(45deg);border:3px solid var(--dark);border-radius:6px;background:linear-gradient(135deg,#8af09a,#2eb04a);display:grid;place-items:center;font-style:normal}.nd b{transform:rotate(-45deg);font-size:15px;-webkit-text-stroke:4px var(--dark)}
.nd.n3{width:40px;height:40px;background:linear-gradient(135deg,#ffe45e,#e0a010);margin:0 4px}.nd.n4{background:linear-gradient(135deg,#a89ad8,#6a5aa8)}.nodes s{display:block;width:30px;height:8px;background:linear-gradient(#8af09a,#2eb04a);border:2px solid var(--dark);margin:0 -2px;z-index:-1}.nodes s:nth-of-type(3){background:#6a5aa8}.nodes .chev{font:400 44px/1 'Luckiest Guy';color:#fff;-webkit-text-stroke:6px var(--dark);paint-order:stroke fill;width:36px;text-align:center;opacity:.9}
.cta.big.l1{left:66px;top:640px}.cta.rk{left:290px;top:640px;width:84px;height:80px}
/* L2 */
.slot{width:64px;text-align:center;top:410px}.slot.sl{left:8px}.slot.sr{right:8px}.slot i{display:grid;place-items:center;width:52px;height:52px;margin:0 auto;border-radius:50%;border:3px dashed #fff;background:rgba(10,10,40,.45);font:400 34px/1 'Lilita One';font-style:normal;color:#ffe45e;-webkit-text-stroke:4px var(--dark);paint-order:stroke fill}.slot small{display:block;font-size:12px;margin-top:3px}
.chests{left:8px;top:604px;display:flex;gap:6px}.chest{width:70px;text-align:center;padding:6px 0 4px;background:rgba(10,10,40,.5);border:3px solid var(--dark);border-radius:10px;box-shadow:0 3px 0 rgba(0,0,0,.4)}.chest svg{display:block;margin:0 auto}.chest small{font-size:11px;display:block;margin-top:2px;-webkit-text-stroke:4px var(--dark)}
.evc{left:176px;top:592px;width:206px;height:50px;background:rgba(10,10,40,.6);border:3px solid var(--dark);border-radius:10px;display:flex;align-items:center;gap:8px;padding:0 8px;box-shadow:0 3px 0 rgba(0,0,0,.4)}.evc .evi{width:34px;height:34px;border-radius:8px;border:3px solid var(--dark);display:grid;place-items:center;background:linear-gradient(#ff9ccc,#e0409a)}.evc b{display:block;font-size:15px;line-height:17px}.evc small{display:block;font-size:11px;-webkit-text-stroke:4px var(--dark)}.evc .bd{right:-8px;top:-8px}
.cta.big.l2{left:140px;top:656px;width:244px}
/* L3 */
.plates{left:12px;right:12px;top:564px;display:grid;grid-template-columns:1fr 1fr;gap:8px 16px}.sp{position:relative;height:40px;padding:0 10px 0 36px;background:linear-gradient(#1a3a8a,#0e2466);border:3px solid var(--dark);border-radius:6px;display:flex;flex-direction:column;justify-content:center;box-shadow:0 3px 0 rgba(0,0,0,.4)}.sp small{font-size:10px;line-height:11px;-webkit-text-stroke:4px var(--dark)}.sp b{font-size:16px;line-height:17px;-webkit-text-stroke:4px var(--dark)}.spi{position:absolute;left:-8px;top:-4px;width:40px;height:40px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#bcd0f0);border:3px solid var(--dark);display:grid;place-items:center;color:#2a4aa0}.spi svg{width:22px;height:22px}
.cta.big.l3{left:76px;top:660px;width:238px}
/* L3 hero lifts: left column keeps clear of the disc */
/* HUD */
.pause{left:10px;top:46px;width:48px;height:48px}.pause .fr{width:48px;height:48px;border:4px solid var(--dark);border-radius:8px;background:linear-gradient(var(--c1),var(--c2));display:grid;place-items:center;box-shadow:0 4px 0 var(--lip),0 4px 0 3px var(--dark);color:#fff;position:relative;overflow:hidden}.pause .fr::before{content:'';position:absolute;left:3px;right:3px;top:2px;height:14px;border-radius:5px;background:linear-gradient(#ffffffaa,#ffffff11)}.pause svg{position:relative;filter:drop-shadow(0 2px 0 #0007)}
.np{top:48px;width:96px;height:46px;background:rgba(10,10,40,.7);border:3px solid var(--dark);transform:skewX(-12deg);border-radius:6px;display:flex;flex-direction:column;justify-content:center;padding:0 10px;box-shadow:0 3px 0 rgba(0,0,0,.4)}.np b{font-size:17px;line-height:20px}.np small{font-size:10px;line-height:11px;-webkit-text-stroke:4px var(--dark)}.np.you{left:66px;border-bottom:6px solid var(--you,#2fe3d3)}.np.opp{right:8px;border-bottom:6px solid var(--opp,#ff6a55);text-align:right;align-items:flex-end}
.np>*{transform:skewX(12deg)}
.timer{left:162px;top:42px;width:66px;height:54px;border:4px solid var(--dark);border-radius:10px;background:linear-gradient(var(--c1),var(--c2));box-shadow:0 4px 0 var(--lip),0 4px 0 3px var(--dark);display:grid;place-items:center;overflow:hidden}.timer::before{content:'';position:absolute;left:4px;right:4px;top:2px;height:15px;border-radius:6px;background:linear-gradient(#ffffffaa,#ffffff11)}.timer b{position:relative;font:400 24px/1 'Luckiest Guy';-webkit-text-stroke:6px var(--dark)}
.pips{left:0;right:0;top:106px;display:flex;justify-content:center;gap:6px}.pips i{width:16px;height:16px;border-radius:50%;border:3px solid var(--dark);background:#fff4}.pips i.y{background:var(--you,#2fe3d3)}
.gb{width:74px;text-align:center}.gb b{display:block;font-size:15px;line-height:16px}.gb .bar{height:14px;border:3px solid var(--dark);border-radius:4px;background:#2a2a40;overflow:hidden;position:relative;margin-top:2px}.gb .bar i{display:block;height:100%}.gb.you .bar i{background:linear-gradient(#8ffaf0,#14b0a0)}.gb.opp .bar i{background:linear-gradient(#ffa090,#e0402a);margin-left:auto}.gb .bar::after{content:'';position:absolute;left:2px;right:2px;top:1px;height:4px;background:#fff6;border-radius:2px}
.callout{font-family:'Luckiest Guy';-webkit-text-stroke:9px var(--dark);white-space:nowrap}.callout.pow{left:2px;top:196px;font-size:36px;transform:rotate(-9deg);color:#ffe45e;text-shadow:0 4px 0 var(--dark)}.callout.pin{right:10px;top:238px;font-size:28px;transform:rotate(7deg);color:#ff8a78;text-shadow:0 3px 0 var(--dark)}
.swipe{left:0;right:0;bottom:36px;display:flex;justify-content:center;align-items:center;gap:8px;font-size:17px;-webkit-text-stroke:5px var(--dark)}.swipe svg{filter:drop-shadow(0 2px 0 var(--dark))}
`;
export function pageHtml(v, kind) {
  const p = v.pal;
  const vars = `--dark:${p.dark};--c1:${p.c1};--c2:${p.c2};--lip:${p.lip};--s1:${p.s1 ?? '#7ab8ff'};--s2:${p.s2 ?? '#3a6ad8'};--on1:${p.on1};--on2:${p.on2};--you:#2fe3d3;--opp:#ff6a55`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>${fontFaces(FONTS)}\n${CSS}\n:root{${vars}}</style></head><body>${screen(v, kind)}</body></html>`;
}
