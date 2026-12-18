// Pure game rules: no Phaser import. Deterministic for a given seed and input sequence,
// so they run in Vitest, in bot simulations and in the browser identically.

export const ARENA = { width: 800, height: 600 } as const;
export const PLAYER_RADIUS = 14;
export const PLAYER_SPEED = 280; // px/s
export const ORB_RADIUS = 10;
export const HAZARD_RADIUS = 18;
export const MAX_ORBS = 4;
export const INVULNERABLE_SECONDS = 1.5;

export type Vec = { x: number; y: number };
export type Hazard = Vec & { vx: number; vy: number };
export type Phase = 'title' | 'playing' | 'over';
export type GameEvent = { type: 'collect' | 'hit' | 'gameover' | 'start'; x: number; y: number };

export type RunState = {
  phase: Phase;
  seed: number;
  rng: number; // internal RNG state
  player: Vec;
  orbs: Vec[];
  hazards: Hazard[];
  score: number;
  best: number;
  lives: number;
  startLives: number;
  invulnerable: number;
  time: number;
  events: GameEvent[]; // emitted during the last step, consumed by the renderer
};

export type Input = { dx: number; dy: number }; // each in [-1, 1]

// mulberry32 — small, fast, seedable.
export function nextRandom(state: { rng: number }): number {
  let t = (state.rng = (state.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function createRun(seed = 1, lives = 3, best = 0): RunState {
  return {
    phase: 'title',
    seed,
    rng: seed,
    player: { x: ARENA.width / 2, y: ARENA.height / 2 },
    orbs: [],
    hazards: [],
    score: 0,
    best,
    lives,
    startLives: lives,
    invulnerable: 0,
    time: 0,
    events: [],
  };
}

export function startRun(s: RunState): RunState {
  const fresh = createRun(s.seed, s.startLives, s.best);
  fresh.phase = 'playing';
  for (let i = 0; i < MAX_ORBS; i++) fresh.orbs.push(spawnPoint(fresh, ORB_RADIUS));
  fresh.hazards.push(spawnHazard(fresh));
  fresh.events.push({ type: 'start', x: fresh.player.x, y: fresh.player.y });
  return fresh;
}

function spawnPoint(s: RunState, r: number): Vec {
  // Keep spawns away from the player so nothing appears on top of them.
  for (let tries = 0; tries < 20; tries++) {
    const p = { x: r + nextRandom(s) * (ARENA.width - 2 * r), y: r + nextRandom(s) * (ARENA.height - 2 * r) };
    if (dist(p, s.player) > 120) return p;
  }
  return { x: r, y: r };
}

function spawnHazard(s: RunState): Hazard {
  const p = spawnPoint(s, HAZARD_RADIUS);
  const angle = nextRandom(s) * Math.PI * 2;
  const speed = 80 + nextRandom(s) * 60 + Math.min(s.score * 3, 90);
  return { ...p, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed };
}

export function dist(a: Vec, b: Vec) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Advances the run by dt seconds. Mutates and returns the state. */
export function stepRun(s: RunState, input: Input, dt: number): RunState {
  s.events = [];
  if (s.phase !== 'playing') return s;
  dt = Math.min(dt, 0.05); // avoid tunnelling after a tab switch
  s.time += dt;
  s.invulnerable = Math.max(0, s.invulnerable - dt);

  // Player movement, normalised so diagonals are not faster.
  const len = Math.hypot(input.dx, input.dy);
  if (len > 0) {
    const k = Math.min(1, len) / len;
    s.player.x = clamp(s.player.x + input.dx * k * PLAYER_SPEED * dt, PLAYER_RADIUS, ARENA.width - PLAYER_RADIUS);
    s.player.y = clamp(s.player.y + input.dy * k * PLAYER_SPEED * dt, PLAYER_RADIUS, ARENA.height - PLAYER_RADIUS);
  }

  // Hazards bounce off the walls.
  for (const h of s.hazards) {
    h.x += h.vx * dt;
    h.y += h.vy * dt;
    if (h.x < HAZARD_RADIUS || h.x > ARENA.width - HAZARD_RADIUS) h.vx *= -1;
    if (h.y < HAZARD_RADIUS || h.y > ARENA.height - HAZARD_RADIUS) h.vy *= -1;
    h.x = clamp(h.x, HAZARD_RADIUS, ARENA.width - HAZARD_RADIUS);
    h.y = clamp(h.y, HAZARD_RADIUS, ARENA.height - HAZARD_RADIUS);
  }

  // Collect orbs.
  for (let i = s.orbs.length - 1; i >= 0; i--) {
    const o = s.orbs[i];
    if (dist(o, s.player) < PLAYER_RADIUS + ORB_RADIUS) {
      s.orbs.splice(i, 1);
      s.score += 1;
      s.best = Math.max(s.best, s.score);
      s.events.push({ type: 'collect', x: o.x, y: o.y });
      s.orbs.push(spawnPoint(s, ORB_RADIUS));
      if (s.score % 5 === 0) s.hazards.push(spawnHazard(s)); // difficulty ramp
    }
  }

  // Hazard hits.
  if (s.invulnerable === 0) {
    for (const h of s.hazards) {
      if (dist(h, s.player) < PLAYER_RADIUS + HAZARD_RADIUS) {
        s.lives -= 1;
        s.invulnerable = INVULNERABLE_SECONDS;
        s.events.push({ type: 'hit', x: s.player.x, y: s.player.y });
        if (s.lives <= 0) {
          s.phase = 'over';
          s.events.push({ type: 'gameover', x: s.player.x, y: s.player.y });
        }
        break;
      }
    }
  }
  return s;
}

/** Public snapshot for HUDs and tests (no internal RNG state). */
export function snapshot(s: RunState) {
  return {
    phase: s.phase,
    score: s.score,
    best: s.best,
    lives: s.lives,
    time: Math.round(s.time * 100) / 100,
    player: { ...s.player },
    orbs: s.orbs.map((o) => ({ ...o })),
    hazards: s.hazards.map((h) => ({ x: h.x, y: h.y })),
    invulnerable: s.invulnerable > 0,
  };
}
