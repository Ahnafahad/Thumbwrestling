import { createHash } from 'node:crypto';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  base32Decode,
  base32Encode,
  BACKUP_CODE_RE,
  formatBackupCode,
  hashDeviceSecret,
  newDeviceIdentity,
  parseBackupCode,
  PLAYER_ID_RE,
  sha256Hex,
  timingSafeEqualHex,
} from '../src/identity.ts';

const bytes = (n: number, fill = 7) => new Uint8Array(n).fill(fill);

describe('sha256', () => {
  it('matches node:crypto on known vectors', () => {
    for (const s of ['', 'abc', 'a'.repeat(55), 'a'.repeat(56), 'a'.repeat(64), 'a'.repeat(1000)]) {
      expect(sha256Hex(new TextEncoder().encode(s))).toBe(createHash('sha256').update(s).digest('hex'));
    }
  });
  it('matches node:crypto on random input (property)', () => {
    fc.assert(
      fc.property(fc.uint8Array({ maxLength: 300 }), (b) => {
        expect(sha256Hex(b)).toBe(createHash('sha256').update(b).digest('hex'));
      }),
    );
  });
});

describe('base32 (Crockford)', () => {
  it('round-trips (property)', () => {
    fc.assert(
      fc.property(fc.uint8Array({ maxLength: 40 }).filter((b) => (b.length * 8) % 5 === 0), (b) => {
        expect(base32Decode(base32Encode(b))).toEqual(b);
      }),
    );
  });
  it('reads confusable letters leniently', () => {
    const enc = base32Encode(bytes(10, 0x10));
    const confused = enc.replace(/1/g, 'l').replace(/0/g, 'o').toLowerCase();
    expect(base32Decode(confused)).toEqual(bytes(10, 0x10));
  });
  it('rejects characters outside the alphabet', () => {
    expect(base32Decode('UUUUUUUU')).toBeNull();
  });
});

describe('device identity', () => {
  it('derives a player id, secret and hash from injected randomness only', () => {
    const a = newDeviceIdentity(bytes(10, 1), bytes(32, 2));
    const b = newDeviceIdentity(bytes(10, 1), bytes(32, 2));
    expect(a).toEqual(b); // deterministic given the same bytes
    expect(a.playerId).toMatch(PLAYER_ID_RE);
    expect(a.deviceSecret).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(a.deviceSecretHash).toBe(hashDeviceSecret(a.deviceSecret));
    expect(a.deviceSecretHash).toMatch(/^[0-9a-f]{64}$/);
  });
  it('refuses short randomness', () => {
    expect(() => newDeviceIdentity(bytes(9), bytes(32))).toThrow();
    expect(() => newDeviceIdentity(bytes(10), bytes(16))).toThrow();
  });
  it('timing-safe compare', () => {
    expect(timingSafeEqualHex('ab'.repeat(32), 'ab'.repeat(32))).toBe(true);
    expect(timingSafeEqualHex('ab'.repeat(32), 'ac'.repeat(32))).toBe(false);
    expect(timingSafeEqualHex('ab', 'abab')).toBe(false);
  });
});

describe('backup code', () => {
  const id = newDeviceIdentity(bytes(10, 3), bytes(32, 4));
  it('formats and parses back to the same player and key (property)', () => {
    fc.assert(
      fc.property(fc.uint8Array({ minLength: 10, maxLength: 10 }), fc.uint8Array({ minLength: 10, maxLength: 10 }), (idb, key) => {
        const ident = newDeviceIdentity(idb, bytes(32));
        const code = formatBackupCode(ident.playerId, key);
        expect(code).toMatch(BACKUP_CODE_RE);
        const parsed = parseBackupCode(code);
        expect(parsed).not.toBeNull();
        expect(parsed!.playerId).toBe(ident.playerId);
        // lenient input: lower-case, spaces instead of hyphens
        expect(parseBackupCode(code.toLowerCase().replace(/-/g, ' '))?.playerId).toBe(ident.playerId);
      }),
    );
  });
  it('detects any single-character typo via the checksum', () => {
    const code = formatBackupCode(id.playerId, bytes(10, 9));
    const chars = code.split('');
    let caught = 0;
    let tried = 0;
    for (let i = 4; i < chars.length; i++) {
      if (chars[i] === '-') continue;
      const swapped = [...chars];
      swapped[i] = chars[i] === 'Z' ? 'Y' : 'Z';
      tried++;
      if (parseBackupCode(swapped.join('')) === null) caught++;
    }
    expect(caught).toBe(tried);
  });
  it('rejects garbage', () => {
    for (const s of ['', 'TW1-', 'hello', 'TW2-' + 'A'.repeat(40), 'x'.repeat(10_000)]) expect(parseBackupCode(s)).toBeNull();
  });
});
