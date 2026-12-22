/**
 * Anonymous device identity (bible §13.4): a random player id plus a device secret, and an optional
 * backup code to move to another device. No email, no PII (§15.4).
 *
 * Pure and deterministic: callers inject randomness (crypto.getRandomValues on the server or client).
 * The server stores only SHA-256 hashes of secrets, never the secrets themselves.
 */

// ---------------------------------------------------------------- SHA-256 (FIPS 180-4), pure

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

export function sha256(data: Uint8Array): Uint8Array {
  const bitLen = data.length * 8;
  const padded = new Uint8Array(((data.length + 9 + 63) >> 6) << 6);
  padded.set(data);
  padded[data.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor(bitLen / 0x1_0000_0000));
  view.setUint32(padded.length - 4, bitLen >>> 0);

  const h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const a = w[i - 15]!;
      const b = w[i - 2]!;
      const s0 = rotr(a, 7) ^ rotr(a, 18) ^ (a >>> 3);
      const s1 = rotr(b, 17) ^ rotr(b, 19) ^ (b >>> 10);
      w[i] = (w[i - 16]! + s0 + w[i - 7]! + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = [h[0]!, h[1]!, h[2]!, h[3]!, h[4]!, h[5]!, h[6]!, h[7]!];
    for (let i = 0; i < 64; i++) {
      const t1 = (hh + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i]! + w[i]!) >>> 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      hh = g;
      g = f;
      f = e;
      e = (d + t1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) >>> 0;
    }
    h[0] = (h[0]! + a) >>> 0;
    h[1] = (h[1]! + b) >>> 0;
    h[2] = (h[2]! + c) >>> 0;
    h[3] = (h[3]! + d) >>> 0;
    h[4] = (h[4]! + e) >>> 0;
    h[5] = (h[5]! + f) >>> 0;
    h[6] = (h[6]! + g) >>> 0;
    h[7] = (h[7]! + hh) >>> 0;
  }
  const out = new Uint8Array(32);
  const ov = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) ov.setUint32(i * 4, h[i]!);
  return out;
}

const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
export const sha256Hex = (data: Uint8Array): string => toHex(sha256(data));
const utf8 = (s: string) => new TextEncoder().encode(s);

/** Compares two hex digests without an early exit on the first differing character. */
export function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// ---------------------------------------------------------------- encodings

/** Crockford base32: no I, L, O, U, so codes read aloud or typed by hand survive. */
const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export function base32Encode(data: Uint8Array): string {
  let out = '';
  let buf = 0;
  let bits = 0;
  for (const byte of data) {
    buf = (buf << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[(buf >>> (bits - 5)) & 31];
      bits -= 5;
    }
    buf &= (1 << bits) - 1;
  }
  if (bits > 0) out += B32[(buf << (5 - bits)) & 31];
  return out;
}

function b32Value(ch: string): number {
  const c = ch.toUpperCase().replace(/[IL]/, '1').replace('O', '0');
  return B32.indexOf(c);
}

/** Decodes Crockford base32 (case-insensitive; I/L read as 1, O as 0). Returns null on a bad character. */
export function base32Decode(s: string): Uint8Array | null {
  const out: number[] = [];
  let buf = 0;
  let bits = 0;
  for (const ch of s) {
    const v = b32Value(ch);
    if (v < 0) return null;
    buf = (buf << 5) | v;
    bits += 5;
    if (bits >= 8) {
      out.push((buf >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
    buf &= (1 << bits) - 1;
  }
  return Uint8Array.from(out);
}

function base64url(data: Uint8Array): string {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  let out = '';
  for (let i = 0; i < data.length; i += 3) {
    const n = (data[i]! << 16) | ((data[i + 1] ?? 0) << 8) | (data[i + 2] ?? 0);
    const chars = i + 2 < data.length ? 4 : i + 1 < data.length ? 3 : 2;
    for (let j = 0; j < chars; j++) out += A[(n >>> (18 - 6 * j)) & 63];
  }
  return out;
}

// ---------------------------------------------------------------- device identity

/** `P` + 16 Crockford chars = 80 random bits. */
export const PLAYER_ID_RE = /^P[0-9A-HJKMNP-TV-Z]{16}$/;
export const PLAYER_ID_BYTES = 10;
export const DEVICE_SECRET_BYTES = 32;
export const BACKUP_KEY_BYTES = 10;

export interface DeviceIdentity {
  playerId: string;
  /** Kept by the device only (IndexedDB). Sent to the server to authenticate. */
  deviceSecret: string;
  /** What the server stores. */
  deviceSecretHash: string;
}

export function hashDeviceSecret(secret: string): string {
  return sha256Hex(utf8(`thumbwar/device/v1:${secret}`));
}

export function playerIdFromBytes(idBytes: Uint8Array): string {
  if (idBytes.length !== PLAYER_ID_BYTES) throw new RangeError(`player id needs exactly ${PLAYER_ID_BYTES} random bytes`);
  return `P${base32Encode(idBytes)}`;
}

/** Builds a new identity from caller-supplied randomness (use crypto.getRandomValues). */
export function newDeviceIdentity(idBytes: Uint8Array, secretBytes: Uint8Array): DeviceIdentity {
  if (secretBytes.length < DEVICE_SECRET_BYTES) throw new RangeError(`device secret needs at least ${DEVICE_SECRET_BYTES} random bytes`);
  const deviceSecret = base64url(secretBytes.subarray(0, DEVICE_SECRET_BYTES));
  return { playerId: playerIdFromBytes(idBytes), deviceSecret, deviceSecretHash: hashDeviceSecret(deviceSecret) };
}

// ---------------------------------------------------------------- backup code

/**
 * `TW1-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-CC`
 * 32 payload chars = 80-bit player id (routes the server to the right PlayerDO) + 80-bit one-time
 * recovery key, then a 2-char check value that catches every single-character typo and every
 * adjacent swap before the code ever reaches the server.
 */
export const BACKUP_CODE_RE = /^TW1(-[0-9A-HJKMNP-TV-Z]{4}){8}-[0-9A-HJKMNP-TV-Z]{2}$/;

/** Weighted sum mod a prime > max(weight × digit delta): a single substitution or adjacent swap always changes it. */
function checkValue(values: number[]): number {
  let sum = 0;
  for (let i = 0; i < values.length; i++) sum = (sum + (i + 1) * values[i]!) % 1021;
  return sum;
}

export function hashBackupKey(key: string): string {
  return sha256Hex(utf8(`thumbwar/backup/v1:${key}`));
}

/** Formats the code a player writes down. `keyBytes` = 10 fresh random bytes. */
export function formatBackupCode(playerId: string, keyBytes: Uint8Array): string {
  if (!PLAYER_ID_RE.test(playerId)) throw new RangeError('invalid player id');
  if (keyBytes.length !== BACKUP_KEY_BYTES) throw new RangeError(`backup key needs exactly ${BACKUP_KEY_BYTES} random bytes`);
  const payload = playerId.slice(1) + base32Encode(keyBytes);
  const check = checkValue(Array.from(payload, b32Value));
  const groups = payload.match(/.{4}/g)!;
  return `TW1-${groups.join('-')}-${B32[check >> 5]}${B32[check & 31]}`;
}

export interface ParsedBackupCode {
  playerId: string;
  /** Normalized recovery key; the server compares hashBackupKey(key) with the stored hash. */
  key: string;
}

/** Parses a typed code leniently (case, spaces, I/L/O). Returns null if malformed or the check fails. */
export function parseBackupCode(input: string): ParsedBackupCode | null {
  if (typeof input !== 'string' || input.length > 80) return null;
  const compact = input.toUpperCase().replace(/[\s-]/g, '');
  if (!compact.startsWith('TW1') || compact.length !== 3 + 32 + 2) return null;
  const values = Array.from(compact.slice(3), b32Value);
  if (values.some((v) => v < 0)) return null;
  const payload = values.slice(0, 32);
  const check = values[32]! * 32 + values[33]!;
  if (checkValue(payload) !== check) return null;
  const canon = payload.map((v) => B32[v]).join('');
  return { playerId: `P${canon.slice(0, 16)}`, key: canon.slice(16) };
}
