// Checks that an optimized model is still the same model: structure, clips, rest-pose shape, motion.
import type { Accessor, AnimationSampler, Document, mat4, Node } from '@gltf-transform/core';

type Clip = { seconds: number; channels: Map<string, AnimationSampler> };
export type Description = {
  nodes: Map<string, string | null>; // name → parent name
  joints: string[];
  clips: Map<string, Clip>;
  attributes: string[];
  materials: string[];
  triangles: number;
  shape: { min: number[]; max: number[]; area: number };
};

const MAX_SHAPE_ERROR_M = 0.0002; // 0.2 mm on a hand-sized model
const MAX_MOTION_ERROR = 0.002; // metres, quaternion units

export function describe(doc: Document): Description {
  const root = doc.getRoot();
  const prims = root.listMeshes().flatMap((m) => m.listPrimitives());
  const nodes = new Map<string, string | null>();
  for (const n of root.listNodes()) nodes.set(n.getName(), n.getParentNode()?.getName() ?? null);
  const clips = new Map<string, Clip>();
  for (const a of root.listAnimations()) {
    const channels = new Map<string, AnimationSampler>();
    let seconds = 0;
    for (const c of a.listChannels()) {
      channels.set(`${c.getTargetNode()?.getName()}.${c.getTargetPath()}`, c.getSampler()!);
      seconds = Math.max(seconds, c.getSampler()!.getInput()!.getMax([])[0]);
    }
    clips.set(a.getName(), { seconds, channels });
  }
  return {
    nodes, clips,
    joints: root.listSkins().flatMap((s) => s.listJoints().map((j) => j.getName())),
    attributes: [...new Set(prims.flatMap((p) => p.listSemantics()))].sort(),
    materials: root.listMaterials().map((m) => m.getName()).sort(),
    triangles: prims.reduce((n, p) => n + (p.getIndices() ?? p.getAttribute('POSITION')!).getCount() / 3, 0),
    shape: restShape(root.listNodes()),
  };
}

export function compare(before: Document, after: Document): string[] {
  const a = describe(before);
  const b = describe(after);
  const out: string[] = [];
  for (const [n, parent] of a.nodes) {
    if (!b.nodes.has(n)) out.push(`node "${n}" was lost`);
    else if (b.nodes.get(n) !== parent) out.push(`node "${n}" moved from "${parent}" to "${b.nodes.get(n)}"`);
  }
  const same = (what: string, x: unknown, y: unknown) => { if (JSON.stringify(x) !== JSON.stringify(y)) out.push(`${what} changed: ${JSON.stringify(x)} → ${JSON.stringify(y)}`); };
  same('joints', a.joints, b.joints);
  same('attributes', a.attributes, b.attributes);
  same('materials', a.materials, b.materials);
  same('triangles', a.triangles, b.triangles);
  for (const k of ['min', 'max'] as const) a.shape[k].forEach((v, i) => { if (!(Math.abs(v - b.shape[k][i]) <= MAX_SHAPE_ERROR_M)) out.push(`rest shape ${k}[${i}] moved ${v} → ${b.shape[k][i]}`); });
  if (!(Math.abs(a.shape.area - b.shape.area) <= a.shape.area * 0.005)) out.push(`surface area changed ${a.shape.area} → ${b.shape.area}`);
  for (const [name, ca] of a.clips) {
    const cb = b.clips.get(name);
    if (!cb) { out.push(`clip "${name}" was lost`); continue; }
    if (Math.abs(ca.seconds - cb.seconds) > 1e-3) out.push(`clip "${name}" length ${ca.seconds} → ${cb.seconds}`);
    for (const [ch, sa] of ca.channels) {
      const sb = cb.channels.get(ch);
      if (!sb) { out.push(`clip "${name}" lost channel ${ch}`); continue; }
      let worst = 0;
      for (let i = 0; i <= 20; i++) {
        const t = (ca.seconds * i) / 20;
        worst = Math.max(worst, distance(sample(sa, t), sample(sb, t), ch.endsWith('.rotation')));
      }
      if (worst > MAX_MOTION_ERROR) out.push(`clip "${name}" ${ch} is off by ${worst.toFixed(4)}`);
    }
  }
  return out;
}

function sample(s: AnimationSampler, t: number): number[] {
  const times = s.getInput()!;
  const values = s.getOutput()!;
  const step = s.getInterpolation();
  const cubic = step === 'CUBICSPLINE';
  const at = (i: number) => values.getElement(cubic ? i * 3 + 1 : i, []) as number[];
  const time = (i: number) => times.getScalar(i);
  const n = times.getCount();
  if (t <= time(0)) return at(0);
  if (t >= time(n - 1)) return at(n - 1);
  let i = 0;
  while (time(i + 1) < t) i++;
  const x = at(i);
  if (step === 'STEP') return x;
  const y = at(i + 1);
  const k = (t - time(i)) / (time(i + 1) - time(i));
  const flip = x.length === 4 && x.reduce((d, v, j) => d + v * y[j], 0) < 0 ? -1 : 1;
  return x.map((v, j) => v + (y[j] * flip - v) * k);
}

function distance(a: number[], b: number[], quat: boolean): number {
  const unit = (v: number[]) => { const l = quat ? Math.hypot(...v) || 1 : 1; return v.map((x) => x / l); };
  const x = unit(a);
  const y = unit(b);
  const d = (sign: number) => Math.max(...x.map((v, i) => Math.abs(v - sign * y[i])));
  return quat ? Math.min(d(1), d(-1)) : d(1);
}

const mul = (a: ArrayLike<number>, b: ArrayLike<number>): mat4 => Array.from({ length: 16 }, (_, i) => {
  const c = i >> 2;
  const r = i & 3;
  return a[r] * b[c * 4] + a[r + 4] * b[c * 4 + 1] + a[r + 8] * b[c * 4 + 2] + a[r + 12] * b[c * 4 + 3];
}) as mat4;
const apply = (m: ArrayLike<number>, v: number[]) => [0, 1, 2].map((r) => m[r] * v[0] + m[r + 4] * v[1] + m[r + 8] * v[2] + m[r + 12]);

/** Bounds and area of everything as the GPU would draw it in the rest pose, skinning included. */
function restShape(nodes: Node[]): Description['shape'] {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  let area = 0;
  for (const node of nodes) {
    const skin = node.getSkin();
    const ibm = skin?.getInverseBindMatrices();
    const mats = skin?.listJoints().map((j, i) => (ibm ? mul(j.getWorldMatrix(), ibm.getElement(i, [])) : j.getWorldMatrix()));
    for (const p of node.getMesh()?.listPrimitives() ?? []) {
      const pos = p.getAttribute('POSITION')!;
      const sets = [0, 1].map((k) => [p.getAttribute(`JOINTS_${k}`), p.getAttribute(`WEIGHTS_${k}`)] as [Accessor | null, Accessor | null]);
      const verts = Array.from({ length: pos.getCount() }, (_, i) => {
        const v = pos.getElement(i, []) as number[];
        if (!mats) return apply(node.getWorldMatrix(), v);
        const out = [0, 0, 0];
        let sum = 0;
        for (const [j, w] of sets) {
          if (!j || !w) continue;
          const js = j.getElement(i, []) as number[];
          const ws = w.getElement(i, []) as number[];
          ws.forEach((x, k) => { if (x) { sum += x; apply(mats[js[k]], v).forEach((c, a) => { out[a] += c * x; }); } });
        }
        return out.map((c) => c / (sum || 1));
      });
      for (const v of verts) v.forEach((c, a) => { min[a] = Math.min(min[a], c); max[a] = Math.max(max[a], c); });
      const idx = p.getIndices();
      const n = idx?.getCount() ?? verts.length;
      const at = (i: number) => verts[idx ? idx.getScalar(i) : i];
      for (let i = 0; i + 2 < n; i += 3) {
        const [a, b, c] = [at(i), at(i + 1), at(i + 2)];
        const u = b.map((x, k) => x - a[k]);
        const w = c.map((x, k) => x - a[k]);
        area += Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2;
      }
    }
  }
  return { min, max, area };
}
