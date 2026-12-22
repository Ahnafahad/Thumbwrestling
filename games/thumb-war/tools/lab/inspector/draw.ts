// The two canvases: a schematic top-down arena (circles and lines only) and the timeline.
import { GRIP_SCALE, S, isVulnerable, type Thumb } from '../../../packages/sim/src/index.ts';
import type { Trace } from '../src/replay.ts';
import { doing, look, type Look } from './labels.ts';

export const COLOR = { p: ['#338ced', '#e76624'], text: '#efefef', quiet: '#a6a6a6', line: '#3a3a3a', startup: '#9887ef', active: '#00a888', recovery: '#6b6b6b', open: '#eb6263', pinned: '#efefef' } as const;
const FONT = '12px system-ui, sans-serif';

function fit(canvas: HTMLCanvasElement): { c: CanvasRenderingContext2D; w: number; h: number } {
  const r = devicePixelRatio || 1;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * r) || canvas.height !== Math.round(h * r)) { canvas.width = Math.round(w * r); canvas.height = Math.round(h * r); }
  const c = canvas.getContext('2d')!;
  c.setTransform(r, 0, 0, r, 0, 0);
  c.clearRect(0, 0, w, h);
  c.font = FONT;
  c.textBaseline = 'middle';
  return { c, w, h };
}

const TRAIL = 24;

export function drawArena(canvas: HTMLCanvasElement, a: Trace, b: Trace | null, f: number): void {
  const { c, w, h } = fit(canvas);
  const traces = b ? [a, b] : [a];
  const W = a.config.world;
  const spanX = 2 * Math.max(...traces.map((t) => Math.max(t.config.world.halfWidth, Math.abs(t.config.world.baseX)))) + 160;
  const spanY = 2 * Math.max(...traces.map((t) => t.config.world.baseY)) + 260;
  const k = Math.min(w / spanX, (h - 28) / spanY);
  const X = (x: number) => w / 2 + x * k, Y = (y: number) => (h + 20) / 2 - y * k;
  const circle = (x: number, y: number, r: number) => { c.beginPath(); c.arc(X(x), Y(y), r, 0, Math.PI * 2); };
  const label = (text: string, x: number, y: number, color: string = COLOR.quiet, align: CanvasTextAlign = 'left') => {
    c.textAlign = align; c.lineWidth = 4; c.strokeStyle = '#191919'; c.strokeText(text, x, y); c.fillStyle = color; c.fillText(text, x, y);
  };
  const fr = a.frames[Math.min(f, a.frames.length - 1)]!;

  // surface, center line, reach
  c.fillStyle = '#202020';
  c.fillRect(X(-W.halfWidth), 0, 2 * W.halfWidth * k, h);
  c.strokeStyle = COLOR.line; c.lineWidth = 1;
  for (const t of fr.bout.p) { circle(t.baseX, t.baseY, W.reach * k); c.stroke(); }
  c.strokeStyle = '#777'; c.setLineDash([8, 6]); c.beginPath(); c.moveTo(X(-W.halfWidth), Y(0)); c.lineTo(X(W.halfWidth), Y(0)); c.stroke(); c.setLineDash([]);
  label('center line', X(-W.halfWidth) + 6, Y(0) - 10);

  // B as a dashed ghost
  if (b) {
    const g = b.frames[Math.min(f, b.frames.length - 1)]!;
    g.bout.p.forEach((t, i) => {
      c.strokeStyle = COLOR.p[i]!; c.globalAlpha = 0.75; c.setLineDash([4, 4]); c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(X(t.baseX), Y(t.baseY)); c.lineTo(X(t.x), Y(t.y)); c.stroke();
      circle(t.x, t.y, (b.config.world.contactR / 2) * k); c.stroke();
      c.setLineDash([]); c.globalAlpha = 1;
      label(`B P${i + 1}`, X(t.x) - (b.config.world.contactR / 2) * k - 4, Y(t.y), COLOR.quiet, 'right');
    });
  }

  fr.bout.p.forEach((t: Thumb, i) => {
    const color = COLOR.p[i]!;
    // where the tip has been
    for (let n = Math.max(1, f - TRAIL); n <= Math.min(f, a.frames.length - 1); n++) {
      const p = a.frames[n - 1]!.bout.p[i as 0 | 1], q = a.frames[n]!.bout.p[i as 0 | 1];
      c.globalAlpha = 0.6 * (1 - (f - n) / TRAIL); c.strokeStyle = color; c.lineWidth = 2;
      c.beginPath(); c.moveTo(X(p.x), Y(p.y)); c.lineTo(X(q.x), Y(q.y)); c.stroke();
    }
    c.globalAlpha = 1;
    // base and thumb
    c.fillStyle = color; c.fillRect(X(t.baseX) - 5, Y(t.baseY) - 5, 10, 10);
    c.strokeStyle = color; c.lineWidth = 4; c.beginPath(); c.moveTo(X(t.baseX), Y(t.baseY)); c.lineTo(X(t.x), Y(t.y)); c.stroke();
    // tip: two of these circles touch exactly when the sim counts contact
    const kind = look(t);
    circle(t.x, t.y, (W.contactR / 2) * k);
    c.globalAlpha = 0.45; c.fillStyle = kind === 'neutral' || kind === 'pinning' ? color : COLOR[kind as Exclude<Look, 'neutral' | 'pinning'>]; c.fill();
    c.globalAlpha = 1; c.lineWidth = 2; c.stroke();
    if (isVulnerable(t) || t.state === S.pinned) {
      circle(t.x, t.y, W.pinR * k);
      c.strokeStyle = COLOR.open; c.lineWidth = t.ring ? 4 : 1.5; c.setLineDash(t.ring ? [] : [5, 5]);
      if (t.state !== S.pinned) c.stroke();
      c.setLineDash([]);
    }
    // travel still to come
    const left = t.state === S.startup ? 1 : t.state === S.active && t.resolved === 0 && t.ma ? 1 - t.t / t.ma : 0;
    if (left > 0 && (t.vx || t.vy)) {
      const ex = X(t.x + t.vx * left), ey = Y(t.y + t.vy * left), an = Math.atan2(ey - Y(t.y), ex - X(t.x));
      c.strokeStyle = COLOR.text; c.lineWidth = 1.5; c.beginPath(); c.moveTo(X(t.x), Y(t.y)); c.lineTo(ex, ey);
      c.moveTo(ex - 8 * Math.cos(an - 0.45), ey - 8 * Math.sin(an - 0.45)); c.lineTo(ex, ey); c.lineTo(ex - 8 * Math.cos(an + 0.45), ey - 8 * Math.sin(an + 0.45)); c.stroke();
    }
  });
  // Labels last, on opposite sides of the tips so they stay readable when the thumbs overlap.
  fr.bout.p.forEach((t, i) => label(`P${i + 1} ${doing(t)}${t.ring ? ' · RING LIT' : ''}`, X(t.x) + (W.contactR / 2) * k + 8, Y(t.y) + (i === 0 ? 12 : -12), COLOR.text));
  const [p, q] = fr.bout.p;
  const d = Math.sqrt((p.x - q.x) ** 2 + (p.y - q.y) ** 2);
  label(`Tips ${d.toFixed(0)} apart · contact below ${W.contactR} · pin ring up to ${W.pinR}${fr.bout.hitstop ? ` · hit-stop ${fr.bout.hitstop}` : ''}`, 10, 14, COLOR.text);
}

// ── timeline ─────────────────────────────────────────────────────────────────────────

const LEFT = 80, RIGHT = 12;
export interface View { from: number; to: number }
export const viewFor = (zoom: number, f: number, last: number): View => {
  if (!zoom || zoom >= last) return { from: 0, to: Math.max(1, last) };
  const from = Math.max(0, Math.min(last - zoom, f - Math.floor(zoom / 2)));
  return { from, to: from + zoom };
};
export const frameAt = (canvas: HTMLCanvasElement, v: View, clientX: number): number => {
  const r = canvas.getBoundingClientRect();
  return Math.round(Math.max(v.from, Math.min(v.to, v.from + ((clientX - r.left - LEFT) / (r.width - LEFT - RIGHT)) * (v.to - v.from))));
};

const HEIGHT: Record<Look, number> = { neutral: 0.1, startup: 0.5, active: 1, recovery: 0.5, open: 1, pinned: 1, pinning: 1 };

export function drawTimeline(canvas: HTMLCanvasElement, a: Trace, b: Trace | null, f: number, v: View, marks: { frame: number; text: string }[]): void {
  const { c, w, h } = fit(canvas);
  const plot = w - LEFT - RIGHT;
  const X = (n: number) => LEFT + ((n - v.from) / (v.to - v.from)) * plot;
  const text = (s: string, x: number, y: number, align: CanvasTextAlign = 'left', color: string = COLOR.quiet) => { c.textAlign = align; c.fillStyle = color; c.fillText(s, x, y); };
  c.save(); c.beginPath(); c.rect(LEFT, 0, plot + 1, h); c.clip();

  // seconds
  const step = v.to - v.from > 700 ? 300 : v.to - v.from > 200 ? 60 : 30;
  for (let n = Math.ceil(v.from / step) * step; n <= v.to; n += step) {
    c.strokeStyle = '#2b2b2b'; c.lineWidth = 1; c.beginPath(); c.moveTo(X(n), 16); c.lineTo(X(n), h); c.stroke();
    text(`${n / 60} s`, X(n) + 3, 8);
  }
  const strips = [a, ...(b ? [b] : [])];
  let y = 22;
  for (const t of strips) for (const i of [0, 1] as const) {
    const H = 28;
    // runs of the same look, so a one-frame state still paints at least one pixel
    for (let n = Math.max(0, v.from); n < t.frames.length && n <= v.to;) {
      const kind = look(t.frames[n]!.bout.p[i]);
      let e = n + 1;
      while (e < t.frames.length && e <= v.to && look(t.frames[e]!.bout.p[i]) === kind) e++;
      const x0 = X(n), ww = Math.max(1, X(e) - x0), hh = H * HEIGHT[kind];
      if (kind === 'pinning') { c.strokeStyle = COLOR.pinned; c.lineWidth = 2; c.strokeRect(x0 + 1, y + 1, Math.max(1, ww - 2), H - 2); }
      else { c.fillStyle = kind === 'neutral' ? '#4a4a4a' : COLOR[kind]; c.fillRect(x0, y + H - hh, ww, hh); }
      if (kind === 'open') { // hatch: "open" never depends on color alone
        c.save(); c.beginPath(); c.rect(x0, y, ww, H); c.clip(); c.strokeStyle = '#7d2f30'; c.lineWidth = 2; c.beginPath();
        for (let q = Math.floor(x0 / 7) * 7 - H; q < x0 + ww; q += 7) { c.moveTo(q, y + H); c.lineTo(q + H, y); }
        c.stroke(); c.restore();
      }
      n = e;
    }
    y += H + 5;
  }
  // Grip
  const top = y + 6, bottom = h - 8;
  const max = Math.max(...a.frames[0]!.bout.p.map((t) => t.gripMax)) / GRIP_SCALE;
  const GY = (p: number) => bottom - (p / max) * (bottom - top);
  for (const p of [0, 50, 100].filter((q) => q <= max)) { c.strokeStyle = '#333'; c.lineWidth = 1; c.beginPath(); c.moveTo(LEFT, GY(p)); c.lineTo(w, GY(p)); c.stroke(); }
  for (const i of [0, 1] as const) {
    c.strokeStyle = COLOR.p[i]!; c.lineWidth = 2; c.lineJoin = 'round'; c.beginPath();
    for (let n = Math.max(0, v.from - 1); n < a.frames.length && n <= v.to + 1; n++) c.lineTo(X(n), GY(a.frames[n]!.bout.p[i].grip / GRIP_SCALE));
    c.stroke();
  }
  // clock phases, first difference, cursor
  for (const m of marks) {
    c.strokeStyle = COLOR.quiet; c.lineWidth = 1; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(X(m.frame), 16); c.lineTo(X(m.frame), h); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#191919'; const tw = c.measureText(m.text).width; c.fillRect(X(m.frame) + 2, top - 2, tw + 6, 15);
    text(m.text, X(m.frame) + 5, top + 6, 'left', COLOR.text);
  }
  c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(X(f), 14); c.lineTo(X(f), h); c.stroke();
  c.restore();

  y = 22;
  for (const n of strips.keys()) for (const i of [0, 1]) { text(b ? `${'AB'[n]} P${i + 1}` : `P${i + 1}`, 8, y + 14, 'left', COLOR.text); y += 33; }
  text(b ? 'A Grip' : 'Grip', 8, (top + bottom) / 2);
  for (const p of [0, 50, 100].filter((q) => q <= max)) text(String(p), LEFT - 5, GY(p), 'right');
}
