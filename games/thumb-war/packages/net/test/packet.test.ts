import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { decodePacket, encodePacket, type InputPacket } from '../src/packet.ts';

const sample: InputPacket = {
  bout: 2, ack: 41, start: 40, inputs: Uint8Array.from([0, 0x24, 0, 0x81, 0, 0, 0, 7]),
  frame: 45, advantage: -3, sendTime: 123456, echoTime: 120000, echoDelay: 16, csFrame: 30, checksum: 0xdeadbeef,
};

describe('packet codec', () => {
  it('round-trips', () => {
    const bytes = encodePacket(sample);
    expect(bytes.length).toBe(35 + 8);
    expect(decodePacket(bytes)).toEqual(sample);
  });

  it('refuses more than 8 inputs on encode', () => {
    expect(() => encodePacket({ ...sample, inputs: new Uint8Array(9) })).toThrow();
  });

  it('rejects malformed packets without throwing', () => {
    const good = encodePacket(sample);
    expect(decodePacket(good.slice(0, 20))).toBeNull(); // truncated
    expect(decodePacket(new Uint8Array([...good, 0]))).toBeNull(); // trailing byte
    const badKind = good.slice(); badKind[0] = 9;
    expect(decodePacket(badKind)).toBeNull();
    const badCount = good.slice(); badCount[11] = 200;
    expect(decodePacket(badCount)).toBeNull();
    const negStart = encodePacket({ ...sample, start: 0 }); new DataView(negStart.buffer).setInt32(7, -5, true);
    expect(decodePacket(negStart)).toBeNull();
  });

  it('never throws on arbitrary bytes (property)', () => {
    fc.assert(
      fc.property(fc.uint8Array({ maxLength: 80 }), (bytes) => {
        const p = decodePacket(bytes);
        if (p) expect(p.inputs.length).toBeLessThanOrEqual(8);
      }),
      { numRuns: 5000 },
    );
  });

  it('round-trips arbitrary valid packets (property)', () => {
    fc.assert(
      fc.property(
        fc.record({
          bout: fc.integer({ min: 0, max: 255 }),
          ack: fc.integer({ min: -1, max: 100000 }),
          start: fc.integer({ min: 0, max: 100000 }),
          inputs: fc.uint8Array({ maxLength: 8 }),
          frame: fc.integer({ min: 0, max: 100000 }),
          advantage: fc.integer({ min: -128, max: 127 }),
          sendTime: fc.nat({ max: 0xffffffff }),
          echoTime: fc.nat({ max: 0xffffffff }),
          echoDelay: fc.nat({ max: 0xffff }),
          csFrame: fc.integer({ min: -1, max: 100000 }),
          checksum: fc.nat({ max: 0xffffffff }),
        }),
        (p) => {
          expect(decodePacket(encodePacket(p))).toEqual(p);
        },
      ),
    );
  });
});
