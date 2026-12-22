// Minimal fake of the Web Audio API surface the engine uses. Records what the engine asked for; it does not
// produce sound. Tests assert on the engine's requests (gains, start/stop times), never on fake internals.

export class FakeParam {
  value: number;
  /** last scheduled target (what the param is heading to) */
  target: number;
  calls: Array<{ fn: string; v: number; t: number }> = [];
  constructor(v: number) { this.value = v; this.target = v; }
  setValueAtTime(v: number, t: number) { this.calls.push({ fn: 'set', v, t }); this.target = v; this.value = v; return this; }
  setTargetAtTime(v: number, t: number, _tau: number) { this.calls.push({ fn: 'target', v, t }); this.target = v; return this; }
  linearRampToValueAtTime(v: number, t: number) { this.calls.push({ fn: 'linear', v, t }); this.target = v; return this; }
  cancelScheduledValues(t: number) { this.calls.push({ fn: 'cancel', v: NaN, t }); return this; }
}

export class FakeNode {
  connections: FakeNode[] = [];
  readonly kind: string;
  readonly ctx: FakeAudioContext;
  constructor(ctx: FakeAudioContext, kind: string) { this.ctx = ctx; this.kind = kind; ctx.nodes.push(this); }
  connect(n: FakeNode) { this.connections.push(n); return n; }
  disconnect() { this.connections = []; }
}

export class FakeGain extends FakeNode {
  gain = new FakeParam(1);
  constructor(ctx: FakeAudioContext) { super(ctx, 'gain'); }
}

export class FakeFilter extends FakeNode {
  type = 'lowpass';
  frequency = new FakeParam(350);
  Q = new FakeParam(1);
  constructor(ctx: FakeAudioContext) { super(ctx, 'filter'); }
}

export class FakePanner extends FakeNode {
  pan = new FakeParam(0);
  constructor(ctx: FakeAudioContext) { super(ctx, 'panner'); }
}

export class FakeCompressor extends FakeNode {
  threshold = new FakeParam(-24); knee = new FakeParam(30); ratio = new FakeParam(12);
  attack = new FakeParam(0.003); release = new FakeParam(0.25);
  constructor(ctx: FakeAudioContext) { super(ctx, 'compressor'); }
}

export class FakeBuffer {
  private readonly data: Float32Array[];
  readonly length: number;
  readonly sampleRate: number;
  constructor(ch: number, length: number, sampleRate: number) {
    this.length = length; this.sampleRate = sampleRate;
    this.data = Array.from({ length: ch }, () => new Float32Array(length));
  }
  get duration() { return this.length / this.sampleRate; }
  get numberOfChannels() { return this.data.length; }
  getChannelData(c: number) { return this.data[c]!; }
  copyToChannel(src: Float32Array, c: number) { this.data[c]!.set(src); }
}

export class FakeSource extends FakeNode {
  buffer: FakeBuffer | null = null;
  loop = false;
  playbackRate = new FakeParam(1);
  startedAt: number | null = null;
  stoppedAt: number | null = null;
  onended: (() => void) | null = null;
  constructor(ctx: FakeAudioContext) { super(ctx, 'source'); }
  start(when = 0) { this.startedAt = when; }
  stop(when = 0) { this.stoppedAt = when; }
  /** test helper: the browser would fire this when playback finishes */
  end() { this.onended?.(); }
}

export class FakeAudioContext {
  currentTime = 0;
  sampleRate = 48000;
  state: 'suspended' | 'running' | 'closed' = 'suspended';
  nodes: FakeNode[] = [];
  destination = new FakeNode(this, 'destination');
  resumeCalls = 0;

  createGain() { return new FakeGain(this); }
  createBiquadFilter() { return new FakeFilter(this); }
  createStereoPanner() { return new FakePanner(this); }
  createDynamicsCompressor() { return new FakeCompressor(this); }
  createBufferSource() { return new FakeSource(this); }
  createBuffer(ch: number, len: number, sr: number) { return new FakeBuffer(ch, len, sr); }
  resume() { this.resumeCalls++; this.state = 'running'; return Promise.resolve(); }
  suspend() { this.state = 'suspended'; return Promise.resolve(); }
  close() { this.state = 'closed'; return Promise.resolve(); }

  get sources() { return this.nodes.filter((n): n is FakeSource => n instanceof FakeSource); }
  /** sources started for real sounds (excludes the 1-sample unlock blip and the looping crowd bed) */
  get voices() { return this.sources.filter((s) => s.startedAt !== null && !s.loop && (s.buffer?.length ?? 0) > 1); }
}

/** Use as `createContext: fakeFactory(ctx)`. */
export const fakeFactory = (ctx: FakeAudioContext) => () => ctx as unknown as AudioContext;
