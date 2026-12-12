// The particle brain: a brain made of dots, drawn with three.js. The shape is built in code (no model file).
// While GO Brain thinks, the brain shows activity: waves of firing spread over the cortex and signals
// travel between areas.
import {
  WebGLRenderer, Scene, PerspectiveCamera, BufferGeometry, BufferAttribute, Points,
  ShaderMaterial, AdditiveBlending, NormalBlending, Color, Vector3, Vector4, Group,
} from 'three';

// ---------- small helpers ----------
function rng(seed) { // mulberry32, so the brain looks the same on every load
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash3(i, j, k) {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1440662683);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const fade = (t) => t * t * (3 - 2 * t);
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const u = fade(x - xi), v = fade(y - yi), w = fade(z - zi);
  const l = (a, b, t) => a + (b - a) * t;
  return l(
    l(l(hash3(xi, yi, zi), hash3(xi + 1, yi, zi), u), l(hash3(xi, yi + 1, zi), hash3(xi + 1, yi + 1, zi), u), v),
    l(l(hash3(xi, yi, zi + 1), hash3(xi + 1, yi, zi + 1), u), l(hash3(xi, yi + 1, zi + 1), hash3(xi + 1, yi + 1, zi + 1), u), v),
    w,
  );
}
// Gyri: ridged noise with a warped input, so the folds wind like real brain folds.
function gyri(x, y, z) {
  const wx = vnoise(x * 0.9 + 3.1, y * 0.9, z * 0.9) - 0.5;
  const wy = vnoise(x * 0.9, y * 0.9 + 7.7, z * 0.9) - 0.5;
  const wz = vnoise(x * 0.9, y * 0.9, z * 0.9 + 1.3) - 0.5;
  const qx = x + wx * 1.6, qy = y + wy * 1.6, qz = z + wz * 1.6;
  const n1 = 1 - Math.abs(vnoise(qx, qy, qz) * 2 - 1);
  const n2 = 1 - Math.abs(vnoise(qx * 2.1 + 5, qy * 2.1, qz * 2.1) * 2 - 1);
  return Math.min(1, (n1 * n1 * 0.75 + n2 * n2 * 0.35) / 0.95);
}
function gaussDir(r) {
  let x, y, z, d;
  do { x = r() * 2 - 1; y = r() * 2 - 1; z = r() * 2 - 1; d = x * x + y * y + z * z; } while (d > 1 || d < 1e-4);
  d = Math.sqrt(d);
  return [x / d, y / d, z / d];
}

// ---------- the shape, as a smooth distance field ----------
// Front is +z, top is +y. About 1.85 long, 1.4 wide and 1.3 tall, like a real brain seen from the side.
// Each part is a tilted ellipsoid; parts melt into each other (smooth union), so there are no seams.
function ell(c, r, tilt = 0) { return { c, r, ct: Math.cos(tilt), st: Math.sin(tilt) }; }
function sdEll(e, x, y, z) {
  const dx = x - e.c[0], dy = y - e.c[1], dz = z - e.c[2];
  const ly = dy * e.ct + dz * e.st, lz = -dy * e.st + dz * e.ct;
  const k = Math.hypot(dx / e.r[0], ly / e.r[1], lz / e.r[2]);
  return (k - 1) * Math.min(e.r[0], e.r[1], e.r[2]);
}
function smin(a, b, k) { const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (b - a)) / k)); return b + (a - b) * h - k * h * (1 - h); }

const HEMI = [
  ell([0.33, 0.12, 0.43], [0.35, 0.43, 0.5]),          // frontal
  ell([0.34, 0.26, -0.12], [0.37, 0.42, 0.52]),        // parietal
  ell([0.29, 0.05, -0.55], [0.31, 0.35, 0.37], -0.1),  // occipital
  ell([0.42, -0.23, 0.05], [0.25, 0.22, 0.5], 0.22),   // temporal
];
const mirror = (e) => ({ ...e, c: [-e.c[0], e.c[1], e.c[2]] });
const HEMI_L = HEMI.map(mirror);
function sdHemi(list, x, y, z) {
  let d = sdEll(list[0], x, y, z);
  for (let i = 1; i < 3; i++) d = smin(d, sdEll(list[i], x, y, z), 0.16);
  return smin(d, sdEll(list[3], x, y, z), 0.05); // the temporal lobe stays more separate
}
const sdCerebrum = (x, y, z) => Math.min(sdHemi(HEMI, x, y, z), sdHemi(HEMI_L, x, y, z));
const CB = [ell([0.2, -0.4, -0.56], [0.28, 0.2, 0.26], -0.15), ell([-0.2, -0.4, -0.56], [0.28, 0.2, 0.26], -0.15)];
const sdCereb = (x, y, z) => smin(sdEll(CB[0], x, y, z), sdEll(CB[1], x, y, z), 0.06);
const PONS = ell([0, -0.42, -0.1], [0.14, 0.13, 0.13]);

// Walk out from a centre along d until the field turns positive: that is the surface.
function surface(sd, c, d, maxT = 1.6) {
  let lo = 0, hi = maxT;
  if (sd(c[0] + d[0] * hi, c[1] + d[1] * hi, c[2] + d[2] * hi) < 0) return null;
  for (let k = 0; k < 18; k++) {
    const m = (lo + hi) / 2;
    if (sd(c[0] + d[0] * m, c[1] + d[1] * m, c[2] + d[2] * m) < 0) lo = m; else hi = m;
  }
  const t = (lo + hi) / 2;
  return [c[0] + d[0] * t, c[1] + d[1] * t, c[2] + d[2] * t];
}
function gradient(sd, p) {
  const e = 0.004;
  const n = [
    sd(p[0] + e, p[1], p[2]) - sd(p[0] - e, p[1], p[2]),
    sd(p[0], p[1] + e, p[2]) - sd(p[0], p[1] - e, p[2]),
    sd(p[0], p[1], p[2] + e) - sd(p[0], p[1], p[2] - e),
  ];
  const l = Math.hypot(n[0], n[1], n[2]) || 1;
  return [n[0] / l, n[1] / l, n[2] / l];
}
// The lateral (Sylvian) fissure: a deep groove from the front of the temporal lobe up and back.
function sylvian(p) {
  if (Math.abs(p[0]) < 0.28) return 0;
  const az = 0.38, ay = -0.1, bz = -0.28, by = 0.08; // line in the side view (z, y)
  const vz = bz - az, vy = by - ay;
  const t = Math.max(0, Math.min(1, ((p[2] - az) * vz + (p[1] - ay) * vy) / (vz * vz + vy * vy)));
  const d = Math.hypot(p[2] - (az + vz * t), p[1] - (ay + vy * t));
  return Math.exp(-((d / 0.035) ** 2)) * (1 - 0.6 * t);
}

export function buildBrain(count) {
  const r = rng(1998); // GO was founded in 1998
  const pos = new Float32Array(count * 3);
  const nrm = new Float32Array(count * 3);
  const dir = new Float32Array(count * 3);
  const rnd = new Float32Array(count * 4);
  const bright = new Float32Array(count);
  const part = new Float32Array(count); // 0 cortex, 1 cerebellum, 2 stem, 3 loose specks
  const cortex = []; // indices of cortex points, used for the activity signals
  let i = 0;

  const put = (p, n, b, kind) => {
    pos.set(p, i * 3);
    nrm.set(n, i * 3);
    const d = gaussDir(r);
    dir[i * 3] = d[0]; dir[i * 3 + 1] = d[1] * 0.7; dir[i * 3 + 2] = d[2];
    rnd[i * 4] = r(); rnd[i * 4 + 1] = r(); rnd[i * 4 + 2] = r(); rnd[i * 4 + 3] = r();
    bright[i] = b;
    part[i] = kind;
    if (kind === 0) cortex.push(i);
    i++;
  };

  const nCortex = Math.floor(count * 0.8);
  const nCereb = Math.floor(count * 0.11);
  const nStem = Math.floor(count * 0.04);

  // Cortex: the skin of each half, with winding folds and the deep side groove.
  while (i < nCortex) {
    const side = r() < 0.5 ? 1 : -1;
    const list = side > 0 ? HEMI : HEMI_L;
    const d = gaussDir(r);
    const p = surface((x, y, z) => sdHemi(list, x, y, z), [0.3 * side, 0.04, -0.02], d);
    if (!p) continue;
    if (p[0] * side < 0.03) continue; // the gap between the two halves
    if (sdCereb(p[0], p[1], p[2]) < 0.01) continue; // under the cerebellum
    if (p[0] * side < 0.12 && p[1] < -0.15) continue; // hide the inner underside
    const n = gradient((x, y, z) => sdHemi(list, x, y, z), p);
    const g = gyri(p[0] * 6.2 + side * 9.1, p[1] * 6.2, p[2] * 6.2);
    const groove = sylvian(p);
    const ridge = Math.pow(g, 1.6) * (1 - groove);
    if (r() > 0.2 + 0.8 * ridge) continue; // dots gather on the crowns of the folds
    const k = 0.04 * (ridge - 0.45) - groove * 0.06; // crowns out, grooves in
    const inner = r() < 0.05 ? 0.08 + r() * 0.12 : 0; // a few dots under the skin give depth
    put([p[0] + n[0] * (k - inner), p[1] + n[1] * (k - inner), p[2] + n[2] * (k - inner)], n,
      inner ? 0.12 : 0.2 + 0.8 * ridge, 0);
  }

  // Cerebellum: two rounded halves under the back, with fine parallel leaves.
  while (i < nCortex + nCereb) {
    const d = gaussDir(r);
    const p = surface(sdCereb, [0, -0.4, -0.56], d, 0.8);
    if (!p) continue;
    if (sdCerebrum(p[0], p[1], p[2]) < 0.005) continue;
    const n = gradient(sdCereb, p);
    const leaf = 0.5 + 0.5 * Math.sin((p[1] + p[2] * 0.35) * 105 + vnoise(p[0] * 6, p[1] * 6, p[2] * 6) * 2.4);
    if (r() > 0.25 + 0.75 * leaf * leaf) continue;
    put(p, n, 0.18 + 0.7 * leaf, 1);
  }

  // Brain stem: the pons, then a short tube going down.
  while (i < nCortex + nCereb + nStem) {
    if (r() < 0.4) {
      const d = gaussDir(r);
      const p = [PONS.c[0] + d[0] * PONS.r[0], PONS.c[1] + d[1] * PONS.r[1], PONS.c[2] + d[2] * PONS.r[2]];
      if (sdCerebrum(p[0], p[1], p[2]) < 0 || sdCereb(p[0], p[1], p[2]) < 0) continue;
      put(p, d, 0.3 + 0.3 * r(), 2);
    } else {
      const t = r(), a = r() * Math.PI * 2;
      const rad = 0.085 * (1 - 0.3 * t);
      const n = [Math.cos(a), 0, Math.sin(a)];
      const p = [n[0] * rad, -0.5 - t * 0.38, -0.12 - t * 0.12 + n[2] * rad];
      if (sdCereb(p[0], p[1], p[2]) < 0) continue;
      put(p, n, 0.25 + 0.3 * r(), 2);
    }
  }

  // Loose specks drifting around the brain.
  while (i < count) {
    const d = gaussDir(r);
    const s = 1.15 + r() * 1.3;
    put([d[0] * s * 1.3, d[1] * s * 0.9, d[2] * s], d, 0.15 + 0.3 * r(), 3);
  }

  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('aNormal', new BufferAttribute(nrm, 3));
  g.setAttribute('aDir', new BufferAttribute(dir, 3));
  g.setAttribute('aRand', new BufferAttribute(rnd, 4));
  g.setAttribute('aBright', new BufferAttribute(bright, 1));
  g.setAttribute('aPart', new BufferAttribute(part, 1));
  return { geometry: g, pos, nrm, cortex };
}

// Signals: small bright pulses that travel in arcs between nearby areas of the cortex.
function buildSignals(brain, pulses) {
  const r = rng(77);
  const TRAIL = 5;
  const n = pulses * TRAIL;
  const a = new Float32Array(n * 3), b = new Float32Array(n * 3), m = new Float32Array(n * 3);
  const seed = new Float32Array(n * 4);
  const P = brain.pos, N = brain.nrm, C = brain.cortex;
  for (let k = 0; k < pulses; k++) {
    const i = C[Math.floor(r() * C.length)];
    let j = i, tries = 0;
    do { // a partner 0.25 to 0.7 away
      j = C[Math.floor(r() * C.length)];
      const d = Math.hypot(P[i * 3] - P[j * 3], P[i * 3 + 1] - P[j * 3 + 1], P[i * 3 + 2] - P[j * 3 + 2]);
      if (d > 0.25 && d < 0.7) break;
    } while (++tries < 40);
    const lift = 0.1 + r() * 0.12;
    const mid = [0, 1, 2].map((q) => (P[i * 3 + q] + P[j * 3 + q]) / 2 + ((N[i * 3 + q] + N[j * 3 + q]) / 2) * lift);
    const off = r(), speed = 0.45 + r() * 0.6, wave = r();
    for (let t = 0; t < TRAIL; t++) {
      const o = (k * TRAIL + t) * 3;
      for (let q = 0; q < 3; q++) { a[o + q] = P[i * 3 + q]; b[o + q] = P[j * 3 + q]; m[o + q] = mid[q]; }
      seed.set([off, speed, t / TRAIL, wave], (k * TRAIL + t) * 4);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(a, 3)); // start point (position is required by three.js)
  g.setAttribute('aEnd', new BufferAttribute(b, 3));
  g.setAttribute('aMid', new BufferAttribute(m, 3));
  g.setAttribute('aSeed', new BufferAttribute(seed, 4));
  return g;
}

// ---------- shaders ----------
const FIRES = 6;
const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uScatter;
  uniform float uThink;
  uniform float uSize;
  uniform float uPixelRatio;
  uniform vec3 uMouse;
  uniform float uMouseStrength;
  uniform vec4 uFire[${FIRES}];   // xyz = where an area starts firing (brain space), w = start time
  attribute vec3 aNormal;
  attribute vec3 aDir;
  attribute vec4 aRand;
  attribute float aBright;
  attribute float aPart;
  varying float vBright;
  varying float vFire;
  varying float vSpark;
  varying float vAlpha;
  varying float vLight;
  varying float vFacing;

  void main() {
    vec3 p = position;
    p *= 1.0 + 0.008 * sin(uTime * 1.1 + aRand.x * 6.2831); // slow breathing

    // firing: rings of activity spread out from each spot across the cortex
    float fire = 0.0;
    for (int f = 0; f < ${FIRES}; f++) {
      float age = uTime - uFire[f].w;
      if (age > 0.0 && age < 1.8) {
        float d = distance(position, uFire[f].xyz);
        float front = d - age * 0.55;
        fire += exp(-front * front / 0.0035) * (1.0 - age / 1.8) + exp(-d * d / 0.006) * max(0.0, 1.0 - age * 2.0);
      }
    }
    fire *= step(aPart, 1.5); // cortex and cerebellum only
    p += aNormal * fire * 0.025;

    // scatter on load
    vec3 far = aDir * (1.6 + aRand.y * 3.2);
    far += vec3(sin(uTime * 0.31 + aRand.z * 6.2831), cos(uTime * 0.27 + aRand.w * 6.2831), 0.0) * 0.25;
    float s = clamp(uScatter * 1.5 - aRand.x * 0.5, 0.0, 1.0);
    s = s * s * (3.0 - 2.0 * s);
    p = mix(p, far, s);

    vec4 world = modelMatrix * vec4(p, 1.0);
    vec2 d = world.xy - uMouse.xy;
    float push = uMouseStrength * exp(-dot(d, d) / 0.045);
    world.xy += normalize(d + 1e-4) * push * 0.22;
    world.z += push * 0.12;

    vec4 mv = viewMatrix * world;
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (0.55 + aRand.w * 0.9) * (1.0 + push * 1.2 + fire * 0.9) * uPixelRatio / -mv.z;

    vec3 n = normalize(mat3(modelMatrix) * aNormal);
    vLight = aPart > 2.5 ? 0.6 : 0.25 + 0.75 * max(dot(n, normalize(vec3(-0.35, 0.7, 0.62))), 0.0);
    // dots on the far side fade, so the brain reads as solid and not as see-through rings
    float facing = normalize(normalMatrix * aNormal).z;
    vFacing = aPart > 2.5 ? 1.0 : 0.12 + 0.88 * smoothstep(-0.25, 0.3, facing);
    vBright = aBright;
    vFire = clamp(fire, 0.0, 1.0);
    // while thinking, single neurons flicker
    float flick = step(0.93, fract(aRand.z * 91.7 + floor(uTime * 9.0 + aRand.w * 13.0) * 0.618));
    vSpark = clamp(step(0.975, aRand.z) * 0.6 + uThink * flick * step(aPart, 1.5) * 0.8, 0.0, 1.0);
    vAlpha = 1.0 - s * 0.55;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uLight;
  uniform vec3 uDeep;
  uniform vec3 uAccent;
  uniform vec3 uHot;
  uniform float uThink;
  uniform float uInk; // 1 in dark mode; lower in light mode, where dots are painted dark over each other
  varying float vBright;
  varying float vFire;
  varying float vSpark;
  varying float vAlpha;
  varying float vLight;
  varying float vFacing;

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float r = length(c);
    if (r > 0.5) discard;
    float a = smoothstep(0.5, 0.08, r);
    vec3 col = mix(uDeep, uLight, vBright * (0.55 + 0.45 * vLight));
    col = mix(col, uAccent, vSpark);
    col = mix(col, mix(uAccent, uHot, vFire * vFire), vFire);
    float glow = 1.0 + uThink * 0.15;
    gl_FragColor = vec4(col * glow, (a * vAlpha * (0.3 + 0.7 * vBright) * (0.45 + 0.55 * vLight) + vFire * 0.5) * vFacing * uInk);
  }
`;

const signalVertex = /* glsl */ `
  uniform float uTime;
  uniform float uThink;
  uniform float uSize;
  uniform float uPixelRatio;
  attribute vec3 aEnd;
  attribute vec3 aMid;
  attribute vec4 aSeed; // x offset, y speed, z trail step (0 = head), w which half of the signals
  varying float vA;

  void main() {
    float ph = fract(uTime * aSeed.y * 0.6 + aSeed.x) - aSeed.z * 0.035;
    float on = step(0.0, ph) * step(ph, 1.0);
    ph = clamp(ph, 0.0, 1.0);
    vec3 p = mix(mix(position, aMid, ph), mix(aMid, aEnd, ph), ph); // a curved path over the surface
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float head = 1.0 - aSeed.z;
    // at rest only a few signals run; while thinking all of them do
    float shown = mix(step(0.88, aSeed.w) * 0.5, 1.0, uThink);
    gl_PointSize = uSize * (0.6 + head * 1.4) * uPixelRatio / -mv.z;
    vA = on * shown * sin(ph * 3.14159) * (0.25 + 0.75 * head);
  }
`;
const signalFragment = /* glsl */ `
  uniform vec3 uAccent;
  uniform vec3 uHot;
  varying float vA;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float r = length(c);
    if (r > 0.5 || vA < 0.01) discard;
    float a = smoothstep(0.5, 0.0, r);
    gl_FragColor = vec4(mix(uAccent, uHot, a), a * vA);
  }
`;

// ---------- the scene ----------
export function createBrainScene(canvas, opts = {}) {
  const reduced = !!opts.reducedMotion;
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'high-performance' });
  } catch (e) {
    return null; // no WebGL: the page shows the GO mark instead
  }
  const pr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(pr);
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const camera = new PerspectiveCamera(32, 1, 0.1, 50);
  camera.position.set(0, 0.05, 4.4);

  const small = window.matchMedia('(max-width: 767px)').matches;
  const brainData = buildBrain(small ? 46000 : 120000);
  const fires = Array.from({ length: FIRES }, () => new Vector4(0, 0, 0, -99));
  // Dark mode: glowing warm-white dots added on top of each other. Light mode: dark navy dots painted
  // over a cream page, GO blue in the grooves, deeper orange for activity.
  const PALETTE = {
    dark: { uLight: '#f7efd9', uDeep: '#3A5D83', uAccent: '#ED8F2B', uHot: '#fff4cf', ink: 1 },
    light: { uLight: '#0f2440', uDeep: '#4f739c', uAccent: '#e8801a', uHot: '#f2a03f', ink: 1 },
  };
  const colors = {
    uLight: { value: new Color(PALETTE.dark.uLight) }, // warm, slightly yellow white
    uDeep: { value: new Color(PALETTE.dark.uDeep) }, // GO blue in the grooves
    uAccent: { value: new Color(PALETTE.dark.uAccent) }, // GO orange for activity
    uHot: { value: new Color(PALETTE.dark.uHot) },
  };
  const uniforms = {
    uTime: { value: 0 },
    uScatter: { value: reduced ? 0 : 1 },
    uThink: { value: 0 },
    uSize: { value: small ? 12 : 10 },
    uPixelRatio: { value: pr },
    uMouse: { value: new Vector3(99, 99, 0) },
    uMouseStrength: { value: 0 },
    uFire: { value: fires },
    uInk: { value: 1 },
    ...colors,
  };
  const material = new ShaderMaterial({
    uniforms, vertexShader, fragmentShader,
    transparent: true, depthWrite: false, blending: AdditiveBlending,
  });
  const signalMaterial = new ShaderMaterial({
    uniforms: { uTime: uniforms.uTime, uThink: uniforms.uThink, uSize: { value: small ? 22 : 18 }, uPixelRatio: uniforms.uPixelRatio, ...colors },
    vertexShader: signalVertex, fragmentShader: signalFragment,
    transparent: true, depthWrite: false, blending: AdditiveBlending,
  });
  const signals = buildSignals(brainData, small ? 90 : 170);
  const group = new Group();
  group.add(new Points(brainData.geometry, material));
  const signalPoints = new Points(signals, signalMaterial);
  signalPoints.visible = !reduced;
  group.add(signalPoints);
  scene.add(group);
  if (reduced) group.rotation.set(0.12, -1.15, 0); // no spin-in when motion is reduced

  const state = { progress: 0, thinking: false, pointer: { x: 0, y: 0, inside: false } };
  let scatterTarget = 0, thinkLevel = 0, mouseStrength = 0;
  let width = 1, height = 1;
  let layout = { heroX: 0, heroY: 0.04, heroScale: 1.12, chatX: -0.95, chatY: 0, chatScale: 1 };
  let nextFire = 0, fireSlot = 0;
  const fr = rng(4242);

  function resize() {
    width = canvas.clientWidth; height = canvas.clientHeight;
    if (!width || !height) return; // hidden: keep the last size
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const narrow = width < 768;
    const halfW = Math.tan((camera.fov * Math.PI) / 360) * camera.position.z * camera.aspect;
    layout = narrow
      ? { heroX: 0, heroY: 0.22, heroScale: Math.min(1, (halfW * 0.9) / 0.95), chatX: 0, chatY: 0.05, chatScale: Math.min(1.3, (halfW * 1.25) / 0.95) }
      : { heroX: 0, heroY: 0.04, heroScale: 1.12, chatX: 0, chatY: 0.02, chatScale: 1.6 }; // in the chat, the brain sits behind the panel, wider than it
  }
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);

  const v = new Vector3();
  function pointerToWorld() {
    v.set((state.pointer.x / width) * 2 - 1, -(state.pointer.y / height) * 2 + 1, 0.5).unproject(camera);
    v.sub(camera.position).normalize();
    uniforms.uMouse.value.copy(camera.position).addScaledVector(v, -camera.position.z / v.z);
  }

  function fireAt(t) { // start a wave of firing at a random spot of the cortex
    const C = brainData.cortex, P = brainData.pos;
    const i = C[Math.floor(fr() * C.length)];
    fires[fireSlot].set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], t);
    fireSlot = (fireSlot + 1) % FIRES;
  }

  let last = performance.now(), running = true, active = true, raf = 0;
  const start = performance.now();
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!running || !active || !canvas.clientWidth) { last = now; return; }
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = (now - start) / 1000;
    uniforms.uTime.value = reduced ? 0 : t;

    const sc = uniforms.uScatter.value;
    uniforms.uScatter.value = sc + (scatterTarget - sc) * (1 - Math.exp(-dt * (sc > 0.5 ? 0.9 : 3.2)));

    thinkLevel += ((state.thinking && !reduced ? 1 : 0) - thinkLevel) * (1 - Math.exp(-dt * 4));
    uniforms.uThink.value = thinkLevel;
    // firing: often while thinking, now and then at rest so the brain looks alive
    if (!reduced && t > nextFire) {
      fireAt(t);
      nextFire = t + (state.thinking ? 0.18 + fr() * 0.22 : 2.2 + fr() * 2.5);
    }

    const inside = state.pointer.inside && !reduced;
    if (inside) pointerToWorld();
    mouseStrength += ((inside ? 1 : 0) - mouseStrength) * (1 - Math.exp(-dt * 5));
    uniforms.uMouseStrength.value = mouseStrength;

    if (opts.getProgress) state.progress = Math.min(1, Math.max(0, opts.getProgress()));
    const p = state.progress;
    const e = p * p * (3 - 2 * p);
    group.position.x = layout.heroX + (layout.chatX - layout.heroX) * e;
    group.position.y = layout.heroY + (layout.chatY - layout.heroY) * e;
    group.scale.setScalar(layout.heroScale + (layout.chatScale - layout.heroScale) * e);

    if (!reduced) {
      const px = inside ? state.pointer.x / width - 0.5 : 0;
      const py = inside ? state.pointer.y / height - 0.5 : 0;
      const baseY = -1.15 + Math.sin(t * 0.16) * 0.38 + e * 0.3;
      group.rotation.y += (baseY + px * 0.35 - group.rotation.y) * (1 - Math.exp(-dt * 2));
      group.rotation.x += (0.12 + py * 0.18 - group.rotation.x) * (1 - Math.exp(-dt * 2));
    }
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(frame);

  document.addEventListener('visibilitychange', () => {
    running = document.visibilityState === 'visible';
    last = performance.now();
  });

  return {
    state,
    setProgress(p) { state.progress = Math.min(1, Math.max(0, p)); },
    setThinking(on) { state.thinking = on; if (on) nextFire = 0; },
    setActive(on) { active = on; },
    setTheme(light) {
      const p = light ? PALETTE.light : PALETTE.dark;
      for (const k of ['uLight', 'uDeep', 'uAccent', 'uHot']) colors[k].value.set(p[k]);
      uniforms.uInk.value = p.ink;
      for (const m of [material, signalMaterial]) { m.blending = light ? NormalBlending : AdditiveBlending; m.needsUpdate = true; }
    },
    setPointer(x, y, inside) { state.pointer.x = x; state.pointer.y = y; state.pointer.inside = inside; },
    dispose() { cancelAnimationFrame(raf); ro.disconnect(); brainData.geometry.dispose(); signals.dispose(); material.dispose(); signalMaterial.dispose(); renderer.dispose(); },
  };
}
