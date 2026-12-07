// ZXMOTO 820RR-R — unofficial procedural 3D study model
// Coordinate system: +x = forward, +y = up, +z = rider's right. Units: metres.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { buildBodywork } from './bodywork.js';

/* ------------------------------------------------------------------ renderer / scene */
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.00;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('app').appendChild(renderer.domElement);

const params = new URLSearchParams(location.search);
const FILM = params.has('film');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d0f13);
scene.fog = new THREE.Fog(0x0d0f13, 7, 16);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.05, 100);
camera.position.set(2.55, 1.22, 3.42);
function fitViewer() {
  camera.aspect = innerWidth / innerHeight;
  if (!FILM) {
    const desktop = matchMedia('(min-width: 721px)').matches;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(
      Math.tan(THREE.MathUtils.degToRad(16)) / Math.min(1, camera.aspect),
    ));
    camera.setViewOffset(innerWidth, innerHeight, desktop ? -125 : 0, desktop ? 0 : innerHeight * 0.16, innerWidth, innerHeight);
  }
  camera.updateProjectionMatrix();
}
fitViewer();
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.55, 0);
controls.enableDamping = true;
controls.minDistance = 1.1;
controls.maxDistance = 9;
controls.maxPolarAngle = Math.PI * 0.495;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.6;

scene.add(new THREE.HemisphereLight(0xffffff, 0x20232b, 0.35));
const key = new THREE.DirectionalLight(0xffffff, 2.3);
key.position.set(2.5, 5, 3);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -1.8, right: 1.8, top: 1.8, bottom: -1.8, near: 0.5, far: 14 });
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.02;
scene.add(key);
const rimLight = new THREE.DirectionalLight(0xb8d0ff, 1.1);
rimLight.position.set(-4, 2.2, -3);
scene.add(rimLight);
const fill = new THREE.DirectionalLight(0xd6e2f6, 0.45);
fill.position.set(0, 1.7, -4);
scene.add(fill);

/* ------------------------------------------------------------------ textures */
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const groundTex = canvasTex(512, 512, (g) => {
  g.fillStyle = '#15171c'; g.fillRect(0, 0, 512, 512);
  g.strokeStyle = 'rgba(255,255,255,0.031)'; g.lineWidth = 2;
  for (let i = 0; i <= 8; i++) {
    const p = i * 64;
    g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 512); g.stroke();
    g.beginPath(); g.moveTo(0, p); g.lineTo(512, p); g.stroke();
  }
});
groundTex.wrapS = groundTex.wrapT = THREE.RepeatWrapping;
groundTex.repeat.set(12, 12);

const carbonTex = canvasTex(256, 256, (g, s) => {
  const n = 8, cs = s / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const horiz = ((i + j) % 4) < 2; // 2x2 twill
    const x = i * cs, y = j * cs;
    const gr = horiz ? g.createLinearGradient(x, y, x, y + cs) : g.createLinearGradient(x, y, x + cs, y);
    gr.addColorStop(0, '#0b0b0d'); gr.addColorStop(0.5, '#3b3c42'); gr.addColorStop(1, '#0b0b0d');
    g.fillStyle = gr; g.fillRect(x, y, cs, cs);
  }
});
carbonTex.wrapS = carbonTex.wrapT = THREE.RepeatWrapping;
carbonTex.repeat.set(10, 6);

/* ------------------------------------------------------------------ materials */
const phys = (o) => new THREE.MeshPhysicalMaterial(o);
const std = (o) => new THREE.MeshStandardMaterial(o);
const M = {
  primary: phys({ color: 0xc8102e, metalness: 0.25, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.05 }),
  secondary: phys({ color: 0xf2f2f2, metalness: 0.1, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.05 }),
  accent: phys({ color: 0xb3121f, metalness: 0.3, roughness: 0.4, clearcoat: 0.6 }),
  carbon: phys({ map: carbonTex, metalness: 0.35, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.03 }),
  matte: std({ color: 0x151515, roughness: 0.8 }),
  seat: std({ color: 0x1b1b1d, roughness: 0.95 }),
  alu: std({ color: 0xc9ccd1, metalness: 1, roughness: 0.3 }),
  frame: std({ color: 0x272a2e, metalness: 0.60, roughness: 0.44 }),
  mag: std({ color: 0x5a5e66, metalness: 0.9, roughness: 0.5 }),
  engine: std({ color: 0x2b2c30, metalness: 0.7, roughness: 0.45 }),
  engineDark: std({ color: 0x161719, metalness: 0.6, roughness: 0.55 }),
  titanium: std({ color: 0xc2b6a6, metalness: 1, roughness: 0.26 }),
  tiHeat: std({ color: 0x7d86b0, metalness: 1, roughness: 0.22 }),
  gold: std({ color: 0xd6a92e, metalness: 1, roughness: 0.25 }),
  dlc: std({ color: 0x1d1f22, metalness: 1, roughness: 0.18 }),
  rubber: std({ color: 0x111112, roughness: 0.92 }),
  rim: std({ color: 0x65503a, metalness: 0.78, roughness: 0.36 }),
  rimLip: std({ color: 0x9e8060, metalness: 0.85, roughness: 0.32 }),
  disc: std({ color: 0xb9bdc3, metalness: 1, roughness: 0.3 }),
  caliper: std({ color: 0x9ca1a9, metalness: 0.68, roughness: 0.34 }),
  radiator: std({ color: 0x1c1d20, metalness: 0.8, roughness: 0.6 }),
  chain: std({ color: 0x55575c, metalness: 1, roughness: 0.4 }),
  spring: std({ color: 0xe8c200, metalness: 0.4, roughness: 0.35 }),
  glass: phys({ color: 0x8195a8, metalness: 0.08, roughness: 0.10, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false }),
  mirrorGlass: std({ color: 0x9fb3c8, metalness: 1, roughness: 0.05 }),
  headlight: std({ color: 0xffffff, emissive: 0xdff0ff, emissiveIntensity: 0.55 }),
  tail: std({ color: 0x220000, emissive: 0xff0000, emissiveIntensity: 4 }),
};

/* ------------------------------------------------------------------ helpers */
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
function mk(geo, mat) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function rbox(w, h, d, r, mat, pos, rot) {
  const m = mk(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2) * 0.999), mat);
  if (pos) m.position.copy(pos);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  return m;
}
// cylinder from p1 to p2 (radius r1 at p1, r2 at p2)
function cyl(p1, p2, r1, mat, seg = 24, r2 = r1, open = false) {
  const d = new THREE.Vector3().subVectors(p2, p1);
  const m = mk(new THREE.CylinderGeometry(r2, r1, d.length(), seg, 1, open), mat);
  m.position.copy(p1).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(UP, d.normalize());
  return m;
}
const zcyl = (x, y, z, r, len, mat, seg = 32) => cyl(V(x, y, z - len / 2), V(x, y, z + len / 2), r, mat, seg);
function tube(points, r, mat, closed = false, seg = 96) {
  const curve = new THREE.CatmullRomCurve3(points, closed, 'centripetal');
  return mk(new THREE.TubeGeometry(curve, seg, r, 14, closed), mat);
}
const cr = (p0, p1, p2, p3, t) => {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
};

/**
 * Loft a smooth body panel through superellipse cross-sections placed along x.
 * Section: { x, top, bot, w (width at top), wb (width at bottom), zc (z centre), n (squareness), arch }
 */
function loft(secs, mat, opt = {}) {
  const sub = opt.sub ?? 8, R = opt.M ?? 56, defN = opt.n ?? 2.6;
  const keys = ['x', 'top', 'bot', 'w', 'wb', 'zc', 'n', 'arch', 'lean'];
  const N = secs.map((s) => ({ x: s.x, top: s.top, bot: s.bot, w: s.w, wb: s.wb ?? s.w, zc: s.zc ?? 0, n: s.n ?? defN, arch: s.arch ?? 0, lean: s.lean ?? opt.lean ?? 0 }));
  const S = [];
  for (let i = 0; i < N.length - 1; i++) {
    const p0 = N[Math.max(i - 1, 0)], p1 = N[i], p2 = N[i + 1], p3 = N[Math.min(i + 2, N.length - 1)];
    for (let k = 0; k < sub; k++) {
      const o = {};
      for (const kk of keys) o[kk] = cr(p0[kk], p1[kk], p2[kk], p3[kk], k / sub);
      S.push(o);
    }
  }
  S.push(N[N.length - 1]);

  const pos = [], uv = [], idx = [];
  S.forEach((s, j) => {
    const yc = (s.top + s.bot) / 2, h = (s.top - s.bot) / 2, e = 2 / s.n;
    for (let i = 0; i < R; i++) {
      const a = (i / R) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
      const sx = Math.sign(c) * Math.abs(c) ** e, sy = Math.sign(sn) * Math.abs(sn) ** e;
      const half = (s.wb + (s.w - s.wb) * (sy + 1) / 2) / 2;
      pos.push(s.x, yc + h * sy + s.arch * (1 - sx * sx), s.zc + half * sx + s.lean * sy);
      uv.push(i / R, j / (S.length - 1));
    }
  });
  const inc = S[S.length - 1].x > S[0].x;
  for (let j = 0; j < S.length - 1; j++) for (let i = 0; i < R; i++) {
    const a = j * R + i, b = j * R + ((i + 1) % R), c = (j + 1) * R + i, d = (j + 1) * R + ((i + 1) % R);
    if (inc) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
  }
  if (opt.caps !== false) {
    for (const j of [0, S.length - 1]) {
      const s = S[j], base = pos.length / 3;
      pos.push(s.x, (s.top + s.bot) / 2 + s.arch, s.zc); uv.push(0.5, 0.5);
      for (let i = 0; i < R; i++) { const k = (j * R + i) * 3; pos.push(pos[k], pos[k + 1], pos[k + 2]); uv.push(0.5, 0.5); }
      const out = j === 0 ? S[0].x - S[1].x : S[j].x - S[j - 1].x;
      for (let i = 0; i < R; i++) {
        const p = base + 1 + i, q = base + 1 + ((i + 1) % R);
        if (out < 0) idx.push(base, p, q); else idx.push(base, q, p);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return mk(geo, mat);
}

/* ------------------------------------------------------------------ part registry (for explode / naked view) */
const bike = new THREE.Group();
bike.name = 'ZXMOTO 820RR-R';
scene.add(bike);
const parts = {};
function part(name, explode = [0, 0, 0], body = false) {
  const g = new THREE.Group();
  g.name = name;
  g.userData.explode = V(...explode);
  g.userData.body = body;
  bike.add(g);
  parts[name] = g;
  return g;
}

/* ------------------------------------------------------------------ geometry constants */
const FRONT = { x: 0.72, R: 0.300, tw: 0.12 };
const REAR = { x: -0.70, R: 0.321, tw: 0.19 };
const RIM_R = 0.216; // 17"
const RAKE = THREE.MathUtils.degToRad(24);
const axis = (s, z = 0) => V(FRONT.x - Math.sin(RAKE) * s, FRONT.R + Math.cos(RAKE) * s, z);
const PIVOT = V(-0.23, 0.48);

/* ------------------------------------------------------------------ wheels */
function discGeo(R, r, holes, depth = 0.005) {
  const s = new THREE.Shape();
  s.absarc(0, 0, R, 0, Math.PI * 2, false);
  const h = new THREE.Path(); h.absarc(0, 0, r, 0, Math.PI * 2, true); s.holes.push(h);
  for (let i = 0; i < holes; i++) {
    const a = (i / holes) * Math.PI * 2, rr = (R + r) / 2 + (i % 2 ? 0.011 : -0.011);
    const p = new THREE.Path(); p.absarc(Math.cos(a) * rr, Math.sin(a) * rr, 0.0045, 0, Math.PI * 2, true); s.holes.push(p);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 12 });
  g.translate(0, 0, -depth / 2);
  return g;
}
function sprocketGeo(R, teeth, depth = 0.006) {
  const s = new THREE.Shape();
  for (let i = 0; i <= teeth * 2; i++) {
    const a = (i / (teeth * 2)) * Math.PI * 2, r = i % 2 ? R : R - 0.008;
    i === 0 ? s.moveTo(Math.cos(a) * r, Math.sin(a) * r) : s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const h = new THREE.Path(); h.absarc(0, 0, 0.035, 0, Math.PI * 2, true); s.holes.push(h);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2, p = new THREE.Path();
    p.absarc(Math.cos(a) * R * 0.6, Math.sin(a) * R * 0.6, R * 0.18, 0, Math.PI * 2, true); s.holes.push(p);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
  g.translate(0, 0, -depth / 2);
  return g;
}
function makeWheel({ R, tw }, discs) {
  const g = new THREE.Group();
  const tube_ = (R - RIM_R) / 2;
  const tireGeo = new THREE.TorusGeometry(RIM_R + tube_, tube_, 28, 120);
  tireGeo.scale(1, 1, tw / 2 / tube_);
  g.add(mk(tireGeo, M.rubber));
  const rimLen = tw * 0.75;
  const band = mk(new THREE.CylinderGeometry(RIM_R, RIM_R, rimLen, 96, 1, true), M.rim);
  band.material = M.rim.clone(); band.material.side = THREE.DoubleSide;
  band.rotation.x = Math.PI / 2; g.add(band);
  for (const sz of [1, -1]) {
    const lip = mk(new THREE.TorusGeometry(RIM_R, 0.005, 10, 96), M.rimLip);
    lip.position.z = (sz * rimLen) / 2; g.add(lip);
  }
  g.add(zcyl(0, 0, 0, 0.045, tw * 0.8, M.rim));
  g.add(zcyl(0, 0, 0, 0.016, tw * 0.95, M.alu));
  // 5 split-Y spokes
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    for (const off of [-0.11, 0.11]) {
      const p1 = V(Math.cos(a) * 0.04, Math.sin(a) * 0.04);
      const p2 = V(Math.cos(a + off) * (RIM_R - 0.004), Math.sin(a + off) * (RIM_R - 0.004));
      const sp = cyl(p1, p2, 0.011, M.rim, 8, 0.008);
      sp.scale.z = 1.6;
      g.add(sp);
    }
  }
  // brake discs
  for (const d of discs) {
    const rotor = mk(discGeo(d.R, d.R - 0.042, 36), M.disc);
    rotor.position.z = d.z; g.add(rotor);
    const carrierRadius = d.R - 0.04;
    const carrier = mk(discGeo(0.060, 0.025, 0, 0.004), M.mag);
    carrier.position.z = d.z;
    g.add(carrier);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const root = V(Math.cos(a - 0.27) * 0.052, Math.sin(a - 0.27) * 0.052, d.z);
      const tip = V(Math.cos(a) * carrierRadius, Math.sin(a) * carrierRadius, d.z);
      const spoke = cyl(root, tip, 0.0105, M.mag, 6, 0.006);
      spoke.scale.z = 0.35;
      g.add(spoke, zcyl(tip.x, tip.y, d.z, 0.0055, 0.009, M.alu, 12));
    }
  }
  return g;
}

const frontWheel = makeWheel(FRONT, [{ R: 0.165, z: 0.072 }, { R: 0.165, z: -0.072 }]);
frontWheel.name = 'front wheel';
frontWheel.position.set(FRONT.x, FRONT.R, 0);
const rearWheel = makeWheel(REAR, [{ R: 0.11, z: 0.088 }]);
rearWheel.name = 'rear wheel';
rearWheel.position.set(REAR.x, REAR.R, 0);
const rearSprocket = mk(sprocketGeo(0.1, 42), M.alu);
rearSprocket.position.z = -0.125;
rearWheel.add(rearSprocket);
const wheelsG = part('wheels');
wheelsG.add(frontWheel, rearWheel);

/* ------------------------------------------------------------------ front end: forks, yokes, calipers, bars */
const forkG = part('fork');
for (const sz of [1, -1]) {
  const z = sz * 0.1;
  forkG.add(cyl(axis(0.02, z), axis(0.34, z), 0.022, M.dlc)); // inner tube (DLC)
  forkG.add(cyl(axis(0.28, z), axis(0.70, z), 0.03, M.gold)); // outer tube (gold KYB)
  forkG.add(cyl(axis(0.70, z), axis(0.73, z), 0.018, M.alu)); // preload cap
  const foot = rbox(0.07, 0.1, 0.05, 0.015, M.alu, axis(0.02, z), [0, 0, RAKE]);
  forkG.add(foot);
  // radial Brembo caliper behind the disc
  const ang = THREE.MathUtils.degToRad(155);
  const cp = V(FRONT.x + Math.cos(ang) * 0.143, FRONT.R + Math.sin(ang) * 0.143, sz * 0.072);
  forkG.add(rbox(0.035, 0.11, 0.05, 0.012, M.caliper, cp, [0, 0, ang - Math.PI / 2]));
  const bolt = V(cp.x - 0.015, cp.y + 0.025, sz * 0.100);
  forkG.add(zcyl(bolt.x, bolt.y, bolt.z, 0.008, 0.009, M.engineDark, 12));
  forkG.add(zcyl(bolt.x + 0.02, bolt.y - 0.049, bolt.z, 0.008, 0.009, M.engineDark, 12));
  forkG.add(cyl(cp.clone().setZ(sz * 0.095), axis(0.06, sz * 0.1), 0.008, M.engineDark));
}
forkG.add(cyl(V(FRONT.x, FRONT.R, -0.13), V(FRONT.x, FRONT.R, 0.13).clone(), 0.012, M.alu));
for (const s of [0.54, 0.69]) forkG.add(rbox(0.1, 0.03, 0.27, 0.012, M.alu, axis(s), [0, 0, RAKE]));
forkG.add(cyl(axis(0.52), axis(0.71), 0.02, M.alu)); // steering stem
forkG.add(cyl(V(0.407, 0.918, -0.104), V(0.407, 0.918, 0.098), 0.010, M.alu));
forkG.add(cyl(V(0.407, 0.918, -0.012), V(0.407, 0.918, 0.067), 0.018, M.dlc)); // steering damper
// clip-ons
for (const sz of [1, -1]) {
  const a = axis(0.64, sz * 0.1);
  const b = V(a.x - 0.07, a.y - 0.03, sz * 0.33);
  forkG.add(cyl(a, b, 0.011, M.alu));
  forkG.add(cyl(V(a.x - 0.045, a.y - 0.02, sz * 0.22), V(b.x - 0.004, b.y, sz * 0.345), 0.017, M.matte));
  const lever = cyl(V(a.x + 0.01, a.y + 0.0, sz * 0.18), V(a.x - 0.0, a.y - 0.01, sz * 0.34), 0.006, M.alu);
  lever.position.x += 0.035; forkG.add(lever);
  forkG.add(rbox(0.04, 0.04, 0.05, 0.01, M.matte, V(a.x - 0.02, a.y + 0.01, sz * 0.18))); // switch / master cyl
}
forkG.add(cyl(V(0.47, 0.94, 0.17), V(0.47, 0.99, 0.17), 0.022, M.matte)); // brake reservoir

/* ------------------------------------------------------------------ cockpit TFT */
const dashTex = canvasTex(512, 288, (g, w, h) => {
  g.fillStyle = '#05070a'; g.fillRect(0, 0, w, h);
  const gr = g.createLinearGradient(0, 0, w, 0);
  gr.addColorStop(0, '#1e90ff'); gr.addColorStop(0.75, '#ffffff'); gr.addColorStop(1, '#ff2a2a');
  g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 22;
  g.beginPath(); g.arc(w / 2, 300, 230, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
  g.strokeStyle = gr; g.beginPath(); g.arc(w / 2, 300, 230, Math.PI * 1.1, Math.PI * 1.55); g.stroke();
  g.fillStyle = '#fff'; g.textAlign = 'center';
  g.font = 'bold 96px Helvetica'; g.fillText('0', w / 2, 200);
  g.font = '22px Helvetica'; g.fillStyle = '#8fa3b8'; g.fillText('km/h', w / 2, 232);
  g.font = 'bold 54px Helvetica'; g.fillStyle = '#3df59a'; g.fillText('N', 70, 200);
  g.font = 'italic 900 26px Arial'; g.fillStyle = '#e10600'; g.fillText('ZXMOTO', w - 90, 40);
  g.font = '20px Helvetica'; g.fillStyle = '#8fa3b8'; g.fillText('TRACK  ·  TC 3', 90, 40); g.fillText('820RR-R', w - 90, 200);
});
const dashG = part('dash');
const dashHolder = new THREE.Group();
dashHolder.position.set(0.425, 1.0, 0);
dashHolder.rotation.y = -Math.PI / 2;
const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.095), new THREE.MeshBasicMaterial({ map: dashTex, toneMapped: false }));
screen.rotation.x = -0.55;
dashHolder.add(screen);
const bezel = rbox(0.185, 0.11, 0.02, 0.008, M.matte, V(0, 0, -0.012), [-0.55, 0, 0]);
dashHolder.add(bezel);
dashG.add(dashHolder);

/* ------------------------------------------------------------------ frame, subframe, swingarm, shock */
const frameG = part('frame');
for (const sz of [1, -1]) {
  frameG.add(loft([
    { x: 0.50, top: 0.94, bot: 0.82, w: 0.05, zc: 0.05 * sz },
    { x: 0.38, top: 0.91, bot: 0.78, w: 0.045, zc: 0.13 * sz },
    { x: 0.2, top: 0.87, bot: 0.73, w: 0.042, zc: 0.17 * sz },
    { x: 0.0, top: 0.81, bot: 0.65, w: 0.042, zc: 0.175 * sz },
    { x: -0.15, top: 0.73, bot: 0.52, w: 0.045, zc: 0.168 * sz },
    { x: -0.26, top: 0.6, bot: 0.4, w: 0.05, zc: 0.16 * sz },
  ], M.frame, { n: 4 }));
  frameG.add(zcyl(PIVOT.x, PIVOT.y, sz * 0.165, 0.04, 0.05, M.alu));
  frameG.add(cyl(V(0.44, 0.83, 0.06 * sz), V(0.33, 0.55, 0.13 * sz), 0.02, M.frame)); // engine hanger
  // Silver triangulated rear subframe and hanger.
  const rearRail = V(-0.615, 0.817, 0.106 * sz);
  const frontRail = V(-0.333, 0.736, 0.144 * sz);
  const lowerMount = V(-0.405, 0.534, 0.170 * sz);
  frameG.add(cyl(frontRail, rearRail, 0.014, M.alu, 12));
  frameG.add(cyl(rearRail, lowerMount, 0.013, M.alu, 12));
  frameG.add(cyl(lowerMount, frontRail, 0.013, M.alu, 12));
  frameG.add(cyl(V(-0.49, 0.780, 0.118 * sz), lowerMount, 0.010, M.alu, 12));
}
frameG.add(cyl(axis(0.55), axis(0.69), 0.042, M.frame)); // head pipe
frameG.add(zcyl(PIVOT.x, PIVOT.y, 0, 0.012, 0.38, M.alu)); // pivot shaft

const swingG = part('swingarm');
for (const sz of [1, -1]) {
  swingG.add(loft([
    { x: -0.19, top: 0.53, bot: 0.43, w: 0.04, zc: 0.14 * sz },
    { x: -0.38, top: 0.446, bot: 0.318, w: 0.066, zc: 0.146 * sz },
    { x: -0.53, top: 0.390, bot: 0.278, w: 0.067, zc: 0.148 * sz },
    { x: -0.68, top: 0.360, bot: 0.283, w: 0.06, zc: 0.150 * sz },
    { x: -0.75, top: 0.346, bot: 0.295, w: 0.048, zc: 0.153 * sz },
  ], M.alu, { n: 4 }));
  swingG.add(rbox(0.054, 0.038, 0.012, 0.004, M.engineDark, V(-0.714, 0.327, sz * 0.179)));
  swingG.add(zcyl(-0.699, 0.321, sz * 0.185, 0.011, 0.025, M.alu)); // chain adjuster
}
swingG.add(rbox(0.06, 0.06, 0.26, 0.015, M.frame, V(-0.31, 0.455, 0)));
swingG.add(zcyl(REAR.x, REAR.R, 0, 0.014, 0.37, M.alu)); // rear axle
// rear caliper
{
  const ang = THREE.MathUtils.degToRad(-125);
  const cp = V(REAR.x + Math.cos(ang) * 0.092, REAR.R + Math.sin(ang) * 0.092, 0.088);
  swingG.add(rbox(0.03, 0.075, 0.042, 0.01, M.caliper, cp, [0, 0, ang - Math.PI / 2]));
}
// rear shock with spring
{
  const p1 = V(-0.33, 0.47), p2 = V(-0.19, 0.73);
  swingG.add(cyl(p1, p2, 0.02, M.alu));
  class Helix extends THREE.Curve {
    getPoint(u, t = new THREE.Vector3()) { const a = u * 9 * Math.PI * 2; return t.set(Math.cos(a) * 0.036, u, Math.sin(a) * 0.036); }
  }
  const len = p1.distanceTo(p2) * 0.62;
  const spring = mk(new THREE.TubeGeometry(new Helix(), 400, 0.0065, 8, false), M.spring);
  spring.scale.set(1, len, 1);
  const dir = p2.clone().sub(p1).normalize();
  spring.position.copy(p1).addScaledVector(dir, p1.distanceTo(p2) * 0.2);
  spring.quaternion.setFromUnitVectors(UP, dir);
  swingG.add(spring);
  swingG.add(cyl(V(-0.17, 0.74, 0), V(-0.15, 0.8, 0.06), 0.022, M.gold)); // piggyback reservoir
}

/* ------------------------------------------------------------------ engine (inline triple) */
const engineG = part('engine');
engineG.add(rbox(0.38, 0.23, 0.36, 0.045, M.engine, V(0.08, 0.40, 0)));
engineG.add(rbox(0.3, 0.09, 0.24, 0.03, M.engineDark, V(0.06, 0.265, 0))); // sump
const cylG = new THREE.Group();
cylG.position.set(0.16, 0.5, 0);
cylG.rotation.z = -0.45;
cylG.add(rbox(0.17, 0.2, 0.31, 0.02, M.engine, V(0, 0.08, 0)));
for (let i = 0; i < 5; i++) cylG.add(rbox(0.18, 0.006, 0.315, 0.002, M.engineDark, V(0, 0.01 + i * 0.03, 0)));
cylG.add(rbox(0.19, 0.1, 0.32, 0.025, M.engine, V(0, 0.23, 0)));
cylG.add(rbox(0.17, 0.05, 0.29, 0.02, M.accent, V(0, 0.3, 0))); // cam cover
for (let i = -1; i <= 1; i++) cylG.add(zcyl(0, 0.33, i * 0.095, 0.014, 0.02, M.alu).rotateX(Math.PI / 2));
engineG.add(cylG);
engineG.add(zcyl(-0.0, 0.40, 0.165, 0.095, 0.03, M.engineDark));  // clutch cover (right)
engineG.add(zcyl(-0.0, 0.40, 0.182, 0.06, 0.008, M.alu));
engineG.add(zcyl(0.2, 0.40, -0.165, 0.08, 0.03, M.engineDark));  // alternator cover (left)
engineG.add(zcyl(0.2, 0.40, -0.182, 0.05, 0.008, M.alu));
// radiator
const rad = rbox(0.045, 0.36, 0.40, 0.012, M.radiator, V(0.445, 0.56, 0), [0, 0, -0.15]);
engineG.add(rad);
for (let i = 0; i < 14; i++) {
  engineG.add(rbox(0.004, 0.33, 0.004, 0.001, M.engineDark, V(0.47 + 0.0, 0.56, -0.18 + i * 0.0277), [0, 0, -0.15]));
}
engineG.add(cyl(V(0.42, 0.74, 0.12), V(0.33, 0.72, 0.1), 0.014, M.matte)); // coolant hose
// front sprocket + chain (left side, z = -0.125)
const FS = V(-0.16, 0.4, -0.125);
const frontSprocket = mk(sprocketGeo(0.045, 16), M.alu);
frontSprocket.position.copy(FS);
engineG.add(frontSprocket);
{
  const pts = [];
  const rr = 0.1, rf = 0.047;
  for (let a = 80; a <= 280; a += 20) { const r = THREE.MathUtils.degToRad(a); pts.push(V(REAR.x + Math.cos(r) * rr, REAR.R + Math.sin(r) * rr, -0.125)); }
  for (let a = -80; a <= 80; a += 32) { const r = THREE.MathUtils.degToRad(a); pts.push(V(FS.x + Math.cos(r) * rf, FS.y + Math.sin(r) * rf, -0.125)); }
  engineG.add(tube(pts, 0.006, M.chain, true, 240));
}
// exhaust: 3 headers → collector → side-mounted titanium silencer
{
  const z0 = [-0.085, 0, 0.085];
  z0.forEach((z, i) => {
    engineG.add(tube([V(0.335, 0.65, z), V(0.395, 0.58, z), V(0.395, 0.42, z * 0.95), V(0.33, 0.24, z * 0.7),
      V(0.16, 0.175, z * 0.4), V(0.0, 0.175, 0.02 + z * 0.15), V(-0.07, 0.185, 0.05)], 0.019, i === 1 ? M.tiHeat : M.titanium));
  });
  const m1 = V(-0.471, 0.349, 0.218);
  const m2 = V(-0.748, 0.534, 0.221);
  engineG.add(tube([V(-0.07, 0.185, 0.05), V(-0.17, 0.188, 0.115), V(-0.271, 0.211, 0.180),
    V(-0.358, 0.274, 0.207), m1], 0.032, M.titanium));
  engineG.add(cyl(m1, m2, 0.053, M.titanium, 8, 0.062));
  const d = m2.clone().sub(m1).normalize();
  const outlet = m2.clone().addScaledVector(d, 0.045);
  engineG.add(cyl(m2, outlet, 0.063, M.carbon, 8, 0.049, true));
  engineG.add(cyl(m2, outlet, 0.030, M.engineDark, 24, 0.027, true));
  engineG.add(cyl(m1.clone().addScaledVector(d, -0.025), m1, 0.034, M.tiHeat, 32, 0.052));
  engineG.add(cyl(V(-0.595, 0.464, 0.202), V(-0.460, 0.595, 0.153), 0.010, M.alu));
}
// rearsets
for (const sz of [1, -1]) {
  engineG.add(rbox(0.11, 0.13, 0.01, 0.004, M.alu, V(-0.18, 0.46, sz * 0.19), [0, 0, 0.3]));
  engineG.add(cyl(V(-0.2, 0.42, sz * 0.19), V(-0.2, 0.42, sz * 0.27), 0.01, M.alu));
  engineG.add(cyl(V(-0.2, 0.42, sz * 0.2), V(-0.08, 0.40, sz * 0.25), 0.006, M.alu)); // shift/brake lever
}

/* ------------------------------------------------------------------ bodywork */
const bodywork = buildBodywork({
  part, mesh: mk, loft, tube, box: rbox, cylinder: cyl, materials: M, front: FRONT, texture: canvasTex,
});

/* ------------------------------------------------------------------ ground */
const ground = new THREE.Mesh(new THREE.CircleGeometry(12, 96), new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.85 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);
const shadowDisc = new THREE.Mesh(new THREE.CircleGeometry(1.4, 64), new THREE.MeshBasicMaterial({
  map: canvasTex(256, 256, (g) => {
    const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  }), transparent: true, depthWrite: false,
}));
shadowDisc.rotation.x = -Math.PI / 2; shadowDisc.position.y = 0.001; shadowDisc.scale.set(1.2, 0.5, 1);
scene.add(shadowDisc);

/* ------------------------------------------------------------------ liveries */
const LIVERIES = [
  { name: '冠军白', champion: true, primary: 0xf6f7f9, secondary: 0xf6f7f9, accent: 0xd71d2c, stripe: 0xd71d2c, label: '#20232b' },
  { name: '烈焰红', primary: 0xc81c22, secondary: 0xc81c22, accent: 0x7e141e, stripe: 0x37151c, label: '#ffffff' },
  { name: '碳纤暗夜', carbon: true, primary: 0xffffff, secondary: 0xffffff, accent: 0xe10600, stripe: 0xdb242d, label: '#f5f6f9' },
  { name: '钛灰竞技', metallic: true, primary: 0x515864, secondary: 0x2c3037, accent: 0xdc581b, stripe: 0xf06424, label: '#f5f6f9' },
];
function applyLivery(l) {
  for (const key of ['primary', 'secondary']) {
    const material = M[key];
    material.map = l.carbon ? carbonTex : null;
    material.color.setHex(l[key]);
    material.metalness = l.metallic ? 0.62 : l.carbon ? 0.35 : 0.14;
    material.roughness = l.metallic ? 0.28 : 0.32;
    material.needsUpdate = true;
  }
  M.accent.color.setHex(l.accent);
  bodywork.paint(l);
  document.getElementById('customColor').value = '#' + M.primary.color.getHexString();
}
let activeLivery = LIVERIES[0];
const swWrap = document.getElementById('liveries');
LIVERIES.forEach((l, i) => {
  const b = document.createElement('button');
  b.className = 'sw' + (i === 0 ? ' on' : '');
  const c1 = '#' + new THREE.Color(l.primary).getHexString();
  const c2 = '#' + new THREE.Color(l.accent).getHexString();
  const bg = l.carbon ? 'repeating-linear-gradient(45deg,#111 0 4px,#3a3b40 4px 8px)' : `linear-gradient(135deg,${c1} 50%,${c2} 50%)`;
  b.innerHTML = `<i style="background:${bg}"></i>${l.name}`;
  b.onclick = () => {
    swWrap.querySelectorAll('.sw').forEach((x) => x.classList.remove('on'));
    b.classList.add('on');
    activeLivery = l;
    applyLivery(l);
  };
  swWrap.appendChild(b);
});
document.getElementById('customColor').addEventListener('input', (e) => {
  const primary = Number.parseInt(e.target.value.slice(1), 16);
  activeLivery = { ...activeLivery, primary, secondary: primary, carbon: false, champion: false };
  applyLivery(activeLivery);
  swWrap.querySelectorAll('.sw').forEach((x) => x.classList.remove('on'));
});
applyLivery(LIVERIES[0]);

/* ------------------------------------------------------------------ UI state */
const state = { drive: false, explode: 0, explodeTarget: 0, naked: false };
document.getElementById('tRotate').onchange = (e) => (controls.autoRotate = e.target.checked);
document.getElementById('tDrive').onchange = (e) => (state.drive = e.target.checked);
document.getElementById('tExplode').onchange = (e) => (state.explodeTarget = e.target.checked ? 1 : 0);
document.getElementById('tNaked').onchange = (e) => {
  state.naked = e.target.checked;
  for (const g of Object.values(parts)) if (g.userData.body) g.visible = !state.naked;
};
document.getElementById('shot').onclick = () => {
  renderer.render(scene, camera);
  const a = document.createElement('a');
  a.download = 'ZXMOTO-820RR-R.png';
  a.href = renderer.domElement.toDataURL('image/png');
  a.click();
};

const exportButton = document.getElementById('export');
exportButton.addEventListener('click', async () => {
  exportButton.disabled = true;
  exportButton.textContent = '正在导出…';
  const assembled = bike.clone();
  const materials = new Map();
  assembled.traverse((part) => {
    if (!part.isMesh) return;
    const current = part.material;
    if (!materials.has(current)) materials.set(current, current.clone());
    part.material = materials.get(current);
  });
  for (const component of assembled.children) {
    component.visible = true;
    component.position.set(0, 0, 0);
  }
  assembled.getObjectByName('front wheel').rotation.z = 0;
  assembled.getObjectByName('rear wheel').rotation.z = 0;
  try {
    const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
    const buffer = await new GLTFExporter().parseAsync(assembled, { binary: true });
    const url = URL.createObjectURL(new Blob([buffer], { type: 'model/gltf-binary' }));
    const link = document.createElement('a');
    link.download = 'ZXMOTO-820RR-R.glb';
    link.href = url;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    exportButton.textContent = '导出 GLB';
  } catch (error) {
    console.error(error);
    exportButton.textContent = '导出失败，点此重试';
  } finally {
    exportButton.disabled = false;
  }
});

const VIEWS = {
  hero: [V(2.55, 1.22, 3.42), V(0, 0.55, 0)],
  side: [V(0.05, 0.7, 4.3), V(0, 0.55, 0)],
  left: [V(0.05, 0.7, -4.3), V(0, 0.55, 0)],
  front: [V(4.0, 0.95, 0), V(0, 0.6, 0)],
  rear: [V(-3.2, 1.3, -1.9), V(0, 0.55, 0)],
  top: [V(0.01, 4.8, 0.01), V(0, 0.4, 0)],
};
let tween = null;
// URL params for quick previews, e.g. ?view=side&naked=1&explode=1
{
  const q = params;
  if (q.get('view') && VIEWS[q.get('view')]) { camera.position.copy(VIEWS[q.get('view')][0]); controls.target.copy(VIEWS[q.get('view')][1]); controls.autoRotate = false; document.getElementById('tRotate').checked = false; }
  if (q.get('naked')) document.getElementById('tNaked').click();
  if (q.get('explode')) { state.explodeTarget = state.explode = 1; document.getElementById('tExplode').checked = true; }
  if (q.get('livery')) swWrap.children[+q.get('livery')]?.click();
}
document.querySelectorAll('[data-view]').forEach((b) => {
  b.onclick = () => {
    const [p, t] = VIEWS[b.dataset.view];
    tween = { t: 0, p0: camera.position.clone(), t0: controls.target.clone(), p1: p, t1: t };
  };
});

/* ------------------------------------------------------------------ loop */
addEventListener('resize', () => {
  fitViewer();
  renderer.setSize(innerWidth, innerHeight);
});
const clock = new THREE.Clock();
let first = true;
if (FILM) setupFilm();
else renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (tween) {
    tween.t = Math.min(tween.t + dt / 0.9, 1);
    const k = tween.t < 0.5 ? 2 * tween.t ** 2 : 1 - (-2 * tween.t + 2) ** 2 / 2;
    camera.position.lerpVectors(tween.p0, tween.p1, k);
    controls.target.lerpVectors(tween.t0, tween.t1, k);
    if (tween.t >= 1) tween = null;
  }
  if (state.drive) {
    const v = 3.5; // m/s
    frontWheel.rotation.z -= (v * dt) / FRONT.R;
    rearWheel.rotation.z -= (v * dt) / REAR.R;
    frontSprocket.rotation.z -= (v * dt) / REAR.R * (0.1 / 0.045);
    groundTex.offset.x += (v * dt) / 2;
  }
  state.explode += (state.explodeTarget - state.explode) * Math.min(dt * 5, 1);
  for (const g of Object.values(parts)) g.position.copy(g.userData.explode).multiplyScalar(state.explode);
  controls.update();
  renderer.render(scene, camera);
  if (first) { first = false; const l = document.getElementById('loading'); l.style.opacity = 0; setTimeout(() => l.remove(), 700); }
});

/* ------------------------------------------------------------------ deterministic film mode */
function setupFilm() {
  document.body.classList.add('film');
  controls.enabled = false;
  const fcTag = document.getElementById('fcTag');
  const fcMain = document.getElementById('fcMain');
  const fcDesc = document.getElementById('fcDesc');
  const filmCap = document.getElementById('filmCap');
  const filmFade = document.getElementById('filmFade');

  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const smooth = (a, b, x) => { const u = clamp01((x - a) / (b - a)); return u * u * (3 - 2 * u); };
  const lerp = (a, b, u) => a + (b - a) * u;
  const setCamOrbit = (ang, r, h, tx, ty, tz) => {
    camera.position.set(tx + Math.cos(ang) * r, h, tz + Math.sin(ang) * r);
    camera.lookAt(tx, ty, tz);
  };

  const duration = 41;
  let curLivery = 0;
  const setLiv = (index) => {
    if (index !== curLivery) {
      curLivery = index;
      applyLivery(LIVERIES[index]);
    }
  };

  function renderAt(t) {
    let explode = 0;
    let driveTime = 0;
    let livery = 0;
    let tag, main, desc;
    let shotStart, shotEnd;
    const shotProgress = (start, end) => {
      shotStart = start;
      shotEnd = end;
      return smooth(start, end, t);
    };

    if (t < 3.5) {
      const u = shotProgress(0, 3.5);
      setCamOrbit(lerp(0.55, 0.9, u), lerp(3.75, 3.46, u), lerp(1.05, 1.11, u), 0, 0.57, 0);
      tag = '张雪机车 · 冠军白';
      main = '820RR-R';
      desc = '三维模型全车展示';
    } else if (t < 15.5) {
      shotProgress(3.5, 15.5);
      const u = clamp01((t - 3.5) / 12);
      const angle = 0.9 + u * Math.PI * 2;
      const height = 1.11 + 0.22 * Math.sin(u * Math.PI) ** 2;
      setCamOrbit(angle, 3.46, height, 0, 0.57, 0);
      tag = '360° WALKAROUND';
      main = '整车环绕';
      desc = '两侧整流罩 · 车头与车尾轮廓';
    } else if (t < 19.5) {
      const u = shotProgress(15.5, 19.5);
      setCamOrbit(lerp(0.95, -0.53, u), lerp(2.12, 2.19, u), lerp(0.94, 1.02, u), 0.54, 0.64, 0);
      tag = 'FRONT END';
      main = '车头与前轮总成';
      desc = '分体灯组 · 碳纤维定风翼 · 金色倒置前叉';
    } else if (t < 23.0) {
      const u = shotProgress(19.5, 23.0);
      setCamOrbit(lerp(2.73, 1.84, u), lerp(2.14, 2.00, u), lerp(0.91, 1.05, u), -0.51, 0.59, 0);
      tag = 'REAR END';
      main = '车尾与排气';
      desc = '镂空尾座 · 后摇臂 · 右侧上扬排气';
    } else if (t < 26.0) {
      const u = shotProgress(23.0, 26.0);
      setCamOrbit(lerp(2.73, 3.89, u), lerp(1.25, 1.06, u), lerp(2.38, 2.55, u), 0.15, 0.82, 0);
      tag = 'COCKPIT';
      main = '座舱俯视';
      desc = '风挡 · TFT 仪表 · 分离式车把';
    } else if (t < 33.5) {
      const u = shotProgress(26.0, 33.5);
      explode = smooth(26.45, 28.0, t) * (1 - smooth(31.20, 33.25, t));
      const angle = lerp(0.65, 1.86, u);
      setCamOrbit(angle, 3.59 + explode * 0.90, 1.23 + explode * 0.37, 0.04, 0.59 + explode * 0.16, 0);
      tag = 'EXPLODED VIEW';
      main = '拆解与复位';
      desc = '直列三缸发动机 · 双梁车架 · 外壳总成';
    } else if (t < 37.7) {
      const u = shotProgress(33.5, 37.7);
      livery = t < 34.9 ? 1 : t < 36.3 ? 2 : 3;
      setCamOrbit(lerp(0.82, 1.70, u), 3.35, 1.07, 0, 0.56, 0);
      tag = 'LIVERIES';
      main = '替换涂装';
      desc = '烈焰红 · 碳纤暗夜 · 钛灰竞技';
    } else {
      const u = shotProgress(37.7, duration);
      driveTime = t - 37.7;
      setCamOrbit(lerp(1.62, 0.76, u), lerp(3.56, 3.43, u), lerp(0.85, 1.02, u), 0, 0.56, 0);
      tag = 'ZXMOTO';
      main = '820RR-R';
      desc = '非官方 3D 模型';
    }
    setLiv(livery);
    const capAlpha = smooth(shotStart, shotStart + 0.28, t) * (1 - smooth(shotEnd - 0.28, shotEnd, t));

    for (const g of Object.values(parts)) g.position.copy(g.userData.explode).multiplyScalar(explode);
    // Stagger the fairings to reveal the engine from the film camera's side.
    parts.panelR.position.x += 0.62 * explode;
    parts.panelR.position.y += 0.04 * explode;
    parts.panelL.position.x -= 0.33 * explode;
    parts.panelL.position.y += 0.37 * explode;

    // Apply rolling motion
    const dist = driveTime * 5.2;
    frontWheel.rotation.z = -dist / FRONT.R;
    rearWheel.rotation.z = -dist / REAR.R;
    frontSprocket.rotation.z = (-dist / REAR.R) * (0.1 / 0.045);
    groundTex.offset.x = dist / 2;

    // Update HUD
    fcTag.textContent = tag;
    fcMain.textContent = main;
    fcDesc.textContent = desc;
    filmCap.style.opacity = capAlpha.toFixed(3);

    // Fade in / out + subtle transition dips
    let fade = 0;
    if (t < 0.45) fade = 1 - smooth(0, 0.45, t);
    else if (t > duration - 0.7) fade = smooth(duration - 0.7, duration, t);
    filmFade.style.opacity = fade.toFixed(3);

    renderer.render(scene, camera);
  }

  renderAt(0);
  window.__film = { duration, renderAt };
}
