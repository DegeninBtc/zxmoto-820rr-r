import * as THREE from 'three';
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js';

const FAIRING = [
  [-0.34, 0.217], [-0.14, 0.347], [-0.17, 0.427], [-0.105, 0.493],
  [-0.111, 0.589], [0.103, 0.713], [0.268, 0.790], [0.442, 0.840],
  [0.615, 0.845], [0.678, 0.791], [0.598, 0.679], [0.490, 0.540],
  [0.416, 0.428], [0.367, 0.316], [0.360, 0.185], [0.319, 0.155], [-0.306, 0.181],
];

const VENTS = [
  [[0.212, 0.773], [0.281, 0.800], [0.303, 0.789], [0.241, 0.761]],
  [[0.317, 0.806], [0.374, 0.824], [0.392, 0.815], [0.343, 0.795]],
  [[0.106, 0.500], [0.214, 0.631], [0.235, 0.631], [0.228, 0.604], [0.131, 0.488]],
  [[0.192, 0.461], [0.309, 0.595], [0.332, 0.595], [0.321, 0.561], [0.217, 0.450]],
  [[0.145, 0.352], [0.184, 0.349], [0.256, 0.250], [0.265, 0.214], [0.232, 0.222]],
];

const FAIRING_BOX = { left: -0.36, right: 0.70, bottom: 0.14, top: 0.87 };
const fairingU = (x) => (x - FAIRING_BOX.left) / (FAIRING_BOX.right - FAIRING_BOX.left);
const fairingV = (y) => (y - FAIRING_BOX.bottom) / (FAIRING_BOX.top - FAIRING_BOX.bottom);

function shapePath(path, points) {
  path.moveTo(...points[0]);
  for (const point of points.slice(1)) path.lineTo(...point);
  path.closePath();
  return path;
}

// A shaped outer skin with physical thickness, including the walls of each opening.
function shell(mesh, outline, holes, surface, side, material, thickness = 0.009, fairingUV = false) {
  const shape = shapePath(new THREE.Shape(), outline);
  shape.holes = holes.map((hole) => shapePath(new THREE.Path(), hole));
  const extrusion = new THREE.ExtrudeGeometry(shape, {
    depth: thickness, bevelEnabled: true, bevelSize: 0.0025,
    bevelThickness: 0.002, bevelSegments: 2,
  });
  const geometry = fairingUV ? new TessellateModifier(0.055, 8).modify(extrusion) : extrusion;
  const positions = geometry.getAttribute('position');
  const normals = geometry.getAttribute('normal');
  const uv = geometry.getAttribute('uv');
  const normal = new THREE.Vector3();
  const sample = 0.0001;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const surfaceZ = surface(x, y);
    positions.setXYZ(i, x, y, surfaceZ - thickness + positions.getZ(i));
    normal.fromBufferAttribute(normals, i);
    normal.x -= normal.z * (surface(x + sample, y) - surfaceZ) / sample;
    normal.y -= normal.z * (surface(x, y + sample) - surfaceZ) / sample;
    normal.normalize();
    normals.setXYZ(i, normal.x, normal.y, normal.z);
    if (fairingUV) uv.setXY(i, fairingU(x), fairingV(y));
  }
  const panel = mesh(geometry, material);
  panel.scale.z = side;
  return panel;
}

function sheet(mesh, rows, material) {
  const positions = [];
  const uvs = [];
  const indices = [];
  const width = rows[0].length;
  rows.forEach((row, j) => row.forEach((point, i) => {
    positions.push(...point);
    uvs.push(i / (width - 1), j / (rows.length - 1));
    if (i < width - 1 && j < rows.length - 1) {
      const a = j * width + i;
      const b = a + width;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return mesh(geometry, material);
}

function paintPanel(texture, livery, side) {
  return texture(1024, 768, (g, width, height) => {
    const px = (x) => fairingU(x) * width;
    const py = (y) => (1 - fairingV(y)) * height;
    const solid = (hex) => '#' + hex.toString(16).padStart(6, '0');
    // Canvas receives encoded sRGB values, the same values as the material colors.
    const base = solid(livery.primary);
    const accent = solid(livery.stripe);
    const dark = livery.carbon ? '#121418' : '#20232a';
    const label = livery.label;
    const polygon = (fill, points) => {
      g.beginPath();
      points.forEach(([x, y], i) => i === 0 ? g.moveTo(px(x), py(y)) : g.lineTo(px(x), py(y)));
      g.closePath();
      g.fillStyle = fill;
      g.fill();
    };
    const type = (value, x, y, size, fill, slope = 0, weight = 900) => {
      g.save();
      g.translate(px(x), py(y));
      g.scale(side, 1);
      g.rotate(slope * side);
      g.font = `italic ${weight} ${size}px "Arial Black", Arial, sans-serif`;
      g.textBaseline = 'middle';
      g.textAlign = 'center';
      g.fillStyle = fill;
      g.fillText(value, 0, 0);
      g.restore();
    };
    const gradient = g.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, base);
    gradient.addColorStop(1, '#' + new THREE.Color(livery.primary).multiplyScalar(0.81).getHexString());
    g.fillStyle = gradient;
    g.fillRect(0, 0, width, height);
    if (livery.carbon) {
      for (let y = 0; y < height; y += 9) {
        for (let x = 0; x < width; x += 9) {
          g.fillStyle = ((x + y) / 9) % 4 < 2 ? '#292b31' : '#1e2025';
          g.fillRect(x + 0.5, y + 0.5, 8, 8);
        }
      }
    }
    polygon(dark, [[-0.36, 0.143], [0.373, 0.143], [0.369, 0.205], [0.018, 0.306], [-0.204, 0.291], [-0.36, 0.228]]);
    polygon(accent, [[-0.34, 0.177], [0.324, 0.164], [0.328, 0.174], [0.021, 0.252], [-0.197, 0.25], [-0.34, 0.19]]);
    polygon(livery.champion ? '#858b94' : dark, [[0.03, 0.565], [0.557, 0.408], [0.506, 0.468], [0.088, 0.592]]);
    polygon(accent, [[-0.17, 0.610], [0.555, 0.412], [0.524, 0.366], [-0.15, 0.539]]);
    polygon(livery.champion ? '#f4f5f8' : base, [[0.018, 0.576], [0.506, 0.437], [0.497, 0.422], [0.008, 0.56]]);
    polygon(livery.champion ? '#f4f5f8' : base, [[0.035, 0.598], [0.536, 0.448], [0.532, 0.440], [0.027, 0.589]]);
    polygon(dark, [[0.124, 0.722], [0.663, 0.635], [0.651, 0.664], [0.141, 0.740]]);
    polygon(accent, [[0.137, 0.744], [0.665, 0.663], [0.649, 0.686], [0.163, 0.760]]);
    type('820RR-R', 0.356, 0.744, 43, label, 0.16);
    type('ZXMOTO', 0.005, 0.234, 55, '#f5f7fa', 0.12);
  });
}

export function buildBodywork({ part, mesh, loft, tube, box, cylinder, materials: M, front, texture }) {
  const v = (x, y, z = 0) => new THREE.Vector3(x, y, z);
  const body = (name, movement) => part(name, movement, true);
  const gloss = (parameters) => new THREE.MeshPhysicalMaterial({
    metalness: 0.09, roughness: 0.33, clearcoat: 0.7, ...parameters,
  });
  const paintedSides = [gloss({ color: 0xffffff }), gloss({ color: 0xffffff })];
  const fairingSurface = (x, y) => 0.237 + 0.041 * (y - 0.47)
    - 0.165 * (x - 0.20) ** 2 - 0.058 * Math.max(0, (0.44 - y) / 0.30) ** 2;
  const fastener = (x, y, side, depth) => cylinder(
    v(x, y, side * (depth - 0.003)), v(x, y, side * (depth + 0.004)), 0.007, M.alu, 12,
  );

  const belly = body('belly', [0, -0.20, 0]);
  belly.add(loft([
    { x: 0.47, top: 0.266, bot: 0.219, w: 0.30, wb: 0.25 },
    { x: 0.32, top: 0.229, bot: 0.164, w: 0.42, wb: 0.325 },
    { x: 0.02, top: 0.235, bot: 0.164, w: 0.44, wb: 0.33 },
    { x: -0.24, top: 0.249, bot: 0.180, w: 0.377, wb: 0.31 },
    { x: -0.34, top: 0.229, bot: 0.186, w: 0.318, wb: 0.27 },
  ], M.carbon, { n: 4.2 }));

  const nose = body('nose', [0.38, 0.16, 0]);
  nose.add(loft([
    { x: 0.921, top: 0.850, bot: 0.794, w: 0.068, wb: 0.064 },
    { x: 0.883, top: 0.899, bot: 0.831, w: 0.103, wb: 0.094 },
    { x: 0.800, top: 0.960, bot: 0.861, w: 0.137, wb: 0.12 },
    { x: 0.702, top: 1.010, bot: 0.878, w: 0.212, wb: 0.16 },
    { x: 0.633, top: 1.032, bot: 0.946, w: 0.253, wb: 0.17 },
  ], M.accent, { n: 3.3 }));
  // The black intake flares where it meets the two lower lamp surrounds.
  nose.add(loft([
    { x: 0.940, top: 0.831, bot: 0.754, w: 0.082, wb: 0.14 },
    { x: 0.906, top: 0.824, bot: 0.742, w: 0.11, wb: 0.17 },
    { x: 0.846, top: 0.809, bot: 0.737, w: 0.163, wb: 0.22 },
  ], M.matte, { n: 4 }));
  nose.add(box(0.012, 0.046, 0.074, 0.006, M.engineDark, v(0.943, 0.787)));
  for (let i = -2; i <= 2; i++) {
    nose.add(box(0.011, 0.036, 0.002, 0.0007, M.frame, v(0.95, 0.786, i * 0.012)));
  }

  const glass = body('screen', [0.3, 0.45, 0]);
  const screenCurves = [
    [0.704, 1.015, 0.115, 0.051, 0.009],
    [0.656, 1.054, 0.151, 0.075, 0.022],
    [0.595, 1.106, 0.161, 0.090, 0.047],
    [0.532, 1.161, 0.140, 0.088, 0.066],
    [0.492, 1.175, 0.108, 0.080, 0.057],
  ];
  const screenRows = screenCurves.map(([x, y, w, rake, dome]) => Array.from({ length: 25 }, (_, i) => {
    const u = i / 12 - 1;
    return [x - rake * u ** 2, y - dome * u ** 2, w * u];
  }));
  const screenMesh = sheet(mesh, screenRows, M.glass);
  screenMesh.castShadow = false;
  glass.add(screenMesh);
  glass.add(tube(screenRows.at(-1).map((point) => v(...point)), 0.0018, M.glass, false, 32));

  const headOutline = [[0.717, 0.813], [0.864, 0.815], [0.885, 0.798], [0.834, 0.746], [0.756, 0.750]];
  const headInset = [[0.747, 0.799], [0.861, 0.801], [0.831, 0.758], [0.779, 0.764]];
  const drl = [[0.717, 0.856], [0.849, 0.859], [0.877, 0.845], [0.836, 0.845], [0.736, 0.843]];
  const headSurface = (x, y) => 0.213 - 0.63 * (x - 0.63) - 0.28 * (y - 0.83);
  const lampTrim = gloss({ color: 0x101419, roughness: 0.23 });
  const lampLens = gloss({ color: 0x687588, metalness: 0.49, roughness: 0.24 });

  // A closed wing section gives the blade a leading edge, underside and tip.
  const wing = body('winglets', [0.32, 0.08, 0]);
  const wingSections = [
    [[0.868, 0.755], [0.827, 0.781], [0.695, 0.811], [0.713, 0.774], 0.092],
    [[0.820, 0.742], [0.790, 0.774], [0.619, 0.808], [0.628, 0.772], 0.205],
    [[0.729, 0.734], [0.704, 0.765], [0.562, 0.792], [0.559, 0.757], 0.284],
    [[0.704, 0.751], [0.682, 0.778], [0.572, 0.812], [0.549, 0.778], 0.314],
  ];
  for (const side of [1, -1]) {
    const panel = body(side > 0 ? 'panelR' : 'panelL', [0.05, 0, side * 0.45]);
    panel.add(shell(mesh, FAIRING, VENTS, fairingSurface, side, paintedSides[side > 0 ? 0 : 1], 0.013, true));
    for (const [x, y] of [[-0.090, 0.580], [-0.124, 0.427], [-0.209, 0.244], [0.313, 0.172], [0.576, 0.773]]) {
      panel.add(fastener(x, y, side, fairingSurface(x, y)));
    }
    const outline = [
      [0.525, 1.022], [0.634, 1.007], [0.747, 0.969], [0.855, 0.913],
      [0.914, 0.850], [0.919, 0.825], [0.891, 0.815], [0.875, 0.776],
      [0.841, 0.724], [0.746, 0.720], [0.664, 0.764], [0.581, 0.836], [0.507, 0.939],
    ];
    nose.add(shell(mesh, [[0.542, 0.919], [0.659, 0.831], [0.749, 0.752], [0.683, 0.735], [0.592, 0.766], [0.562, 0.820]], [],
      (x, y) => 0.213 - 0.38 * (x - 0.56) - 0.12 * (y - 0.82), side, M.primary, 0.016));
    nose.add(shell(mesh, outline, [headOutline, drl], headSurface, side, M.primary, 0.011));
    nose.add(shell(mesh, headOutline, [], (x, y) => headSurface(x, y) - 0.014, side, lampTrim, 0.011));
    nose.add(shell(mesh, headInset, [], (x, y) => headSurface(x, y) - 0.009, side, lampLens, 0.004));
    nose.add(shell(mesh, [[0.794, 0.791], [0.840, 0.795], [0.827, 0.769], [0.801, 0.774]],
      [], (x, y) => headSurface(x, y) - 0.006, side, M.headlight, 0.002));
    nose.add(shell(mesh, drl, [], (x, y) => headSurface(x, y) - 0.006, side, lampTrim, 0.006));
    nose.add(shell(mesh, [[0.737, 0.851], [0.841, 0.852], [0.856, 0.849], [0.747, 0.847]],
      [], (x, y) => headSurface(x, y) - 0.003, side, M.headlight, 0.002));
    nose.add(tube([v(0.558, 0.997, side * 0.184), v(0.544, 1.045, side * 0.226), v(0.520, 1.079, side * 0.284)], 0.009, M.matte, false, 12));
    nose.add(box(0.065, 0.048, 0.132, 0.021, lampTrim, v(0.513, 1.080, side * 0.327), [side * 0.24, -side * 0.32, -0.10]));
    nose.add(box(0.005, 0.031, 0.096, 0.002, M.mirrorGlass, v(0.481, 1.079, side * 0.331), [side * 0.24, -side * 0.32, -0.10]));

    const points = wingSections.map(([leading, upper, trailing, lower, span]) =>
      [leading, upper, trailing, lower].map(([x, y]) => [x, y, span * side]));
    const cap = (row) => [row[0], row[3], row[2], row[1]];
    const strips = [
      points.map((row) => [...row, row[0]]),
      [[points[0][0], points[0][1]], [points[0][3], points[0][2]]],
      [[cap(points.at(-1))[0], cap(points.at(-1))[1]], [cap(points.at(-1))[3], cap(points.at(-1))[2]]],
    ];
    for (const rows of strips) {
      // Carbon skins are visible from above and below in the exploded view.
      const blade = sheet(mesh, side > 0 ? rows : rows.map((row) => [...row].reverse()), M.carbon);
      wing.add(blade);
    }
  }

  const tank = body('tank', [0, 0.45, 0]);
  const tankSkin = loft([
    { x: 0.438, top: 0.930, bot: 0.861, w: 0.165 },
    { x: 0.350, top: 0.996, bot: 0.848, w: 0.326, wb: 0.253 },
    { x: 0.212, top: 1.032, bot: 0.821, w: 0.410, wb: 0.308 },
    { x: 0.051, top: 1.016, bot: 0.792, w: 0.390, wb: 0.275 },
    { x: -0.080, top: 0.938, bot: 0.813, w: 0.297, wb: 0.235 },
    { x: -0.157, top: 0.862, bot: 0.821, w: 0.234, wb: 0.215 },
  ], M.secondary, { n: 3.15 });
  tank.add(tankSkin);
  const tankMarks = [1, -1].map((side) => {
    const material = new THREE.MeshStandardMaterial({
      transparent: true, alphaTest: 0.04, roughness: 0.48, polygonOffset: true, polygonOffsetFactor: -2,
      depthWrite: false, side: THREE.DoubleSide,
    });
    const ray = new THREE.Raycaster();
    const rows = Array.from({ length: 7 }, (_, row) => Array.from({ length: 17 }, (_, col) => {
      const x = 0.131 + side * (col / 16 - 0.5) * 0.165;
      const y = 0.941 + (row / 6 - 0.5) * 0.050;
      ray.set(v(x, y, side), v(0, 0, -side));
      const hit = ray.intersectObject(tankSkin, false)[0];
      return [x, y, hit.point.z + side * 0.0017];
    }));
    const mark = sheet(mesh, rows, material);
    mark.castShadow = false;
    tank.add(mark);
    return material;
  });
  tank.add(cylinder(v(0.190, 1.023), v(0.190, 1.038), 0.040, M.alu));
  tank.add(cylinder(v(0.190, 1.036), v(0.190, 1.040), 0.025, M.engineDark));
  for (const side of [1, -1]) {
    tank.add(shell(mesh, [[-0.122, 0.85], [-0.019, 0.883], [0.096, 0.874], [0.078, 0.846], [-0.05, 0.829]],
      [], (x) => 0.155 + 0.25 * x, side, M.matte, 0.008));
  }

  const seat = body('seat', [-0.10, 0.60, 0]);
  seat.add(loft([
    { x: -0.125, top: 0.856, bot: 0.820, w: 0.193 },
    { x: -0.231, top: 0.865, bot: 0.806, w: 0.272, wb: 0.239 },
    { x: -0.374, top: 0.884, bot: 0.823, w: 0.281, wb: 0.240 },
    { x: -0.480, top: 0.912, bot: 0.854, w: 0.244, wb: 0.202 },
    { x: -0.541, top: 0.927, bot: 0.881, w: 0.183 },
  ], M.seat, { n: 3.3 }));
  seat.add(loft([
    { x: -0.559, top: 0.939, bot: 0.900, w: 0.168 },
    { x: -0.652, top: 0.974, bot: 0.925, w: 0.195 },
    { x: -0.742, top: 0.990, bot: 0.953, w: 0.146 },
  ], M.seat, { n: 3.2 }));

  const tail = body('tail', [-0.35, 0.30, 0]);
  tail.add(loft([
    { x: -0.309, top: 0.831, bot: 0.694, w: 0.267, wb: 0.181 },
    { x: -0.500, top: 0.855, bot: 0.714, w: 0.236, wb: 0.145 },
    { x: -0.652, top: 0.895, bot: 0.775, w: 0.175, wb: 0.108 },
    { x: -0.812, top: 0.966, bot: 0.896, w: 0.087, wb: 0.052 },
    { x: -0.876, top: 0.98, bot: 0.941, w: 0.060, wb: 0.046 },
  ], M.matte, { n: 3.1 }));
  const tailOutline = [[-0.414, 0.860], [-0.546, 0.931], [-0.714, 0.994], [-0.882, 0.983], [-0.809, 0.916], [-0.672, 0.845], [-0.541, 0.808]];
  const tailVent = [[-0.555, 0.899], [-0.693, 0.956], [-0.765, 0.951], [-0.686, 0.907], [-0.570, 0.856]];
  const tailSurface = (x) => 0.111 + (x + 0.58) * 0.18;
  for (const side of [1, -1]) {
    tail.add(shell(mesh, tailOutline, [tailVent], tailSurface, side, M.primary, 0.012));
    tail.add(shell(mesh, [[-0.564, 0.833], [-0.674, 0.866], [-0.783, 0.921], [-0.746, 0.889], [-0.643, 0.841]],
      [], (x) => tailSurface(x) + 0.002, side, M.accent, 0.003));
  }
  tail.add(box(0.018, 0.025, 0.092, 0.006, M.tail, v(-0.881, 0.954), [0, 0, 0.25]));
  tail.add(tube([v(-0.751, 0.858), v(-0.901, 0.824), v(-0.958, 0.758)], 0.010, M.matte, false, 16));
  tail.add(box(0.025, 0.108, 0.142, 0.007, M.matte, v(-0.961, 0.725), [0, 0, -0.31]));

  const fender = body('fender', [0.12, 0.08, 0]);
  const fenderArc = [0.50, 0.56, 0.64, 0.72, 0.80, 0.86, 0.918].map((x) => {
    const clearance = front.R + 0.024;
    const y = front.R + Math.sqrt(clearance ** 2 - (x - front.x) ** 2);
    return { x, top: y + 0.010, bot: y - 0.003, w: x > 0.88 ? 0.108 : 0.152, arch: 0.013, n: 2.6 };
  });
  fender.add(loft(fenderArc, M.primary));
  for (const side of [1, -1]) {
    fender.add(shell(mesh, [[0.551, 0.566], [0.655, 0.607], [0.720, 0.588], [0.698, 0.553], [0.683, 0.436], [0.654, 0.427]],
      [], (x, y) => 0.086 + (0.59 - y) * 0.15, side, M.primary, 0.008));
    fender.add(fastener(0.663, 0.462, side, 0.106));
  }

  function paint(livery) {
    const previousTankMark = tankMarks[0].map;
    const tankMark = texture(512, 144, (g, width, height) => {
      g.font = 'italic 900 100px Arial, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = livery.label;
      g.fillText('ZXMOTO', width / 2, height / 2, width - 25);
    });
    previousTankMark?.dispose();
    for (const mark of tankMarks) {
      mark.map = tankMark;
      mark.needsUpdate = true;
    }
    paintedSides.forEach((material, i) => {
      material.map?.dispose();
      material.map = paintPanel(texture, livery, i === 0 ? 1 : -1);
      material.roughness = livery.metallic ? 0.28 : 0.34;
      material.metalness = livery.metallic ? 0.43 : 0.11;
      material.needsUpdate = true;
    });
  }

  return { paint };
}
