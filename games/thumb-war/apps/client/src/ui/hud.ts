// In-match HUD (ART_DIRECTION §9, bible §6.3): Grip bars (team colour + label + number + stripes
// when low, never colour alone), gold clock plate with phase, bout pips, callout banner, the
// kick-out timing arc, and the pause button. Updates the DOM only when a value changes.

import { describe } from '@thumb-war/input';
import type { BoutPhase, SimView } from '../sim/api';
import type { MatchState } from '../sim/match';

const PHASE_LABEL: Record<BoutPhase, string> = { opening: 'Opening Clash', sweaty: 'Sweaty Palms', sudden: 'Sudden Grip', over: 'Bell' };

export class Hud {
  readonly el: HTMLElement;
  private grip: HTMLElement[] = [];
  private gripNum: HTMLElement[] = [];
  private pips: HTMLElement[] = [];
  private clock: HTMLElement;
  private phase: HTMLElement;
  private banner: HTMLElement;
  private kick: HTMLElement;
  private zone: HTMLElement;
  private needle: HTMLElement;
  private trail: HTMLElement;
  private chant: HTMLElement;
  private last = new Map<string, string | number | boolean>();
  private bannerTimer = 0;
  private cap: HTMLElement;
  private kickLbl: HTMLElement;
  private capKey: string | null = null;
  private capTimers: number[] = [];

  constructor(root: HTMLElement, onPause: () => void) {
    this.el = document.createElement('div');
    this.el.id = 'hud';
    this.el.hidden = true;
    this.el.innerHTML = `
      <div class="hud-top">
        <div class="gripbox" data-side="0"><div class="who"><span>YOU</span><b></b></div><div class="grip you" role="meter" aria-label="Your Grip" aria-valuemin="0" aria-valuemax="100"><i></i></div><div class="pips"></div></div>
        <div><div class="clock" id="clock">30</div><div class="phase-label" id="phase-label"></div></div>
        <div class="gripbox right" data-side="1"><div class="who"><b></b><span id="opp-name">CPU</span></div><div class="grip opp" role="meter" aria-label="Opponent Grip" aria-valuemin="0" aria-valuemax="100"><i></i></div><div class="pips"></div></div>
      </div>
      <div class="banner" id="banner" aria-live="assertive"></div>
      <div class="chant" id="chant" hidden></div>
      <div class="caption" id="caption" aria-live="polite" hidden></div>
      <div class="kickout" id="kickout" hidden><div class="lbl" id="kick-lbl">FLICK UP TO KICK OUT!</div><div class="arc"><div class="zone"></div><div class="needle"></div></div></div>
      <div class="trail" id="trail"></div>
      <button type="button" class="icon-btn" id="pause-btn" aria-label="Pause">II</button>`;
    root.append(this.el);
    const boxes = this.el.querySelectorAll<HTMLElement>('.gripbox');
    boxes.forEach((b) => {
      this.grip.push(b.querySelector('.grip')!);
      this.gripNum.push(b.querySelector('.who b')!);
      this.pips.push(b.querySelector('.pips')!);
    });
    this.clock = this.el.querySelector('#clock')!;
    this.phase = this.el.querySelector('#phase-label')!;
    this.banner = this.el.querySelector('#banner')!;
    this.kick = this.el.querySelector('#kickout')!;
    this.zone = this.kick.querySelector('.zone')!;
    this.needle = this.kick.querySelector('.needle')!;
    this.trail = this.el.querySelector('#trail')!;
    this.chant = this.el.querySelector('#chant')!;
    this.cap = this.el.querySelector('#caption')!;
    this.kickLbl = this.el.querySelector('#kick-lbl')!;
    this.el.querySelector('#pause-btn')!.addEventListener('click', onPause);
  }

  private set(key: string, v: string | number | boolean, apply: () => void) {
    if (this.last.get(key) === v) return;
    this.last.set(key, v);
    apply();
  }

  show(on: boolean) {
    this.el.hidden = !on;
  }

  /** Left-hand mode puts you on the right of the screen in Side Profile; the HUD follows. */
  setMirrored(m: boolean) {
    this.set('mirror', m, () => {
      const top = this.el.querySelector<HTMLElement>('.hud-top')!;
      top.style.direction = m ? 'rtl' : 'ltr';
      top.querySelectorAll<HTMLElement>(':scope > *').forEach((c) => (c.style.direction = 'ltr'));
      this.grip.forEach((g, i) => (g.parentElement!.classList.toggle('right', m ? i === 0 : i === 1)));
    });
  }

  setReducedMotion(r: boolean) {
    this.el.classList.toggle('reduced', r);
  }

  /** Opponent label on the right Grip box (bot name in vs-AI). */
  setOpponentName(name: string) {
    const el = this.el.querySelector<HTMLElement>('#opp-name');
    if (el) el.textContent = name;
  }

  update(v: SimView, match: MatchState) {
    for (const p of [0, 1] as const) {
      const t = v.thumbs[p];
      const g = Math.max(0, Math.min(100, t.grip));
      this.set(`g${p}`, g, () => {
        (this.grip[p].firstElementChild as HTMLElement).style.transform = `scaleX(${g / 100})`;
        this.grip[p].setAttribute('aria-valuenow', String(g));
        this.gripNum[p].textContent = String(g);
        this.grip[p].classList.toggle('low', g <= 25);
      });
      this.set(`s${p}`, t.state === 'slipped', () => this.grip[p].classList.toggle('slipped', t.state === 'slipped'));
      const need = match.format === 1 ? 1 : 2;
      this.set(`pips${p}`, `${need}:${match.wins[p]}`, () => {
        this.pips[p].innerHTML = Array.from({ length: need }, (_, i) => `<i class="${i < match.wins[p] ? `won ${p ? 'opp' : 'you'}` : ''}"></i>`).join('');
      });
    }
    const secs = Math.ceil(v.clock / 60);
    this.set('clock', secs, () => (this.clock.textContent = String(secs)));
    this.set('phase', v.phase, () => {
      this.clock.className = `clock ${v.phase}`;
      this.phase.textContent = PHASE_LABEL[v.phase];
    });
    // kick-out arc: only for YOU while pinned, and only while the bout is still live
    const pinnedMe = !!v.pin && v.pin.pinner === 1 && v.result === -1;
    this.set('kick', pinnedMe, () => (this.kick.hidden = !pinnedMe));
    if (pinnedMe && v.pin) {
      this.zone.style.left = `${v.pin.sweet[0] * 100}%`;
      this.zone.style.width = `${(v.pin.sweet[1] - v.pin.sweet[0]) * 100}%`;
      this.needle.style.left = `${v.pin.arc * 100}%`;
    }
  }

  callout(text: string, ms = 900) {
    clearTimeout(this.bannerTimer);
    this.banner.textContent = text;
    this.banner.classList.remove('show');
    void this.banner.offsetWidth; // restart the pop animation
    this.banner.classList.add('show');
    this.bannerTimer = window.setTimeout(() => this.banner.classList.remove('show'), ms);
  }

  /** Keyboard players kick out with Space (§5.1); touch players flick up. */
  setKickPrompt(keyboard: boolean) {
    this.set('kickLbl', keyboard, () => (this.kickLbl.textContent = keyboard ? 'PRESS SPACE TO KICK OUT!' : 'FLICK UP TO KICK OUT!'));
  }

  /** Announcer captions from the audio engine (§15.3). Shown after `delaySec`, withdrawn if the sound is. */
  caption(key: string, text: string, delaySec = 0, ms = 1400) {
    this.capTimers.push(window.setTimeout(() => {
      this.capKey = key;
      this.cap.textContent = text;
      this.cap.hidden = false;
      this.capTimers.push(window.setTimeout(() => { if (this.capKey === key) this.clearCaption(); }, ms));
    }, delaySec * 1000));
  }

  retractCaption(key: string) {
    if (this.capKey === key) this.clearCaption();
  }

  clearCaption() {
    this.capKey = null;
    this.cap.hidden = true;
    this.cap.textContent = '';
  }

  /** New bout / leaving the fight: drop pending captions and the kick-out prompt. */
  resetBout() {
    for (const t of this.capTimers.splice(0)) clearTimeout(t);
    this.clearCaption();
    this.kick.hidden = true;
    this.last.delete('kick');
  }

  setChant(text: string | null) {
    this.chant.hidden = !text;
    if (text) this.chant.textContent = text;
  }

  showTrail(byte: number, on: boolean) {
    this.trail.textContent = on && byte ? describe(byte).toUpperCase() : '';
  }
}
