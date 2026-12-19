# B4 · Thumb War hand landmarks

**38 of 870 frames (4.4%) retained.** MediaPipe returned at least one hand in 588 frames (67.6%). No exact G1 thumb pose survived review. Keep G1 as the working reference. The sample favors upright thumbs and misses the most occluded contact poses.

## Coverage

Each rate counts source frames with at least one hand, once per frame. Raw precedes all filters. Kept includes visual screening. The first six clips are xyCXJSDTTSk (25 fps), the last two sX57NNwIHPo (30000/1001 fps). Times below are elapsed minutes and seconds, rounded for SD. File names use exact zero-based frames, end exclusive.

| Clip | View | Raw | Kept |
|---|---|---:|---:|
| [00:43–00:45](B4-landmarks/xyCXJSDTTSk-1075-1125.json) | Side clasp, tattooed forearm | 42/50 (84%) | 4/50 (8%) |
| [03:33–03:35](B4-landmarks/xyCXJSDTTSk-5325-5375.json) | Lunge behind ropes | 0/50 (0%) | 0/50 (0%) |
| [03:57–04:04](B4-landmarks/xyCXJSDTTSk-5925-6100.json) | Overhead dodge, pin and escape | 73/175 (41.7%) | 0/175 (0%) |
| [04:49–04:58](B4-landmarks/xyCXJSDTTSk-7225-7450.json) | Front clasp, feint through kickout | 193/225 (85.8%) | 13/225 (5.8%) |
| [05:03–05:10](B4-landmarks/xyCXJSDTTSk-7575-7750.json) | Low side view, ready through pin | 170/175 (97.1%) | 15/175 (8.6%) |
| [05:45–05:48](B4-landmarks/xyCXJSDTTSk-8625-8700.json) | Upright pair, board hides base | 75/75 (100%) | 0/75 (0%) |
| [01:06.07–01:09.00](B4-landmarks/sX57NNwIHPo-1980-2068.json) | Costumed thumbs and referee | 12/88 (13.6%) | 0/88 (0%) |
| [01:39.03–01:40.10](B4-landmarks/sX57NNwIHPo-2968-3000.json) | Side clasp before cut | 23/32 (71.9%) | 6/32 (18.8%) |

## Observed model output in degrees

Each observation is one retained hand in one frame. Adjacent frames are correlated. All 21 points are predicted together, including hidden fingers. The 62.1° thumb IP maximum comes from costumed frame 2979. Mask edges, blur and the cropped wrist make this a particularly uncertain extreme.

| Joint | Min | Median | Max | n |
|---|---:|---:|---:|---:|
| Thumb CMC | 2.2 | 17.1 | 35.9 | 38 |
| Thumb MCP | 0.2 | 5.2 | 30.3 | 38 |
| Thumb IP | 1.8 | 9.85 | 62.1 | 38 |
| Index MCP | 2.6 | 52.75 | 97.6 | 38 |
| Index PIP | 9.0 | 52.8 | 109.6 | 38 |
| Index DIP | 3.8 | 41.75 | 73.7 | 38 |
| Middle MCP | 9.0 | 64.8 | 111.8 | 38 |
| Middle PIP | 29.4 | 100.2 | 124.4 | 38 |
| Middle DIP | 36.1 | 53.6 | 129.1 | 38 |
| Ring MCP | 12.6 | 68.7 | 115.8 | 38 |
| Ring PIP | 39.6 | 112.15 | 141.0 | 38 |
| Ring DIP | 23.2 | 46.25 | 84.4 | 38 |
| Pinky MCP | 21.0 | 65.2 | 114.4 | 38 |
| Pinky PIP | 32.0 | 103.3 | 153.3 | 38 |
| Pinky DIP | 15.6 | 37.45 | 99.5 | 38 |

## Comparison with [G1](G1-grip-geometry.md)

G1 times use seconds plus frame number. For example, 04:01.08 is frame 6033. Triples are CMC flexion / MCP / IP in degrees. Agreement means absolute difference ≤15° per joint. A dash means no valid comparison. CMC is only a numerical proxy because the bend mixes flexion and abduction and loses the sign of extension.

| Pose | G1 frame time | G1 | B4 and verdict |
|---|---|---|---|
| Neutral | 05:04.00, 05:46.17 | 10 / 15 / 10 | — Background hand or thumb below board |
| Upright proxy for neutral | B4 frames 7718–7723 | 10 / 15 / 10 | 8.5 / 2.9 / 8.1 median, all agree numerically |
| Windup | 04:50.06 | −15 / 5 / 0 | — |
| Lunge | 03:34.00 | 35 / 30 / 15 | — |
| Side dodge | 03:59.08, 04:53.08 | 5 / 20 / 15 | — |
| Duck tuck | 04:52.00 | 40 / 50 / 65 | — |
| Feint | 04:49.19 | 22 / 20 / 12 | — |
| Pinning | 04:01.08, 05:08.13 | 38 / 35 / 20 | — |
| Pinned | 04:01.08 | 25 / 15 / 10 | — |
| Kickout | 04:57.00, 04:01.17 | 0 / 25 / 35 | — |

At 05:08.13 the rejected track gave 8.2 / 3.7 / 2.1, below G1 by 29.8 / 31.3 / 17.9°. Its tip ended below the ring. This illustrates tracking error, and cannot establish a pin disagreement. The six upright frames just after that contact are a separate visual proxy.

For fingers, the same six frames give the following comparison with G1’s near-hand neutral hook. A = agree, D = disagree by >15°. G1 used a bare-hand grip, while B4 shows a deep board clasp. The player correspondence is uncertain.

| Finger | G1 MCP / PIP / DIP | B4 medians | Verdict |
|---|---|---|---|
| Index | 40 / 90 / 55 | 90.2 / 81.55 / 61.95 | D / A / A |
| Middle | 45 / 95 / 60 | 99.9 / 121.45 / 50.95 | D / D / A |
| Ring | 50 / 95 / 60 | 98.2 / 138.7 / 43.95 | D / D / D |
| Pinky | 55 / 90 / 55 | 89.2 / 149.4 / 27.35 | D / D / D |

The largest differences are pinky PIP (+59.4°) and middle MCP (+54.9°). Overlapping fists obscure the finger joints. Foreshortening and inferred depth can make short segments turn sharply, especially at the pinky. These values are unsuitable as rig limits.

## Reproduction and interpretation

Run [extract.py](B4-landmarks/extract.py) from the repository root with Python 3.13, MediaPipe 1.5.0, NumPy 2.5.5 and FFmpeg on PATH. Place Google’s [Hand Landmarker float16 v1](https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task) at the environment root as hand_landmarker.task.

FFmpeg decodes AV1, crops in source pixels and scales SD 3×. Each clip starts a fresh VIDEO tracker with two hands allowed, detection threshold 0.15 and presence threshold 0.30. The script rejects handedness scores below 0.60, nonfinite or incomplete points, excessive crop overflow, tiny or collapsed skeletons and excessive bends. Handedness confidence only measures side classification. Overlay review excluded unrelated hands, posts, fingers labeled as thumbs and tracks ending below the board. The reviewed frame selections and spatial checks in reviewed() apply only to these clips and model run.

Each frame has a source index, rounded timestamp in ms and hands array, empty for misses or rejections. Each retained hand stores model side, score, xyz in MediaPipe order and degrees by digit. X and Y are full-frame pixels. Z is predicted wrist-relative depth scaled by crop width. It has no calibrated physical scale. Angles are unsigned changes of direction between consecutive segments, straight = 0°. Thumb chain 0–1–2–3–4 gives CMC/MCP/IP. Wrist 0 followed by the four landmarks starting at 5, 9, 13 or 17 gives MCP/PIP/DIP. Wrist-to-knuckle rays approximate metacarpals. Monocular projection, inferred Z and unseen joints can bias every angle even when the overlay looks plausible.
