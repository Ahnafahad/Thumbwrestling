// Menu screens (bible §9) as a stack: push for sub-screens and overlays, pop for Back (Escape).
// Only the top screen is visible and focusable; every screen focuses its first control on show.

import type { Format } from '../sim/match';
import { ONLINE } from '../config/features';
import { BOT_INFO, BOT_KINDS, type BotKind } from '../sim/bot';
import type { Settings } from './settings';
import { qualityPreference, setQualityPreference, type QualityPreference } from '../platform';

export type ScreenId = 'load' | 'home' | 'vsai' | 'friend' | 'quick' | 'settings' | 'pause' | 'result';

export type Actions = {
  playAI(format: Format, opponent: BotKind): void;
  settingsChanged(s: Settings): void;
  resume(): void;
  quitToHome(): void;
  rematch(): void;
  uiSound(): void;
};

const h = <K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}, html = ''): HTMLElementTagNameMap[K] => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (html) el.innerHTML = html;
  return el;
};

function seg<T extends string | number>(label: string, options: [T, string][], value: T, onPick: (v: T) => void, id: string): HTMLElement {
  const wrap = h('div', { class: 'seg', role: 'group', 'aria-label': label, id });
  for (const [v, text] of options) {
    const b = h('button', { type: 'button', 'aria-pressed': String(v === value), 'data-value': String(v) }, text);
    b.addEventListener('click', () => {
      wrap.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      onPick(v);
    });
    wrap.append(b);
  }
  return wrap;
}

export class Screens {
  private stack: ScreenId[] = [];
  private els = new Map<ScreenId, HTMLElement>();
  private quickTimer = 0;
  formatChoice: Format;

  constructor(private root: HTMLElement, private settings: Settings, private act: Actions) {
    this.formatChoice = settings.format;
    this.build();
    addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.stack.length > 1 && this.top !== 'result' && this.top !== 'load') {
        e.preventDefault();
        if (this.top === 'pause') this.act.resume();
        else this.pop();
      }
    });
  }

  get top(): ScreenId | null {
    return this.stack[this.stack.length - 1] ?? null;
  }
  get visible(): boolean {
    return this.stack.length > 0;
  }

  /** Replace the whole stack with one screen. */
  show(id: ScreenId): void {
    this.stack = [id];
    this.render();
  }
  push(id: ScreenId): void {
    this.stack.push(id);
    this.render();
  }
  pop(): void {
    this.stack.pop();
    this.render();
  }
  hideAll(): void {
    this.stack = [];
    this.render();
  }

  setLoad(frac: number): void {
    const bar = this.els.get('load')!.querySelector<HTMLElement>('.load-bar > i')!;
    bar.style.width = `${Math.round(frac * 100)}%`;
  }

  setResult(title: 'win' | 'lose' | 'draw', detail: string): void {
    const el = this.els.get('result')!;
    const t = el.querySelector<HTMLElement>('.result-title')!;
    t.className = `result-title ${title}`;
    t.textContent = title === 'win' ? 'You win!' : title === 'lose' ? 'Defeat' : 'Draw';
    el.querySelector<HTMLElement>('.result-detail')!.textContent = detail;
  }

  private render(): void {
    for (const [id, el] of this.els) el.hidden = id !== this.top;
    if (this.top !== 'quick') clearInterval(this.quickTimer);
    const el = this.top && this.els.get(this.top);
    if (el) {
      if (this.top === 'vsai') this.syncFormat(el);
      requestAnimationFrame(() => el.querySelector<HTMLElement>('[data-autofocus], button, input')?.focus({ preventScroll: true }));
    }
  }

  private syncFormat(el: HTMLElement) {
    el.querySelectorAll<HTMLButtonElement>('.seg[id$=format] button').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.value) === this.formatChoice)));
  }

  private screen(id: ScreenId, cls = ''): HTMLElement {
    const el = h('section', { class: `screen ${cls}`, id: `screen-${id}`, 'data-screen': id });
    el.hidden = true;
    this.root.append(el);
    this.els.set(id, el);
    return el;
  }

  private button(text: string, cls: string, onClick: () => void, attrs: Record<string, string> = {}): HTMLButtonElement {
    const b = h('button', { type: 'button', class: `pill ${cls}`, ...attrs }, text);
    b.addEventListener('click', () => {
      this.act.uiSound();
      onClick();
    });
    return b;
  }

  private back(): HTMLButtonElement {
    const b = h('button', { type: 'button', class: 'icon-btn corner-tl', 'aria-label': 'Back', 'data-action': 'back' }, '‹');
    b.addEventListener('click', () => {
      this.act.uiSound();
      this.pop();
    });
    return b;
  }

  private build(): void {
    const s = this.settings;
    // ---- Load ----
    const load = this.screen('load');
    load.append(h('div', { class: 'plate' }, '<h1>THUMB WAR</h1>'), h('div', { class: 'load-bar', role: 'progressbar', 'aria-label': 'Loading' }, '<i></i>'), h('div', { class: 'tag' }, 'Lacing up the gloves…'));

    // ---- Home ----
    const home = this.screen('home');
    const homeStack = h('div', { class: 'stack' });
    homeStack.append(
      this.button('Fight the AI', 'primary', () => this.push('vsai'), { 'data-action': 'vsai', 'data-autofocus': '' }),
      ...(ONLINE ? [
        this.button('Challenge a Friend', '', () => this.push('friend'), { 'data-action': 'friend' }),
        this.button('Quick Match', '', () => this.push('quick'), { 'data-action': 'quick' }),
      ] : []),
      this.button('Settings', 'ghost', () => this.push('settings'), { 'data-action': 'settings' }),
    );
    home.append(h('div', { class: 'plate' }, '<h1>THUMB WAR</h1>'), h('div', { class: 'tag' }, 'One, two, three, four. Swipe to fight.'), homeStack);

    // ---- vs AI ----
    const vsai = this.screen('vsai');
    const aiCard = h('div', { class: 'card' });
    const oppCard = h('div', { class: 'opp-card', id: 'opp-card' });
    const showOpp = () => {
      const o = BOT_INFO[s.opponent];
      oppCard.innerHTML = `<div class="avatar">${o.initial}</div><div><div style="font-weight:900;font-size:18px">${o.name}</div><div class="note">${o.blurb}</div></div>`;
    };
    showOpp();
    aiCard.append(
      h('h2', {}, 'Opponent'),
      oppCard,
      seg<BotKind>('Opponent', BOT_KINDS.map((k) => [k, BOT_INFO[k].name.replace(/^The /, '')]), s.opponent, (v) => { s.opponent = v; showOpp(); this.act.settingsChanged(s); }, 'vsai-opponent'),
      h('h2', {}, 'Format'),
      seg<Format>('Match format', [[1, 'Single bout'], [3, 'Best of 3']], this.formatChoice, (v) => (this.formatChoice = v), 'vsai-format'),
    );
    vsai.append(this.back(), h('div', { class: 'plate small' }, '<h1>VS AI</h1>'), aiCard, h('div', { class: 'stack' }));
    vsai.querySelector('.stack')!.append(this.button('Fight!', 'primary', () => this.act.playAI(this.formatChoice, s.opponent), { 'data-action': 'start-ai', 'data-autofocus': '' }));

    // Online screens exist only in builds with the online flag (config/features.ts).
    if (ONLINE) {
      // ---- Challenge a Friend ----
      const friend = this.screen('friend');
      let friendFmt: Format = s.format;
      const fCard = h('div', { class: 'card' });
      const linkBox = h('div', { class: 'link-box', id: 'friend-link' });
      linkBox.hidden = true;
      const makeLink = () => {
        const room = Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
        linkBox.textContent = `${location.origin}${location.pathname.replace(/[^/]*$/, '')}f/${room}?fmt=${friendFmt}`;
        linkBox.hidden = false;
      };
      fCard.append(
        h('h2', {}, 'Format (you pick, they see it before accepting)'),
        seg<Format>('Challenge format', [[1, 'Single bout'], [3, 'Best of 3']], friendFmt, (v) => { friendFmt = v; if (!linkBox.hidden) makeLink(); }, 'friend-format'),
        this.button('Create challenge link', 'teal', makeLink, { 'data-action': 'make-link', 'data-autofocus': '' }),
        linkBox,
        h('p', { class: 'note' }, 'Online play opens with the netcode update. Links made now show the format; they connect once rooms are live.'),
      );
      friend.append(this.back(), h('div', { class: 'plate small' }, '<h1>FRIEND</h1>'), fCard);

      // ---- Quick Match ----
      const quick = this.screen('quick');
      const qCard = h('div', { class: 'card' });
      const status = h('div', { class: 'opp-card', id: 'quick-status' }, '<div class="spinner" aria-hidden="true"></div><div><div style="font-weight:900;font-size:18px">Matchmaking</div><div class="note" id="quick-note">Pick a format and search.</div></div>');
      const botOffer = this.button('Fight a bot while you wait', 'teal', () => this.act.playAI(s.quickMatchPref === 'bo3' ? 3 : 1, s.opponent), { 'data-action': 'quick-bot' });
      botOffer.hidden = true;
      const search = this.button('Search', 'primary', () => {
        let secs = 0;
        const note = qCard.querySelector('#quick-note')!;
        clearInterval(this.quickTimer);
        note.textContent = 'Searching… 0 s. (Online matchmaking is not live yet.)';
        this.quickTimer = window.setInterval(() => {
          secs++;
          note.textContent = `Searching… ${secs} s. (Online matchmaking is not live yet.)`;
          if (secs >= 20) botOffer.hidden = false; // C18
        }, 1000);
        botOffer.hidden = true;
      }, { 'data-action': 'quick-search', 'data-autofocus': '' });
      qCard.append(
        h('h2', {}, 'Format preference'),
        seg('Quick match format', [['bo1', 'Bo1'], ['bo3', 'Bo3'], ['any', 'Any']], s.quickMatchPref, (v) => { s.quickMatchPref = v; this.act.settingsChanged(s); }, 'quick-pref'),
        status,
        search,
        botOffer,
        this.button('Practice vs AI instead', 'ghost', () => this.push('vsai'), { 'data-action': 'quick-practice' }),
      );
      quick.append(this.back(), h('div', { class: 'plate small' }, '<h1>QUICK MATCH</h1>'), qCard);
    }

    // ---- Settings ----
    const st = this.screen('settings', 'top');
    const card = h('div', { class: 'card' });
    const changed = () => this.act.settingsChanged(s);
    const qNote = h('p', { class: 'note', id: 'quality-note' }, 'Applies when the game restarts. ');
    qNote.append(this.button('Restart now', 'ghost', () => location.reload(), { 'data-action': 'quality-restart' }));
    qNote.hidden = true;
    const toggle = (key: 'muted' | 'leftHand' | 'reducedMotion' | 'haptics' | 'coachingBar' | 'inputTrail', label: string, hint: string) => {
      const row = h('div', { class: 'setting' }, `<span>${label}<span class="hint">${hint}</span></span>`);
      const t = h('button', { type: 'button', class: 'toggle', role: 'switch', 'aria-checked': String(s[key]), 'aria-label': label, id: `set-${key}` });
      t.addEventListener('click', () => { s[key] = !s[key]; t.setAttribute('aria-checked', String(s[key])); this.act.uiSound(); changed(); });
      row.append(t);
      return row;
    };
    const slider = (key: 'volSfx' | 'volMusic' | 'volAnnouncer', label: string) => {
      const row = h('label', { class: 'setting' }, `<span>${label}</span>`);
      const r = h('input', { type: 'range', min: '0', max: '100', step: '5', value: String(Math.round(s[key] * 100)), id: `set-${key}`, 'aria-label': label });
      r.addEventListener('input', () => { s[key] = Number(r.value) / 100; changed(); });
      row.append(r);
      return row;
    };
    card.append(
      h('h2', {}, 'Camera'),
      seg('Camera', [['side', 'Side Profile'], ['knuckle', 'Over-the-Knuckle']], s.camera, (v) => { s.camera = v; changed(); }, 'set-camera'),
      h('p', { class: 'note' }, 'Side Profile: swipe right toward your opponent. Over-the-Knuckle: swipe up. Your choice is never shared online.'),
      h('h2', {}, 'Default match format'),
      seg<Format>('Default format', [[1, 'Single bout'], [3, 'Best of 3']], s.format, (v) => { s.format = v; this.formatChoice = v; changed(); }, 'set-format'),
      h('h2', {}, 'Graphics quality'),
      seg<QualityPreference>('Graphics quality', [['auto', 'Auto'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], qualityPreference(), (v) => {
        setQualityPreference(v);
        qNote.hidden = false;
        this.act.uiSound();
      }, 'set-quality'),
      qNote,
      h('h2', {}, 'Sound'),
      toggle('muted', 'Mute all sound', 'Your volume levels are kept'),
      slider('volSfx', 'Sound effects'),
      slider('volMusic', 'Music & crowd'),
      slider('volAnnouncer', 'Announcer'),
      h('h2', {}, 'Play'),
      toggle('leftHand', 'Left-hand mode', 'Mirrors the view so your hand is on the right'),
      toggle('reducedMotion', 'Reduced motion', 'No shake or bursts, calmer camera'),
      toggle('haptics', 'Haptics', 'Where the device supports it'),
      toggle('coachingBar', 'Coaching tips', 'Short hints while you learn'),
      toggle('inputTrail', 'Show input trail', 'Displays your last swipe'),
      h('p', { class: 'note' }, 'The hands are stand-ins until the final art arrives.'),
    );
    st.append(this.back(), h('div', { class: 'plate small' }, '<h1>SETTINGS</h1>'), card);

    // ---- Pause ----
    const pause = this.screen('pause');
    const ps = h('div', { class: 'stack' });
    ps.append(
      this.button('Resume', 'primary', () => this.act.resume(), { 'data-action': 'resume', 'data-autofocus': '' }),
      this.button('Settings', '', () => this.push('settings'), { 'data-action': 'pause-settings' }),
      this.button('Quit to home', 'ghost', () => this.act.quitToHome(), { 'data-action': 'quit' }),
    );
    pause.append(h('div', { class: 'plate small' }, '<h1>PAUSED</h1>'), ps);

    // ---- Result ----
    const res = this.screen('result');
    const rs = h('div', { class: 'stack' });
    rs.append(
      this.button('Rematch', 'primary', () => this.act.rematch(), { 'data-action': 'rematch', 'data-autofocus': '' }),
      this.button('Home', 'ghost', () => this.act.quitToHome(), { 'data-action': 'home' }),
    );
    res.append(h('div', { class: 'result-title' }), h('div', { class: 'tag result-detail' }), rs);
  }
}
