# B2 · Biomechanical Motion to In-Game Move Mapping

**Sources:**
- Biomechanics videos: `ZafGjxQxe8I.mp4` (30 fps), `b-05riM9YaI.mp4` (12 fps), `P4WPk5mUr8I.mp4` (29.97 fps).
- Prior research reused: [B1-range-of-motion.md](B1-range-of-motion.md) (joint ROM & functional drivers) and [G1-grip-geometry.md](G1-grip-geometry.md) (key poses & clasp tilt).
- Game move definitions: [`00-GAME-BIBLE.md`](../00-GAME-BIBLE.md) §4.3.

---

## Move-by-Move Joint Mapping

| Move (§4.3) | Primary Joint Motions (Observed / Biomechanical) | Anticipation Pose (Wind-up) | Follow-through |
|---|---|---|---|
| **Jab** *(half up, S=4f, A=4f, R=8/6f)* | Rapid **CMC palmar abduction → flexion/adduction** snap forward; **MCP** and **IP** stay nearly extended (`~10–20°`) to project tip quickly (`ZafGjxQxe8I` `00:24–00:27`; `P4WPk5mUr8I` `00:24–00:36`). | Compact **CMC extension (`~5–10°`)** and slight **MCP/IP extension** (`0–5°`), pulling tip back `~0.10–0.15 TL` (kept small so it reads distinct from Lunge). | Brief forward deceleration (`~0.05 TL`) and crisp **CMC recoil** back to neutral guard. |
| **Lunge** *(full up, S=12f, A=6f, R=22/14f)* | Full **CMC flexion + adduction + axial pronation** coupled with **MCP flexion (`30–35°`)** and **IP flexion (`15–20°`)** driving forward/downward across center (`ZafGjxQxe8I` `00:09–00:15`, `00:18–00:23`; `b-05riM9YaI` `02:51–03:49`). | Pronounced **retroposition wind-up**: **CMC extension (`~-15°`)**, **CMC abduction (`~50°`)**, **MCP (`~5°`)**, **IP (`~0°`)** (`ZafGjxQxe8I` `00:28–00:32`; `P4WPk5mUr8I` `01:00–01:08`; G1 `windup`). | On whiff: deep **CMC/MCP/IP over-flexion** toward the ring surface, exposing dorsal nail (vulnerable). On hit: `10–20°` clasp roll absorbs impact. |
| **Tuck** *(half down, S=2f, A=6f, R=6f)* | **CMC flexion/adduction** toward own radial palm + strong **MCP flexion (`~50°`)** + **IP flexion (`~65–80°`)** (`b-05riM9YaI` `02:51–03:10`; `P4WPk5mUr8I` `00:50–00:56`). | Minimal (2 f): slight **CMC palmar lift (`~5°`)** before snapping into tight curl against index MCP. | Holds low curled guard (`z ≈ -0.65 TL` from neutral), then uncurls via **IP/MCP extension** to neutral. |
| **Retreat** *(full down, S=4f, A=8f, R=12f)* | **CMC extension (retroposition)** + **CMC radial abduction** + **MCP/IP extension (`0–5°`)** (`ZafGjxQxe8I` `00:28–00:32`; `P4WPk5mUr8I` `01:00–01:08`), pulling thumb back toward own knuckle/wrist. | Brief **CMC/MCP micro-flexion (`~5–10°`)** downward to load extensor tendons. | Full retroposition hold (`~-0.35 to -0.40 TL` back) with slight wrist extension (`5–10°`) before returning to neutral. |
| **Step** *(half L/R, S=3f, A=5f, R=7f)* | **CMC radial abduction** (outward) or **CMC palmar adduction/flexion** (inward across palm), with **MCP/IP** steady at `10–15°` (`ZafGjxQxe8I` `00:02–00:05`, `00:18–00:23`; `b-05riM9YaI` `01:38–02:05`). | Subtle **1–2 f opposite-side CMC micro-tilt (`~5°`)** before lateral sweep. | Crisp lateral settle (`±0.20 TL`) with slight CMC axial rotation. |
| **Flank** *(full L/R, S=8f, A=8f, R=16f)* | Wide **CMC circumduction / opposition arc** (**radial abd → palmar abd → axial pronation + flexion**; `ZafGjxQxe8I` `00:09–00:15`; `b-05riM9YaI` `03:30–03:49`) hooking forward (`+80` reach) with **MCP (`25–30°`)** and **IP (`15–20°`)** flexion. | Wide **CMC radial/palmar abduction (`~50–55°`)** + slight **CMC extension**, cocking thumb outward before arcing in. | On whiff: over-rotated across center with `10–15°` forearm pronation, exposing lateral flank (vulnerable). |
| **Counter** *(S=2f, A=6f, R=20f whiff)* | Explosive **CMC palmar abduction + flexion** directly into incoming vector (`ZafGjxQxe8I` `00:24–00:27`), braced by isometric **MCP (`20–25°`)** and **IP (`10–15°`)** flexion. | Minimal (2 f): sharp **MCP/IP stiffening** and `~5°` CMC cocking toward attacker. | On Parry: `10–20°` clasp roll + upright hold. On whiff: forward over-extension into 20 f vulnerable recovery. |
| **Pin** *(S=6f, R=24f whiff)* | **CMC adduction + flexion + pronation** + **MCP flexion (`~35°`)** + **IP flexion (`~20–30°`)** (`b-05riM9YaI` `02:51–03:10`; `P4WPk5mUr8I` `00:54–00:58`), clamping distal pad onto opponent's dorsal nail/IP. | Brief **CMC lift / MCP extension (`~10°`)** over target before clamping down. | Sustained isometric **IP/MCP flexion** (`z ≈ -0.60 TL`) + `10–20°` wrist pronation; on whiff, slams fist surface and bounces into 24 f recovery. |
| **Kick-out** *(flick up while pinned)* | Rapid **CMC extension + radial abduction (`~50–55°`)** + **MCP/IP extension** + lateral **CMC supination twist** (`ZafGjxQxe8I` `00:28–00:32`; `P4WPk5mUr8I` `01:00–01:08`), paired with `15–40°` clasp roll (G1). | Brief **downward/inward load** (micro-flexion against pin pressure) immediately before upward/lateral pry. | Explosive snap back to upright retroposition (`CMC abd ~50°`, `IP ~35°` recoil) as thumbs separate. |

---

```json
{
  "job": "B2",
  "moves": [
    {
      "move": "Jab",
      "joint_motions": ["CMC palmar abduction to flexion/adduction snap", "MCP/IP held nearly extended (10-20 deg)"],
      "anticipation_pose": "Compact CMC extension (5-10 deg) and slight MCP/IP extension, pulling tip back ~0.10-0.15 TL",
      "follow_through": "Brief ~0.05 TL forward deceleration and immediate CMC recoil to neutral"
    },
    {
      "move": "Lunge",
      "joint_motions": ["CMC flexion + adduction + axial pronation", "MCP flexion (30-35 deg)", "IP flexion (15-20 deg)"],
      "anticipation_pose": "Pronounced retroposition wind-up: CMC extension (-15 deg), CMC abduction (50 deg), MCP (5 deg), IP (0 deg)",
      "follow_through": "On whiff: deep CMC/MCP/IP over-flexion exposing dorsal nail; on hit: 10-20 deg clasp roll"
    },
    {
      "move": "Tuck",
      "joint_motions": ["CMC flexion/adduction toward radial palm", "MCP flexion (~50 deg)", "IP flexion (65-80 deg)"],
      "anticipation_pose": "Minimal 2f CMC palmar lift (~5 deg) before curling",
      "follow_through": "Low curled guard against index MCP (z ~ -0.65 TL), then IP/MCP extension to neutral"
    },
    {
      "move": "Retreat",
      "joint_motions": ["CMC extension (retroposition)", "CMC radial abduction", "MCP/IP extension (0-5 deg)"],
      "anticipation_pose": "Brief CMC/MCP micro-flexion (5-10 deg) to load extensors",
      "follow_through": "Full retroposition hold (~-0.35 to -0.40 TL back) with 5-10 deg wrist extension"
    },
    {
      "move": "Step",
      "joint_motions": ["CMC radial abduction (outward) or palmar adduction (inward)", "MCP/IP steady (10-15 deg)"],
      "anticipation_pose": "Subtle 1-2f opposite-side CMC micro-tilt (~5 deg)",
      "follow_through": "Crisp lateral settle (+/-0.20 TL) with slight CMC axial rotation"
    },
    {
      "move": "Flank",
      "joint_motions": ["Wide CMC circumduction/opposition arc (radial abd -> palmar abd -> pronation + flexion)", "MCP flexion (25-30 deg)", "IP flexion (15-20 deg)"],
      "anticipation_pose": "Wide CMC radial/palmar abduction (50-55 deg) and slight CMC extension cocking outward",
      "follow_through": "On whiff: over-rotated across center with 10-15 deg forearm pronation, exposing lateral flank"
    },
    {
      "move": "Counter",
      "joint_motions": ["Explosive CMC palmar abduction + flexion into incoming vector", "Isometric MCP (20-25 deg) and IP (10-15 deg) brace"],
      "anticipation_pose": "Minimal 2f MCP/IP stiffening and ~5 deg CMC cocking toward attacker",
      "follow_through": "On parry: 10-20 deg clasp roll and upright hold; on whiff: forward over-extension"
    },
    {
      "move": "Pin",
      "joint_motions": ["CMC adduction + flexion + pronation", "MCP flexion (~35 deg)", "IP flexion (20-30 deg)"],
      "anticipation_pose": "Brief CMC lift / MCP extension (~10 deg) above target",
      "follow_through": "Sustained isometric IP/MCP clamp (z ~ -0.60 TL) with 10-20 deg wrist pronation; on whiff, bounces off fist"
    },
    {
      "move": "Kick-out",
      "joint_motions": ["Rapid CMC extension + radial abduction (50-55 deg)", "MCP/IP extension", "CMC supination twist + 15-40 deg clasp roll"],
      "anticipation_pose": "Brief downward/inward micro-flexion load against pin pressure",
      "follow_through": "Explosive snap back to upright retroposition as thumbs separate"
    }
  ]
}
```
