import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ARENA_HALF, createRun, snapshot, startRun, stepRun, type RunState } from './rules/run';
import { isMuted, setMuted, sfx, unlockAudio } from './audio';
import { exposeTestHooks, testParam } from './testHooks';

// ---------- renderer, scene, camera ----------
const canvas = document.querySelector<HTMLCanvasElement>('#scene')!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const lowQuality = matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('low');
renderer.setPixelRatio(Math.min(devicePixelRatio, lowQuality ? 1.5 : 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0d1f);
scene.fog = new THREE.Fog(0x0a0d1f, 30, 75);
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 200);

scene.add(new THREE.HemisphereLight(0x8fb4ff, 0x1a1030, 0.9));
const sun = new THREE.DirectionalLight(0xffe2c0, 2.2);
sun.position.set(14, 26, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(lowQuality ? 1024 : 2048, lowQuality ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 70 });
sun.shadow.bias = -0.0005;
scene.add(sun);

// ---------- world ----------
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(ARENA_HALF * 2, ARENA_HALF * 2),
  new THREE.MeshStandardMaterial({ color: 0x1b2140, roughness: 0.85, metalness: 0.1 }),
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);
const grid = new THREE.GridHelper(ARENA_HALF * 2, 20, 0x3a4790, 0x262d5a);
grid.position.y = 0.01;
scene.add(grid);

const wallMat = new THREE.MeshStandardMaterial({ color: 0x2c3570, emissive: 0x4058ff, emissiveIntensity: 0.6, roughness: 0.4 });
for (const [x, z, w, d] of [
  [0, -ARENA_HALF, ARENA_HALF * 2 + 1, 0.5],
  [0, ARENA_HALF, ARENA_HALF * 2 + 1, 0.5],
  [-ARENA_HALF, 0, 0.5, ARENA_HALF * 2 + 1],
  [ARENA_HALF, 0, 0.5, ARENA_HALF * 2 + 1],
] as const) {
  const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 0.8, d), wallMat);
  wall.position.set(x, 0.4, z);
  wall.castShadow = true;
  scene.add(wall);
}

// Craft: a small procedural hover-ship (no external model needed).
const craft = new THREE.Group();
const hullMat = new THREE.MeshStandardMaterial({ color: 0xe8f1ff, roughness: 0.35, metalness: 0.6 });
const hull = new THREE.Mesh(new THREE.ConeGeometry(0.7, 2.0, 5), hullMat);
hull.rotation.x = -Math.PI / 2;
hull.castShadow = true;
craft.add(hull);
const engine = new THREE.Mesh(
  new THREE.CylinderGeometry(0.35, 0.45, 0.4, 12),
  new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0x38e1ff, emissiveIntensity: 3 }),
);
engine.rotation.x = Math.PI / 2;
engine.position.z = 1.0;
craft.add(engine);
craft.position.y = 0.6;
scene.add(craft);

const gemGeo = new THREE.OctahedronGeometry(0.6);
const gemMat = new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xffa400, emissiveIntensity: 1.6, roughness: 0.2, metalness: 0.3 });
const hazardGeo = new THREE.IcosahedronGeometry(1.1, 0);
const hazardMat = new THREE.MeshStandardMaterial({ color: 0xff3355, emissive: 0xff1040, emissiveIntensity: 1.2, roughness: 0.5, flatShading: true });
const gems: THREE.Mesh[] = [];
const hazards: THREE.Mesh[] = [];
function pool(list: THREE.Mesh[], n: number, geo: THREE.BufferGeometry, mat: THREE.Material) {
  while (list.length < n) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    scene.add(m);
    list.push(m);
  }
  list.forEach((m, i) => (m.visible = i < n));
}

// Particle burst (one pooled Points object).
const BURST = 48;
const burstPos = new Float32Array(BURST * 3);
const burstVel = new Float32Array(BURST * 3);
const burstGeo = new THREE.BufferGeometry();
burstGeo.setAttribute('position', new THREE.BufferAttribute(burstPos, 3));
const burst = new THREE.Points(burstGeo, new THREE.PointsMaterial({ color: 0xffe08a, size: 0.25, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
burst.frustumCulled = false;
let burstLife = 0;
scene.add(burst);
function explode(x: number, z: number) {
  for (let i = 0; i < BURST; i++) {
    burstPos.set([x, 0.8, z], i * 3);
    const a = Math.random() * Math.PI * 2;
    const u = Math.random() * 2 - 1;
    const sp = 4 + Math.random() * 6;
    burstVel.set([Math.cos(a) * Math.sqrt(1 - u * u) * sp, Math.abs(u) * sp, Math.sin(a) * Math.sqrt(1 - u * u) * sp], i * 3);
  }
  burstLife = 0.6;
}

// ---------- post-processing ----------
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.6, 0.4, 0.85);
if (!lowQuality) composer.addPass(bloom);
composer.addPass(new OutputPass());

function resize() {
  const w = innerWidth;
  const h = innerHeight;
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  camera.aspect = w / h;
  // Keep the arena framed on portrait phones by widening the vertical FOV.
  camera.fov = w / h < 1 ? 75 : 60;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// ---------- input ----------
const keys = new Set<string>();
addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'Space' || e.code === 'Enter') startOrRestart();
  if (e.code === 'KeyM') toggleMute();
});
addEventListener('keyup', (e) => keys.delete(e.code));
// Touch: virtual stick — drag from where you first touch.
let stick: { id: number; x0: number; y0: number; dx: number; dy: number } | null = null;
canvas.addEventListener('pointerdown', (e) => {
  startOrRestart();
  stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0 };
});
addEventListener('pointermove', (e) => {
  if (stick && e.pointerId === stick.id) {
    stick.dx = Math.max(-1, Math.min(1, (e.clientX - stick.x0) / 60));
    stick.dy = Math.max(-1, Math.min(1, (e.clientY - stick.y0) / 60));
  }
});
addEventListener('pointerup', (e) => {
  if (stick && e.pointerId === stick.id) stick = null;
});
function readInput() {
  const k = (c: string) => (keys.has(c) ? 1 : 0);
  let throttle = k('ArrowUp') + k('KeyW') - k('ArrowDown') - k('KeyS');
  let steer = k('ArrowRight') + k('KeyD') - k('ArrowLeft') - k('KeyA');
  if (stick) {
    throttle = -stick.dy || (Math.abs(stick.dx) > 0.2 ? 0.6 : 0);
    steer = stick.dx;
  }
  return { throttle, steer };
}

// ---------- HUD (DOM overlay: crisp text, accessible, cheap) ----------
const $ = (id: string) => document.getElementById(id)!;
const hud = { score: $('score'), time: $('time'), best: $('best'), overlay: $('overlay'), title: $('title'), sub: $('sub'), mute: $('mute') };
hud.mute.addEventListener('click', (e) => {
  e.stopPropagation();
  toggleMute();
});
function toggleMute() {
  setMuted(!isMuted());
  hud.mute.textContent = isMuted() ? '🔇' : '🔊';
  hud.mute.setAttribute('aria-pressed', String(isMuted()));
}
hud.mute.textContent = isMuted() ? '🔇' : '🔊';

// ---------- game state ----------
const round = testParam('round');
let run: RunState = createRun(testParam('seed') ?? (Date.now() & 0xffff), Number(localStorage.getItem('best3d') ?? 0));
function startOrRestart() {
  unlockAudio();
  if (run.phase !== 'playing') {
    run = startRun(run, round);
    handleEvents();
  }
}
let shake = 0;
function handleEvents() {
  for (const e of run.events) {
    if (e.type === 'collect') { explode(e.x, e.z); sfx.collect(); }
    if (e.type === 'hit') { shake = 0.5; sfx.hit(); }
    if (e.type === 'start') sfx.start();
    if (e.type === 'gameover') { localStorage.setItem('best3d', String(run.best)); sfx.gameover(); }
  }
}
exposeTestHooks({ getState: () => snapshot(run), renderer: () => renderer.info.render });

// ---------- loop ----------
const timer = new THREE.Timer();
const camTarget = new THREE.Vector3();
const camPos = new THREE.Vector3(0, 14, 18);
renderer.setAnimationLoop((t) => {
  timer.update(t);
  const dt = Math.min(timer.getDelta(), 0.05);
  const time = timer.getElapsed();
  stepRun(run, readInput(), dt);
  handleEvents();

  const c = run.craft;
  craft.position.set(c.x, 0.6 + Math.sin(time * 3) * 0.08, c.z);
  craft.rotation.y = -c.heading;
  craft.rotation.z = THREE.MathUtils.lerp(craft.rotation.z, -readInput().steer * 0.35, 0.1);
  craft.visible = run.phase !== 'playing' || run.stun === 0 || Math.sin(time * 40) > 0;

  pool(gems, run.gems.length, gemGeo, gemMat);
  run.gems.forEach((g, i) => {
    gems[i].position.set(g.x, 0.9 + Math.sin(time * 2 + i) * 0.2, g.z);
    gems[i].rotation.y = time * 2 + i;
  });
  pool(hazards, run.hazards.length, hazardGeo, hazardMat);
  run.hazards.forEach((h, i) => {
    hazards[i].position.set(h.x, 1.1, h.z);
    hazards[i].rotation.x += dt * 2;
    hazards[i].rotation.z += dt * 1.3;
  });

  if (burstLife > 0) {
    burstLife -= dt;
    for (let i = 0; i < BURST * 3; i += 3) {
      burstVel[i + 1] -= 18 * dt;
      burstPos[i] += burstVel[i] * dt;
      burstPos[i + 1] += burstVel[i + 1] * dt;
      burstPos[i + 2] += burstVel[i + 2] * dt;
    }
    burstGeo.attributes.position.needsUpdate = true;
  }
  burst.visible = burstLife > 0;
  (burst.material as THREE.PointsMaterial).opacity = Math.max(0, burstLife / 0.6);

  // Chase camera: behind and above the craft, framerate-independent smoothing.
  const behind = run.phase === 'playing' ? 11 : 18;
  const height = run.phase === 'playing' ? 8 : 14;
  const desired = new THREE.Vector3(c.x - Math.sin(c.heading) * behind, height, c.z + Math.cos(c.heading) * behind);
  const k = 1 - Math.exp(-4 * dt);
  camPos.lerp(desired, k);
  camTarget.lerp(new THREE.Vector3(c.x, 0.5, c.z), k);
  camera.position.copy(camPos);
  if (shake > 0) {
    shake = Math.max(0, shake - dt);
    const a = shake * shake * 1.5;
    camera.position.x += (Math.random() - 0.5) * a;
    camera.position.y += (Math.random() - 0.5) * a;
  }
  camera.lookAt(camTarget);

  hud.score.textContent = String(run.score);
  hud.time.textContent = run.timeLeft.toFixed(1);
  hud.best.textContent = String(run.best);
  hud.time.classList.toggle('low', run.timeLeft < 10 && run.phase === 'playing');
  hud.overlay.hidden = run.phase === 'playing';
  const touch = matchMedia('(pointer: coarse)').matches;
  if (run.phase === 'title') {
    hud.title.textContent = 'GEM RUNNER';
    hud.sub.textContent = touch ? 'Tap to start · drag to steer' : 'SPACE to start · arrows / WASD to fly';
  } else if (run.phase === 'over') {
    hud.title.textContent = 'TIME UP';
    hud.sub.textContent = `${run.score} gems · ${touch ? 'tap' : 'SPACE'} to fly again`;
  }

  composer.render(dt);
});
