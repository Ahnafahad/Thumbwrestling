import type { Transport } from './transport.ts';

/**
 * WebRTC DataChannel transport (bible §14): unordered and unreliable, because every packet already
 * carries the last 8 inputs. A negotiated channel (id 0) avoids the `ondatachannel` race.
 */
export const GAMEPLAY_CHANNEL: RTCDataChannelInit = {
  ordered: false,
  maxRetransmits: 0,
  negotiated: true,
  id: 0,
};

/** Adapts an open RTCDataChannel to the poll-based Transport. Non-binary messages are dropped. */
export function dataChannelTransport(dc: RTCDataChannel): Transport {
  dc.binaryType = 'arraybuffer';
  const inbox: Uint8Array[] = [];
  let open = dc.readyState === 'open';
  dc.addEventListener('open', () => (open = true));
  dc.addEventListener('close', () => (open = false));
  dc.addEventListener('message', (ev: MessageEvent) => {
    if (ev.data instanceof ArrayBuffer && ev.data.byteLength <= 1024 && inbox.length < 256) {
      inbox.push(new Uint8Array(ev.data));
    }
  });
  return {
    send(data) {
      if (!open || dc.readyState !== 'open') return;
      // Drop instead of queueing when the SCTP buffer backs up: stale inputs are useless.
      if (dc.bufferedAmount > 16 * 1024) return;
      try {
        dc.send(data as Uint8Array<ArrayBuffer>);
      } catch {
        /* channel closing; treated as loss */
      }
    },
    receive() {
      return inbox.splice(0, inbox.length);
    },
    get open() {
      return open && dc.readyState === 'open';
    },
    close() {
      open = false;
      dc.close();
    },
  };
}

/** One-shot SDP exchange through the room (non-trickle ICE: one message each way). */
export interface SdpSignaling {
  sendSdp(kind: 'offer' | 'answer', sdp: string): void;
  /** Resolves with the remote SDP of the given kind. */
  waitSdp(kind: 'offer' | 'answer'): Promise<string>;
}

export interface ConnectOptions {
  /** Slot 0 offers, slot 1 answers. */
  role: 'offerer' | 'answerer';
  signaling: SdpSignaling;
  /** e.g. [{ urls: 'stun:stun.cloudflare.com:3478' }] plus TURN credentials minted per match. */
  iceServers: RTCIceServer[];
  /** Cap on waiting for ICE gathering before sending what we have (ms). */
  gatherTimeoutMs?: number;
  /** Cap on the whole connection (ms). */
  connectTimeoutMs?: number;
  /** Injectable for tests; defaults to globalThis.RTCPeerConnection. */
  RTCPeerConnectionImpl?: typeof RTCPeerConnection;
}

export interface PeerConnection {
  pc: RTCPeerConnection;
  channel: RTCDataChannel;
  transport: Transport;
}

export async function connectPeer(opts: ConnectOptions): Promise<PeerConnection> {
  const Impl = opts.RTCPeerConnectionImpl ?? globalThis.RTCPeerConnection;
  if (!Impl) throw new Error('WebRTC is not available in this environment');
  const pc = new Impl({ iceServers: opts.iceServers });
  const channel = pc.createDataChannel('game', GAMEPLAY_CHANNEL);
  const transport = dataChannelTransport(channel);
  const gatherTimeout = opts.gatherTimeoutMs ?? 2000;

  const work = (async () => {
    if (opts.role === 'offerer') {
      await pc.setLocalDescription(await pc.createOffer());
      await gathered(pc, gatherTimeout);
      opts.signaling.sendSdp('offer', pc.localDescription!.sdp);
      await pc.setRemoteDescription({ type: 'answer', sdp: await opts.signaling.waitSdp('answer') });
    } else {
      await pc.setRemoteDescription({ type: 'offer', sdp: await opts.signaling.waitSdp('offer') });
      await pc.setLocalDescription(await pc.createAnswer());
      await gathered(pc, gatherTimeout);
      opts.signaling.sendSdp('answer', pc.localDescription!.sdp);
    }
    await channelOpen(channel);
  })();

  const timeoutMs = opts.connectTimeoutMs ?? 15000;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      work,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('WebRTC connect timeout')), timeoutMs);
      }),
    ]);
  } catch (err) {
    pc.close();
    throw err;
  } finally {
    clearTimeout(timer);
  }
  return { pc, channel, transport };
}

function gathered(pc: RTCPeerConnection, timeoutMs: number): Promise<void> {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(t);
      pc.removeEventListener('icegatheringstatechange', check);
      resolve();
    };
    const check = () => {
      if (pc.iceGatheringState === 'complete') done();
    };
    const t = setTimeout(done, timeoutMs);
    pc.addEventListener('icegatheringstatechange', check);
  });
}

function channelOpen(dc: RTCDataChannel): Promise<void> {
  if (dc.readyState === 'open') return Promise.resolve();
  return new Promise((resolve, reject) => {
    dc.addEventListener('open', () => resolve(), { once: true });
    dc.addEventListener('close', () => reject(new Error('data channel closed')), { once: true });
  });
}
