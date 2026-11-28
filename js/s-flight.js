// Space: fly your own ship around the whole solar system. Stardust to collect, boost rings, an asteroid belt to dodge,
// and every planet is a landing spot with its own game. Little Explorer flies on autopilot by tapping a planet.
import { THREE, planet, sun, saturnRing, starfield, renderer, screenPos } from "./engine.js";
import { makeShip, PAINTS, TRAILS } from "./ship.js";

export const SOLAR = [
  { id: "sun", name: "Sun", r: 16, d: 0, a: 0 },
  { id: "mercury", name: "Mercury", r: 2.2, d: 60, a: 0.4, tex: "rock", game: "mercury" },
  { id: "venus", name: "Venus", r: 3.6, d: 92, a: -0.5, tex: "venus", atmo: 0xffd690, game: "venus" },
  { id: "earth", name: "Earth", r: 4, d: 128, a: 0.15, tex: "earth", clouds: true, atmo: 0x5ab0ff, game: "earth" },
  { id: "mars", name: "Mars", r: 2.8, d: 165, a: 0.75, tex: "mars", atmo: 0xff8a60, game: "mars" },
  { id: "jupiter", name: "Jupiter", r: 14, d: 265, a: 0.2, tex: "jupiter", game: "jupiter" },
  { id: "saturn", name: "Saturn", r: 11, d: 350, a: -0.35, tex: "saturn", ring: true, game: "saturn" },
  { id: "uranus", name: "Uranus", r: 7, d: 430, a: 0.3, tex: "uranus", atmo: 0x9ff0ff, sideways: true, game: "uranus" },
  { id: "neptune", name: "Neptune", r: 6.8, d: 505, a: -0.2, tex: "neptune", atmo: 0x5a8cff, game: "neptune" },
  { id: "pluto", name: "Pluto", r: 1.6, d: 565, a: 0.35, tex: "pluto", game: "pluto" },
  { id: "gate", name: "Warp gate", r: 6, d: 625, a: 0.1, y: 12, kind: "gate", game: "warp-out" },
];
// deep space, past the edge of the solar system: places to visit, each with its own game
export const DEEP = [
  { id: "home", name: "Warp home", r: 6, d: 40, a: 2.6, y: 0, kind: "gate", game: "warp-home" },
  { id: "nursery", name: "Star nursery", r: 30, d: 170, a: 0.3, y: 10, kind: "nebula", game: "nursery" },
  { id: "constellations", name: "Constellations", r: 18, d: 260, a: -0.6, y: 40, kind: "stars", game: "constellations" },
  { id: "blackhole", name: "Black hole", r: 5, d: 360, a: 0.9, y: -10, kind: "hole", game: "blackhole" },
  { id: "galaxies", name: "Galaxies", r: 26, d: 470, a: -0.1, y: 30, kind: "galaxy", game: "galaxies" },
];
const posOf = b => new THREE.Vector3(Math.cos(b.a) * b.d, b.y || 0, Math.sin(b.a) * b.d);
function softTex(inner, outer) {
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, inner); gr.addColorStop(0.4, outer); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); return t;
}

export default function ({ UI, mode, back, launch, saveState, region = "solar" }) {
  const deep = region === "deep", BODIES = deep ? DEEP : SOLAR;
  const little = mode === "little";
  const { say, sayAll, button, el, hud, sfx, player, persist, stopHand, ghostHand } = UI;
  const P = player(); P.space = P.space || { dust: 0, paint: "white", trail: "blue", owned: ["white", "blue"], visited: [], tut: false };
  const SP = P.space;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.1, 4000);
  starfield(scene, { count: 5000 });
  scene.add(new THREE.AmbientLight(0x404a70, deep ? 1.4 : 0.6));
  if (!deep) scene.add(new THREE.PointLight(0xfff1dd, 9000, 0, 1.6)); else { const d = new THREE.DirectionalLight(0xffffff, 1.5); d.position.set(1, 2, 1); scene.add(d); }

  // ---- the Sun, the planets, labels
  const objs = {};
  BODIES.forEach(b => {
    let o;
    if (b.id === "sun") o = sun(b.r);
    else if (b.kind === "gate") {
      // a spinning ring with a swirling middle
      o = new THREE.Group();
      o.add(new THREE.Mesh(new THREE.TorusGeometry(b.r, 0.6, 16, 64), new THREE.MeshStandardMaterial({ color: 0x9aa6c8, metalness: 0.8, roughness: 0.3, emissive: 0x3a2a8a })));
      const swirl = new THREE.Mesh(new THREE.CircleGeometry(b.r - 0.4, 48), new THREE.MeshBasicMaterial({ map: softTex("rgba(255,255,255,1)", "rgba(140,90,255,.8)"), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      o.add(swirl); o.userData.spin = swirl;
      [0, 1, 2, 3].forEach(k => { const l = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 2.5, 3) })); const a = k * Math.PI / 2; l.position.set(Math.cos(a) * b.r, Math.sin(a) * b.r, 0); o.add(l); });
    } else if (b.kind === "nebula") {
      // glowing clouds of gas and dust, with baby stars inside
      o = new THREE.Group();
      const cols = [["rgba(255,120,200,.9)", "rgba(150,40,160,.35)"], ["rgba(120,180,255,.9)", "rgba(40,60,180,.35)"], ["rgba(255,190,120,.9)", "rgba(180,70,40,.3)"]];
      for (let i = 0; i < 26; i++) { const c = cols[i % 3], m = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex(c[0], c[1]), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.set((Math.random() - 0.5) * 60, (Math.random() - 0.5) * 34, (Math.random() - 0.5) * 50); m.scale.setScalar(18 + Math.random() * 26); o.add(m); }
      for (let i = 0; i < 14; i++) { const st = new THREE.Mesh(new THREE.SphereGeometry(0.6 + Math.random() * 0.6, 12, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.6, 2) })); st.position.set((Math.random() - 0.5) * 44, (Math.random() - 0.5) * 24, (Math.random() - 0.5) * 36); o.add(st); }
    } else if (b.kind === "stars") {
      // a patch of bright stars with the Big Dipper drawn in
      o = new THREE.Group();
      const dip = [[-14, 4], [-7, 6], [-1, 4], [5, 3], [7, -3], [15, -3], [16, 4]];
      dip.forEach(([x, y]) => { const st = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3, 3.4) })); st.position.set(x, y, 0); o.add(st); });
      o.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([...dip.map(([x, y]) => new THREE.Vector3(x, y, 0)), new THREE.Vector3(5, 3, 0)]), new THREE.LineBasicMaterial({ color: 0x8fb0ff, transparent: true, opacity: 0.6 })));
      for (let i = 0; i < 60; i++) { const st = new THREE.Mesh(new THREE.SphereGeometry(0.25 + Math.random() * 0.3, 8, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.6, 2) })); st.position.set((Math.random() - 0.5) * 50, (Math.random() - 0.5) * 34, (Math.random() - 0.5) * 20); o.add(st); }
    } else if (b.kind === "galaxy") {
      // a spiral galaxy made of thousands of points
      const n = 9000, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const arm = i % 2, r = Math.pow(Math.random(), 0.7) * b.r, a = r * 0.28 + arm * Math.PI + (Math.random() - 0.5) * 0.9 * (1 - r / b.r * 0.4);
        pos.set([Math.cos(a) * r, (Math.random() - 0.5) * (2.5 - r / b.r * 2), Math.sin(a) * r], i * 3);
        const k = r / b.r; col.set([1.6 - k * 0.6, 1.3 - k * 0.2, 0.9 + k * 1.2], i * 3);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3));
      o = new THREE.Group(); o.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 0.45, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
      const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex("rgba(255,240,200,1)", "rgba(255,180,80,.4)"), blending: THREE.AdditiveBlending, depthWrite: false })); core.scale.setScalar(12); o.add(core);
      o.rotation.x = 0.5; o.userData.spinY = true;
    } else if (b.id === "blackhole") {
      o = new THREE.Group();
      o.add(new THREE.Mesh(new THREE.SphereGeometry(b.r, 32, 32), new THREE.MeshBasicMaterial({ color: 0 })));
      const disk = new THREE.Mesh(new THREE.RingGeometry(b.r * 1.4, b.r * 3.4, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.9, 0.4), transparent: true, opacity: 0.75, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
      disk.rotation.x = -1.3; o.add(disk); o.userData.disk = disk;
    } else {
      o = planet(b.r, b.tex, { clouds: b.clouds, atmo: b.atmo, w: b.r > 8 ? 1024 : 512 });
      if (b.ring) o.add(saturnRing(b.r * 1.3, b.r * 2.3));
      if (b.sideways) { o.rotation.z = Math.PI / 2 - 0.1; const ring = new THREE.Mesh(new THREE.TorusGeometry(b.r * 1.7, 0.08, 6, 96), new THREE.MeshBasicMaterial({ color: 0xb8e8ff, transparent: true, opacity: 0.4 })); o.add(ring); }
    }
    o.position.copy(posOf(b)); scene.add(o); objs[b.id] = o;
    b.lab = el("div", "label", b.name); hud.appendChild(b.lab);
  });
  // a faint orbit line for every planet, so the shape of the solar system is visible
  if (!deep) SOLAR.filter(b => b.d && !b.kind).forEach(b => {
    scene.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 256 }, (_, i) => new THREE.Vector3(Math.cos(i / 256 * Math.PI * 2) * b.d, 0, Math.sin(i / 256 * Math.PI * 2) * b.d))),
      new THREE.LineBasicMaterial({ color: 0x4a5a9a, transparent: true, opacity: 0.35 })));
  });
  // asteroid belt between Mars and Jupiter
  const BELT = { r0: 195, r1: 225, n: deep ? 0 : 1100 };
  const rockGeo = new THREE.IcosahedronGeometry(1, 0), rocks = new THREE.InstancedMesh(rockGeo, new THREE.MeshStandardMaterial({ color: 0x8a8278, roughness: 1, flatShading: true }), BELT.n);
  const rockPos = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
  for (let i = 0; i < BELT.n; i++) {
    const a = Math.random() * Math.PI * 2, d = BELT.r0 + Math.random() * (BELT.r1 - BELT.r0), s = 0.4 + Math.pow(Math.random(), 3) * 2.6;
    const p = new THREE.Vector3(Math.cos(a) * d, (Math.random() - 0.5) * 8, Math.sin(a) * d); rockPos.push([p, s]);
    q.setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, 0)); sc.setScalar(s); m4.compose(p, q, sc); rocks.setMatrixAt(i, m4);
  }
  scene.add(rocks);

  // ---- stardust along the way, and boost rings
  const dust = [], rings = [];
  const chain = BODIES.filter(b => b.id !== "sun");
  for (let i = 0; i < chain.length - 1; i++) {
    const A = posOf(chain[i]), B = posOf(chain[i + 1]), mid = A.clone().add(B).multiplyScalar(0.5); mid.y += 10 + Math.random() * 10;
    const curve = new THREE.QuadraticBezierCurve3(A, mid, B), n = Math.round(A.distanceTo(B) / 4);
    for (let k = 3; k < n - 3; k++) { const p = curve.getPoint(k / n); p.x += Math.sin(k * 0.7) * 2; p.y += Math.cos(k * 0.5) * 2; dust.push({ p, got: false }); }
    [0.3, 0.6].forEach(t => { const p = curve.getPoint(t), dir = curve.getTangent(t); rings.push({ p, dir }); });
  }
  for (let i = 0; i < 160; i++) { const a = Math.random() * Math.PI * 2, d = 70 + Math.random() * (deep ? 380 : 480); dust.push({ p: new THREE.Vector3(Math.cos(a) * d, (Math.random() - 0.5) * 30, Math.sin(a) * d), got: false }); }
  const dustMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.55, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.9, 0.6) }), dust.length);
  const setDust = (i, s) => { q.setFromEuler(new THREE.Euler(0, i, 0)); sc.setScalar(s); m4.compose(dust[i].p, q, sc); dustMesh.setMatrixAt(i, m4); };
  dust.forEach((d, i) => setDust(i, 1)); scene.add(dustMesh);
  rings.forEach(r => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(4, 0.35, 10, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.2, 1.2) }));
    m.position.copy(r.p); m.lookAt(r.p.clone().add(r.dir)); scene.add(m); r.m = m;
  });

  // ---- the ship
  const ship = makeShip(PAINTS.find(p => p.id === SP.paint).color);
  const applyLook = () => { ship.userData.paint.color.setHex(PAINTS.find(p => p.id === SP.paint).color); const t = TRAILS.find(t => t.id === SP.trail); if (t.color) ship.userData.setTrail(t.color); };
  applyLook(); scene.add(ship);
  const PK = deep ? "deepPos" : "pos";
  const start = SP[PK] ? new THREE.Vector3(...SP[PK]) : posOf(BODIES[deep ? 0 : 3]).add(new THREE.Vector3(0, 4, 24));
  ship.position.copy(start);
  const faceTo = p => { const m = new THREE.Matrix4().lookAt(ship.position, p, new THREE.Vector3(0, 1, 0)); ship.quaternion.setFromRotationMatrix(m); };   // the nose (-z) toward p
  faceTo(SP[PK] ? ship.position.clone().multiplyScalar(2) : posOf(BODIES[deep ? 1 : 4]));
  // the trail behind the ship
  const TRAIL_N = 60, trailPts = Array.from({ length: TRAIL_N }, () => ship.position.clone());
  const trailGeo = new THREE.BufferGeometry().setFromPoints(trailPts), trailCol = new Float32Array(TRAIL_N * 3);
  trailGeo.setAttribute("color", new THREE.BufferAttribute(trailCol, 3));
  const trail = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.8 })); scene.add(trail);
  // speed streaks while boosting
  const streakGeo = new THREE.BufferGeometry(), STREAKS = 80, streakPos = new Float32Array(STREAKS * 6);
  streakGeo.setAttribute("position", new THREE.BufferAttribute(streakPos, 3));
  const streaks = new THREE.LineSegments(streakGeo, new THREE.LineBasicMaterial({ color: 0xbfdcff, transparent: true, opacity: 0 })); scene.add(streaks);
  const streakSeeds = Array.from({ length: STREAKS }, () => new THREE.Vector3((Math.random() - 0.5) * 30, (Math.random() - 0.5) * 20, -Math.random() * 60));

  // ---- the controls: a joystick on the left, BOOST on the right, and the planet strip along the top
  const stickBase = el("div", "stick"), stickKnob = el("div", "knob"); stickBase.appendChild(stickKnob); hud.appendChild(stickBase);
  const boostBtn = button("BOOST", "go boost", () => {});
  let boost = 0, joy = { x: 0, y: 0 }, joyId = null, joyO = null, target = null, auto = little, arrived = null, playBtn = null, bump = 0, ringBoost = 0;
  const holdBoost = (on) => { boost = on ? 1 : 0; boostBtn.classList.toggle("held", on); if (on) sfx.whoosh(); };
  boostBtn.addEventListener("pointerdown", e => { e.stopPropagation(); holdBoost(true); });
  ["pointerup", "pointerleave", "pointercancel"].forEach(ev => boostBtn.addEventListener(ev, () => holdBoost(false)));
  const cv = renderer.domElement;
  const pd = e => { if (e.clientX > innerWidth * 0.62) return; joyId = e.pointerId; joyO = { x: e.clientX, y: e.clientY }; stickBase.style.left = joyO.x + "px"; stickBase.style.top = joyO.y + "px"; stickBase.classList.add("on"); try { cv.setPointerCapture(e.pointerId); } catch (_) {} stopHand(); };
  const pm = e => { if (e.pointerId !== joyId) return; let dx = e.clientX - joyO.x, dy = e.clientY - joyO.y; const l = Math.hypot(dx, dy), m = 70; if (l > m) { dx *= m / l; dy *= m / l; } joy = { x: dx / m, y: dy / m }; stickKnob.style.transform = `translate(${dx}px,${dy}px)`; if (l > 20 && little) auto = false; };
  const pu = e => { if (e.pointerId !== joyId) return; joyId = null; joy = { x: 0, y: 0 }; stickKnob.style.transform = ""; stickBase.classList.remove("on"); };
  cv.addEventListener("pointerdown", pd); cv.addEventListener("pointermove", pm); cv.addEventListener("pointerup", pu); cv.addEventListener("pointercancel", pu);
  const keys = {}; const kd = e => { keys[e.key] = true; if (e.key === " ") holdBoost(true); }, ku = e => { keys[e.key] = false; if (e.key === " ") holdBoost(false); };
  addEventListener("keydown", kd); addEventListener("keyup", ku);
  // the planet strip: tap one and the ship flies there on autopilot
  const strip = el("div", "strip"); hud.appendChild(strip);
  const DOT = { gate: "#8a5cff", home: "#8a5cff", nursery: "#ff78c8", constellations: "#cfe0ff", galaxies: "#ffd88a", sun: "#ffc83a", mercury: "#a9a59c", venus: "#e8c07a", earth: "#2f9bd8", mars: "#d0603a", jupiter: "#d8b48a", saturn: "#e6cf96", uranus: "#9fe3ea", neptune: "#3f6fe8", pluto: "#c8a888", blackhole: "#000" };
  BODIES.filter(b => b.id !== "sun").forEach(b => {
    const d = el("div", "sdot" + (SP.visited.includes(b.id) ? " seen" : ""), `<i style="background:${DOT[b.id]};${b.id === "blackhole" ? "box-shadow:0 0 0 3px #ff9a3d" : ""}"></i><span>${b.name}</span>`);
    d.onpointerdown = e => { e.stopPropagation(); sfx.tap(); target = b; auto = true; [...strip.children].forEach(c => c.classList.remove("on")); d.classList.add("on"); say("go." + b.id); };
    strip.appendChild(d); b.dot = d;
  });
  const dust$ = el("div", "btn dustc", ""); dust$.style.pointerEvents = "none"; hud.appendChild(dust$);
  const showDust = () => { dust$.innerHTML = "✨ " + SP.dust; };
  showDust();
  button("◀ Worlds", "back", () => back());
  button("🛠️ Ship", "shipbtn", () => hangar());
  const arrow = el("div", "tarrow", "➤"); hud.appendChild(arrow);

  // ---- the hangar: spend stardust on paint and engine colors
  let hang = null;
  function hangar() {
    if (hang) return; paused = true;
    hang = el("div", "hangar"); hud.appendChild(hang);
    const draw = () => {
      hang.innerHTML = `<h2>🛠️ Your ship &nbsp; <span>✨ ${SP.dust}</span></h2><div class="hrow"><b>Paint</b></div>`;
      const row1 = el("div", "hrow"), row2 = el("div", "hrow");
      PAINTS.forEach(p => { const own = SP.owned.includes(p.id) || !p.cost, c = el("div", "hopt" + (SP.paint === p.id ? " on" : ""), `<i style="background:#${p.color.toString(16).padStart(6, "0")}"></i>${own ? "" : "✨" + p.cost}`); c.onpointerdown = e => { e.stopPropagation(); buy(p, "paint"); }; row1.appendChild(c); });
      TRAILS.forEach(t => { const own = SP.owned.includes("t-" + t.id) || !t.cost, col = t.color ? `rgb(${t.color.map(v => Math.min(255, v * 80)).join(",")})` : "linear-gradient(90deg,red,orange,yellow,lime,cyan,violet)", c = el("div", "hopt" + (SP.trail === t.id ? " on" : ""), `<i style="background:${col}"></i>${own ? "" : "✨" + t.cost}`); c.onpointerdown = e => { e.stopPropagation(); buy(t, "trail"); }; row2.appendChild(c); });
      hang.appendChild(row1); hang.appendChild(el("div", "hrow", "<b>Engine glow</b>")); hang.appendChild(row2);
      const done = el("div", "btn go", "✔ Fly!"); done.style.position = "static"; done.onpointerdown = e => { e.stopPropagation(); hang.remove(); hang = null; paused = false; }; hang.appendChild(done);
    };
    const buy = (item, kind) => {
      const key = kind === "paint" ? item.id : "t-" + item.id;
      if (!SP.owned.includes(key) && item.cost) { if (SP.dust < item.cost) { sfx.bonk(); say("ship.need"); return; } SP.dust -= item.cost; SP.owned.push(key); sfx.star(); say("ship.bought"); showDust(); }
      else sfx.tap();
      if (kind === "paint") SP.paint = item.id; else SP.trail = item.id;
      applyLook(); persist(); draw();
    };
    draw(); say("ship.hangar");
  }

  // ---- arriving at a planet
  function arrive(b) {
    arrived = b; if (!SP.visited.includes(b.id)) { SP.visited.push(b.id); b.dot && b.dot.classList.add("seen"); SP.dust += 10; showDust(); persist(); }
    say(b.id === "sun" ? "map.sun" : "map." + b.id).then(() => { if (arrived === b && b.game) say("land.go"); });
    if (b.game) {
      const label = { earth: "Earth missions", blackhole: "Fly around the black hole", gate: "Warp to deep space", home: "Warp home", nursery: "Build a star", constellations: "Connect the stars", galaxies: "Explore the galaxies" }[b.id] || "Land on " + b.name;
      playBtn = button("▶ " + label, "go landbtn", () => { saveState(ship.position); launch(b.game); });
    }
  }
  function leaveBody() { arrived = null; if (playBtn) { playBtn.remove(); playBtn = null; } }

  // ---- the game loop
  let paused = false, speed = 0, toldBelt = false, toldSun = false, tutT = 0;
  const fwd = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), camPos = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), mtx = new THREE.Matrix4();
  camera.position.copy(ship.position).add(new THREE.Vector3(0, 4, 14));
  const screen = {
    scene, camera,
    resize() {},
    update(dt, t) {
      // planets turn, the black hole disk swirls
      BODIES.forEach(b => { const o = objs[b.id]; if (o.userData.body) o.userData.body.rotation.y += dt * 0.15; if (o.userData.clouds) o.userData.clouds.rotation.y += dt * 0.18; if (o.userData.disk) o.userData.disk.rotation.z -= dt; });
      if (objs.sun) objs.sun.rotation.y += dt * 0.03;
      BODIES.forEach(b => { const o = objs[b.id]; if (o.userData.spin) o.userData.spin.rotation.z += dt * 2; if (o.userData.spinY) o.rotation.y += dt * 0.05; });
      if (!paused) {
        // steering: joystick or arrow keys turn the ship; autopilot turns it toward the target
        const jx = joy.x + (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0), jy = joy.y + (keys.ArrowDown ? 1 : 0) - (keys.ArrowUp ? 1 : 0);
        if (Math.abs(jx) > 0.05 || Math.abs(jy) > 0.05) {
          if (!little) auto = false;
          ship.rotateOnAxis(new THREE.Vector3(0, 1, 0), -jx * dt * 1.7);
          ship.rotateOnAxis(new THREE.Vector3(1, 0, 0), -jy * dt * 1.3);
        } else if (arrived && !boost && !(auto && target)) {
          // parked at a planet: hover and look at it until the player lands or flies off
          mtx.lookAt(ship.position, objs[arrived.id].position, up); tmpQ.setFromRotationMatrix(mtx); ship.quaternion.slerp(tmpQ, Math.min(1, dt * 1.5));
        } else if (auto && target) {
          const goal = objs[target.id].position.clone(); const dist = goal.distanceTo(ship.position);
          const aim = goal.clone().add(new THREE.Vector3(0, target.r * 0.6 + 3, 0));
          mtx.lookAt(ship.position, aim, up); tmpQ.setFromRotationMatrix(mtx);
          // lookAt points -z at the target, which is the ship's nose
          ship.quaternion.slerp(tmpQ, Math.min(1, dt * 1.8));
        }
        // gently level the wings
        const right = new THREE.Vector3(1, 0, 0).applyQuaternion(ship.quaternion); ship.rotateOnAxis(new THREE.Vector3(0, 0, 1), -right.y * dt * 2);
        // speed: cruise, boost, slow near planets so arriving is easy
        let near = Infinity; BODIES.forEach(b => { const d = objs[b.id].position.distanceTo(ship.position) - b.r; if (d < near) near = d; });
        const cruise = little ? 13 : 15, top = little ? 30 : 38;
        let want = boost || ringBoost > 0 ? top : cruise;
        if (auto && target) { const d = objs[target.id].position.distanceTo(ship.position) - target.r; if (d < 18) want = Math.max(2, d * 0.4); }
        if (arrived && !boost && !(auto && target) && Math.abs(joy.x) < 0.05 && Math.abs(joy.y) < 0.05) want = 0;
        if (bump > 0) want *= 0.3;
        speed += (want - speed) * Math.min(1, dt * 2.2);
        fwd.set(0, 0, -1).applyQuaternion(ship.quaternion);
        ship.position.addScaledVector(fwd, speed * dt);
        bump = Math.max(0, bump - dt); ringBoost = Math.max(0, ringBoost - dt);
        // bodies are solid: you bounce off instead of going in
        BODIES.forEach(b => {
          const o = objs[b.id], d = ship.position.distanceTo(o.position), skin = b.r + (b.id === "sun" ? 10 : 2.2);
          if (d < skin) { const n = d < 0.5 ? new THREE.Vector3(1, 0, 0) : ship.position.clone().sub(o.position).normalize(); ship.position.copy(o.position).addScaledVector(n, skin); if (b.id === "sun") faceTo(ship.position.clone().addScaledVector(n, 50)); if (b.id === "sun" && !toldSun) { toldSun = true; say("fly.sunhot"); } }
          // arrival zone
          const zone = Math.max(26, b.r * 2.2 + 10);
          if (d < zone && arrived !== b && b.id !== "sun") { leaveBody(); arrive(b); if (target === b) { auto = false; target = null; [...strip.children].forEach(c => c.classList.remove("on")); } }
          else if (arrived === b && d > zone + 12) leaveBody();
          if (b.id === "sun" && d < 45 && !toldSun) { toldSun = true; say("fly.sunhot"); }
        });
        // keep within the play area
        if (ship.position.length() > 760) { const n = ship.position.clone().normalize(); ship.position.copy(n.multiplyScalar(760)); faceTo(new THREE.Vector3(0, 0, 0)); }
        // stardust
        for (let i = 0; i < dust.length; i++) { const d = dust[i]; if (!d.got && d.p.distanceToSquared(ship.position) < (little ? 16 : 9)) { d.got = true; setDust(i, 0.0001); dustMesh.instanceMatrix.needsUpdate = true; SP.dust++; showDust(); sfx.ding(); } }
        // boost rings
        rings.forEach(r => { if (r.p.distanceTo(ship.position) < 4.5 && !r.cool) { r.cool = 3; ringBoost = 2.5; sfx.star(); } if (r.cool) r.cool = Math.max(0, r.cool - dt); r.m.rotation.z += dt; });
        // the asteroid belt: big rocks bump you
        const rr = Math.hypot(ship.position.x, ship.position.z);
        if (!deep && rr > BELT.r0 - 6 && rr < BELT.r1 + 6) {
          if (!toldBelt) { toldBelt = true; say("fly.belt"); }
          for (const [p, s] of rockPos) if (s > 1 && p.distanceToSquared(ship.position) < (s + 1.4) ** 2) { if (bump <= 0) { bump = 0.6; sfx.bonk(); } const n = ship.position.clone().sub(p).normalize(); ship.position.addScaledVector(n, 0.6); }
        }
      }
      ship.userData.flame(Math.min(1, speed / 30));
      // the trail
      trailPts.pop(); trailPts.unshift(ship.position.clone().addScaledVector(fwd, -2.6));
      trailGeo.setFromPoints(trailPts); trailGeo.setAttribute("color", new THREE.BufferAttribute(trailCol, 3));
      const tr = TRAILS.find(x => x.id === SP.trail);
      for (let i = 0; i < TRAIL_N; i++) { const k = 1 - i / TRAIL_N, c = tr.color || hsl((t * 0.5 + i / TRAIL_N) % 1); trailCol[i * 3] = c[0] * k * 0.5; trailCol[i * 3 + 1] = c[1] * k * 0.5; trailCol[i * 3 + 2] = c[2] * k * 0.5; }
      if (!tr.color) ship.userData.setTrail(hsl(t * 0.5 % 1).map(v => v * 1.2));
      // the chase camera, pulled back further at speed
      const back3 = 10 + speed * 0.12;
      camPos.set(0, 3.2, back3).applyQuaternion(ship.quaternion).add(ship.position);
      camera.position.lerp(camPos, Math.min(1, dt * 4));
      const look = ship.position.clone().addScaledVector(fwd, 12);
      camera.up.set(0, 1, 0).applyQuaternion(ship.quaternion).lerp(new THREE.Vector3(0, 1, 0), 0.6);
      camera.lookAt(look);
      const fov = 62 + (speed - 15) * 0.5; camera.fov += (fov - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix();
      if (bump > 0) camera.position.x += (Math.random() - 0.5) * bump;
      // speed streaks
      const sk = Math.max(0, (speed - 20) / 18); streaks.material.opacity = sk * 0.6;
      if (sk > 0) { streakSeeds.forEach((s, i) => { s.z += speed * dt * 2; if (s.z > 5) s.z = -60; const a = s.clone().applyQuaternion(camera.quaternion).add(camera.position), b = s.clone().setZ(s.z - 3 - sk * 4).applyQuaternion(camera.quaternion).add(camera.position); streakPos.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6); }); streakGeo.attributes.position.needsUpdate = true; }
      // labels: name and distance; the target arrow at the screen edge
      BODIES.forEach(b => {
        const p = screenPos(objs[b.id], camera, b.r + 1.5), d = objs[b.id].position.distanceTo(ship.position);
        const show = p.on && p.x > -50 && p.x < innerWidth + 50 && d < (b.r > 8 ? 600 : 300);
        b.lab.style.display = show ? "" : "none"; if (show) { b.lab.style.left = p.x + "px"; b.lab.style.top = p.y + "px"; b.lab.classList.toggle("dim", d > 160); }
      });
      const tgt = target || null;
      if (tgt) {
        const p = screenPos(objs[tgt.id], camera), onScreen = p.on && p.x > 40 && p.x < innerWidth - 40 && p.y > 90 && p.y < innerHeight - 40;
        arrow.style.display = onScreen ? "none" : "";
        if (!onScreen) { let dx = p.x - innerWidth / 2, dy = p.y - innerHeight / 2; if (!p.on) { dx = -dx; dy = -dy; } const a = Math.atan2(dy, dx), R = Math.min(innerWidth, innerHeight) * 0.38; arrow.style.left = innerWidth / 2 + Math.cos(a) * R + "px"; arrow.style.top = innerHeight / 2 + Math.sin(a) * R + "px"; arrow.style.transform = `translate(-50%,-50%) rotate(${a}rad)`; }
      } else arrow.style.display = "none";
      // first-flight lesson
      if (deep && !SP.deepTut) { SP.deepTut = true; persist(); sayAll(["deep.hello", "deep.tap"]); }
      if (!deep && !SP.tut) { tutT += dt; if (tutT > 0.5) { SP.tut = true; persist(); sayAll(little ? ["fly.hello", "fly.tapplanet"] : ["fly.hello", "fly.steer", "fly.tapplanet"]); const p = { x: innerWidth * 0.3, y: innerHeight * 0.6 }; if (!little) ghostHand(p, { x: p.x + 60, y: p.y - 40 }); } }
      SP[PK] = [ship.position.x, ship.position.y, ship.position.z];
    },
    dispose() { cv.removeEventListener("pointerdown", pd); cv.removeEventListener("pointermove", pm); cv.removeEventListener("pointerup", pu); cv.removeEventListener("pointercancel", pu); removeEventListener("keydown", kd); removeEventListener("keyup", ku); persist(); stopHand(); },
  };
  function hsl(h) { const c = new THREE.Color().setHSL(h, 1, 0.55); return [c.r * 2.5, c.g * 2.5, c.b * 2.5]; }
  if (deep ? SP.deepTut : SP.tut) say(deep ? "deep.back" : "fly.back");
  if (location.hash.startsWith("#test")) window.__fl = { ship, objs, st: () => ({ arrived: arrived && arrived.id, speed, auto, target: target && target.id, joy, boost }) };
  return screen;
}
