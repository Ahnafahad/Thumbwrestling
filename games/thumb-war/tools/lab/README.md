# Thumb War lab

Try new numbers, see what they do to the fight, and look inside any bout frame by frame.
Nothing here changes the game: the shipped numbers stay in `packages/sim/src/config.ts`, and only an approved change goes there.

Run everything from `games/thumb-war` (once: `npm ci`). In the examples, `lab` stands for `node tools/lab/src/cli.ts`.

## Try an idea in four steps

**1. Start a proposal.** This creates `tools/lab/proposals/longer-lunge.json`.

```
lab new longer-lunge
```

**2. Write only the numbers you want to change.** Everything else keeps its shipped value.

```json
{
  "$schema": "./proposal.schema.json",
  "format": "thumb-war/proposal@1",
  "id": "longer-lunge",
  "title": "Lunge reaches a bit farther but costs more",
  "status": "DRAFT",
  "config": { "moves": { "lunge": { "dispMax": 520, "cost": 15 } } },
  "styles": { "trapArtist": { "maxGrip": 92 } },
  "reasons": { "moves.lunge.dispMax": "Lunge feels short from the start position" }
}
```

- `lab numbers` lists every number with its shipped value, meaning, unit and allowed range. `lab numbers pin` filters the list.
- All numbers are whole numbers. Times are in frames (60 = 1 second). Regen and drain are in 1/600 Grip per frame, so 10 means 1 Grip per second.
- `status` is `DRAFT`, `PROPOSAL`, or `EXAMPLE, NOT DESIGN`.
- An editor that understands JSON Schema (VS Code does) suggests names and flags values out of range as you type.

**3. Check it** (about 2 seconds).

```
lab check tools/lab/proposals/longer-lunge.json
```

You get either a list of everything to fix, or a report on whether thumbs can still touch, pin and reverse.

**4. Compare it** (about 15–30 seconds for 20,000 fights per side).

```
lab compare tools/lab/proposals/longer-lunge.json
```

The report is saved in `tools/lab/reports/longer-lunge/`: `compare.md` to read, `compare.json` for tools.

| Option | Use |
|---|---|
| `--bouts 4000` | a faster, rougher answer (the report says "Draft run") |
| `--baseline other.json` | compare against another proposal instead of the shipped numbers |
| `--seed 2` | the same comparison with different fights; a real effect shows up again |

There is a finished example: [the proposal](proposals/example-g1-geometry.json) and [its report](reports/example-g1-geometry/compare.md). It copies a few measurements from the research to show the tool. **It is not a design.**

## Read the geometry check

| Verdict | Meaning |
|---|---|
| OK | everything was reachable with room to spare |
| OK WITH WARNINGS | playable; read each warning and decide if you meant it |
| BROKEN | something basic is impossible, such as touching, pinning, or kicking out |

- **Contact:** for each attack, the eight values are swipe lengths 0–7 from the start position. **+40** hits with 40 units to spare. **-40** misses by 40. "Set-up moves needed" is how many moves come first when it can't hit directly.
- **Pins:** each row is a way to open the opponent up. "Spare time" is how much later the pin could have landed. 0–2 frames means only perfect timing works.
- **Kick-out window:** how many frames of the count a flick would work on, for different Grip.
- The check plays thousands of scripted moves through the real rules. "Not found" means none of them worked. It is strong evidence, not proof.
- The opponent stands still in the contact table. It answers "can it reach?", not "will it work on a person?".

The shipped numbers give `OK WITH WARNINGS`. The space numbers first sketched in bible §4.2 (bases at ±1000) give `BROKEN`: at full stretch the tips stay 300 apart and contact needs less than 160.

## Read the comparison

1. **Result** has the three balance gates from bible §16.4 and the geometry verdict. "Too close to call" means the true value could be on either side of the limit, so run more bouts.
2. **Read this first** lists reasons to doubt the result. Don't skip it.
3. **What changed in the fights** gives baseline, proposal and difference. The range in brackets is the 95% confidence interval. "Clear? Yes" means chance is an unlikely explanation. It does not mean the change is big or good: with 20,000 bouts even tiny differences are clear, so look at the size.

**The bots are not people.** They do read the numbers in your proposal: move costs, distances, contact, late costs and offset bases. So a proposal is no longer judged by bots playing the old numbers. A few things they still handle poorly:

- They throw Flanks from straight ahead when the bases face each other, and most of those miss.
- They ignore how much a Tuck shrinks contact.
- They never pause to regenerate Grip after Opening Clash.
- With offset bases they follow a different plan (line up, then Lunge or Flank), so part of any difference comes from that plan.

If your proposal touches one of these, the report says so. Trust the geometry check there, and try the change on a phone.

## Look inside a fight

```
lab replay --p1 hustler --p2 lightning --seed 11 --out my-fight.json
lab inspect
```

Open the address it prints (it only works on your own computer), then open the file. Two examples are linked on the start page.

![Replay inspector](docs/inspector.png)

- **Play**, change speed, drag along the timeline, or type a frame number. Arrow keys step 1 frame, with Shift 10. `E` jumps to the next event.
- The view is from above, P1 at the bottom. Two tip circles touch exactly when the rules count contact. A dashed red ring means "open to a pin". A solid one means the pin ring is lit. The white arrow is the travel still to come.
- The side panels show state, startup / active / recovery (S / A / R), the input on that frame, Grip and Grit. During a pin they show the kick-out arc.
- **Compare with B** draws a second replay with dashed lines, names the first frame that differs and says why. `D` jumps there.

To see the same button presses under your numbers:

```
lab replay --from my-fight.json --proposal tools/lab/proposals/longer-lunge.json --out my-fight-b.json
```

The bots did not react to the new numbers in that replay. For a fight where they do, use `lab replay --seed 11 --proposal …` without `--from`.

`lab check <proposal> --replays some-folder` saves one replay for most attacks and pin openings in the report, so you can watch how each one works.

## For engineers

- **How numbers are swapped:** the sim reads `CONFIG` and `STYLES` when it runs. `withProposal(proposal, fn)` puts the proposal in, runs one synchronous function, and always restores. `packages/sim` is unchanged. Tests prove the golden replays still match after a proposal has run.
- **Replays:** the inspector and `lab diff a.json b.json` read plain replays (bible §13.3 as JSON), golden files (inspector only) and lab replays. A lab replay also stores its proposal, a hash of all numbers, and checksums every 30 frames, so a replay that no longer matches this build is reported.
- **`lab diff`** exits with 0 when identical, 1 when different. "Same inputs and same numbers but a different result" is a determinism bug.
- **Bots:** `packages/bots` must read `CONFIG` and `STYLES` when it runs and never copy a number. `test/bots.test.ts` checks this with unusual proposals.
- **The baseline equals the balance tool:** same bouts, seeds and summary as `npm run balance` with the same `--bouts` and `--seed`. Results do not depend on the number of worker threads.
- **After adding a number to `config.ts`:** describe it in `src/numbers.ts`, then run `lab schema`. A test fails until you do.
- **Tests:** `npx vitest run tools/lab/test`, `npx tsc -p tools/lab/tsconfig.json`, and `npx playwright test -c tools/lab/playwright.config.ts --trace off`. The root `npm test` includes the first; the root typecheck covers only `src`.

## Limits

- A proposal changes numbers, not rules. For example, reach is one circle around the base; a thumb that reaches farther forward than sideways needs a rule change.
- The clock can be retimed, but a bout can never be longer than 30 seconds (bible pillar 3).
- Bot personalities are not part of a proposal, so both sides of a comparison always use the same bots.
- The geometry check in a comparison uses the Classic style. For others: `lab check <proposal> --styles quickSlip,heavyKnuckle`.
