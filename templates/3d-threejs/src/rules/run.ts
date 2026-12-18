// Pure rules for a timed 3D gem run on the XZ plane. No three.js import: testable in Node.
export const ARENA_HALF = 20; // arena spans -20..20 on X and Z
export const ROUND_SECONDS = 45;
export const HIT_PENALTY_SECONDS = 5;
export const CRAFT_RADIUS = 0.8;
export const GEM_RADIUS = 0.6;
export const HAZARD_RADIUS = 1.1;
export const MAX_SPEED = 14; // units/s
export const ACCEL = 40;
export const DRAG = 3.5;
export const TURN_RATE = 3.2; // rad/s
export const GEM_COUNT = 6;

export type Phase = 'title' | 'playing' | 'over';
export type Hazard = { x: number; z: number; vx: number; vz: number };
export type Event = { type: 'collect' | 'hit' | 'start' | 'gameover'; x: number; z: number };
export type Input = { throttle: number; steer: number }; // throttle -1..1 (back/forward), steer -1..1 (left/right)

export type RunState = {
  phase: Phase;
  seed: number;
  rng: number;
  craft: { x: number; z: number; heading: number; speed: number };
  gems: { x: number; z: number }[];
  hazards: Hazard[];
  score: number;
  best: number;
  timeLeft: number;
  elapsed: number;
  stun: number;
  events: Event[];
};

export function rand(s: { rng: number }) {
  let t = (s.rng = (s.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function createRun(seed = 1, best = 0, roundSeconds = ROUND_SECONDS): RunState {
  return {
    phase: 'title',
    seed,
    rng: seed,
    craft: { x: 0, z: 0, heading: 0, speed: 0 },
    gems: [],
    hazards: [],
    score: 0,
    best,
    timeLeft: roundSeconds,
    elapsed: 0,
    stun: 0,
    events: [],
  };
}

const spot = (s: RunState, margin: number) => {
  for (let i = 0; i < 20; i++) {
    const p = { x: (rand(s) * 2 - 1) * (ARENA_HALF - margin), z: (rand(s) * 2 - 1) * (ARENA_HALF - margin) };
    if (Math.hypot(p.x - s.craft.x, p.z - s.craft.z) > 6) return p;
  }
  return { x: ARENA_HALF - margin, z: ARENA_HALF - margin };
};

export function startRun(prev: RunState, roundSeconds = ROUND_SECONDS): RunState {
  const s = createRun(prev.seed, prev.best, roundSeconds);
  s.phase = 'playing';
  for (let i = 0; i < GEM_COUNT; i++) s.gems.push(spot(s, 2));
  for (let i = 0; i < 3; i++) {
    const p = spot(s, 3);
    const a = rand(s) * Math.PI * 2;
    const v = 4 + rand(s) * 3;
    s.hazards.push({ ...p, vx: Math.cos(a) * v, vz: Math.sin(a) * v });
  }
  s.events.push({ type: 'start', x: 0, z: 0 });
  return s;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function stepRun(s: RunState, input: Input, dt: number): RunState {
  s.events = [];
  if (s.phase !== 'playing') return s;
  dt = Math.min(dt, 0.05);
  s.elapsed += dt;
  s.timeLeft = Math.max(0, s.timeLeft - dt);
  s.stun = Math.max(0, s.stun - dt);

  const c = s.craft;
  const control = s.stun > 0 ? 0.2 : 1;
  c.heading += clamp(input.steer, -1, 1) * TURN_RATE * dt * control;
  c.speed += clamp(input.throttle, -1, 1) * ACCEL * dt * control;
  c.speed -= c.speed * DRAG * dt;
  c.speed = clamp(c.speed, -MAX_SPEED / 2, MAX_SPEED);
  // heading 0 faces -Z (three.js forward); positive steer turns right.
  c.x += Math.sin(c.heading) * c.speed * dt;
  c.z -= Math.cos(c.heading) * c.speed * dt;
  const lim = ARENA_HALF - CRAFT_RADIUS;
  if (Math.abs(c.x) > lim || Math.abs(c.z) > lim) {
    c.x = clamp(c.x, -lim, lim);
    c.z = clamp(c.z, -lim, lim);
    c.speed *= -0.4; // bounce off the walls
  }

  for (const h of s.hazards) {
    h.x += h.vx * dt;
    h.z += h.vz * dt;
    const hl = ARENA_HALF - HAZARD_RADIUS;
    if (Math.abs(h.x) > hl) { h.vx *= -1; h.x = clamp(h.x, -hl, hl); }
    if (Math.abs(h.z) > hl) { h.vz *= -1; h.z = clamp(h.z, -hl, hl); }
    if (s.stun === 0 && Math.hypot(h.x - c.x, h.z - c.z) < CRAFT_RADIUS + HAZARD_RADIUS) {
      s.stun = 1;
      s.timeLeft = Math.max(0, s.timeLeft - HIT_PENALTY_SECONDS);
      c.speed = -6;
      s.events.push({ type: 'hit', x: c.x, z: c.z });
    }
  }

  for (let i = s.gems.length - 1; i >= 0; i--) {
    const g = s.gems[i];
    if (Math.hypot(g.x - c.x, g.z - c.z) < CRAFT_RADIUS + GEM_RADIUS) {
      s.gems.splice(i, 1);
      s.score++;
      s.best = Math.max(s.best, s.score);
      s.timeLeft += 1; // small time bonus keeps good runs going
      s.events.push({ type: 'collect', x: g.x, z: g.z });
      s.gems.push(spot(s, 2));
    }
  }

  if (s.timeLeft === 0) {
    s.phase = 'over';
    s.events.push({ type: 'gameover', x: c.x, z: c.z });
  }
  return s;
}

export function snapshot(s: RunState) {
  return {
    phase: s.phase,
    score: s.score,
    best: s.best,
    timeLeft: Math.round(s.timeLeft * 10) / 10,
    craft: { ...s.craft },
    gems: s.gems.map((g) => ({ ...g })),
    hazards: s.hazards.map((h) => ({ x: h.x, z: h.z })),
    stunned: s.stun > 0,
  };
}
