// Ducking bookkeeping: each active ducker (an announcer voice) asks for a depth per bus; the deepest wins.
// The engine applies the target to a dedicated duck gain node, so ducking never overwrites the volume setting.

export type DuckBus = 'music' | 'crowd' | 'sfx';

export class DuckController {
  private readonly active = new Map<string, Partial<Record<DuckBus, number>>>();

  add(id: string, depthsDb: Partial<Record<DuckBus, number>>): void { this.active.set(id, depthsDb); }

  remove(id: string): void { this.active.delete(id); }

  targetDb(bus: DuckBus): number {
    let t = 0;
    for (const d of this.active.values()) t = Math.min(t, d[bus] ?? 0);
    return t;
  }

  clear(): void { this.active.clear(); }
}
