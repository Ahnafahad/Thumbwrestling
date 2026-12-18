// Thumb War camera explorer in the chosen D3 style: "Inked Comic × Title Bout".
// Option 1 hands (warm ink outline, 3 hard cel tones, drawn creases) in option 3's arena
// (hard overhead spot, dark crowd, teal/coral team rims). Decision aid for D1 presets, not game code.
//   ?cam=<preset id>  start preset   ?still=1&t=<sec>  render one frame (screenshots)   ?masks=0
import * as THREE from 'three';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const q = new URLSearchParams(location.search);
const STILL = q.has('still');
let MASKS = q.get('masks') !== '0';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
let seed = 11;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: STILL });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const BG = 0x0d0a12;
scene.background = new THREE.Color(BG);
scene.fog = new THREE.Fog(BG, 1.1, 3.2);

// ---------- style kit ----------
const INK = 0x4a2618;
// three hard cel tones (option 1)
const ramp = new THREE.DataTexture(new Uint8Array([95, 95, 95, 255, 175, 175, 175, 255, 255, 255, 255, 255]), 3, 1);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true;
const toon = (color, extra) => new THREE.MeshToonMaterial({ color, gradientMap: ramp, ...extra });

function withRim(mat, color, strength) { // team rim light (bible §6.3, LOCKED)
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.rimColor = { value: new THREE.Color(color) };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 rimColor;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float rimF = smoothstep(0.62, 0.78, 1.0 - saturate(dot(normalize(vViewPosition), normal)));
        totalEmissiveRadiance += rimColor * rimF * ${strength.toFixed(2)};`);
  };
  mat.customProgramCacheKey = () => `rim${color}${strength}`;
  return mat;
}
const outlineMats = new Map();
function outline(mesh, worldThickness) { // inverted hull ink line
  const key = worldThickness.toFixed(5);
  if (!outlineMats.has(key)) {
    const m = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.thick = { value: worldThickness };
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float thick;')
        .replace('#include <project_vertex>', `
          vec4 wp = modelMatrix * vec4(transformed, 1.0);
          vec3 wn = normalize(mat3(modelMatrix) * normal);
          wp.xyz += wn * thick;
          vec4 mvPosition = viewMatrix * wp;
          gl_Position = projectionMatrix * mvPosition;`);
    };
    m.customProgramCacheKey = () => `ol${key}`;
    outlineMats.set(key, m);
  }
  const o = new THREE.Mesh(mesh.geometry, outlineMats.get(key));
  o.frustumCulled = false;
  mesh.add(o);
  return o;
}
const inkLine = new THREE.MeshBasicMaterial({ color: INK });

// Tube along a curve with a tapered radius and round caps: smooth, organic forms (no rigid segments).
function taperTube(points, r0, r1, seg = 28, rad = 14) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const geo = new THREE.TubeGeometry(curve, seg, 1, rad, false);
  const pos = geo.attributes.position;
  for (let i = 0; i <= seg; i++) {
    const c = curve.getPointAt(i / seg);
    const t = i / seg, r = THREE.MathUtils.lerp(r0, r1, t) * (1 + 0.08 * Math.sin(t * Math.PI));
    for (let j = 0; j <= rad; j++) {
      const k = i * (rad + 1) + j;
      const v = V(pos.getX(k), pos.getY(k), pos.getZ(k)).sub(c).multiplyScalar(r).add(c);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
  }
  return { geo, curve };
}
// Short ink crease arc around a tube at parameter t, centred on direction `side`.
function crease(curve, t, r, side, arc = 1.9, w = 0.0011) {
  const g = new THREE.TorusGeometry(r * 1.01, w, 5, 16, arc);
  g.rotateZ(-arc / 2);
  const p = curve.getPointAt(t), z = curve.getTangentAt(t).normalize();
  const x = side.clone().sub(z.clone().multiplyScalar(side.dot(z))).normalize();
  const y = z.clone().cross(x);
  const m = new THREE.Mesh(g, inkLine);
  m.matrixAutoUpdate = false;
  m.matrix.makeBasis(x, y, z).setPosition(p);
  return m;
}

// ---------- hands ----------
// Hand-local frame (metres): origin at the wrist, palm faces +Z (toward the opponent), knuckles +Y.
const SKIN = { you: 0xf7c3a0, opp: 0xc98a5e };
const TEAM = { you: 0x2fe3d3, opp: 0xff6a55 };
const MASK = { you: [0x2f5fe0, 0xf4f4f4], opp: [0xe8463a, 0xffd23f] };

function makeHand(who) {
  const g = new THREE.Group();
  const mat = withRim(toon(SKIN[who]), TEAM[who], 1.25);
  const OL = 0.0024;

  // palm + forearm: one marching-cubes blob so the forms flow like a drawing, not like parts
  const half = 0.15, c = V(0, 0.02, -0.07);
  const mc = new MarchingCubes(64, mat, false, false, 60000);
  mc.isolation = 80; mc.scale.setScalar(half); mc.position.copy(c);
  const n = (v, cc) => ((v - cc) / half + 1) / 2;
  const ball = (p, r, k = 1) => { const rn = r / (2 * half); mc.addBall(n(p.x, c.x), n(p.y, c.y), n(p.z, c.z), rn * rn * 92 * k, 12); };
  mc.reset();
  for (let i = 0; i <= 14; i++) { const t = i / 14; ball(V(0, 0.01, 0).lerp(V(0, -0.07, -0.21), t), THREE.MathUtils.lerp(0.029, 0.034, t), 0.42); }
  for (const [x, y, r] of [[-0.02, 0.032, 0.03], [0.02, 0.032, 0.03], [0, 0.058, 0.03], [-0.02, 0.07, 0.025], [0.022, 0.07, 0.025]]) ball(V(x, y, 0), r, 0.55);
  mc.update();
  mc.castShadow = mc.receiveShadow = true;
  g.add(mc); outline(mc, OL);

  // four curled fingers hooking toward the opponent: separate tubes, so ink lines split them (option 1)
  [0.029, 0.01, -0.009, -0.026].forEach((x, i) => {
    const s = i === 3 ? 0.86 : 1, r = 0.0118 * s, y0 = 0.082 * (i === 3 ? 0.94 : 1) - (i === 0 ? 0.004 : 0);
    const pts = [V(x, y0, -0.004), V(x, y0 + 0.004, 0.022 * s), V(x, y0 - 0.012 * s, 0.036 * s), V(x, y0 - 0.03 * s, 0.03 * s), V(x, y0 - 0.034 * s, 0.014 * s)];
    const { geo, curve } = taperTube(pts, r, r * 0.92);
    const f = new THREE.Mesh(geo, mat); f.castShadow = f.receiveShadow = true;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(r * 0.92, 16, 12), mat);
    cap.position.copy(pts[pts.length - 1]); f.add(cap);
    g.add(f); outline(f, OL); outline(cap, OL);
    f.add(crease(curve, 0.42, r, V(0, 1, 0.6)), crease(curve, 0.7, r, V(0, 0.2, 1), 1.6));
  });

  // wristband (team colour; cosmetic socket_wrap)
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.0105, 10, 32), toon(TEAM[who]));
  band.rotation.x = Math.PI / 2 - 0.36; band.position.set(0, -0.006, -0.03); band.castShadow = true;
  g.add(band); outline(band, OL * 0.8);

  // thumb: rebuilt each frame from the pose (procedural in the game, IK to the sim tip)
  const thumb = new THREE.Mesh(new THREE.BufferGeometry(), mat); thumb.castShadow = true;
  const tcap = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), mat); tcap.castShadow = true;
  g.add(thumb, tcap); outline(thumb, OL); outline(tcap, OL);
  const creases = new THREE.Group(); g.add(creases);
  const nail = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), toon(0xfbd9cb));
  outline(nail, OL * 0.6); g.add(nail);
  // thumb-tip mask (cosmetic socket_tip), original design in team-adjacent colours
  const mask = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), toon(MASK[who][0], { side: THREE.DoubleSide }));
  const stripe = new THREE.Mesh(new THREE.SphereGeometry(1.02, 8, 14, -0.28, 0.56, 0, Math.PI * 0.62), toon(MASK[who][1], { side: THREE.DoubleSide }));
  stripe.rotation.y = Math.PI / 2;
  mask.add(shell, stripe); outline(shell, OL * 0.8);
  for (const sx of [-0.42, 0.42]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), toon(0xffffff));
    eye.scale.set(1, 0.75, 0.5); eye.position.set(sx, 0.36, 0.86);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), new THREE.MeshBasicMaterial({ color: 0x151515 }));
    pupil.position.set(0, -0.02, 0.26); eye.add(pupil);
    mask.add(eye); outline(eye, 0.0008);
  }
  g.add(mask);
  const tip = new THREE.Object3D(); g.add(tip);

  function poseThumb(lean, side, squash) {
    const L = [0.03, 0.03, 0.026].map((l) => l * squash), R0 = 0.0178 / Math.sqrt(squash), R1 = 0.0152 / Math.sqrt(squash);
    const pts = [V(-0.024, 0.066, -0.014)];
    let dir = V(0, 1, 0);
    [0.25, 0.45, 0.3].forEach((w, i) => {
      dir = dir.clone().applyAxisAngle(V(1, 0, 0), lean * w).applyAxisAngle(V(0, 0, 1), -side * w).normalize();
      pts.push(pts[i].clone().addScaledVector(dir, L[i]));
    });
    const { geo, curve } = taperTube(pts, R0, R1, 24, 16);
    thumb.geometry.dispose(); thumb.geometry = geo; thumb.children[0].geometry = geo;
    const end = pts[3];
    tcap.position.copy(end); tcap.scale.setScalar(R1);
    tip.position.copy(end).addScaledVector(dir, R1);
    creases.clear();
    creases.add(crease(curve, 0.62, (R0 + R1) / 2, V(0, 0, 1), 1.4), crease(curve, 0.69, (R0 + R1) / 2, V(0, 0, 1), 1.0),
      crease(curve, 0.6, (R0 + R1) / 2, V(0, 0, -1), 1.1));
    // nail on the owner's side of the tip
    const back = V(0, 0, -1).sub(dir.clone().multiplyScalar(-dir.z)).normalize();
    nail.position.copy(end).addScaledVector(back, R1 * 0.72).addScaledVector(dir, -R1 * 0.25);
    nail.quaternion.setFromUnitVectors(V(0, 0, 1), back);
    nail.scale.set(R1 * 0.72, R1 * 0.9, R1 * 0.3);
    nail.visible = !MASKS;
    mask.visible = MASKS;
    mask.position.copy(end).addScaledVector(dir, -R1 * 0.35);
    mask.quaternion.setFromUnitVectors(V(0, 1, 0), dir);
    mask.scale.set(R1 * 1.14, R1 * 1.45, R1 * 1.14);
  }
  g.userData = { poseThumb, tip };
  return g;
}

const you = makeHand('you');
you.position.set(0.011, 0.075, -0.046);
const opp = makeHand('opp');
opp.position.set(-0.011, 0.068, 0.046);
opp.rotation.y = Math.PI;
scene.add(you, opp);

// ---------- arena (option 3): toy ring, hard spot, dark crowd ----------
{
  const size = 0.5, h = size / 2 - 0.014;
  const cv = document.createElement('canvas'); cv.width = cv.height = 512;
  const c2 = cv.getContext('2d');
  c2.fillStyle = '#efe4d0'; c2.fillRect(0, 0, 512, 512);
  c2.strokeStyle = 'rgba(74,38,24,0.25)'; c2.lineWidth = 8; c2.strokeRect(20, 20, 472, 472);
  c2.fillStyle = '#c23b34'; c2.font = '900 78px "Inter Display", system-ui, sans-serif'; c2.textAlign = 'center';
  c2.globalAlpha = 0.85; c2.fillText('THUMB', 256, 236); c2.fillText('WAR', 256, 318);
  const canvasMat = toon(0xffffff, { map: new THREE.CanvasTexture(cv) });
  canvasMat.map.colorSpace = THREE.SRGBColorSpace;
  const apron = toon(0x1f2b70);
  const floor = new THREE.Mesh(new RoundedBoxGeometry(size, 0.035, size, 3, 0.008), [apron, apron, canvasMat, apron, apron, apron]);
  floor.position.y = -0.0175; floor.receiveShadow = true; scene.add(floor); outline(floor, 0.002);
  for (const [x, z, col] of [[h, h, 0xe8463a], [-h, -h, 0x2f5fe0], [h, -h, 0xefe4d0], [-h, h, 0xefe4d0]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.12, 14), toon(0x8e94a6));
    post.position.set(x, 0.06, z); scene.add(post); outline(post, 0.0018);
    const pad = new THREE.Mesh(new RoundedBoxGeometry(0.026, 0.085, 0.026, 3, 0.01), toon(col));
    pad.position.set(x, 0.07, z); pad.castShadow = true; scene.add(pad); outline(pad, 0.002);
  }
  const sides = [[[h, h], [-h, h]], [[-h, h], [-h, -h]], [[-h, -h], [h, -h]], [[h, -h], [h, h]]];
  for (const [a, b] of sides) [0xe8463a, 0xefe4d0, 0x2f5fe0].forEach((col, k) => {
    const y = 0.035 + k * 0.025;
    const curve = new THREE.QuadraticBezierCurve3(V(a[0], y, a[1]), V((a[0] + b[0]) / 2, y - 0.005, (a[1] + b[1]) / 2), V(b[0], y, b[1]));
    const rope = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.0036, 8), toon(col));
    rope.castShadow = true; scene.add(rope); outline(rope, 0.0014);
  });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(5, 48), toon(0x17111f));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.035; ground.receiveShadow = true; scene.add(ground);

  // crowd silhouettes in a ring around the table
  const dark = new THREE.MeshBasicMaterial({ color: 0x07050b });
  const body = new THREE.CapsuleGeometry(0.07, 0.12, 4, 10), head = new THREE.SphereGeometry(0.06, 12, 8);
  const N = 70, bodies = new THREE.InstancedMesh(body, dark, N), heads = new THREE.InstancedMesh(head, dark, N);
  const m = new THREE.Matrix4();
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + rnd() * 0.05, r = 1.25 + rnd() * 0.4, s = 0.6 + rnd() * 0.25;
    m.compose(V(Math.cos(a) * r, 0.04 + rnd() * 0.03, Math.sin(a) * r), new THREE.Quaternion(), V(s, s, s)); bodies.setMatrixAt(i, m);
    m.compose(V(Math.cos(a) * r, 0.2 * s + 0.06, Math.sin(a) * r), new THREE.Quaternion(), V(s, s, s)); heads.setMatrixAt(i, m);
  }
  scene.add(bodies, heads);
  // bokeh: camera flashes / stadium lights beyond the crowd
  const bc = document.createElement('canvas'); bc.width = bc.height = 64;
  const b2 = bc.getContext('2d'), grd = b2.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.65, 'rgba(255,255,255,0.75)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  b2.fillStyle = grd; b2.fillRect(0, 0, 64, 64);
  const BN = 360, pos = new Float32Array(BN * 3), col = new Float32Array(BN * 3);
  for (let i = 0; i < BN; i++) {
    const a = rnd() * Math.PI * 2, r = 1.5 + rnd() * 1.3;
    pos.set([Math.cos(a) * r, 0.15 + rnd() * 1.1, Math.sin(a) * r], i * 3);
    const cc = new THREE.Color([0xff9a5a, 0xffd27a, 0xff6a55, 0x7aa8ff, 0xffe9c0][Math.floor(rnd() * 5)]);
    col.set([cc.r, cc.g, cc.b], i * 3);
  }
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); bg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  scene.add(new THREE.Points(bg, new THREE.PointsMaterial({ size: 0.16, map: new THREE.CanvasTexture(bc), vertexColors: true, transparent: true, opacity: 0.4, depthWrite: false, fog: false })));
}

// lights: one hard warm spot from above (visible cone), cool crowd fill, low ambient
const key = new THREE.SpotLight(0xffe0b0, 3.2, 2.6, 0.36, 0.35, 1.1);
key.position.set(0.04, 1.1, -0.06); key.target.position.set(0, 0.06, 0);
key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0005; key.shadow.radius = 3;
scene.add(key, key.target);
const fill = new THREE.DirectionalLight(0x8fa6ff, 0.5); fill.position.set(-1, 0.45, 0.9); scene.add(fill);
scene.add(new THREE.HemisphereLight(0x4a3a68, 0x120a18, 0.7));
{
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.1, 40, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffe2b8, transparent: true, opacity: 0.06, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  cone.position.set(0.02, 0.55, -0.03); scene.add(cone);
}

// tip contact discs (readability rule §6.3)
const discs = [[you, TEAM.you], [opp, TEAM.opp]].map(([hd, c]) => {
  const d = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.011, 0.016, 32), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.95, depthWrite: false }));
  const blob = new THREE.Mesh(new THREE.CircleGeometry(0.011, 32), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false }));
  ring.rotation.x = blob.rotation.x = -Math.PI / 2; d.add(blob, ring); d.position.y = 0.0012;
  scene.add(d); return [hd, d];
});

// ---------- animation (presentation only) ----------
const ease = (t) => t * t * (3 - 2 * t);
function animate(t) {
  you.userData.poseThumb(-0.15 + 0.12 * Math.sin(t * 1.7), 0.18 * Math.sin(t * 1.1), 1 + 0.04 * Math.sin(t * 3.1));
  // opponent loop (2.4 s): idle → wind-up (anticipation, squash) → lunge (stretch) → recover
  const c = t % 2.4;
  let lean = 0.1 * Math.sin(t * 1.9), squash = 1;
  const side = 0.12 * Math.sin(t * 0.9 + 1);
  if (c > 1.2 && c <= 1.55) { const k = ease((c - 1.2) / 0.35); lean = -0.55 * k; squash = 1 - 0.18 * k; }
  else if (c > 1.55 && c <= 1.68) { const k = ease((c - 1.55) / 0.13); lean = -0.55 + 1.6 * k; squash = 0.82 + 0.38 * k; }
  else if (c > 1.68 && c <= 2.2) { const k = ease((c - 1.68) / 0.52); lean = 1.05 * (1 - k); squash = 1.2 - 0.2 * k; }
  opp.userData.poseThumb(lean, side, squash);
  you.position.y = 0.075 + 0.0015 * Math.sin(t * 2.2);
  opp.position.y = 0.068 + 0.0015 * Math.sin(t * 2.2 + 1.3);
  scene.updateMatrixWorld();
  for (const [hd, d] of discs) {
    const p = hd.userData.tip.getWorldPosition(V(0, 0, 0));
    d.position.x = p.x; d.position.z = p.z; d.scale.setScalar(THREE.MathUtils.clamp(1.6 - p.y * 4, 0.6, 1.4));
  }
}

// ---------- camera presets (D1 exploration) ----------
// yaw 0 = behind your own hand looking at the opponent; pitch in degrees above horizontal.
export const PRESETS = [
  { id: 'knuckle', name: 'Over-the-Knuckle', yaw: 0, pitch: 48, dist: 0.6, look: [0, 0.12, 0.02], fov: 34, note: 'A, alternative' },
  { id: 'high', name: 'High Knuckle', yaw: 0, pitch: 66, dist: 0.6, look: [0, 0.1, 0.02], fov: 34 },
  { id: 'top', name: 'Top-Down', yaw: 0, pitch: 88, dist: 0.62, look: [0, 0.08, 0.0], fov: 34 },
  { id: 'threeq', name: 'Three-Quarter', yaw: 35, pitch: 32, dist: 0.6, look: [0, 0.12, 0.0], fov: 34 },
  { id: 'shoulder', name: 'Low Over-the-Shoulder', yaw: 16, pitch: 16, dist: 0.44, look: [0, 0.15, 0.04], fov: 40 },
  { id: 'broadcast', name: 'Ringside Broadcast', yaw: 118, pitch: 22, dist: 0.85, look: [0, 0.11, 0.0], fov: 30 },
  { id: 'side', name: 'Side Profile', yaw: 90, pitch: 8, dist: 0.7, look: [0, 0.13, 0.0], fov: 30, note: 'B, default' },
  { id: 'hero', name: 'Hero Low Angle', yaw: -30, pitch: 5, dist: 0.38, look: [0, 0.16, 0.0], fov: 44 },
];
const camera = new THREE.PerspectiveCamera(34, innerWidth / innerHeight, 0.01, 20);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.minDistance = 0.2; controls.maxDistance = 2; controls.maxPolarAngle = Math.PI / 2 - 0.02;
function presetPose(p) {
  const yaw = THREE.MathUtils.degToRad(p.yaw), pitch = THREE.MathUtils.degToRad(p.pitch), look = V(...p.look);
  const aspect = innerWidth / innerHeight; // portrait screens: widen the vertical FOV to keep both hands in frame
  const fov = aspect < 1 ? Math.min((p.fov / Math.max(aspect, 0.45)) * 0.6, 62) : p.fov;
  const pos = look.clone().add(V(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(p.dist));
  return { pos, look, fov };
}
let tween = null;
function goTo(id, instant = false) {
  const p = PRESETS.find((x) => x.id === id) || PRESETS[0], to = presetPose(p);
  document.querySelectorAll('#btns button').forEach((b) => b.classList.toggle('on', b.dataset.id === p.id));
  const label = document.getElementById('label');
  if (label) label.textContent = p.name + (p.note ? ` (${p.note})` : '');
  if (instant) { camera.position.copy(to.pos); controls.target.copy(to.look); camera.fov = to.fov; camera.updateProjectionMatrix(); return; }
  tween = { t: 0, from: { pos: camera.position.clone(), look: controls.target.clone(), fov: camera.fov }, to };
}

// ---------- UI ----------
let paused = false;
if (!STILL) {
  const ui = document.createElement('div'); ui.id = 'ui';
  ui.innerHTML = `<div id="label"></div><div id="btns">${PRESETS.map((p) => `<button data-id="${p.id}">${p.name}</button>`).join('')}</div>
    <div id="row"><button id="pause">Pause</button><button id="mask">Masks: on</button><span>Drag to orbit · pinch or scroll to zoom</span></div>`;
  document.body.appendChild(ui);
  ui.querySelectorAll('#btns button').forEach((b) => b.addEventListener('click', () => goTo(b.dataset.id)));
  ui.querySelector('#pause').addEventListener('click', (e) => { paused = !paused; e.target.textContent = paused ? 'Play' : 'Pause'; });
  ui.querySelector('#mask').addEventListener('click', (e) => { MASKS = !MASKS; e.target.textContent = `Masks: ${MASKS ? 'on' : 'off'}`; });
}
goTo(q.get('cam') || 'side', true);

if (STILL) {
  animate(Number(q.get('t') || 1.5));
  controls.update();
  renderer.render(scene, camera);
  window.__READY = true;
} else {
  const timer = new THREE.Timer();
  let t = 0;
  renderer.setAnimationLoop((ms) => {
    timer.update(ms);
    const dt = Math.min(timer.getDelta(), 0.1);
    if (!paused) t += dt;
    if (tween) {
      tween.t = Math.min(1, tween.t + dt / 0.8);
      const k = ease(tween.t);
      camera.position.lerpVectors(tween.from.pos, tween.to.pos, k);
      controls.target.lerpVectors(tween.from.look, tween.to.look, k);
      camera.fov = THREE.MathUtils.lerp(tween.from.fov, tween.to.fov, k); camera.updateProjectionMatrix();
      if (tween.t >= 1) tween = null;
    }
    animate(t);
    controls.update();
    renderer.render(scene, camera);
  });
}
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
