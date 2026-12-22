import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { CONFIG, replayToJson } from '../../../packages/sim/src/index.ts';
import { playBout } from '../../../packages/bots/src/index.ts';
import type { GoldenFile } from '../../../tests/golden/verify.ts';
import { parseProposal } from '../src/proposal.ts';
import { divergence, loadReplays, makeLabReplay, trace, type LoadedReplay } from '../src/replay.ts';

const goldenText = fs.readFileSync(new URL('../../../tests/golden/replays.json', import.meta.url), 'utf8');
const golden = JSON.parse(goldenText) as GoldenFile;
const proposal = parseProposal(fs.readFileSync(new URL('../proposals/example-g1-geometry.json', import.meta.url), 'utf8')).proposal!;
const bout = playBout(['hustler', 'lightning'], ['classic', 'quickSlip'], 11).replay;
const one = (text: string): LoadedReplay => { const r = loadReplays(text, 'x.json'); if (!r.replays.length) throw new Error(r.errors.join()); return r.replays[0]!; };
const plain = one(JSON.stringify(replayToJson(bout)));

describe('loading', () => {
  it('reads a plain replay, a golden file and a lab replay', () => {
    expect(plain.replay.inputs[0]).toEqual(bout.inputs[0]);
    expect(loadReplays(goldenText, 'replays.json').replays.map((r) => r.name)).toEqual(golden.cases.map((c) => c.name));
    const lab = one(JSON.stringify(makeLabReplay('with example', bout, proposal)));
    expect(lab.proposal!.changes).toEqual(proposal.changes);
    expect(lab.recorded!.length).toBeGreaterThan(1);
  });
  it.each([
    ['not json', '{', /not valid JSON/],
    ['something else', '{"a":1}', /not a replay/],
    ['bad style', JSON.stringify({ ...replayToJson(bout), styles: ['classic', 'constructor'] }), /style/],
    ['other rules version', JSON.stringify({ ...replayToJson(bout), simVersion: 99 }), /simVersion 99/],
    ['bad base64', JSON.stringify({ ...replayToJson(bout), inputs: ['%%%', ''] }), /base64/],
    ['too long', JSON.stringify({ ...replayToJson(bout), inputs: ['A'.repeat(4000), ''] }), /longer than/],
    ['invalid Grit', JSON.stringify({ ...replayToJson(bout), grit: [1.5, 0] }), /grit/],
  ])('explains %s', (_n, text, re) => {
    const r = loadReplays(text, 'x.json');
    expect(r.replays).toEqual([]);
    expect(r.errors.join()).toMatch(re);
  });
});

describe('trace', () => {
  it('reaches the same end as the sim for every golden replay, and agrees with the recorded checksums', () => {
    loadReplays(goldenText, 'g').replays.forEach((r, i) => {
      const t = trace(r);
      expect(t.frames.length).toBe(golden.cases[i]!.expect.frames + 1);
      expect(t.frames.at(-1)!.checksum).toBe(golden.cases[i]!.expect.final);
      expect(t.recordedMismatch).toBeNull();
    });
  });
  it('uses the embedded proposal and then restores the shipped numbers', () => {
    const t = trace(one(JSON.stringify(makeLabReplay('x', bout, proposal))));
    expect(t.frames[0]!.bout.p[0].baseY).toBe(-480);
    expect(t.config.world.baseY).toBe(480);
    expect(CONFIG.world.baseY).toBe(600);
  });
  it('every event sits on its own frame', () => {
    for (const [f, fr] of trace(plain).frames.entries()) for (const e of fr.events) expect(e.f).toBe(f);
  });
  it('finds where a recording stops matching this build', () => {
    const lab = makeLabReplay('x', bout, null);
    lab.checksums![2]! ^= 1;
    expect(trace(one(JSON.stringify(lab))).recordedMismatch).toEqual({ from: 61, to: 90 });
  });
});

describe('divergence', () => {
  const changed = (seat: 0 | 1, frame: number, byte: number): LoadedReplay => {
    const inputs: [Uint8Array, Uint8Array] = [bout.inputs[0].slice(), bout.inputs[1].slice()];
    inputs[seat][frame - 1] = byte;
    return { ...plain, name: 'changed', replay: { ...bout, inputs } };
  };
  it('is null for the same bout', () => { expect(divergence(trace(plain), trace(plain))).toBeNull(); });
  it('names the exact frame, the fields and the cause when one input differs', () => {
    const frames = trace(plain).frames;
    const f = frames.findIndex((x, i) => i > 30 && x.inputs[1] === 0 && frames[i - 1]!.bout.p[1].state === 0 && x.bout.p[1].state === 0);
    const d = divergence(trace(plain), trace(changed(1, f, 0x19)))!;
    expect(d.inputFrame).toBe(f);
    expect(d.stateFrame).toBe(f);
    expect(d.fields.length).toBeGreaterThan(0);
    expect(d.fields.every((x) => x.a !== x.b)).toBe(true);
    expect(d.cause).toBe(`P2 gave a different input on frame ${f}.`);
  });
  it('an input that changes nothing is reported as an input difference only', () => {
    const quiet = bout.inputs[0].findIndex((b, i) => i > 5 && b === 0 && trace(plain).frames[i]!.bout.p[0].state === 0);
    const d = divergence(trace(plain), trace(changed(0, quiet + 1, 0x80)))!; // a tap with no ring lit does nothing
    expect(d.inputFrame).toBe(quiet + 1);
    expect(d.stateFrame).toBeNull();
  });
  it('same inputs, different numbers: blames the numbers from frame 0', () => {
    const d = divergence(trace(plain), trace({ ...plain, proposal }))!;
    expect(d.inputFrame).toBeNull();
    expect(d.stateFrame).toBe(0);
    expect(d.cause).toMatch(/numbers/);
  });
});
