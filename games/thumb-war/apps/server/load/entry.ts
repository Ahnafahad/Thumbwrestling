// The real Worker plus counters, for the load test only (never deployed; wrangler's main is src/index.ts).
import worker from '../src/index.ts';
import { MatchmakerDO as RealMatchmaker } from '../src/matchmaker.ts';
import { PlayerDO as RealPlayer } from '../src/player.ts';
import { RoomDO as RealRoom } from '../src/room.ts';

const zero = () => ({ objects: 0, fetches: 0, messages: 0, alarms: 0, rowsRead: 0, rowsWritten: 0, bytesWritten: 0, busyMs: 0 });
const stats: Record<string, ReturnType<typeof zero>> = { room: zero(), matchmaker: zero(), player: zero() };

/** Counts the documented billing units: get = row read, put / delete / setAlarm = row written. */
function counted(ctx: any, s: ReturnType<typeof zero>) {
  const storage = new Proxy(ctx.storage, {
    get(t, k) {
      // PlayerDO uses the synchronous API; each profile is one row.
      if (k === 'kv') {
        return {
          get: (key: string) => (s.rowsRead++, t.kv.get(key)),
          put: (key: string, v: any) => (s.rowsWritten++, (s.bytesWritten += JSON.stringify(v).length), t.kv.put(key, v)),
        };
      }
      const f = t[k];
      if (typeof f !== 'function') return f;
      return async (...args: any[]) => {
        if (k === 'get' || k === 'getAlarm') s.rowsRead++;
        if (k === 'put' && typeof args[0] === 'object') s.rowsWritten += Object.keys(args[0]).length;
        else if (k === 'put' || k === 'delete' || k === 'setAlarm') s.rowsWritten++;
        // deleteAll isn't priced in the docs; assume the worst, one row per key.
        if (k === 'deleteAll') s.rowsWritten += (await t.list()).size;
        return f.apply(t, args);
      };
    },
  });
  return new Proxy(ctx, {
    get(t, k) {
      if (k === 'storage') return storage;
      const v = t[k];
      return typeof v === 'function' ? v.bind(t) : v;
    },
  });
}

function instrument(Base: any, name: string, methods: Record<string, 'fetches' | 'messages' | 'alarms'>) {
  const s = stats[name]!;
  const timed = (kind: 'fetches' | 'messages' | 'alarms', method: string) =>
    async function (this: any, ...args: any[]) {
      s[kind]++;
      const t0 = Date.now();
      try {
        return await Base.prototype[method].apply(this, args);
      } finally {
        s.busyMs += Date.now() - t0;
      }
    };
  class Counted extends Base {
    constructor(ctx: any, env: any) {
      super(ctx, env);
      s.objects++;
      Object.defineProperty(this, 'ctx', { value: counted(ctx, s) });
    }
  }
  for (const [method, kind] of Object.entries(methods)) Object.assign(Counted.prototype, { [method]: timed(kind, method) });
  return Counted as any;
}

const SOCKET_OBJECT = { fetch: 'fetches', webSocketMessage: 'messages', alarm: 'alarms' } as const;
export const RoomDO = instrument(RealRoom, 'room', SOCKET_OBJECT);
export const MatchmakerDO = instrument(RealMatchmaker, 'matchmaker', SOCKET_OBJECT);
export const PlayerDO = instrument(RealPlayer, 'player', { create: 'fetches', read: 'fetches', run: 'fetches', recordMatch: 'fetches' });
export default {
  fetch(req: Request, env: any) {
    if (new URL(req.url).pathname === '/__stats') return Response.json(stats);
    return (worker as any).fetch(req, env);
  },
};
