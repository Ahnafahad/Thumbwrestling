// The real Worker, except that PlayerDO can be told to fail payouts: `before` it saves (never paid)
// or `after` (paid, but the answer is lost). Test-only entry; wrangler's main is src/index.ts.
import worker from '../src/index.ts';
import { PlayerDO as Real } from '../src/player.ts';
export { MatchmakerDO, RoomDO } from '../src/index.ts';

const faults = new Map<string, { left: number; when: string }>();
export class PlayerDO extends Real {
  override recordMatch(r: Parameters<Real['recordMatch']>[0]) {
    const f = faults.get(this.stored()?.profile.playerId);
    const fail = f !== undefined && f.left-- > 0;
    if (fail && f.when === 'before') throw new Error('injected');
    const reply = super.recordMatch(r);
    if (fail) throw new Error('injected');
    return reply;
  }
  stored(): any {
    const s: any = this.ctx.storage.kv.get('player');
    return s && { record: s.record, profile: JSON.parse(s.profile) };
  }
}
export default {
  async fetch(req: Request, env: any) {
    const u = new URL(req.url);
    if (u.pathname === '/__stored') {
      const id = u.searchParams.get('player')!;
      const s = await env.PLAYER.get(env.PLAYER.idFromName(id)).stored();
      return s ? Response.json(s) : new Response('');
    }
    if (u.pathname !== '/__fault') return (worker as any).fetch(req, env);
    faults.set(u.searchParams.get('player')!, { left: Number(u.searchParams.get('n')), when: u.searchParams.get('when')! });
    return new Response('ok');
  },
};
