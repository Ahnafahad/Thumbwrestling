# @thumb-war/input

Pure gesture recognizer and view-relative mapping that turn touches and keys into the game's
1-byte-per-frame inputs (bible §5.2, §6.1, §13.3). No DOM, no clocks: same samples, same bytes.

- `byte.ts`: the byte layout `dir(3) | tier(1) | level(3) | act(1)` and the `ACTION` / `FLICK` sentinels.
  **Sim contract:** `FLICK` is kick-out only and is ignored when not pinned; `ACTION` (tap or Space) pins
  when the ring is lit and kicks out when pinned. A full-tier byte with the same direction during startup
  frames 1–3 of a half move is an upgrade, not a new move.
- `mapping.ts`: §6.1 table for Side Profile (default) and Over-the-Knuckle; left-hand mode mirrors the swipe.
- `recognizer.ts`: commit at 4 mm, upgrade at 11 mm inside 50 ms, tap < 4 mm and < 180 ms, flick ≥ 6 mm up in
  120 ms, 24 px edge margin, distances normalised to a 70 mm reference phone. All numbers in `DEFAULT_CONFIG` are `[TUNE]`.
- `keyboard.ts`: WASD/arrows (screen-relative, same mapping), Shift = full tier, Space = action.
- `queue.ts`: one byte per sim frame; an upgrade replaces its pending commit.

Swipe *length* within a tier (the 8 levels) is projected from travel plus speed at the moment the move commits,
because the half move starts before the finger lifts.

`npm test` (43 unit and property tests), `npm run typecheck`.
