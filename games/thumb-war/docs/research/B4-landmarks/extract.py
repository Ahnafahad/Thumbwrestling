"""Run from repo root with ffmpeg on PATH and hand_landmarker.task in sys.prefix."""
import json
import subprocess
import sys
from pathlib import Path

import mediapipe as mp
import numpy as np
from mediapipe.tasks.python import vision

OUT = Path(__file__).parent
HD, SD = "xyCXJSDTTSk", "sX57NNwIHPo"
# Source frame intervals [first, stop), source pixel crops x,y,w,h
CLIPS = [
    (HD, 1075, 1125, (420, 0, 980, 960)),
    (HD, 5325, 5375, (480, 120, 840, 780)),
    (HD, 5925, 6100, (560, 140, 900, 940)),
    (HD, 7225, 7450, (300, 160, 1080, 920)),
    (HD, 7575, 7750, (420, 140, 920, 940)),
    (HD, 8625, 8700, (540, 460, 660, 620)),
    (SD, 1980, 2068, (0, 60, 320, 180)),
    (SD, 2968, 3000, (0, 0, 320, 240)),
]
CHAINS = [[0, i, i+1, i+2, i+3] for i in range(1, 21, 4)]
NAMES = ["thumb", "index", "middle", "ring", "pinky"]


def angle(a, b, c):
    u, v = np.subtract(b, a), np.subtract(c, b)
    return round(float(np.degrees(np.arctan2(np.linalg.norm(np.cross(u, v)), u @ v))), 1)


assert angle([0,0,0], [1,0,0], [2,0,0]) == 0 and angle([0,0,0], [1,0,0], [1,0,1]) == 90


def measure(points, side, crop):
    x, y, w, h = crop
    p = np.array([[x+w*q.x, y+h*q.y, w*q.z] for q in points]).round(2)
    if side.score < .6 or p.shape != (21, 3) or not np.isfinite(p).all():
        return
    if np.any(abs((p[:, :2]-[x,y])/[w,h]-.5) > .55):
        return
    bones = np.linalg.norm(np.diff(p[CHAINS], axis=1), axis=2)
    if bones.min() < .035*bones.max() or bones.max() < .08*min(w,h):
        return
    bends = {name: [angle(*chain[i:i+3]) for i in range(3)]
             for name, chain in zip(NAMES, p[CHAINS])}
    if max(bends["thumb"]) > 115 or max(map(max, bends.values())) > 155:
        return
    return dict(side=side.category_name, score=round(side.score, 4),
                xyz=p.tolist(), degrees=bends)


# Source-specific overlay review. Keep only the wrestling hand with a
# plausible thumb trace. Coordinates distinguish simultaneous detections.
def reviewed(first, i, hand):
    wrist = hand["xyz"][0][0]
    tip_y = hand["xyz"][4][1]
    if first == 2968:
        return i in (2977, 2979, 2982, 2985, 2986, 2987) and wrist < 140
    if first == 1075:
        return 1103 <= i <= 1106 and tip_y < 400
    if first == 7225:
        return i in (7269, 7271, 7272, 7273, 7274, 7275, 7277, 7323,
                     7370, 7371, 7412, 7413, 7414) and wrist < 890 and tip_y < 550
    if first == 7575:
        return (7672 <= i <= 7680 or 7718 <= i <= 7723) and 330 < tip_y < 530
    return False



def extract(video, first, stop, crop):
    fps, scale = (25, 1) if video == HD else (30000/1001, 3)
    x, y, w, h = crop
    vf = f"crop={w}:{h}:{x}:{y},scale={w*scale}:{h*scale}"
    cmd = ["ffmpeg", "-loglevel", "error", "-ss", str(first/fps), "-i",
           f"videos/{video}.mp4", "-vf", vf, "-frames:v", str(stop-first),
           "-pix_fmt", "rgb24", "-f", "rawvideo", "-"]
    options = vision.HandLandmarkerOptions(
        base_options=mp.tasks.BaseOptions(model_asset_path=str(Path(sys.prefix)/"hand_landmarker.task")),
        running_mode=vision.RunningMode.VIDEO, num_hands=2,
        min_hand_detection_confidence=.15, min_hand_presence_confidence=.3)
    frames = []
    raw = 0
    with vision.HandLandmarker.create_from_options(options) as model, subprocess.Popen(cmd, stdout=subprocess.PIPE) as proc:
        for i in range(first, stop):
            data = proc.stdout.read(w*h*scale**2*3)
            rgb = np.frombuffer(data, np.uint8).reshape(h*scale, w*scale, 3)
            ms = round(i*1000/fps)
            result = model.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb), ms)
            raw += bool(result.hand_landmarks)
            hands = [measure(p, s[0], crop) for p, s in zip(result.hand_landmarks, result.handedness)]
            frames.append(dict(frame=i, ms=ms, hands=[h for h in hands if h and reviewed(first, i, h)]))
        if proc.wait():
            raise RuntimeError("ffmpeg failed")
    obj = dict(video=video, fps=fps, crop=crop, raw_frames=raw, frames=frames)
    path = OUT/f"{video}-{first}-{stop}.json"
    path.write_text(json.dumps(obj, separators=(",", ":"), allow_nan=False))
    print(first, raw, sum(bool(f["hands"]) for f in frames), flush=True)


if __name__ == "__main__":
    for clip in CLIPS:
        extract(*clip)

