/**
 * Wire format of the gameplay DataChannel (bible §14). One packet per tick per peer, little-endian:
 *
 *   u8  kind (1 = INPUT)          u8  protocol version       u8  bout index
 *   i32 ack     last contiguous frame of the receiver's inputs the sender holds (-1 = none)
 *   i32 start   frame of inputs[0]
 *   u8  count   0..8 inputs follow (redundancy instead of retransmits)
 *   u8 × count  inputs for frames start .. start+count-1
 *   i32 frame   sender's current frame (time sync)
 *   i8  advantage  sender's local frame advantage estimate (time sync)
 *   u32 sendTime   sender clock, ms        u32 echoTime  last sendTime received from the receiver
 *   u16 echoDelay  ms between receiving echoTime and sending this packet (RTT = now - echo - delay)
 *   i32 csFrame    frame of the attached checksum (-1 = none)   u32 checksum
 *
 * decodePacket never throws: anything malformed returns null (the remote peer is untrusted).
 */

export const PACKET_KIND_INPUT = 1;
export const PROTOCOL_VERSION = 1;
export const MAX_INPUTS_PER_PACKET = 8;
const HEADER_BYTES = 35;
/** Frames beyond this are nonsense for a 30 s bout at 60 Hz and are rejected. */
export const MAX_FRAME = 1 << 20;

export interface InputPacket {
  bout: number;
  ack: number;
  start: number;
  inputs: Uint8Array;
  frame: number;
  advantage: number;
  sendTime: number;
  echoTime: number;
  echoDelay: number;
  csFrame: number;
  checksum: number;
}

export function encodePacket(p: InputPacket): Uint8Array {
  const n = p.inputs.length;
  if (n > MAX_INPUTS_PER_PACKET) throw new RangeError(`too many inputs: ${n}`);
  const buf = new Uint8Array(HEADER_BYTES + n);
  const dv = new DataView(buf.buffer);
  let o = 0;
  dv.setUint8(o, PACKET_KIND_INPUT); o += 1;
  dv.setUint8(o, PROTOCOL_VERSION); o += 1;
  dv.setUint8(o, p.bout & 0xff); o += 1;
  dv.setInt32(o, p.ack, true); o += 4;
  dv.setInt32(o, p.start, true); o += 4;
  dv.setUint8(o, n); o += 1;
  buf.set(p.inputs, o); o += n;
  dv.setInt32(o, p.frame, true); o += 4;
  dv.setInt8(o, Math.max(-128, Math.min(127, Math.round(p.advantage)))); o += 1;
  dv.setUint32(o, p.sendTime >>> 0, true); o += 4;
  dv.setUint32(o, p.echoTime >>> 0, true); o += 4;
  dv.setUint16(o, Math.max(0, Math.min(0xffff, Math.round(p.echoDelay))), true); o += 2;
  dv.setInt32(o, p.csFrame, true); o += 4;
  dv.setUint32(o, p.checksum >>> 0, true); o += 4;
  return buf;
}

export function decodePacket(data: Uint8Array): InputPacket | null {
  if (!(data instanceof Uint8Array) || data.length < HEADER_BYTES) return null;
  const dv = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let o = 0;
  if (dv.getUint8(o++) !== PACKET_KIND_INPUT) return null;
  if (dv.getUint8(o++) !== PROTOCOL_VERSION) return null;
  const bout = dv.getUint8(o++);
  const ack = dv.getInt32(o, true); o += 4;
  const start = dv.getInt32(o, true); o += 4;
  const n = dv.getUint8(o++);
  if (n > MAX_INPUTS_PER_PACKET || data.length !== HEADER_BYTES + n) return null;
  const inputs = data.slice(o, o + n); o += n;
  const frame = dv.getInt32(o, true); o += 4;
  const advantage = dv.getInt8(o); o += 1;
  const sendTime = dv.getUint32(o, true); o += 4;
  const echoTime = dv.getUint32(o, true); o += 4;
  const echoDelay = dv.getUint16(o, true); o += 2;
  const csFrame = dv.getInt32(o, true); o += 4;
  const checksum = dv.getUint32(o, true);
  if (ack < -1 || ack > MAX_FRAME) return null;
  if (start < 0 || start + n > MAX_FRAME) return null;
  if (frame < 0 || frame > MAX_FRAME) return null;
  if (csFrame < -1 || csFrame > MAX_FRAME) return null;
  return { bout, ack, start, inputs, frame, advantage, sendTime, echoTime, echoDelay, csFrame, checksum };
}
