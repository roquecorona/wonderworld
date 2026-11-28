// Wonder World: start, who's playing, the worlds menu, and each world's own menu (Space, Art Studio), the card book, the gallery.
import { THREE, renderer, show, planet, sun, saturnRing, starfield, rocket, pick, screenPos } from "./engine.js";
import * as UI from "./ui.js";
const { el, hud, say, sayAll, quiet, button, save, persist, player, mode, clearHud, sfx } = UI;

// every mission is its own file, loaded when it is first played
const MISSIONS = {
  slingshot: { title: "Rocket slingshot", file: "./m-slingshot.js", levels: 3, art: `<circle cx="40" cy="80" r="30" fill="#2f9bd8"/><circle cx="110" cy="40" r="14" fill="#cfccc4"/><circle cx="140" cy="88" r="12" fill="none" stroke="#5ff08f" stroke-width="5"/><path d="M62 66q40-50 70-30" fill="none" stroke="#ffd84a" stroke-width="3" stroke-dasharray="3 6"/>` },
  daynight: { title: "Day and night", file: "./m-daynight.js", levels: 3, art: `<circle cx="20" cy="60" r="16" fill="#ffc83a"/><circle cx="100" cy="60" r="38" fill="#1b2a55"/><path d="M100 22a38 38 0 0 0 0 76z" fill="#2f9bd8"/><path d="M84 30l8-8 8 8v10h-16z" fill="#ffd27a"/>` },
  moonshapes: { title: "Moon shapes", file: "./m-moonshapes.js", levels: 4, art: `<g>${[30, 75, 120].map((x, i) => `<circle cx="${x}" cy="60" r="18" fill="#2a2f45"/>` + (i === 0 ? `<path d="M${x} 42a18 18 0 0 1 0 36a11 18 0 0 0 0-36z" fill="#f2efe4"/>` : i === 1 ? `<path d="M${x} 42a18 18 0 0 1 0 36z" fill="#f2efe4"/>` : `<circle cx="${x}" cy="60" r="18" fill="#f2efe4"/>`)).join("")}</g>` },
  blackhole: { title: "Black hole", file: "./m-blackhole.js", levels: 1, world: "deepgame" },
  flight: { title: "Fly", file: "./s-flight.js", world: "space" },
  deep: { title: "Deep space", file: "./s-flight.js", world: "space", region: "deep" },
  "warp-out": { file: "./s-warp.js", world: "warp", warpTo: "deep" }, "warp-home": { file: "./s-warp.js", world: "warp", warpTo: "solar" },
  nursery: { file: "./s-runner.js", world: "deepgame", planet: "nursery" },
  constellations: { file: "./s-constell.js", world: "deepgame" }, galaxies: { file: "./s-galaxies.js", world: "deepgame" },
  mercury: { file: "./s-runner.js", world: "planet", planet: "mercury" }, venus: { file: "./s-runner.js", world: "planet", planet: "venus" },
  jupiter: { file: "./s-runner.js", world: "planet", planet: "jupiter" }, saturn: { file: "./s-runner.js", world: "planet", planet: "saturn" },
  uranus: { file: "./s-runner.js", world: "planet", planet: "uranus" }, neptune: { file: "./s-runner.js", world: "planet", planet: "neptune" },
  mars: { file: "./s-rover.js", world: "planet" }, pluto: { file: "./s-lander.js", world: "planet" },
  colorlab: { title: "Color lab", file: "./a-colorlab.js", world: "art", art: `<circle cx="40" cy="45" r="22" fill="#e8322b"/><circle cx="75" cy="45" r="22" fill="#ffd21f"/><text x="57" y="52" font-size="26" text-anchor="middle" fill="#6b5a3a">+</text><path d="M100 60h40v18a20 20 0 0 1-40 0z" fill="#ff8a1c"/><path d="M95 60h50" stroke="#8aa0b8" stroke-width="5"/>` },
  shapes: { title: "Draw with shapes", file: "./a-shapes.js", world: "art", art: `<circle cx="75" cy="50" r="28" fill="none" stroke="#2a2a33" stroke-width="5"/><path d="M52 34l6-26 18 18M98 34l-6-26-18 18" fill="none" stroke="#2a2a33" stroke-width="5" stroke-linejoin="round"/><ellipse cx="75" cy="100" rx="40" ry="18" fill="none" stroke="#ff8a1c" stroke-width="5" stroke-dasharray="6 7"/>` },
  light: { title: "Make it 3D", file: "./a-light.js", world: "art", art: `<circle cx="125" cy="22" r="14" fill="#ffd21f"/><circle cx="70" cy="62" r="38" fill="#e8322b"/><path d="M70 24a38 38 0 0 0 0 76a26 38 0 0 1 0-76z" fill="#00000055" transform="scale(-1 1) translate(-140 0)"/><circle cx="84" cy="48" r="9" fill="#fff" opacity=".85"/><ellipse cx="55" cy="108" rx="40" ry="7" fill="#00000044"/>` },
  mirror: { title: "Butterfly mirror", file: "./a-mirror.js", world: "art", art: `<path d="M75 60C55 10 15 15 20 45s30 25 55 15zM75 60c20-50 60-45 55-15s-30 25-55 15z" fill="#ff6fb5"/><path d="M75 62c-20 10-45 25-38 42s30-8 38-42zM75 62c20 10 45 25 38 42s-30-8-38-42z" fill="#ffd21f"/><ellipse cx="75" cy="62" rx="5" ry="34" fill="#3a2a20"/>` },
};
const starsFor = key => player().stars[key] || 0;

let active = null;   // the mission running now
function leave() { if (active) { active.dispose && active.dispose(); active = null; } quiet(); clearHud(); document.body.classList.remove("arty"); }

// ------------------------------------------------------------------ start: one tap, which also lets the tablet play sound
function start() {
  leave(); show(null); document.getElementById("loading").remove();
  hud.appendChild(el("div", "title big", "Wonder World"));
  button("▶ START", "go", () => { UI.unlockAudio(); who(true); }).style.cssText = "left:50%;top:55%;transform:translate(-50%,-50%);font-size:40px;padding:18px 60px";
}
// ------------------------------------------------------------------ who's playing
function who(first) {
  leave(); show(null);
  hud.appendChild(el("div", "title", "Who's playing?"));
  const p = el("div", "panel");
  [["little", "Little Explorer", "#c77dff", 0.78], ["big", "Explorer", "#2f9bff", 1]].forEach(([m, name, col, s]) => {
    const face = `<g transform="translate(75 60) scale(${s})"><circle r="46" fill="${col}"/><circle cx="-16" cy="-8" r="7" fill="#fff"/><circle cx="16" cy="-8" r="7" fill="#fff"/><circle cx="-15" cy="-7" r="3.5" fill="#1b2340"/><circle cx="17" cy="-7" r="3.5" fill="#1b2340"/><path d="M-18 14q18 18 36 0" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M-30-40l10 14M30-40l-10 14M0-48v14" stroke="#ffd84a" stroke-width="6" stroke-linecap="round"/></g>`;
    const t = el("div", "tile", `<svg viewBox="0 0 150 120">${face}</svg><b>${name}</b><div class="st">${"★".repeat(Math.min(9, Object.values(save.players[m].stars).reduce((a, b) => a + b, 0)))}</div>`);
    t.style.borderColor = col;
    t.onpointerdown = e => { e.stopPropagation(); if (!UI.tapOK()) return; sfx.tap(); save.mode = m; persist(); document.body.classList.toggle("little", m === "little"); worlds(); };
    p.appendChild(t);
  });
  hud.appendChild(p);
  if (first) sayAll(["intro.hello", "pick.who"]); else say("pick.who");
}

// ------------------------------------------------------------------ the worlds menu: every subject is its own world
const WORLDS = [
  { id: "space", title: "Space", color: "#1b2a6b", art: `<rect width="150" height="120" rx="14" fill="#0b1238"/><circle cx="58" cy="62" r="30" fill="#2f9bd8"/><path d="M40 52q10-10 22-2q6 12-6 14q-14 2-16-12z" fill="#5fd38a"/><ellipse cx="58" cy="62" rx="48" ry="10" fill="none" stroke="#ffc46a" stroke-width="4" transform="rotate(-15 58 62)"/><circle cx="120" cy="28" r="10" fill="#ffd84a"/>${[[20, 20], [130, 90], [100, 105], [15, 100]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2" fill="#fff"/>`).join("")}` },
  { id: "art", title: "Art Studio", color: "#e8622b", art: `<rect width="150" height="120" rx="14" fill="#fff4dd"/><path d="M38 20c38-8 78 6 80 36 2 22-18 22-28 18s-18 8-10 18c8 12-10 18-30 14C22 98 10 70 14 50s10-26 24-30z" fill="#f2d2a2" stroke="#b5874a" stroke-width="3"/><circle cx="40" cy="44" r="9" fill="#e8322b"/><circle cx="64" cy="32" r="9" fill="#ffd21f"/><circle cx="92" cy="36" r="9" fill="#2a62d8"/><circle cx="40" cy="72" r="9" fill="#3fae3f"/><path d="M120 110l-34-44 8-6 34 44z" fill="#8a5a2b"/><path d="M86 66l-8-14 14 8z" fill="#ff6fb5"/>` },
  { id: "ocean", title: "Ocean", soon: true, color: "#1f8fbf", art: `<rect width="150" height="120" rx="14" fill="#1f8fbf"/><path d="M0 40q20-10 40 0t40 0 40 0 30 0V0H0z" fill="#9fdcf5"/><ellipse cx="70" cy="76" rx="26" ry="14" fill="#ffb21f"/><path d="M94 76l18-12v24z" fill="#ffb21f"/><circle cx="58" cy="72" r="3" fill="#1b2340"/>` },
  { id: "dinos", title: "Dinosaurs", soon: true, color: "#4f8a3a", art: `<rect width="150" height="120" rx="14" fill="#cfe8b8"/><path d="M24 96c4-30 30-44 56-44 18 0 26-14 34-26 6-8 18-6 18 4 0 8-8 10-14 12-6 16-6 30-10 54h-10l-2-16H56l-4 16H42l-2-16c-6 4-10 10-16 16z" fill="#4f8a3a"/><circle cx="122" cy="30" r="2.5" fill="#1b2340"/>` },
];
function worlds() {
  leave(); show(null);
  hud.appendChild(el("div", "title", "Pick a world"));
  button("👤 Switch player", "back", () => who(false));
  button("📖 Cards", "topright", () => logbook());
  const p = el("div", "panel");
  WORLDS.forEach(w => {
    const t = el("div", "tile world" + (w.soon ? " soon" : ""), `<svg viewBox="0 0 150 120">${w.art}</svg><b>${w.title}</b>${w.soon ? "<div class='st small'>Coming soon</div>" : ""}`);
    t.style.borderColor = w.color;
    t.onpointerdown = e => { e.stopPropagation(); if (!UI.tapOK()) return; sfx.tap(); if (w.soon) return say("worlds.soon"); if (w.id === "space") play("flight"); else studio(true); };
    p.appendChild(t);
  });
  hud.appendChild(p);
  say("worlds.pick");
}
function studio(greet) {
  leave(); show(null); document.body.classList.add("arty");
  button("◀ Worlds", "back", () => worlds());
  button("🖼️ Gallery", "topright", () => gallery());
  hud.appendChild(el("div", "title warm", "Art Studio"));
  const p = el("div", "panel");
  ["colorlab", "shapes", "light", "mirror"].forEach(k => {
    const m = MISSIONS[k], n = starsFor(k);
    const t = el("div", "tile art", `<svg viewBox="0 0 150 120">${m.art}</svg><b>${m.title}</b><div class="st">${"★".repeat(n)}<i>${"★".repeat(3 - n)}</i></div>`);
    t.onpointerdown = e => { e.stopPropagation(); if (!UI.tapOK()) return; sfx.tap(); play(k); };
    p.appendChild(t);
  });
  hud.appendChild(p);
  if (greet) say("art.welcome");
}
function gallery() {
  leave(); show(null); document.body.classList.add("arty");
  button("◀ Art Studio", "back", () => studio(false));
  hud.appendChild(el("div", "title warm", "🖼️ Gallery"));
  const pics = player().gallery || [], g = el("div", "grid gal");
  pics.forEach(pic => {
    const f = el("div", "frame", `<img src="${pic.img}" alt=""><b>${pic.title}</b>`);
    f.onpointerdown = e => { e.stopPropagation(); if (!UI.tapOK()) return; sfx.tap(); const big = el("div", "bigpic", `<img src="${pic.img}" alt="">`); big.onpointerdown = ev => { ev.stopPropagation(); big.remove(); }; hud.appendChild(big); };
    g.appendChild(f);
  });
  hud.appendChild(g);
  say(pics.length ? "gallery.open" : "gallery.empty");
}

// ------------------------------------------------------------------ the solar system map
let mapScreen = null;
function buildMap() {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(45, 1, 0.1, 2000);
  starfield(scene);
  scene.add(new THREE.AmbientLight(0x3a4a77, 0.7));
  scene.add(new THREE.PointLight(0xfff1dd, 3500, 0, 2));
  const S = sun(4); S.userData.id = "sun"; scene.add(S);
  const P = [
    { id: "mercury", name: "Mercury", r: 0.7, d: 8, tex: "rock", a: 2.3 },
    { id: "venus", name: "Venus", r: 1.2, d: 11.5, tex: "venus", a: 1.25, atmo: 0xffd690 },
    { id: "earth", name: "Earth", r: 1.5, d: 15.5, tex: "earth", a: 0.55, clouds: true, atmo: 0x5ab0ff, tilt: 0.41 },
    { id: "mars", name: "Mars", r: 1.0, d: 20, tex: "mars", a: -0.15, atmo: 0xff8a60 },
    { id: "jupiter", name: "Jupiter", r: 3.2, d: 29, tex: "jupiter", a: -0.55 },
    { id: "saturn", name: "Saturn", r: 2.6, d: 39, tex: "saturn", a: -0.22, ring: true, tilt: 0.45 },
  ];
  const tappable = [S];
  P.forEach(p => {
    const g = planet(p.r, p.tex, { clouds: p.clouds, atmo: p.atmo, tilt: p.tilt });
    if (p.ring) g.add(saturnRing(p.r * 1.3, p.r * 2.3));
    g.position.set(Math.cos(p.a) * p.d, 0, Math.sin(p.a) * p.d); g.userData.id = p.id; scene.add(g); p.g = g; tappable.push(g);
    // an invisible bigger ball so small fingers can hit small planets
    g.add(new THREE.Mesh(new THREE.SphereGeometry(Math.max(p.r * 1.6, 2.2), 12, 12), new THREE.MeshBasicMaterial({ visible: false })));
    const orbit = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 200 }, (_, i) => new THREE.Vector3(Math.cos(i / 200 * Math.PI * 2) * p.d, 0, Math.sin(i / 200 * Math.PI * 2) * p.d))),
      new THREE.LineBasicMaterial({ color: p.id === "earth" ? 0x7fb0ff : 0x404a80, transparent: true, opacity: p.id === "earth" ? 0.7 : 0.3 }));
    scene.add(orbit);
  });
  // asteroid belt
  const rocks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.09, 0), new THREE.MeshStandardMaterial({ color: 0x8a8278, roughness: 1, flatShading: true }), 600);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  for (let i = 0; i < 600; i++) { const a = Math.random() * Math.PI * 2, d = 23.5 + Math.random() * 2.2; q.setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, 0)); s.setScalar(0.4 + Math.random() * 1.4); m4.compose(new THREE.Vector3(Math.cos(a) * d, (Math.random() - 0.5) * 0.5, Math.sin(a) * d), q, s); rocks.setMatrixAt(i, m4); }
  scene.add(rocks);
  // the black hole, far out past Saturn: a dark ball with a glowing spinning disk
  const BH = new THREE.Group(); BH.position.set(22, 7, -34); BH.userData.id = "blackhole";
  BH.add(new THREE.Mesh(new THREE.SphereGeometry(1.6, 32, 32), new THREE.MeshBasicMaterial({ color: 0x000000 })));
  const disk = new THREE.Mesh(new THREE.RingGeometry(2.2, 5, 96), new THREE.MeshBasicMaterial({ map: diskTexture(), transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  disk.rotation.x = -Math.PI / 2 + 0.25; BH.add(disk);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.08, 12, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 1.6, 0.7) })); BH.add(halo);
  BH.add(new THREE.Mesh(new THREE.SphereGeometry(4, 12, 12), new THREE.MeshBasicMaterial({ visible: false })));
  scene.add(BH); tappable.push(BH);
  // the player's rocket parked beside Earth
  const ship = rocket(); ship.scale.setScalar(0.7); scene.add(ship);
  const earth = P[2].g;
  const labels = [];
  const lab = (obj, name, dy) => { const d = el("div", "label", name); hud.appendChild(d); labels.push({ d, obj, dy }); return d; };
  const screen = {
    scene, camera, P, earth, BH, tappable, labels, lab,
    resize() { const far = innerWidth / innerHeight < 1.2; camera.position.set(14, far ? 44 : 30, far ? 62 : 44); camera.lookAt(16, -2, -6); },
    update(dt, t) {
      P.forEach(p => { p.g.userData.body.rotation.y += dt * 0.25; if (p.g.userData.clouds) p.g.userData.clouds.rotation.y += dt * 0.32; });
      S.rotation.y += dt * 0.05; rocks.rotation.y += dt * 0.02; disk.rotation.z -= dt * 1.5;
      ship.position.set(earth.position.x + Math.cos(t * 0.8) * 2.6, 0.6 + Math.sin(t * 1.6) * 0.2, earth.position.z + Math.sin(t * 0.8) * 2.6);
      ship.lookAt(earth.position.x + Math.cos(t * 0.8 + 0.3) * 2.6, 0.6, earth.position.z + Math.sin(t * 0.8 + 0.3) * 2.6); ship.rotateX(Math.PI / 2);
      ship.userData.flicker(true);
      labels.forEach(l => { const p = screenPos(l.obj, camera, l.dy); l.d.style.left = p.x + "px"; l.d.style.top = p.y + "px"; l.d.style.display = p.on ? "" : "none"; });
      // a gentle pulse on Earth until the first mission is played
      if (selected) { const k = 1 + Math.sin(t * 6) * 0.04; selected.scale.setScalar(k); }
    },
  };
  let selected = null;
  screen.select = g => { if (selected) selected.scale.setScalar(1); selected = g; };
  return screen;
}
function diskTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d");
  for (let i = 0; i < 2400; i++) {
    const a = Math.random() * Math.PI * 2, r = 50 + Math.pow(Math.random(), 1.6) * 78, hot = 1 - (r - 50) / 78;
    g.strokeStyle = `rgba(255,${120 + hot * 120},${40 + hot * 140},${0.05 + hot * 0.12})`; g.lineWidth = 1 + hot * 2;
    g.beginPath(); g.arc(128, 128, r, a, a + 0.3 + Math.random() * 0.6); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function map(greet) {
  leave();
  if (!mapScreen) mapScreen = buildMap();
  show(mapScreen); mapScreen.labels.length = 0;
  const ms = mapScreen;
  ms.lab(ms.earth, "Earth<small>" + "★".repeat(Math.min(3, ["slingshot", "daynight", "moonshapes"].filter(k => starsFor(k)).length)) + "</small>", 2.6);
  ms.lab(ms.BH, "Black hole" + (starsFor("blackhole") ? "<small>★</small>" : ""), 5);
  button("◀ Worlds", "back", () => worlds());
  button("📖 Cards", "topright", () => logbook());
  let armed = null;
  const tap = e => {
    if (e.target !== renderer.domElement) return;
    const hit = pick(e, ms.camera, ms.tappable); if (!hit) return;
    let o = hit.object; while (o && !o.userData.id) o = o.parent;
    if (!o) return;
    const id = o.userData.id; sfx.tap();
    if (id === "earth" && armed === "earth") return earthMenu();
    if (id === "blackhole" && armed === "blackhole") return play("blackhole");
    armed = id; ms.select(o);
    say(id === "earth" ? "map.earth" : id === "blackhole" ? "map.blackhole" : "map." + id);
  };
  renderer.domElement.addEventListener("pointerdown", tap);
  active = { dispose: () => { renderer.domElement.removeEventListener("pointerdown", tap); ms.select(null); } };
  ms.select(ms.earth);
  if (greet) say("map.welcome");
}

// ------------------------------------------------------------------ the Earth missions menu
function earthMenu() {
  leave(); show(earthBg());
  button("◀ Fly", "back", () => play("flight"));
  hud.appendChild(el("div", "title", "Earth and Moon"));
  const p = el("div", "panel");
  ["slingshot", "daynight", "moonshapes"].forEach(k => {
    const m = MISSIONS[k], n = starsFor(k);
    const t = el("div", "tile", `<svg viewBox="0 0 150 120">${m.art}</svg><b>${m.title}</b><div class="st">${"★".repeat(n)}<i>${"★".repeat(3 - n)}</i></div>`);
    t.onpointerdown = e => { e.stopPropagation(); if (!UI.tapOK()) return; sfx.tap(); play(k); };
    p.appendChild(t);
  });
  hud.appendChild(p);
  say("earth.missions");
}

// a calm Earth-and-stars backdrop for the Earth missions menu
let _earthBg = null;
function earthBg() {
  if (_earthBg) return _earthBg;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.1, 2000);
  starfield(scene); scene.add(new THREE.AmbientLight(0x3a4a77, 0.8)); const l = new THREE.DirectionalLight(0xffffff, 3); l.position.set(-6, 3, 5); scene.add(l);
  const e = planet(3, "earth", { clouds: true, atmo: 0x5ab0ff, tilt: 0.4 }); e.position.set(4.5, -2.6, -6); scene.add(e);
  return (_earthBg = { scene, camera, update(dt) { e.rotation.y += dt * 0.05; } });
}

// ------------------------------------------------------------------ the Logbook
const ALL_CARDS = ["card.sun", "card.mercury", "card.venus", "card.gravity", "card.moon", "card.daynight", "card.phases", "card.mars", "card.jupiter", "card.saturn", "card.uranus", "card.neptune", "card.pluto", "card.nursery", "card.constellations", "card.blackhole", "card.milkyway", "card.andromeda", "card.colors", "card.shapes", "card.light", "card.symmetry"];
function logbook() {
  leave(); show(null);
  button("◀ Worlds", "back", () => worlds());
  hud.appendChild(el("div", "title", "📖 My cards"));
  const g = el("div", "grid"), have = player().cards;
  ALL_CARDS.forEach(id => {
    const got = have.includes(id) || id === "card.sun";
    const c = el("div", "card" + (got ? "" : " locked"), got ? UI.cardFace(id) : `<svg viewBox="0 0 100 100"><text x="50" y="66" text-anchor="middle" font-size="54" fill="#3a4170">?</text></svg><b>???</b>`);
    if (got) c.onpointerdown = e => { e.stopPropagation(); say(id); };
    g.appendChild(c);
  });
  hud.appendChild(g);
  say("logbook.open");
}

// ------------------------------------------------------------------ play a mission
let loading = false;
async function play(key) {
  if (loading) return; loading = true;
  try { await playNow(key); } finally { loading = false; }
}
async function playNow(key) {
  leave();
  let mod;
  try { mod = await import(MISSIONS[key].file); } catch (e) { console.error(e); return MISSIONS[key].world === "art" ? studio(false) : worlds(); }
  if (MISSIONS[key].world === "art") document.body.classList.add("arty");
  const M = MISSIONS[key];
  const backTo = again => {
    if (again) return play(key);
    if (M.world === "art") return studio(false);
    if (key === "flight" || key === "deep") return worlds();
    if (M.world === "deepgame") return play("deep");
    if (M.world === "planet") return play("flight");
    return earthMenu();
  };
  const launch = g => (g === "earth" ? earthMenu() : play(g));
  try { active = mod.default({ UI, mode: mode(), planetId: M.planet, region: M.region, warpTo: M.warpTo, back: backTo, launch, saveState: () => persist(), done: stars => { UI.setStars(key, stars); } }); } catch (e) { console.error(e); return M.world === "art" ? studio(false) : worlds(); }
  show(active);
}

// ------------------------------------------------------------------ go
document.body.classList.toggle("little", mode() === "little");
await UI.loadLines();
start();
if ("serviceWorker" in navigator && location.protocol === "https:") {
  // when a newer version has been saved for offline play, switch to it right away
  const hadOne = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (hadOne) location.reload(); });
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
if (location.hash.startsWith("#test")) window.__x = { play, map, who, worlds, studio, gallery, earthMenu, logbook, UI, save, active: () => active };
