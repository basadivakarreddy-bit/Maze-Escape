import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';
import { Maze } from './maze';

const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const menu = $('menu'), pause = $('pause'), win = $('win'), hud = $('hud'), crosshair = $('crosshair');
const mobileControls = $('mobile-controls'), help = $('help'), toast = $('toast');
const timerEl = $('timer'), finalTime = $('final-time');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#101b17');
scene.fog = new THREE.FogExp2('#101b17', 0.012);
const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 450);
camera.position.set(0, 1.7, 0);
const controls = new PointerLockControls(camera, document.body);
const clock = new THREE.Clock();

let maze = new Maze(15);
const CELL = 5.2, WALL_H = 3.25, WALL_T = 0.48;
let worldHalf = maze.size * CELL / 2;
let rapierWorld: RAPIER.World | null = null;
let playerBody: RAPIER.RigidBody | null = null;
let playerCollider: RAPIER.Collider | null = null;
let playing = false, completed = false, startedAt = 0, elapsed = 0;
let yaw = 0, pitch = 0;
let moveX = 0, moveZ = 0, sprint = false;
let mobileLookPointer: number | null = null, lastLookX = 0, lastLookY = 0;
let joystickPointer: number | null = null;
let toastTimeout = 0;
const colliders: THREE.Box3[] = [];
const mazeGroup = new THREE.Group(); scene.add(mazeGroup);
const tempVec = new THREE.Vector3();
const keys = new Set<string>();

function makeMossTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#263f2d'; ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) {
    const x = Math.random() * 256, y = Math.random() * 256;
    const shade = Math.random() > 0.5 ? 1 : 0;
    ctx.fillStyle = shade ? `rgba(112,139,75,${Math.random() * .18})` : `rgba(5,20,12,${Math.random() * .32})`;
    ctx.fillRect(x, y, 1 + Math.random() * 4, 1 + Math.random() * 4);
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 1);
  return tex;
}
const moss = makeMossTexture();
const hedgeMat = new THREE.MeshStandardMaterial({ map: moss, color: '#a0aa8a', roughness: 1 });
const groundMat = new THREE.MeshStandardMaterial({ color: '#34372a', roughness: 1 });
const pathMat = new THREE.MeshStandardMaterial({ color: '#625d48', roughness: 1 });
const trunkMat = new THREE.MeshStandardMaterial({ color: '#443326', roughness: 1 });
const leafMats = ['#172d20', '#203a28', '#2b432d'].map(color => new THREE.MeshStandardMaterial({ color, roughness: 1 }));

function addWall(x: number, z: number, width: number, depth: number) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, WALL_H, depth), hedgeMat);
  mesh.position.set(x, WALL_H / 2, z); mesh.castShadow = true; mesh.receiveShadow = true;
  mazeGroup.add(mesh);
  colliders.push(new THREE.Box3().setFromObject(mesh).expandByScalar(-0.02));
}
function clearMaze() {
  mazeGroup.clear(); colliders.length = 0;
}
function buildMaze() {
  clearMaze(); maze = new Maze(15); worldHalf = maze.size * CELL / 2;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(maze.size * CELL + 90, maze.size * CELL + 90), groundMat);
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.08; floor.receiveShadow = true; mazeGroup.add(floor);
  const floorPath = new THREE.Mesh(new THREE.PlaneGeometry(maze.size * CELL, maze.size * CELL), pathMat);
  floorPath.rotation.x = -Math.PI / 2; floorPath.position.y = -0.035; floorPath.receiveShadow = true; mazeGroup.add(floorPath);
  const offset = -worldHalf + CELL / 2;
  for (let x = 0; x < maze.size; x++) for (let z = 0; z < maze.size; z++) {
    const cell = maze.cells[x][z], px = offset + x * CELL, pz = offset + z * CELL;
    if (cell.walls[0]) addWall(px, pz - CELL / 2, CELL + WALL_T, WALL_T);
    if (cell.walls[3]) addWall(px - CELL / 2, pz, WALL_T, CELL + WALL_T);
    if (x === maze.size - 1 && cell.walls[1]) addWall(px + CELL / 2, pz, WALL_T, CELL + WALL_T);
    if (z === maze.size - 1 && cell.walls[2]) addWall(px, pz + CELL / 2, CELL + WALL_T, WALL_T);
  }
  // Entrance and exit clearings are marked by warm lanterns.
  addLantern(offset, offset, '#d5a45d');
  addLantern(-offset, -offset, '#8bd6a0');
  buildForestBorder();
  camera.position.set(offset, 1.7, offset);
  yaw = 0; pitch = 0; camera.rotation.set(0, 0, 0);
}
function addLantern(x: number, z: number, color: string) {
  const group = new THREE.Group(); group.position.set(x, 0, z); mazeGroup.add(group);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(.07, .1, 2.2, 8), trunkMat);
  post.position.y = 1.1; post.castShadow = true; group.add(post);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(.18, 12, 10), new THREE.MeshBasicMaterial({ color }));
  glow.position.y = 2.25; group.add(glow);
  const light = new THREE.PointLight(color, 3.2, 13, 2); light.position.y = 2.25; light.castShadow = false; group.add(light);
}
function buildForestBorder() {
  // Procedural perimeter trees; keep the maze itself clear and navigable.
  for (let i = 0; i < 72; i++) {
    const angle = i / 72 * Math.PI * 2, radius = worldHalf + 15 + Math.random() * 12;
    const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
    const h = 10 + Math.random() * 8, trunkH = h * .48;
    const tree = new THREE.Group(); tree.position.set(x, 0, z); mazeGroup.add(tree);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.18, .34, trunkH, 9), trunkMat);
    trunk.position.y = trunkH / 2; trunk.castShadow = true; tree.add(trunk);
    for (let j = 0; j < 3; j++) {
      const crown = new THREE.Mesh(new THREE.ConeGeometry(2.5 - j * .48, 4.5, 9), leafMats[(i + j) % 3]);
      crown.position.y = trunkH + j * 2.25; crown.castShadow = true; tree.add(crown);
    }
  }
}
function worldToCell(v: number) { return Math.max(0, Math.min(maze.size - 1, Math.floor((v + worldHalf) / CELL))); }
function collides(pos: THREE.Vector3) {
  const r = .34;
  const box = new THREE.Box3(new THREE.Vector3(pos.x-r, .1, pos.z-r), new THREE.Vector3(pos.x+r, 1.8, pos.z+r));
  return colliders.some(c => c.intersectsBox(box));
}
function showToast(message: string) {
  toast.textContent = message; toast.classList.remove('hidden');
  window.clearTimeout(toastTimeout); toastTimeout = window.setTimeout(() => toast.classList.add('hidden'), 2200);
}
function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0');
  const s = Math.floor(seconds % 60).toString().padStart(2, '0'); return `${m}:${s}`;
}
function showGame() {
  menu.classList.add('hidden'); pause.classList.add('hidden'); win.classList.add('hidden');
  hud.classList.remove('hidden'); crosshair.classList.remove('hidden'); help.classList.remove('hidden');
  if ('ontouchstart' in window || navigator.maxTouchPoints > 0) mobileControls.classList.remove('hidden');
}
async function startGame() {
  if (completed || !mazeGroup.children.length) buildMaze();
  playing = true; completed = false; elapsed = 0; startedAt = performance.now();
  showGame();
  if (!('ontouchstart' in window || navigator.maxTouchPoints > 0)) controls.lock();
  else showToast('Explore the forest. Find the glowing exit.');
}
function pauseGame() {
  if (!playing) return; playing = false; pause.classList.remove('hidden'); hud.classList.add('hidden');
  crosshair.classList.add('hidden'); help.classList.add('hidden'); mobileControls.classList.add('hidden');
  if (controls.isLocked) controls.unlock();
}
function resumeGame() {
  pause.classList.add('hidden'); hud.classList.remove('hidden'); crosshair.classList.remove('hidden');
  playing = true; if (!('ontouchstart' in window || navigator.maxTouchPoints > 0)) controls.lock();
  else mobileControls.classList.remove('hidden');
}
function finishGame() {
  playing = false; completed = true; elapsed = (performance.now() - startedAt) / 1000;
  finalTime.textContent = `Your time: ${formatTime(elapsed)}`;
  win.classList.remove('hidden'); hud.classList.add('hidden'); crosshair.classList.add('hidden');
  help.classList.add('hidden'); mobileControls.classList.add('hidden');
  if (controls.isLocked) controls.unlock();
}
function restartGame() {
  pause.classList.add('hidden'); win.classList.add('hidden'); buildMaze(); startGame();
}
function checkExit() {
  const exitX = worldHalf - CELL / 2, exitZ = worldHalf - CELL / 2;
  if (camera.position.distanceTo(new THREE.Vector3(exitX, camera.position.y, exitZ)) < 1.4) finishGame();
}

$('start').addEventListener('click', () => { buildMaze(); startGame(); });
$('resume').addEventListener('click', resumeGame);
$('restart').addEventListener('click', restartGame);
$('play-again').addEventListener('click', restartGame);
controls.addEventListener('unlock', () => { if (playing && !completed) pauseGame(); });
document.addEventListener('keydown', e => {
  keys.add(e.code);
  if (e.code === 'Escape' && playing && !controls.isLocked && !('ontouchstart' in window)) pauseGame();
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') sprint = true;
});
document.addEventListener('keyup', e => { keys.delete(e.code); if (e.code.startsWith('Shift')) sprint = false; });
document.addEventListener('mousemove', e => {
  if (!playing || !controls.isLocked) return;
  yaw -= e.movementX * .0022; pitch -= e.movementY * .0022;
  pitch = THREE.MathUtils.clamp(pitch, -1.35, 1.35);
  camera.rotation.set(pitch, yaw, 0, 'YXZ');
});

// Touch joystick: left thumb moves; right half of the screen controls the view.
const joystick = $('joystick'), stick = $('stick');
joystick.addEventListener('pointerdown', e => { joystickPointer = e.pointerId; joystick.setPointerCapture(e.pointerId); updateStick(e); });
joystick.addEventListener('pointermove', e => { if (e.pointerId === joystickPointer) updateStick(e); });
function updateStick(e: PointerEvent) {
  const rect = joystick.getBoundingClientRect(), cx = rect.left + rect.width/2, cy = rect.top + rect.height/2;
  const dx = e.clientX-cx, dy = e.clientY-cy, len = Math.max(1, Math.hypot(dx,dy)), max = 38;
  const scale = Math.min(1, max/len); moveX = dx/len*scale; moveZ = dy/len*scale;
  stick.style.transform = `translate(${moveX*max}px, ${moveZ*max}px)`;
}
joystick.addEventListener('pointerup', releaseStick); joystick.addEventListener('pointercancel', releaseStick);
function releaseStick() { joystickPointer = null; moveX = 0; moveZ = 0; stick.style.transform = 'translate(0,0)'; }
canvas.addEventListener('pointerdown', e => {
  if (!playing || !('ontouchstart' in window || navigator.maxTouchPoints > 0) || e.clientX < innerWidth * .38) return;
  mobileLookPointer = e.pointerId; lastLookX = e.clientX; lastLookY = e.clientY; canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', e => {
  if (e.pointerId !== mobileLookPointer) return;
  yaw -= (e.clientX-lastLookX)*.006; pitch -= (e.clientY-lastLookY)*.006;
  pitch = THREE.MathUtils.clamp(pitch, -1.35, 1.35);
  camera.rotation.set(pitch, yaw, 0, 'YXZ'); lastLookX=e.clientX; lastLookY=e.clientY;
});
canvas.addEventListener('pointerup', () => mobileLookPointer = null);

function update(dt: number) {
  if (!playing) return;
  const forward = Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown')) - moveZ;
  const strafe = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft')) + moveX;
  const direction = new THREE.Vector3(strafe, 0, -forward).normalize();
  direction.applyAxisAngle(new THREE.Vector3(0,1,0), yaw);
  const speed = (sprint || keys.has('ShiftLeft') ? 7.3 : 4.6) * dt;
  const next = camera.position.clone();
  const dx = direction.x * speed, dz = direction.z * speed;
  const tryX = next.clone(); tryX.x += dx; if (!collides(tryX)) next.x = tryX.x;
  const tryZ = next.clone(); tryZ.z += dz; if (!collides(tryZ)) next.z = tryZ.z;
  camera.position.copy(next); camera.position.y = 1.7;
  elapsed = (performance.now() - startedAt) / 1000;
  timerEl.textContent = formatTime(elapsed);
  checkExit();
}

async function initPhysics() {
  await RAPIER.init();
  rapierWorld = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  const ground = rapierWorld.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  rapierWorld.createCollider(RAPIER.ColliderDesc.cuboid(100, .1, 100), ground);
  // Phase 1 uses deterministic grid collision for responsive movement; Rapier world is initialized for Phase 2 dynamic interactions.
}
initPhysics().catch(err => console.warn('Rapier initialization failed; grid collision remains active.', err));

scene.add(new THREE.HemisphereLight('#b5cbb9', '#1b2018', 1.25));
const moon = new THREE.DirectionalLight('#b9c9c3', 2.0);
moon.position.set(-22, 38, -16); moon.castShadow = true;
moon.shadow.mapSize.set(1024, 1024); moon.shadow.camera.left = -65; moon.shadow.camera.right = 65;
moon.shadow.camera.top = 65; moon.shadow.camera.bottom = -65; scene.add(moon);
const ambient = new THREE.AmbientLight('#718b78', .35); scene.add(ambient);

buildMaze();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), .05);
  update(dt);
  renderer.render(scene, camera);
}
animate();
window.addEventListener('resize', () => {
  camera.aspect = innerWidth/innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
});

import './style.css';
