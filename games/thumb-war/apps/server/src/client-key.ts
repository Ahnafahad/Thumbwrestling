/**
 * Who a request counts against. An IPv6 customer usually controls a whole /64, so limits apply to the
 * /64, never the single address.
 */
export function addressKey(ip: string): string {
  if (!ip.includes(':')) return ip;
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (mapped) return mapped[1]!;
  const [head = '', tail] = ip.toLowerCase().split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const groups = tail === undefined ? left : [...left, ...new Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right];
  return `${groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '')).join(':')}::/64`;
}

/**
 * A keyed, truncated hash of the address for Durable Objects that need to tell clients apart: they
 * never see or store the address itself, and the hash can't be reversed without ROOM_SECRET.
 */
export async function clientTag(secret: string, ip: string): Promise<string> {
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(`client|${addressKey(ip)}`)));
  return [...sig.slice(0, 8)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
