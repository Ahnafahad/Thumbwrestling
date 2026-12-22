// Voice limiting with priorities. Pure bookkeeping; the engine stops the stolen voice.

export interface Admit { ok: boolean; id?: number; steal?: number }

interface Voice { id: number; sound: string; priority: number; order: number }

export class VoicePool {
  private readonly voices = new Map<number, Voice>();
  private nextId = 1;

  readonly maxVoices: number;
  readonly maxPerSound: number;

  constructor(maxVoices = 24, maxPerSound = 4) {
    this.maxVoices = maxVoices;
    this.maxPerSound = maxPerSound;
  }

  get count(): number { return this.voices.size; }

  /**
   * Try to start a voice. Over the per-sound cap, the oldest instance of that sound is stolen. Over the total cap,
   * the lowest-priority (then oldest) voice is stolen if its priority ≤ the newcomer's, else the newcomer is dropped.
   */
  admit(sound: string, priority: number): Admit {
    let steal: number | undefined;
    const same = [...this.voices.values()].filter((v) => v.sound === sound);
    if (same.length >= this.maxPerSound) {
      steal = same.reduce((a, b) => (b.order < a.order ? b : a)).id;
    } else if (this.voices.size >= this.maxVoices) {
      const victim = [...this.voices.values()].reduce((a, b) =>
        b.priority < a.priority || (b.priority === a.priority && b.order < a.order) ? b : a);
      if (victim.priority > priority) return { ok: false };
      steal = victim.id;
    }
    if (steal !== undefined) this.voices.delete(steal);
    const id = this.nextId++;
    this.voices.set(id, { id, sound, priority, order: id });
    return steal === undefined ? { ok: true, id } : { ok: true, id, steal };
  }

  release(id: number): void { this.voices.delete(id); }

  clear(): void { this.voices.clear(); }
}
