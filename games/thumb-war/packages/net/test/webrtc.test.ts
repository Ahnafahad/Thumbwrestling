import { describe, expect, it } from 'vitest';
import { dataChannelTransport, GAMEPLAY_CHANNEL } from '../src/webrtc.ts';

class FakeChannel extends EventTarget {
  readyState: RTCDataChannelState = 'connecting';
  binaryType = 'blob';
  bufferedAmount = 0;
  sent: Uint8Array[] = [];
  send(d: Uint8Array) { this.sent.push(d); }
  close() { this.readyState = 'closed'; this.dispatchEvent(new Event('close')); }
  open() { this.readyState = 'open'; this.dispatchEvent(new Event('open')); }
  deliver(data: unknown) { this.dispatchEvent(new MessageEvent('message', { data })); }
}

describe('WebRTC DataChannel transport', () => {
  it('is configured unordered and unreliable (bible §14)', () => {
    expect(GAMEPLAY_CHANNEL).toMatchObject({ ordered: false, maxRetransmits: 0 });
  });

  it('only sends while open, drops on backpressure, accepts only small binary messages', () => {
    const ch = new FakeChannel();
    const t = dataChannelTransport(ch as unknown as RTCDataChannel);
    expect(ch.binaryType).toBe('arraybuffer');
    t.send(Uint8Array.of(1));
    expect(ch.sent.length).toBe(0);
    ch.open();
    t.send(Uint8Array.of(2));
    ch.bufferedAmount = 1 << 20;
    t.send(Uint8Array.of(3));
    expect(ch.sent.map((x) => x[0])).toEqual([2]);
    ch.deliver(new Uint8Array([5, 6]).buffer);
    ch.deliver('text is ignored');
    ch.deliver(new ArrayBuffer(4096)); // oversize
    expect(t.receive().map((x) => [...x])).toEqual([[5, 6]]);
    t.close();
    expect(t.open).toBe(false);
  });
});
