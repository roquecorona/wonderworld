// The shared 3D engine: one renderer for the whole app, planet and star builders, and a light post-processing glow.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
export { THREE };

// the game is drawn above Cosmo's bar at the bottom of the screen, never under it
export const gameH = () => innerHeight - ((document.getElementById("bar") || {}).offsetHeight || 0);
export const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(1.6, devicePixelRatio || 1));
renderer.setSize(innerWidth, gameH());
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
document.getElementById("stage").appendChild(renderer.domElement);

const renderPass = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
const composer = new EffectComposer(renderer);
composer.addPass(renderPass);
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, gameH()), 0.55, 0.6, 0.9);
composer.addPass(bloom);
composer.addPass(new OutputPass());

let current = null;           // the screen being shown: { scene, camera, update(dt, t), resize() }
export function show(screen) {
  current = screen && screen.scene ? screen : null;          // a 2D screen (the Art Studio) pauses the 3D drawing
  renderer.domElement.style.visibility = current ? "visible" : "hidden";
  if (!current) return;
  renderPass.scene = screen.scene; renderPass.camera = screen.camera; fitCamera();
}
function fitCamera() { if (!current) return; current.camera.aspect = innerWidth / gameH(); current.camera.updateProjectionMatrix(); current.resize && current.resize(); }
const resizeAll = () => { renderer.setSize(innerWidth, gameH()); composer.setSize(innerWidth, gameH()); fitCamera(); };
addEventListener("resize", resizeAll); setTimeout(resizeAll, 0);

// Slow tablets: if frames take too long for a few seconds, drop the glow and the pixel density.
let slow = 0, quality = 2;
const FASTCAP = location.hash.includes("fast") ? 0.3 : 0.05;   // "fast" is only for testing on a slow machine
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(FASTCAP, clock.getDelta()), t = clock.elapsedTime;
  if (!current) return;
  if (dt > 0.034) slow++; else slow = Math.max(0, slow - 0.5);
  if (slow > 90 && quality > 0) { quality--; slow = 0; if (quality === 1) bloom.enabled = false; else renderer.setPixelRatio(1); }
  try { current.update && current.update(dt, t); } catch (e) { console.error(e); }
  composer.render();
  if (current.afterRender) current.afterRender(renderer);
});

// ------------------------------------------------------------------ textures painted from 3D noise, so no seams
function hash(x, y, z) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }
function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf), l = (a, b, t) => a + (b - a) * t;
  return l(l(l(hash(xi, yi, zi), hash(xi + 1, yi, zi), u), l(hash(xi, yi + 1, zi), hash(xi + 1, yi + 1, zi), u), v),
    l(l(hash(xi, yi, zi + 1), hash(xi + 1, yi, zi + 1), u), l(hash(xi, yi + 1, zi + 1), hash(xi + 1, yi + 1, zi + 1), u), v), w);
}
export function fbm(x, y, z, oct = 5) { let a = 0, f = 1, amp = 0.5; for (let i = 0; i < oct; i++) { a += amp * noise3(x * f, y * f, z * f); f *= 2.03; amp *= 0.5; } return a; }
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const c01 = t => Math.max(0, Math.min(1, t));
const cache = new Map();
export function sphereTex(key, w, fn, alpha) {
  if (cache.has(key)) return cache.get(key);
  const h = w / 2, c = document.createElement("canvas"); c.width = w; c.height = h;
  const ctx = c.getContext("2d"), img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    const lat = (0.5 - y / h) * Math.PI, cl = Math.cos(lat), sl = Math.sin(lat);
    for (let x = 0; x < w; x++) {
      const lon = (x / w) * Math.PI * 2, col = fn(cl * Math.cos(lon), sl, cl * Math.sin(lon), lat), i = (y * w + x) * 4;
      img.data[i] = col[0]; img.data[i + 1] = col[1]; img.data[i + 2] = col[2]; img.data[i + 3] = alpha ? col[3] : 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  cache.set(key, t); return t;
}
export const TEX = {
  earth: (x, y, z, lat) => {
    const n = fbm(x * 1.8 + 3, y * 1.8, z * 1.8, 6);
    if (Math.abs(lat) > 1.2 + fbm(x * 4, y * 4, z * 4, 3) * 0.3) return [235, 242, 250];
    if (n < 0.5) return mix([8, 34, 96], [30, 110, 170], c01((n - 0.3) / 0.2));
    const d = fbm(x * 6, y * 6, z * 6, 4);
    const land = Math.abs(lat) < 0.45 && d > 0.55 ? mix([196, 168, 104], [170, 130, 80], d) : mix([58, 128, 52], [34, 90, 40], d);
    return n > 0.62 ? mix(land, [120, 110, 100], (n - 0.62) * 4) : land;
  },
  clouds: (x, y, z) => [255, 255, 255, c01((fbm(x * 3 + 9, y * 5, z * 3, 6) - 0.5) * 4) * 255],
  mars: (x, y, z, lat) => {
    if (Math.abs(lat) > 1.3) return [240, 230, 225];
    const n = fbm(x * 2.5, y * 2.5, z * 2.5, 6), d = fbm(x * 8 + 4, y * 8, z * 8, 3);
    return mix(mix([196, 92, 52], [150, 60, 34], c01((n - 0.4) * 3)), [90, 40, 26], d > 0.62 ? 0.5 : 0);
  },
  jupiter: (x, y, z, lat) => {
    const warp = fbm(x * 3, y * 3, z * 3, 5) * 2.2, b = Math.sin(lat * 14 + warp);
    let c = mix([214, 190, 160], [168, 110, 72], (b + 1) / 2);
    c = mix(c, [245, 235, 220], c01(Math.sin(lat * 31 + warp * 1.5)) * 0.35);
    const sx = x - Math.cos(-0.35) * 0.95, sy = y + 0.32, sz = z - Math.sin(-0.35) * 0.95, sd = Math.sqrt(sx * sx * 0.25 + sy * sy * 2.5 + sz * sz * 0.25);
    return sd < 0.16 ? mix([196, 80, 52], c, sd / 0.16) : c;
  },
  saturn: (x, y, z, lat) => { const w = fbm(x * 2, y * 2, z * 2, 4); return mix([226, 206, 160], [190, 160, 110], (Math.sin(lat * 18 + w * 1.5) + 1) / 2 * 0.7); },
  venus: (x, y, z) => mix([230, 190, 120], [200, 150, 80], fbm(x * 2 + fbm(x * 3, y * 3, z * 3) * 2, y * 2, z * 2, 6)),
  rock: (x, y, z) => { const n = fbm(x * 3, y * 3, z * 3, 6), c = fbm(x * 9 + 2, y * 9, z * 9, 3); return mix(mix([110, 108, 104], [175, 172, 166], n), [70, 68, 66], c > 0.66 ? 0.6 : 0); },
  sun: (x, y, z) => mix([255, 150, 30], [255, 240, 150], fbm(x * 5, y * 5, z * 5, 6)),
  uranus: (x, y, z, lat) => mix([150, 222, 228], [120, 196, 210], (Math.sin(lat * 10 + fbm(x * 2, y * 2, z * 2, 3)) + 1) / 2 * 0.5),
  neptune: (x, y, z, lat) => {
    const w = fbm(x * 3, y * 3, z * 3, 4); let c = mix([46, 84, 210], [70, 120, 240], (Math.sin(lat * 12 + w * 2) + 1) / 2);
    const sx = x - 0.85, sy = y + 0.3, sz = z - 0.3; if (sx * sx + sy * sy * 3 + sz * sz < 0.03) c = [24, 40, 120];
    if (Math.abs(lat + 0.15) < 0.04 && w > 0.5) c = [230, 240, 255];
    return c;
  },
  pluto: (x, y, z, lat) => {
    const n = fbm(x * 3, y * 3, z * 3, 5); let c = mix([196, 160, 120], [150, 110, 80], n);
    // the heart, Tombaugh Regio, facing +x
    const hx = (z) * 1.6, hy = (y + 0.05) * 1.6; const heart = Math.pow(hx * hx + hy * hy - 0.25, 3) - hx * hx * hy * hy * hy < 0;
    if (x > 0.3 && heart) c = mix([248, 240, 230], [230, 220, 210], n);
    return c;
  },
};

export function atmosphere(r, color, power = 4, strength = 0.9) {
  return new THREE.Mesh(new THREE.SphereGeometry(r, 48, 48), new THREE.ShaderMaterial({
    uniforms: { c: { value: new THREE.Color(color) }, p: { value: power }, s: { value: strength } },
    vertexShader: "varying vec3 n; varying vec3 v; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); n = normalize(normalMatrix*normal); v = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }",
    fragmentShader: "uniform vec3 c; uniform float p; uniform float s; varying vec3 n; varying vec3 v; void main(){ float f = pow(1.0 - max(dot(n, v), 0.0), p) * s; gl_FragColor = vec4(c * f, f); }",
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
  }));
}
export function planet(r, tex, opts = {}) {
  const g = new THREE.Group(), w = opts.w || 512;
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 64, 64), new THREE.MeshStandardMaterial({ map: sphereTex(tex + w, w, TEX[tex]), roughness: 0.85 }));
  g.add(mesh); g.userData.body = mesh;
  if (opts.clouds) { const cl = new THREE.Mesh(new THREE.SphereGeometry(r * 1.012, 64, 64), new THREE.MeshStandardMaterial({ map: sphereTex("clouds", 512, TEX.clouds, true), transparent: true, depthWrite: false })); g.add(cl); g.userData.clouds = cl; }
  if (opts.atmo) g.add(atmosphere(r * 1.03, opts.atmo));
  if (opts.tilt) g.rotation.z = opts.tilt;
  return g;
}
export function sun(r) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 64, 64), new THREE.MeshBasicMaterial({ map: sphereTex("sun", 512, TEX.sun), color: new THREE.Color(1.25, 1.1, 0.95) }));
  m.add(atmosphere(r * 1.12, 0xffa030, 1.8, 2.0));
  return m;
}
export function saturnRing(r1, r2) {
  const c = document.createElement("canvas"); c.width = 512; c.height = 8; const ctx = c.getContext("2d");
  for (let i = 0; i < 512; i++) { const t = i / 512, a = (0.35 + 0.6 * fbm(t * 40, 1, 1, 3)) * (t > 0.62 && t < 0.66 ? 0.1 : 1) * (t < 0.05 || t > 0.97 ? 0.2 : 1); ctx.fillStyle = `rgba(${220 - t * 40},${200 - t * 50},${160 - t * 50},${a})`; ctx.fillRect(i, 0, 1, 8); }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.RingGeometry(r1, r2, 128, 1), pos = geo.attributes.position, uv = geo.attributes.uv, v3 = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) { v3.fromBufferAttribute(pos, i); uv.setXY(i, (v3.length() - r1) / (r2 - r1), 0.5); }
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, roughness: 1 }));
  m.rotation.x = -Math.PI / 2; return m;
}
export function starfield(scene, opts = {}) {
  const n = opts.count || 4000, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(600 + Math.random() * 300); pos.set([v.x, v.y, v.z], i * 3);
    const t = Math.random(), c = t < 0.15 ? [1, 0.8, 0.6] : t < 0.3 ? [0.7, 0.8, 1] : [1, 1, 1], b = 0.5 + Math.random() * 0.8;
    col.set([c[0] * b, c[1] * b, c[2] * b], i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 1.6, vertexColors: true, transparent: true, depthWrite: false })));
  const neb = sphereTex("nebula", 512, (x, y, z) => {
    const n = fbm(x * 2 + 5, y * 2, z * 2, 5), band = Math.exp(-Math.pow((y - 0.15 * Math.sin(x * 3)) * 3.2, 2));
    return mix([0, 0, 0], mix([60, 30, 120], [20, 90, 140], fbm(x * 4, y * 4, z * 4, 3)), c01((n - 0.42) * 2.2) * band * 0.55);
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(950, 48, 24), new THREE.MeshBasicMaterial({ map: neb, side: THREE.BackSide, depthWrite: false })));
}
export function rocket() {
  const g = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xf2f4f8, roughness: 0.35, metalness: 0.25 });
  const red = new THREE.MeshStandardMaterial({ color: 0xe8432e, roughness: 0.4, metalness: 0.2 });
  const pts = []; for (let i = 0; i <= 20; i++) { const t = i / 20; pts.push(new THREE.Vector2(0.38 * Math.sin(Math.PI * Math.pow(t, 0.75)) + (t < 0.1 ? 0.05 : 0), t * 2.2 - 1.1)); }
  g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 32), white));
  const nose = new THREE.Mesh(new THREE.CylinderGeometry(0, 0.2, 0.5, 32), red); nose.position.y = 1.05; g.add(nose);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.375, 0.04, 12, 48), red); band.rotation.x = Math.PI / 2; band.position.y = -0.35; g.add(band);
  const win = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 24), new THREE.MeshStandardMaterial({ color: 0x5fd0ff, emissive: 0x2a8fd0, emissiveIntensity: 1.2, roughness: 0.1, metalness: 0.5 }));
  win.position.set(0, 0.35, 0.33); win.scale.z = 0.5; g.add(win);
  const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.lineTo(0.42, -0.35); fin.lineTo(0.42, -0.62); fin.lineTo(0, -0.42); fin.lineTo(0, 0);
  const finGeo = new THREE.ExtrudeGeometry(fin, { depth: 0.05, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1 });
  for (let k = 0; k < 3; k++) { const f = new THREE.Mesh(finGeo, red), a = k * Math.PI * 2 / 3; f.position.set(Math.sin(a) * 0.3, -0.5, Math.cos(a) * 0.3); f.rotation.y = a - Math.PI / 2; g.add(f); }
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.22, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0x3a3f48, metalness: 0.8, roughness: 0.35, side: THREE.DoubleSide })); bell.position.y = -1.2; g.add(bell);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1.1, 24, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.4, 0.4), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  flame.rotation.x = Math.PI; flame.position.y = -1.85; g.add(flame);
  g.userData.flame = flame;
  g.userData.flicker = on => { flame.visible = on; if (on) flame.scale.set(1, 0.8 + Math.random() * 0.4, 1); };
  return g;
}
export function goldStar() {
  const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.22 : 0.5, a = i / 10 * Math.PI * 2 + Math.PI / 2; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  return new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.15, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05 }), new THREE.MeshStandardMaterial({ color: 0xffc83a, emissive: 0xff9a00, emissiveIntensity: 0.8, metalness: 0.6, roughness: 0.3 }));
}
export function goalRing(r = 1) {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.12, 20, 72), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.45, 2.0, 0.8) }));
  const inner = new THREE.Mesh(new THREE.TorusGeometry(r * 0.7, 0.05, 12, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 2, 0.8), transparent: true, opacity: 0.7 })); ring.add(inner);
  ring.userData.inner = inner; return ring;
}
// keep a level's important area on screen whatever the tablet's shape
export function fitView(camera, halfW, halfH, cx = 0, cy = 0) {
  const tn = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), d = Math.max(halfH / tn, halfW / (tn * camera.aspect));
  camera.position.set(cx, cy, d); camera.lookAt(cx, cy, 0);
}
// a pointer position on the plane z = 0
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane0 = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
export function pointerOnPlane(e, camera, plane = plane0) { ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / gameH()) * 2 + 1); ray.setFromCamera(ndc, camera); const v = new THREE.Vector3(); return ray.ray.intersectPlane(plane, v) ? v : null; }
export function pick(e, camera, objects) { ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / gameH()) * 2 + 1); ray.setFromCamera(ndc, camera); return ray.intersectObjects(objects, true)[0] || null; }
export function screenPos(obj, camera, dy = 0) { const v = new THREE.Vector3(); obj.getWorldPosition(v); v.y += dy; v.project(camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * gameH(), on: v.z < 1 }; }
