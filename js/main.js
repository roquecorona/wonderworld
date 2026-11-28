// The app: start, who's playing, the solar system map, the Earth missions menu, the Logbook, and launching each mission.
import { THREE, renderer, show, planet, sun, saturnRing, starfield, rocket, pick, screenPos } from "./engine.js";
import * as UI from "./ui.js";
const { el, hud, say, sayAll, quiet, button, save, persist, player, mode, clearHud, sfx } = UI;

// every mission is its own file, loaded when it is first played
const MISSIONS = {
  slingshot: { title: "Rocket slingshot", file: "./m-slingshot.js", levels: 3, art: `<circle cx="40" cy="80" r="30" fill="#2f9bd8"/><circle cx="110" cy="40" r="14" fill="#cfccc4"/><circle cx="140" cy="88" r="12" fill="none" stroke="#5ff08f" stroke-width="5"/><path d="M62 66q40-50 70-30" fill="none" stroke="#ffd84a" stroke-width="3" stroke-dasharray="3 6"/>` },
  daynight: { title: "Day and night", file: "./m-daynight.js", levels: 3, art: `<circle cx="20" cy="60" r="16" fill="#ffc83a"/><circle cx="100" cy="60" r="38" fill="#1b2a55"/><path d="M100 22a38 38 0 0 0 0 76z" fill="#2f9bd8"/><path d="M84 30l8-8 8 8v10h-16z" fill="#ffd27a"/>` },
  moonshapes: { title: "Moon shapes", file: "./m-moonshapes.js", levels: 4, art: `<g>${[30, 75, 120].map((x, i) => `<circle cx="${x}" cy="60" r="18" fill="#2a2f45"/>` + (i === 0 ? `<path d="M${x} 42a18 18 0 0 1 0 36a11 18 0 0 0 0-36z" fill="#f2efe4"/>` : i === 1 ? `<path d="M${x} 42a18 18 0 0 1 0 36z" fill="#f2efe4"/>` : `<circle cx="${x}" cy="60" r="18" fill="#f2efe4"/>`)).join("")}</g>` },
  blackhole: { title: "Black hole", file: "./m-blackhole.js", levels: 1 },
};
const starsFor = key => player().stars[key] || 0;

// ------------------------------------------------------------------ a shared starry background scene for menus
const bg = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(50, 1, 0.1, 2000), update(dt) { this.scene.rotation.y += dt * 0.01; } };
starfield(bg.scene);
const bgPlanet = planet(3, "earth", { clouds: true, atmo: 0x5ab0ff, tilt: 0.4 }); bgPlanet.position.set(5, -2.5, -6); bg.scene.add(bgPlanet);
bg.scene.add(new THREE.AmbientLight(0x3a4a77, 0.8)); const bgl = new THREE.DirectionalLight(0xffffff, 3); bgl.position.set(-6, 3, 5); bg.scene.add(bgl);
bg.update = function (dt) { bgPlanet.rotation.y += dt * 0.05; };

let active = null;   // the mission running now
function leave() { if (active) { active.dispose && active.dispose(); active = null; } quiet(); clearHud(); }

// ------------------------------------------------------------------ start: one tap, which also lets the tablet play sound
function start() {
  leave(); show(bg); document.getElementById("loading").remove();
  hud.appendChild(el("div", "title", "SPACE EXPLORERS"));
  button("▶ START", "go", () => { UI.unlockAudio(); who(true); }).style.cssText = "left:50%;top:55%;transform:translate(-50%,-50%);font-size:40px;padding:18px 60px";
}
// ------------------------------------------------------------------ who's playing
function who(first) {
  leave(); show(bg);
  hud.appendChild(el("div", "title", "Who's playing?"));
  const p = el("div", "panel");
  [["little", "Little Explorer", "#c77dff", 0.75], ["big", "Explorer", "#4ea8ff", 1]].forEach(([m, name, col, s]) => {
    const t = el("div", "tile", `<svg viewBox="0 0 150 120"><g transform="translate(75 62) scale(${s})"><path d="M0-50c16 13 20 32 20 50l10 15-13 3-5 10h-24l-5-10-13-3 10-15c0-18 4-37 20-50z" fill="#f2f4f8" stroke="${col}" stroke-width="5"/><circle cy="-12" r="9" fill="#5fd0ff"/><path d="M-10 32l10 22 10-22z" fill="#ff9a3d"/></g></svg><b>${name}</b><div class="st">${"★".repeat(Math.min(9, Object.values(save.players[m].stars).reduce((a, b) => a + b, 0)))}</div>`);
    t.style.borderColor = col;
    t.onpointerdown = e => { e.stopPropagation(); sfx.tap(); save.mode = m; persist(); document.body.classList.toggle("little", m === "little"); map(true); };
    p.appendChild(t);
  });
  hud.appendChild(p);
  if (first) sayAll(["intro.hello", "pick.who"]); else say("pick.who");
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
  button("👤 Switch player", "back", () => who(false));
  button("📖 Logbook", "topright", () => logbook());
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
  leave(); show(mapScreen);
  button("◀ Map", "back", () => map(false));
  hud.appendChild(el("div", "title", "Earth and Moon"));
  const p = el("div", "panel");
  ["slingshot", "daynight", "moonshapes"].forEach(k => {
    const m = MISSIONS[k], n = starsFor(k);
    const t = el("div", "tile", `<svg viewBox="0 0 150 120">${m.art}</svg><b>${m.title}</b><div class="st">${"★".repeat(n)}<i>${"★".repeat(3 - n)}</i></div>`);
    t.onpointerdown = e => { e.stopPropagation(); sfx.tap(); play(k); };
    p.appendChild(t);
  });
  hud.appendChild(p);
  say("earth.missions");
}

// ------------------------------------------------------------------ the Logbook
const ALL_CARDS = ["card.gravity", "card.moon", "card.daynight", "card.phases", "card.blackhole", "card.sun"];
function logbook() {
  leave(); show(bg);
  button("◀ Map", "back", () => map(false));
  hud.appendChild(el("div", "title", "📖 Logbook"));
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
async function play(key) {
  leave();
  const mod = await import(MISSIONS[key].file);
  active = mod.default({ UI, mode: mode(), back: () => (key === "blackhole" ? map(false) : earthMenu()), done: stars => { UI.setStars(key, stars); } });
  show(active);
}

// ------------------------------------------------------------------ go
document.body.classList.toggle("little", mode() === "little");
await UI.loadLines();
start();
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
if (location.hash.startsWith("#test")) window.__x = { play, map, who, earthMenu, logbook, UI, save, active: () => active };
