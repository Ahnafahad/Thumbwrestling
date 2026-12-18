// Bundled by scripts/browser-webrtc.mjs and loaded into headless Chromium.
import { connectPeer, type SdpSignaling } from '../src/webrtc.ts';
import { RollbackSession } from '../src/session.ts';
import { realClock } from '../src/transport.ts';
import { createMockSim } from './mock-sim.ts';

function pairSignaling(): [SdpSignaling, SdpSignaling] {
  const boxes = [new Map<string, (s: string) => void>(), new Map<string, (s: string) => void>()];
  const early = [new Map<string, string>(), new Map<string, string>()];
  const make = (me: 0 | 1): SdpSignaling => ({
    sendSdp(kind, sdp) {
      const other = 1 - me;
      const waiter = boxes[other]!.get(kind);
      if (waiter) waiter(sdp);
      else early[other]!.set(kind, sdp);
    },
    waitSdp(kind) {
      const got = early[me]!.get(kind);
      if (got) return Promise.resolve(got);
      return new Promise((resolve) => boxes[me]!.set(kind, resolve));
    },
  });
  return [make(0), make(1)];
}

(globalThis as any).runWebRtcBout = async (frames: number) => {
  const [s0, s1] = pairSignaling();
  const [p0, p1] = await Promise.all([
    connectPeer({ role: 'offerer', signaling: s0, iceServers: [] }),
    connectPeer({ role: 'answerer', signaling: s1, iceServers: [] }),
  ]);
  const sim = createMockSim(frames);
  const params = { seed: 77, styleP1: 0, styleP2: 0, bout: 0 };
  const a = new RollbackSession({ sim, params, localPlayer: 1, transport: p0.transport, clock: realClock });
  const b = new RollbackSession({ sim, params, localPlayer: 2, transport: p1.transport, clock: realClock });
  let n = 0;
  const t0 = performance.now();
  await new Promise<void>((resolve) => {
    const id = setInterval(() => {
      n++;
      a.tick(n % 9 === 0 ? 0x2a : 0);
      b.tick(n % 13 === 0 ? 0x46 : 0);
      if ((a.status === 'finished' && b.status === 'finished') || performance.now() - t0 > 20000) {
        clearInterval(id);
        resolve();
      }
    }, 1000 / 60);
  });
  const [ra, rb] = [a.replayInputs(), b.replayInputs()];
  const same = ra[0].join() === rb[0].join() && ra[1].join() === rb[1].join();
  const result = {
    statusA: a.status, statusB: b.status, frames: a.frame, same,
    checksumA: sim.checksum(a.state), checksumB: sim.checksum(b.state),
    compared: a.stats.checksumsCompared, packetsA: a.stats.packetsReceived,
    ordered: p0.channel.ordered, maxRetransmits: p0.channel.maxRetransmits,
  };
  p0.pc.close(); p1.pc.close();
  return result;
};
