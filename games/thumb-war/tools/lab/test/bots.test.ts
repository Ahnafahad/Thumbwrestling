// The bots must read the numbers in use, or lab comparisons judge a proposal by how badly the bots misplay it.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { CONFIG, GRIP_SCALE, MOVE_IDS, STYLE_IDS, createBout, stepInPlace, type SimEvent } from '../../../packages/sim/src/index.ts';
import { BOT_KINDS, createBot } from '../../../packages/bots/src/index.ts';
import { parseProposal, withProposal, type Proposal } from '../src/proposal.ts';

const make = (config: object): Proposal => parseProposal(JSON.stringify({ format: 'thumb-war/proposal@1', id: 'x', title: 'x', status: 'DRAFT', config })).proposal!;
const offset = parseProposal(fs.readFileSync(new URL('../proposals/example-g1-geometry.json', import.meta.url), 'utf8')).proposal!;

/** Plays bouts and counts events per bout; `broke` = moves started that emptied the bot's own Grip. */
function watch(p: Proposal | null, bouts = 160): Record<string, number> {
  return withProposal(p, () => {
    const n: Record<string, number> = { broke: 0 };
    for (let k = 0; k < bouts; k++) {
      const b = createBout({ styles: [STYLE_IDS[(k >> 4) % 4]!, 'classic'] });
      const bots = [createBot(BOT_KINDS[k % 4]!, 0, k * 97), createBot(BOT_KINDS[(k >> 2) % 4]!, 1, k * 97 + 1)];
      while (!b.over) {
        const ev: SimEvent[] = [];
        const before = b.p.map((t) => t.grip);
        const late = b.frame + 1 >= CONFIG.clock.sweatyAt ? CONFIG.clock.sweatyCostNum / CONFIG.clock.sweatyCostDen : 1;
        stepInPlace(b, bots[0]!.input(b), bots[1]!.input(b), ev);
        // Share of the Opening Clash spent standing still.
        if (b.phase === 0) for (const t of b.p) if (t.state === 0) n.idle = (n.idle ?? 0) + 1 / (bouts * 2 * CONFIG.clock.sweatyAt);
        for (const e of ev) {
          const key = e.type === 'moveStart' || e.type === 'whiff' || e.type === 'hitPress' ? `${e.type}:${MOVE_IDS[e.v]}` : e.type;
          n[key] = (n[key] ?? 0) + 1 / bouts;
          if (e.type === 'moveStart' && CONFIG.moves[MOVE_IDS[e.v]!].cost * late * GRIP_SCALE >= before[e.p]!) n.broke! += 1 / bouts;
        }
      }
    }
    return n;
  });
}

describe('bots read the numbers in use', () => {
  it('do not start moves they cannot pay for when late costs triple', () => {
    expect(watch(make({ clock: { sweatyCostNum: 9, sweatyCostDen: 2 } })).broke).toBeLessThan(watch(null).broke! + 0.05);
  });
  it('do not start moves they cannot pay for when Lunge and Jab get expensive', () => {
    expect(watch(make({ moves: { jab: { cost: 20 }, lunge: { cost: 45 } } })).broke).toBeLessThan(watch(null).broke! + 0.05);
  });
  it('aim for the contact distance in use: Lunges still land when it halves', () => {
    const n = watch(make({ world: { contactR: 80, pinR: 105, tuckContactBonus: -20 } }));
    expect(n['whiff:lunge']! / n['moveStart:lunge']!).toBeLessThan(0.2);
    expect(n['hitPress:lunge']).toBeGreaterThan(1.3);
  });
  it('attack sideways when the bases are offset: Flanks land more often than they miss', () => {
    const n = watch(offset);
    expect(n['hitPress:flank']).toBeGreaterThan(0.5);
    expect(n['whiff:flank']! / n['moveStart:flank']!).toBeLessThan(0.5);
  });
  it('do so whichever way the bases are offset', () => {
    const left = watch(make({ world: { baseX: -180, baseY: 480, halfWidth: 750 }, pin: { arcPeriod: 54 } }));
    expect(left['hitPress:flank']).toBeGreaterThan(0.5);
  });
  it('do not wait for Grip that will never come back', () => {
    const n = watch(make({ clock: { regenPerFrame: 0 } }));
    expect(n.idle).toBeLessThan(0.55);
  });
});
