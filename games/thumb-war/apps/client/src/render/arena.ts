// The arena (ART_DIRECTION §1, §5): a toy wrestling ring on a table under one hot overhead spot,
// a cool crowd-side fill, low hemisphere ambient, dark crowd silhouettes and bokeh.
// World units are metres; the ring is 0.5 m across. Everything here is static except the spot,
// whose intensity and cone are driven by the bout phase (Sweaty Palms tightens the light).

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { inkHull, PALETTE, toon } from './style';

export type Arena = {
  group: THREE.Group;
  spot: THREE.SpotLight;
  cone: THREE.Mesh;
  /** 0 = Opening Clash, 1 = Sweaty Palms, 2 = Sudden Grip. */
  setTension(level: number): void;
  setMirrored(m: boolean): void;
  /**
   * @param linear true when the frame goes through the HDR composer (high tier). Additive layers
   * then add in linear light instead of display space, so the light cone needs ~1/4 the opacity
   * to look the same; at full opacity it covered the whole frame in a brown haze.
   */
  update(t: number, reducedMotion: boolean, linear?: boolean): void;
};

/** Matches the cone's look between display-space (low/medium) and linear HDR (high) blending. [TUNE] */
export const CONE_LINEAR_GAIN = 0.25;

export type ArenaQuality = { shadowMap: number; crowd: number; bokeh: number };

function lcg(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

function logoTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 512;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#efe4d0';
  c.fillRect(0, 0, 512, 512);
  c.strokeStyle = 'rgba(74,38,24,0.28)';
  c.lineWidth = 8;
  c.strokeRect(20, 20, 472, 472);
  c.strokeStyle = 'rgba(74,38,24,0.12)';
  c.lineWidth = 3;
  c.beginPath();
  c.arc(256, 256, 150, 0, Math.PI * 2);
  c.stroke();
  c.fillStyle = '#c23b34';
  c.globalAlpha = 0.8;
  c.font = '900 84px Inter, system-ui, sans-serif';
  c.textAlign = 'center';
  c.fillText('THUMB', 256, 240);
  c.fillText('WAR', 256, 326);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  // The box's top face is UV-rotated 180° from P1's seat: flip v here, u in setMirrored().
  t.repeat.y = -1;
  t.offset.y = 1;
  return t;
}

function bokehSprite(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.62, 'rgba(255,255,255,0.8)');
  g.addColorStop(0.78, 'rgba(255,255,255,0.25)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(cv);
}

export function createArena(q: ArenaQuality): Arena {
  const group = new THREE.Group();
  group.name = 'arena';
  const rnd = lcg(11);
  const size = 0.5, h = size / 2 - 0.014;

  // ring floor: canvas top, navy apron sides
  const logo = logoTexture();
  const canvasMat = toon(0xffffff, { map: logo });
  const apron = toon(PALETTE.apron);
  const floor = new THREE.Mesh(new RoundedBoxGeometry(size, 0.035, size, 3, 0.008), [apron, apron, canvasMat, apron, apron, apron]);
  floor.position.y = -0.0175;
  floor.receiveShadow = true;
  group.add(floor);
  inkHull(floor, 0.002);

  // turnbuckles, posts and ropes, merged per material to stay inside the draw-call budget
  const posts: THREE.BufferGeometry[] = [];
  const pads = new Map<number, THREE.BufferGeometry[]>();
  for (const [x, z, col] of [[h, h, PALETTE.ropeRed], [-h, -h, PALETTE.ropeBlue], [h, -h, PALETTE.ropeCream], [-h, h, PALETTE.ropeCream]] as const) {
    posts.push(new THREE.CylinderGeometry(0.008, 0.01, 0.12, 14).translate(x, 0.06, z));
    const pad = new RoundedBoxGeometry(0.026, 0.085, 0.026, 3, 0.01).translate(x, 0.07, z);
    pads.set(col, [...(pads.get(col) ?? []), pad]);
  }
  const addMerged = (geos: THREE.BufferGeometry[], color: number, ink: number) => {
    const mesh = new THREE.Mesh(mergeGeometries(geos)!, toon(color));
    mesh.castShadow = true;
    group.add(mesh);
    inkHull(mesh, ink);
  };
  addMerged(posts, 0x8e94a6, 0.0018);
  for (const [col, geos] of pads) addMerged(geos, col, 0.002);
  const sides = [[[h, h], [-h, h]], [[-h, h], [-h, -h]], [[-h, -h], [h, -h]], [[h, -h], [h, h]]] as const;
  [PALETTE.ropeRed, PALETTE.ropeCream, PALETTE.ropeBlue].forEach((col, k) => {
    const y = 0.035 + k * 0.025;
    const ropes = sides.map(([a, b]) => {
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(a[0], y, a[1]), new THREE.Vector3((a[0] + b[0]) / 2, y - 0.005, (a[1] + b[1]) / 2), new THREE.Vector3(b[0], y, b[1]));
      return new THREE.TubeGeometry(curve, 16, 0.0036, 8);
    });
    addMerged(ropes, col, 0.0014);
  });

  // table / floor around the ring
  const ground = new THREE.Mesh(new THREE.CircleGeometry(5, 48), toon(0x17111f));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.035;
  ground.receiveShadow = true;
  group.add(ground);

  // crowd: instanced silhouettes in a ring, two rows
  const dark = new THREE.MeshBasicMaterial({ color: PALETTE.crowd });
  const body = new THREE.CapsuleGeometry(0.07, 0.12, 2, 7), head = new THREE.SphereGeometry(0.06, 8, 5); // 64 tris: flat dark silhouettes, more segments are invisible
  const N = q.crowd;
  const bodies = new THREE.InstancedMesh(body, dark, N), heads = new THREE.InstancedMesh(head, dark, N);
  const m = new THREE.Matrix4(), one = new THREE.Quaternion();
  for (let i = 0; i < N; i++) {
    const row = i % 2;
    const a = (i / N) * Math.PI * 2 + rnd() * 0.06, r = 1.2 + row * 0.35 + rnd() * 0.12, s = 0.6 + rnd() * 0.3;
    const lift = row * 0.12;
    m.compose(new THREE.Vector3(Math.cos(a) * r, 0.04 + lift + rnd() * 0.03, Math.sin(a) * r), one, new THREE.Vector3(s, s, s));
    bodies.setMatrixAt(i, m);
    m.compose(new THREE.Vector3(Math.cos(a) * r, 0.2 * s + 0.06 + lift, Math.sin(a) * r), one, new THREE.Vector3(s, s, s));
    heads.setMatrixAt(i, m);
  }
  group.add(bodies, heads);

  // bokeh: camera flashes / stadium lights beyond the crowd (soft = painted depth)
  const BN = q.bokeh, pos = new Float32Array(BN * 3), col = new Float32Array(BN * 3);
  const tints = [0xff9a5a, 0xffd27a, 0xff6a55, 0x7aa8ff, 0xffe9c0].map((c) => new THREE.Color(c));
  for (let i = 0; i < BN; i++) {
    const a = rnd() * Math.PI * 2, r = 1.6 + rnd() * 1.4;
    pos.set([Math.cos(a) * r, 0.15 + rnd() * 1.2, Math.sin(a) * r], i * 3);
    const c = tints[Math.floor(rnd() * tints.length)];
    col.set([c.r, c.g, c.b], i * 3);
  }
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  bg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const bokehMat = new THREE.PointsMaterial({ size: 0.17, map: bokehSprite(), vertexColors: true, transparent: true, opacity: 0.42, depthWrite: false, fog: false });
  const bokeh = new THREE.Points(bg, bokehMat);
  group.add(bokeh);

  // lights: hard warm spot from above (the one shadow caster), cool crowd fill, low ambient
  const spot = new THREE.SpotLight(PALETTE.spot, 3.4, 2.6, 0.36, 0.35, 1.1);
  spot.position.set(0.04, 1.1, -0.06);
  spot.target.position.set(0, 0.06, 0);
  spot.castShadow = true;
  spot.shadow.mapSize.set(q.shadowMap, q.shadowMap);
  spot.shadow.bias = -0.0005;
  spot.shadow.radius = 3;
  spot.shadow.camera.near = 0.6;
  spot.shadow.camera.far = 1.4;
  group.add(spot, spot.target);
  const fill = new THREE.DirectionalLight(0x8fa6ff, 0.5);
  fill.position.set(-1, 0.45, 0.9);
  group.add(fill);
  group.add(new THREE.HemisphereLight(0x4a3a68, 0x120a18, 0.75));
  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(0.42, 1.1, 40, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffe2b8, transparent: true, opacity: 0.06, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }),
  );
  cone.position.set(0.02, 0.55, -0.03);
  group.add(cone);

  let tension = 0;
  return {
    group,
    spot,
    cone,
    setTension(level) {
      tension = level;
    },
    setMirrored(mirrored) {
      // Flip u by default (see logoTexture); left-hand mode mirrors the world root, which flips it back.
      logo.repeat.x = mirrored ? 1 : -1;
      logo.offset.x = mirrored ? 0 : 1;
    },
    update(t, reducedMotion, linear = false) {
      const targetAngle = [0.36, 0.3, 0.26][tension] ?? 0.36;
      spot.angle += (targetAngle - spot.angle) * 0.05;
      spot.intensity = [3.4, 3.8, 4.2][tension] ?? 3.4;
      const s = targetAngle / 0.36;
      cone.scale.set(s, 1, s);
      (cone.material as THREE.MeshBasicMaterial).opacity = (0.06 + tension * 0.012) * (linear ? CONE_LINEAR_GAIN : 1);
      bokehMat.opacity = reducedMotion ? 0.4 : 0.38 + 0.05 * Math.sin(t * 0.7);
    },
  };
}
