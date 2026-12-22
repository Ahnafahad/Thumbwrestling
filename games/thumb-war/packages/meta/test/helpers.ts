import { DEFAULT_CONFIG, type MetaConfig } from '../src/config.ts';
import { newDeviceIdentity } from '../src/identity.ts';
import { createProfile, type Profile } from '../src/profile.ts';
import type { Ctx, OpResult } from '../src/api.ts';

export const T0 = Date.UTC(2027, 0, 4, 12, 0, 0); // a Monday, noon UTC
export const DAY = 86_400_000;
export const ident = newDeviceIdentity(new Uint8Array(10).fill(1), new Uint8Array(32).fill(2));

export const ctxAt = (now: number, config: MetaConfig = DEFAULT_CONFIG): Ctx => ({ now, config });

export function freshProfile(config: MetaConfig = DEFAULT_CONFIG, now = T0): Profile {
  return createProfile({ playerId: ident.playerId, deviceSecretHash: ident.deviceSecretHash, now }, config);
}

let n = 0;
export const mid = () => `match-${String(++n).padStart(6, '0')}`;

export function result(over: Record<string, unknown> = {}) {
  return { matchId: mid(), playerId: ident.playerId, mode: 'quick', format: 1, outcome: 'win', endedAt: T0, ...over };
}

export function unwrap<R>(r: OpResult<R>) {
  if (!r.ok) throw new Error(`expected ok, got ${r.error.code}: ${r.error.message}`);
  return r;
}

export function errCode<R>(r: OpResult<R>) {
  if (r.ok) throw new Error('expected an error');
  return r.error.code;
}

/** Profile with a given trophy count (via the public API, so invariants hold). */
export function withTrophies(trophies: number, config: MetaConfig = DEFAULT_CONFIG): Profile {
  let p = freshProfile(config);
  while (p.trophies < trophies) {
    p = unwrap(applyWin(p, config)).profile;
  }
  return { ...p, trophies, trophiesBest: Math.max(p.trophiesBest, trophies) };
}

import { applyVerifiedResult } from '../src/api.ts';
const applyWin = (p: Profile, config: MetaConfig) => applyVerifiedResult(p, result({ format: 3 }), ctxAt(T0, config));
