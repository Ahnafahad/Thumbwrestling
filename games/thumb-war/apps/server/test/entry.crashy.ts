// The real Worker, except that PlayerDO can be told to fail payouts: `before` it saves (never paid)
// or `after` (paid, but the answer is lost). Test-only entry; wrangler's main is src/index.ts.
import worker from '../src/index.ts';
import { PlayerDO as Real } from '../src/player.ts';
export { MatchmakerDO, RoomDO } from '../src/index.ts';

const faults = new Map<string, { left: number; when: string }>();
export class PlayerDO extends Real {
  override applyResult(r: Parameters<Real['applyResult']>[0]) {
    const f = faults.get(r.playerId);
    const fail = f !== undefined && f.left-- > 0;
    if (fail && f.when === 'before') throw new Error('injected');
    const reply = super.applyResult(r);
    if (fail) throw new Error('injected');
    return reply;
  }
}
export default {
  fetch(req: Request, env: any) {
    const u = new URL(req.url);
    if (u.pathname !== '/__fault') return (worker as any).fetch(req, env);
    faults.set(u.searchParams.get('player')!, { left: Number(u.searchParams.get('n')), when: u.searchParams.get('when')! });
    return new Response('ok');
  },
};
