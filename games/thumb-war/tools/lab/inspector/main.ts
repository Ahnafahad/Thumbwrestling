// Replay inspector page (development only). It re-simulates replays with the real sim; it never edits anything.
import { BellRule, GRIP_SCALE, S, STYLE_IDS, type Bout, type SimEvent, type Thumb } from '../../../packages/sim/src/index.ts';
import { diffBouts, divergence, loadReplays, trace, type Divergence, type LoadedReplay, type Trace } from '../src/replay.ts';
import { COLOR, drawArena, drawTimeline, frameAt, viewFor } from './draw.ts';
import { arc, doing, eventText, inputText, look, moveName, stateName } from './labels.ts';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
/** Builds an element; text always goes in as text, so nothing from a file can become markup. */
function el(tag: string, props: { cls?: string; text?: string; style?: Partial<CSSStyleDeclaration> } = {}, ...kids: (HTMLElement | string)[]): HTMLElement {
  const e = document.createElement(tag);
  if (props.cls) e.className = props.cls;
  if (props.text !== undefined) e.textContent = props.text;
  Object.assign(e.style, props.style);
  e.append(...kids);
  return e;
}

type SlotName = 'a' | 'b';
interface Slot { all: LoadedReplay[]; trace: Trace | null; errors: string[] }
const slots: Record<SlotName, Slot> = { a: { all: [], trace: null, errors: [] }, b: { all: [], trace: null, errors: [] } };
let f = 0;
let playing = false;
let diff: Divergence | null = null;

const lastFrame = (): number => Math.max(...[slots.a.trace, slots.b.trace].map((t) => (t ? t.frames.length - 1 : 0)));
const frameOf = (t: Trace) => t.frames[Math.min(f, t.frames.length - 1)]!;

// ── loading ──────────────────────────────────────────────────────────────────────────

function choose(name: SlotName, i: number): void {
  const s = slots[name];
  s.trace = trace(s.all[i]!);
  // The first replay opened becomes A even if it was opened as B.
  if (name === 'b' && !slots.a.trace) { slots.a = s; slots.b = { all: [], trace: null, errors: [] }; }
  f = 0;
  playing = false;
  refresh();
}
function load(name: SlotName, text: string, fileName: string): void {
  const r = loadReplays(text, fileName);
  if (!r.replays.length) { slots[name].errors = r.errors; refresh(); return; }
  slots[name] = { all: r.replays, trace: null, errors: r.errors };
  choose(name, 0);
}
async function loadUrl(name: SlotName, path: string): Promise<void> {
  const url = new URL(path, location.href);
  if (url.origin !== location.origin) { slots[name].errors = [`${path}: only files served by this inspector can be opened by link`]; refresh(); return; }
  const r = await fetch(url);
  if (!r.ok) { slots[name].errors = [`${path}: ${r.status} ${r.statusText}`]; refresh(); return; }
  load(name, await r.text(), path.split('/').at(-1)!);
}

// ── panels ───────────────────────────────────────────────────────────────────────────

function phaseBar(t: Thumb): HTMLElement {
  const bar = el('div', { cls: 'phases' });
  const part = (name: string, cls: string, len: number, at: number) => {
    const p = el('span', { style: { flexGrow: String(Math.max(len, 3)), flexBasis: '0' } });
    p.append(el('i', { cls, style: { width: `${len ? Math.max(0, Math.min(1, at / len)) * 100 : 0}%` } }), el('b', { text: at > 0 && at <= len ? `${name} ${at}/${len}` : len ? `${name} ${len}` : name }));
    bar.append(p);
  };
  if (t.move >= 0 && ([S.startup, S.active, S.recovery] as number[]).includes(t.state)) {
    const at = t.state;
    part('S', 'startup', t.ms, at === S.startup ? t.t : t.ms + 1);
    if (t.ma) part('A', 'active', t.ma, at === S.active ? t.t : at === S.recovery ? t.ma + 1 : 0);
    part('R', at === S.recovery && t.vulnRecovery ? 'open' : 'recovery', at === S.recovery ? t.dur : t.mr, at === S.recovery ? t.t : 0);
  } else if (t.dur && !([S.neutral, S.pinned, S.pinning] as number[]).includes(t.state)) part(stateName(t), look(t), t.dur, t.t);
  else part(stateName(t), 'recovery', 0, 0);
  return bar;
}

function player(i: 0 | 1, a: Trace): void {
  const fr = frameOf(a), t = fr.bout.p[i], W = a.config;
  const box = $(`p${i}`);
  const rows = el('dl');
  const row = (name: string, ...v: (HTMLElement | string)[]) => rows.append(el('dt', { text: name }), el('dd', {}, ...v));
  const meter = (v: number, max: number) => el('span', { cls: 'meter' }, el('i', { style: { width: `${Math.max(0, Math.min(100, (v / max) * 100))}%` } }));
  row('Input', inputText(fr.inputs[i]), t.buf ? ` (waiting: ${inputText(t.buf)}, ${W.buffer.frames - t.bufAge} f left)` : '');
  row('Grip', `${(t.grip / GRIP_SCALE).toFixed(1)} / ${t.gripMax / GRIP_SCALE}`, meter(t.grip, t.gripMax));
  row('Grit', t.gritUsed ? 'used' : `${t.grit} / ${W.grit.max}${t.gritReady ? ' (ready)' : ''}`, meter(t.grit, W.grit.max));
  row('Tip', `x ${t.x}, y ${t.y}, height ${t.h}`);
  row('Pin risk', t.state === S.pinned ? 'pinned' : look(t) === 'open' ? (t.ring ? 'open, and the opponent is in range' : 'open, opponent not in range') : 'closed');
  if (t.state === S.pinned) {
    const z = arc(fr.bout, i, a.config, a.styles);
    const band = (cls: string, size: number) => el('i', { cls, style: { left: `${50 - size / 20}%`, width: `${size / 10}%` } });
    row('Count', `${t.beats} of ${W.pin.beats} beats${t.gritWindow ? `, held by Grit for ${t.gritWindow} f` : ''}`);
    row('Kick-out', t.flickUsed ? 'flick already used' : `sweet zone ${(z.zone / 10).toFixed(0)}%${z.center ? ', bright part reverses' : ''}`, el('div', { cls: 'arc' }, band('zone', z.zone), band('center', z.center), el('i', { cls: 'now', style: { left: `${z.now / 10}%` } })));
  } else row('Other', [t.retreats ? `${t.retreats} retreats` : '', t.stallWarn ? 'stall warning' : '', t.cancels ? `${t.cancels} cancels` : '', `${t.centerFrames} f past center`].filter(Boolean).join(', '));
  box.replaceChildren(
    el('div', { cls: 'title' }, el('strong', { text: `P${i + 1}${i === 0 ? ' (bottom)' : ' (top)'}` }), el('span', { cls: 'quiet', text: STYLE_IDS[t.style]! })),
    el('div', { cls: 'doing', text: doing(t) }), phaseBar(t), rows,
  );
}

function stateTable(a: Trace, b: Trace | null): void {
  const A = frameOf(a).bout, B = b ? frameOf(b).bout : null;
  const differs = new Set(B ? diffBouts(A, B).map((d) => d.path) : []);
  const only = ($<HTMLInputElement>('only-diff')).checked && B;
  const table = $('state');
  table.classList.toggle('only', !!only);
  table.replaceChildren(el('tr', {}, ...['Field', ...(B ? ['A', 'B'] : ['Value'])].map((x) => el('th', { text: x }))));
  const add = (path: string, x: number | string, y: number | string | undefined) => {
    if (only && !differs.has(path)) return;
    table.append(el('tr', { cls: differs.has(path) ? 'differs' : '' }, el('td', { text: path }), el('td', { text: String(x) }), ...(y === undefined ? [] : [el('td', { text: String(y) })])));
  };
  for (const k of Object.keys(A) as (keyof Bout)[]) if (k !== 'p') add(k, A[k] as number, B?.[k] as number | undefined);
  for (const i of [0, 1] as const) for (const k of Object.keys(A.p[i]) as (keyof Thumb)[]) {
    const show = (t: Thumb) => (k === 'state' ? stateName(t) : k === 'move' ? moveName(t.move) || 'none' : t[k]);
    add(`P${i + 1}.${k}`, show(A.p[i]), B ? show(B.p[i]) : undefined);
  }
}

// ── events ───────────────────────────────────────────────────────────────────────────

let shown: { e: SimEvent; li: HTMLElement }[] = [];
function listEvents(): void {
  const list = $('events');
  const want = $<HTMLSelectElement>('filter').value;
  shown = [];
  for (const fr of slots.a.trace!.frames) for (const e of fr.events) {
    const { text, kind } = eventText(e);
    if (want !== 'all' && want !== kind) continue;
    const button = el('button', {}, el('code', { text: `${e.f} · ${(e.f / 60).toFixed(2)}s` }), el('span', { text: e.p < 0 ? '' : `P${e.p + 1}`, style: { color: 'inherit', borderLeft: e.p < 0 ? '' : `3px solid ${COLOR.p[e.p]}`, paddingLeft: '5px' } }), el('span', { text }));
    button.onclick = () => { playing = false; go(e.f); };
    const li = el('li', {}, button);
    shown.push({ e, li });
  }
  list.replaceChildren(...(shown.length ? shown.map((s) => s.li) : [el('li', { cls: 'quiet', text: 'No events of this kind.' })]));
}
let marked: HTMLElement[] = [];
function markEvents(): void {
  for (const li of marked) li.removeAttribute('aria-current');
  marked = shown.filter((s) => s.e.f === f).map((s) => s.li);
  for (const li of marked) li.setAttribute('aria-current', 'true');
  const near = marked[0] ?? shown.findLast((s) => s.e.f <= f)?.li;
  const list = $('events');
  if (near) list.scrollTop = near.offsetTop - list.clientHeight / 2;
}

// ── drawing ──────────────────────────────────────────────────────────────────────────

const zoom = (): number => Number($<HTMLSelectElement>('zoom').value);
const view = () => viewFor(zoom(), f, lastFrame());

function draw(): void {
  const a = slots.a.trace, b = slots.b.trace;
  if (!a) return;
  drawArena($('arena'), a, b, f);
  const K = a.config.clock;
  const marks: { frame: number; text: string }[] = [{ frame: K.sweatyAt, text: 'Sweaty Palms' }, { frame: K.suddenAt, text: 'Sudden Grip' }].filter((m) => m.frame <= lastFrame());
  const at = diff?.stateFrame ?? diff?.inputFrame;
  if (at) marks.push({ frame: at, text: 'first difference' });
  drawTimeline($('timeline'), a, b, f, view(), marks);
  player(0, a); player(1, a);
  stateTable(a, b);
  markEvents();
  const input = $<HTMLInputElement>('frame');
  input.value = String(f);
  $('checksum').textContent = frameOf(a).checksum.toString(16).padStart(8, '0');
  $('clock').textContent = `${(f / 60).toFixed(2)} s · ${f < K.sweatyAt ? 'Opening Clash' : f < K.suddenAt ? 'Sweaty Palms' : 'Sudden Grip'}`;
  $('play').textContent = playing ? 'Pause' : 'Play';
}

function result(t: Trace): string {
  const b = t.frames.at(-1)!.bout;
  const who = b.winner === 2 ? 'draw' : `P${b.winner + 1} wins`;
  return `${who} ${b.endReason === 1 ? 'by a fall' : b.bellRule === BellRule.draw ? 'at the bell' : `at the bell on ${b.bellRule === BellRule.grip ? 'Grip' : 'center time'}`}, frame ${b.frame}`;
}

/** Everything that depends on which replays are open. */
function refresh(): void {
  const a = slots.a.trace, b = slots.b.trace;
  $('empty').hidden = !!a;
  document.querySelector('main')!.hidden = !a;
  for (const n of ['a', 'b'] as const) {
    const s = $<HTMLSelectElement>(`pick-${n}`), slot = slots[n];
    s.replaceChildren(...slot.all.map((r) => el('option', { text: r.name })));
    if (slot.trace) s.selectedIndex = slot.all.indexOf(slot.trace.source);
    s.hidden = !slot.trace;
  }
  $('close-b').hidden = !b;
  const notes = [...slots.a.errors, ...slots.b.errors];
  for (const [n, t] of [['A', a], ['B', b]] as const) {
    if (!t) continue;
    if (t.recordedMismatch) notes.push(`${n} no longer matches its own recording: the first mismatch is between frames ${t.recordedMismatch.from} and ${t.recordedMismatch.to}. What you see is this build's version of the fight.`);
    if (t.source.recordedHash && t.source.recordedHash !== t.hash) notes.push(`${n} was recorded with other numbers than this build now uses.`);
  }
  $('warning').textContent = notes.join('\n');
  $('warning').hidden = !notes.length;
  diff = a && b ? divergence(a, b) : null;
  $('timeline').classList.toggle('two', !!b);
  const cmp = $('compare');
  cmp.hidden = !a;
  if (a) {
    const about = (n: string, t: Trace) => `${n}: ${t.source.proposal ? `proposal ${t.source.proposal.id}` : 'shipped numbers'}. ${result(t)}.`;
    cmp.replaceChildren(el('span', { text: about(b ? 'A' : 'This fight', a) }));
    if (b) {
      cmp.append(el('span', { text: about('B (dashed)', b) }));
      if (!diff) cmp.append(el('strong', { text: 'A and B are identical on every frame.' }));
      else {
        const at = diff.stateFrame ?? diff.inputFrame!;
        const jump = el('button', { text: 'Go there' });
        jump.onclick = () => { playing = false; go(at); };
        cmp.append(el('strong', { text: diff.stateFrame === null ? 'The fights are identical.' : `First difference: frame ${at}` }), jump, el('span', { cls: 'quiet', text: `${diff.cause}${diff.fields.length ? ` Changed there: ${diff.fields.slice(0, 5).map((x) => x.path).join(', ')}${diff.fields.length > 5 ? ` and ${diff.fields.length - 5} more` : ''}.` : ''}` }));
      }
    }
    $('of').textContent = `of ${lastFrame()}`;
    listEvents();
    draw();
  }
}

function go(n: number): void {
  f = Math.max(0, Math.min(lastFrame(), Math.round(n)));
  if (f === lastFrame()) playing = false;
  draw();
}
function toggle(): void {
  playing = !playing;
  if (playing && f === lastFrame()) f = 0;
  clock = performance.now(); owed = 0;
  draw();
}
function jumpEvent(dir: 1 | -1): void {
  const hit = dir > 0 ? shown.find((s) => s.e.f > f) : shown.findLast((s) => s.e.f < f);
  if (hit) { playing = false; go(hit.e.f); }
}

let clock = 0, owed = 0;
function tick(now: number): void {
  if (playing) {
    owed += ((now - clock) / 1000) * 60 * Number($<HTMLSelectElement>('speed').value);
    const n = Math.floor(owed);
    if (n > 0) { owed -= n; go(f + n); }
  }
  clock = now;
  requestAnimationFrame(tick);
}

// ── wiring ───────────────────────────────────────────────────────────────────────────

for (const n of ['a', 'b'] as const) {
  const input = $<HTMLInputElement>(`file-${n}`);
  input.onchange = async () => { const file = input.files?.[0]; if (file) load(n, await file.text(), file.name); input.value = ''; input.blur(); };
  $<HTMLSelectElement>(`pick-${n}`).onchange = (e) => choose(n, (e.target as HTMLSelectElement).selectedIndex);
}
$('close-b').onclick = () => { slots.b = { all: [], trace: null, errors: [] }; f = Math.min(f, lastFrame()); refresh(); };
$('play').onclick = toggle;
for (const b of document.querySelectorAll<HTMLElement>('[data-step]')) b.onclick = () => { playing = false; go(f + Number(b.dataset.step)); };
$<HTMLInputElement>('frame').onchange = (e) => { const n = Number((e.target as HTMLInputElement).value); playing = false; go(Number.isFinite(n) ? n : f); };
$('filter').onchange = () => { listEvents(); markEvents(); };
$('zoom').onchange = draw;
$('only-diff').onchange = draw;
addEventListener('resize', draw);
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', async (e) => { e.preventDefault(); const file = e.dataTransfer?.files[0]; if (file) load(slots.a.trace ? 'b' : 'a', await file.text(), file.name); });

addEventListener('keydown', (e) => {
  const on = e.target as HTMLElement;
  if (!slots.a.trace || e.ctrlKey || e.metaKey || e.altKey || /^(SELECT|TEXTAREA)$/.test(on.tagName) || (on instanceof HTMLInputElement && on.id === 'frame')) return;
  if (e.key === ' ' && on.tagName === 'BUTTON') return; // the button's own click
  const by = e.shiftKey ? 10 : 1;
  const act: Record<string, () => void> = {
    ' ': toggle, arrowright: () => go(f + by), arrowleft: () => go(f - by), home: () => go(0), end: () => go(lastFrame()),
    e: () => jumpEvent(e.shiftKey ? -1 : 1), d: () => { const at = diff?.stateFrame ?? diff?.inputFrame; if (at !== null && at !== undefined) go(at); },
  };
  const run = act[e.key.toLowerCase()];
  if (!run) return;
  e.preventDefault();
  if (e.key !== ' ') playing = false;
  run();
});

const line = $<HTMLCanvasElement>('timeline'), tip = $('tip');
let drag: ReturnType<typeof view> | null = null;
line.onpointerdown = (e) => { drag = view(); line.setPointerCapture(e.pointerId); playing = false; go(frameAt(line, drag, e.clientX)); };
line.onpointerup = line.onpointercancel = () => { drag = null; };
line.onpointerleave = () => { tip.hidden = true; };
line.onpointermove = (e) => {
  const a = slots.a.trace;
  if (!a) return;
  const n = frameAt(line, drag ?? view(), e.clientX);
  if (drag) go(n);
  const at = a.frames[Math.min(n, a.frames.length - 1)]!;
  tip.textContent = [`frame ${n} · ${(n / 60).toFixed(2)} s`, ...at.bout.p.map((t, i) => `P${i + 1} ${stateName(t)}${t.move >= 0 ? ` (${moveName(t.move)})` : ''} · Grip ${(t.grip / GRIP_SCALE).toFixed(0)}`), ...at.events.map((x) => `${x.p < 0 ? '' : `P${x.p + 1} `}${eventText(x).text}`)].join('\n');
  tip.hidden = false;
  const r = line.getBoundingClientRect(), x = e.clientX - r.left;
  tip.style.left = `${x + 14 + tip.offsetWidth > r.width ? x - 14 - tip.offsetWidth : x + 14}px`;
};

const q = new URLSearchParams(location.search);
const a0 = q.get('a'), b0 = q.get('b');
if (a0) await loadUrl('a', a0);
if (b0) await loadUrl('b', b0);
refresh();
requestAnimationFrame(tick);
