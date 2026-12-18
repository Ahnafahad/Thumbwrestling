// Headless stand-in for apps/client, bundled into each browser context by e2e.browser.test.ts:
// Quick Match → room signaling → WebRTC → rollback bout → /verify, all against the real Worker.
import { connectPeer, encodeReplay, RollbackSession, realClock, type SdpSignaling } from '@thumb-war/net';
import { createMockSim } from '../../../packages/net/test/mock-sim.ts';

function openWs(url: string): Promise<{ ws: WebSocket; next: () => Promise<any> }> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const queue: any[] = [];
    const waiters: ((m: any) => void)[] = [];
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      const w = waiters.shift();
      if (w) w(m); else queue.push(m);
    };
    ws.onopen = () => resolve({ ws, next: () => (queue.length ? Promise.resolve(queue.shift()) : new Promise((r) => waiters.push(r))) });
    ws.onerror = () => reject(new Error('ws error ' + url));
  });
}

(globalThis as any).playOnline = async (pref: 'bo1' | 'any', trophies: number, attackEvery: number) => {
  const base = location.origin;
  const wsBase = base.replace(/^http/, 'ws');
  const log: string[] = [];

  const mm = await openWs(`${wsBase}/mm`);
  mm.ws.send(JSON.stringify({ t: 'join', pref, trophies }));
  let m = await mm.next();
  while (m.t !== 'match') m = await mm.next();
  log.push(`matched slot ${m.slot} fmt ${m.fmt}`);

  const room = await openWs(`${wsBase}/room/${m.room}?token=${encodeURIComponent(m.token)}`);
  const joined = await room.next();
  const sdpWaiters = new Map<string, (s: string) => void>();
  const early = new Map<string, string>();
  let peerPresent: boolean = joined.peerPresent;
  let onPeer: (() => void) | null = null;
  room.ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.t === 'sdp') {
      const w = sdpWaiters.get(msg.kind);
      if (w) w(msg.sdp); else early.set(msg.kind, msg.sdp);
    } else if (msg.t === 'peer' && msg.present) {
      peerPresent = true;
      onPeer?.();
    }
  };
  if (m.slot === 0 && !peerPresent) await new Promise<void>((r) => (onPeer = r));
  const signaling: SdpSignaling = {
    sendSdp: (kind, sdp) => room.ws.send(JSON.stringify({ t: 'sdp', kind, sdp })),
    waitSdp: (kind) => (early.has(kind) ? Promise.resolve(early.get(kind)!) : new Promise((r) => sdpWaiters.set(kind, r))),
  };
  const iceServers: RTCIceServer[] = []; // localhost: host candidates suffice (prod: GET /ice, + TURN after D5)
  const peer = await connectPeer({ role: m.slot === 0 ? 'offerer' : 'answerer', signaling, iceServers });
  room.ws.send(JSON.stringify({ t: 'bye' }));
  log.push('datachannel open');

  const sim = createMockSim(600);
  const s = new RollbackSession({
    sim, params: { seed: joined.seed, styleP1: 0, styleP2: 0, bout: 0 },
    localPlayer: m.slot === 0 ? 1 : 2, transport: peer.transport, clock: realClock,
  });
  let n = 0;
  await new Promise<void>((resolve) => {
    const id = setInterval(() => {
      n++;
      s.tick(n % attackEvery === 0 ? 0x2e : 0);
      if (s.status === 'finished' || s.status === 'desynced' || s.status === 'disconnected') {
        // keep sending a little longer so the other peer can confirm the last frames
        setTimeout(() => { clearInterval(id); resolve(); }, 500);
      }
    }, 1000 / 60);
  });
  log.push(`session ${s.status} at frame ${s.frame}`);
  const [p1, p2] = s.replayInputs();
  const replay = encodeReplay({ simVersion: sim.simVersion, format: m.fmt, seed: joined.seed, styleP1: 0, styleP2: 0, bouts: [{ p1, p2 }] });
  const res = await fetch(`${base}/verify`, { method: 'POST', headers: { Authorization: `Bearer ${m.token}` }, body: replay });
  const verdict = await res.json();
  peer.pc.close();
  return { slot: m.slot, fmt: m.fmt, status: s.status, frames: s.frame, winner: s.outcome?.winner ?? null, checksum: sim.checksum(s.state), rollbacks: s.stats.framesResimulated, verdict, log };
};
