// Plain-language names for sim codes.
import { BellRule, CONFIG, Dir, EndReason, MOVE_IDS, S, STATE_NAMES, STYLES, STYLE_IDS, decodeInput, g, isVulnerable, type Bout, type SimEvent, type Thumb } from '../../../packages/sim/src/index.ts';

export type Look = 'neutral' | 'startup' | 'active' | 'recovery' | 'open' | 'pinned' | 'pinning';
export function look(t: Thumb): Look {
  if (isVulnerable(t)) return 'open';
  if (t.state === S.neutral) return 'neutral';
  if (t.state === S.startup) return 'startup';
  if (t.state === S.active) return 'active';
  if (t.state === S.pinned) return 'pinned';
  if (t.state === S.pinning) return 'pinning';
  return 'recovery';
}

export const moveName = (m: number): string => (m < 0 ? '' : MOVE_IDS[m]!);
export const stateName = (t: Thumb): string => STATE_NAMES[t.state]!;
export const doing = (t: Thumb): string => [moveName(t.move), stateName(t)].filter(Boolean).join(' · ');

export function inputText(byte: number): string {
  if (byte === 0) return 'none';
  const i = decodeInput(byte);
  if (i.tap) return i.dir === Dir.up ? 'flick' : 'tap';
  const dir = ['', 'up', 'down', 'left', 'right'][i.dir];
  return dir ? `${i.full ? 'full' : 'half'} swipe ${dir}, level ${i.level}` : `ignored (byte ${byte})`;
}

export type Kind = 'exchange' | 'pin' | 'grip' | 'other';
export function eventText(e: SimEvent): { text: string; kind: Kind } {
  const m = moveName(e.v);
  switch (e.type) {
    case 'moveStart': return { text: `starts ${m}`, kind: 'other' };
    case 'cancel': return { text: `cancels into ${m}`, kind: 'other' };
    case 'fumble': return { text: 'fumbles: swiped while a swipe was already waiting', kind: 'grip' };
    case 'hitNudge': return { text: 'hits with jab (Nudge)', kind: 'exchange' };
    case 'hitPress': return { text: `hits with ${m} (Press)`, kind: 'exchange' };
    case 'clashEven': return { text: 'trades in an Even Clash', kind: 'exchange' };
    case 'parry': return { text: `parries the ${m}`, kind: 'exchange' };
    case 'whiff': return { text: `misses with ${m}`, kind: 'exchange' };
    case 'slip': return { text: 'slips: 0 Grip', kind: 'grip' };
    case 'stallWarning': return { text: 'gets a stall warning', kind: 'grip' };
    case 'pinRingOn': return { text: 'can be pinned: ring lights', kind: 'pin' };
    case 'pinRingOff': return { text: 'is safe again: ring goes out', kind: 'pin' };
    case 'pinLanded': return { text: 'lands a pin', kind: 'pin' };
    case 'beat': return { text: `is held: beat ${e.v}`, kind: 'pin' };
    case 'kickOut': return { text: 'kicks out', kind: 'pin' };
    case 'kickOutMiss': return { text: 'misses the kick-out flick', kind: 'pin' };
    case 'reversal': return { text: 'reverses the pin', kind: 'pin' };
    case 'gritReady': return { text: 'has Grit ready', kind: 'grip' };
    case 'gritUsed': return { text: 'uses Grit: second chance', kind: 'grip' };
    case 'phaseChange': return { text: e.v === 1 ? 'Sweaty Palms begins' : 'Sudden Grip begins', kind: 'other' };
    case 'bell': return { text: `Bell: decided on ${e.v === BellRule.grip ? 'Grip' : e.v === BellRule.center ? 'time past center' : 'nothing, a draw'}`, kind: 'other' };
    case 'boutEnd': return { text: e.p < 0 ? 'Bout ends in a draw' : `wins ${e.v === EndReason.fall ? 'by a fall' : 'at the bell'}`, kind: 'other' };
  }
}

/** Where a flick on this frame lands on the arc, all in permille (mirrors `flick` in packages/sim/src/step.ts). */
export function arc(b: Bout, j: 0 | 1, cfg: typeof CONFIG, styles: typeof STYLES): { now: number; zone: number; center: number; wide: boolean } {
  const t = b.p[j], P = cfg.pin;
  const wide = t.gritWindow > 0;
  const zone = wide ? cfg.grit.wideZonePermille : P.zoneBasePermille + Math.trunc((P.zoneGripPermille * t.grip) / g(100));
  const reversible = !wide && t.gripAtPin > g(P.reverseMinGrip);
  return { now: Math.trunc(((t.pinT % P.arcPeriod) * 1000) / P.arcPeriod), zone, center: reversible ? (zone * styles[STYLE_IDS[t.style]!].reverseCenterPermille) / 1000 : 0, wide };
}
