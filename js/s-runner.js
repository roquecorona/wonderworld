// Planet runs: fly low and fast over a planet, steer with your finger, grab gems, dodge danger.
// Each planet changes the rules so that its big fact is the thing you play with:
//   Mercury: the sunny side is scorching, so hide in crater shadows.   Venus: thick clouds and acid rain, and it only gets hotter.
//   Jupiter: the giant storm pulls you sideways, and lightning flashes. Saturn: weave through the ice and rock of the rings.
//   Uranus: the planet is tipped on its side, so its rings are gates standing up.   Neptune: the fastest winds push you around.
import { THREE, fbm } from "./engine.js";
import { makeShip, PAINTS, TRAILS } from "./ship.js";

const CFG = {
  mercury: { sky: 0x05060c, fog: 0x05060c, fogD: 260, ground: [[96, 94, 90], [150, 148, 142]], rock: 0x8c8a86, gem: [0.6, 1.8, 3], gemName: "ice", heat: true, sunBig: true, card: "card.mercury" },
  venus: { sky: 0xd9a84a, fog: 0xe0b060, fogD: 95, ground: [[170, 110, 50], [210, 150, 80]], rock: 0xb07a3a, gem: [2.6, 2.2, 0.6], acid: true, heat: true, slowHeat: true, card: "card.venus" },
  jupiter: { sky: 0x3a2414, fog: 0x8a5a34, fogD: 220, ground: "bands", rock: 0xffffff, gem: [3, 1.6, 0.6], pull: true, lightning: true, card: "card.jupiter" },
  saturn: { sky: 0x070912, fog: 0x0a0d1a, fogD: 260, ground: "rings", rock: 0x9aa6b8, gem: [0.7, 1.9, 3], ice: true, bigPlanet: 0xe6cf96, card: "card.saturn" },
  uranus: { sky: 0x0c2a33, fog: 0x2a6f7a, fogD: 230, ground: [[120, 200, 210], [160, 230, 235]], rock: 0xbfeff5, gem: [0.8, 3, 2.6], gates: true, card: "card.uranus" },
  nursery: { sky: 0x14051f, fog: 0x3a1250, fogD: 210, ground: null, rock: 0x2a1a34, gem: [3, 1.1, 2.4], dust: true, finale: "star", card: "card.nursery" },
  neptune: { sky: 0x0a1442, fog: 0x1a2f88, fogD: 230, ground: [[40, 70, 190], [70, 110, 230]], rock: 0xaab8ff, gem: [0.8, 2.2, 3.2], wind: true, card: "card.neptune" },
};

function groundTex(kind, cols) {
  const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d"), img = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = x / 256 * Math.PI * 2, v = y / 256 * Math.PI * 2, n = fbm(Math.cos(u) * 2 + 5, Math.sin(u) * 2, Math.cos(v) * 2 + Math.sin(v) * 2, 5);
    let col;
    if (kind === "bands") { const b = Math.sin(x / 256 * Math.PI * 12 + n * 4); col = b > 0 ? [220 - n * 40, 170 - n * 50, 120 - n * 40] : [245 - n * 30, 225 - n * 30, 200 - n * 30]; }
    else if (kind === "rings") { const b = Math.sin(x / 256 * Math.PI * 22 + n * 2) * 0.5 + 0.5, gap = Math.sin(x / 256 * Math.PI * 6) > 0.85 ? 0.25 : 1; col = [(90 + b * 70) * gap, (80 + b * 60) * gap, (60 + b * 45) * gap]; }
    else col = cols[0].map((a, i) => a + (cols[1][i] - a) * n);
    const i = (y * 256 + x) * 4; img.data[i] = col[0]; img.data[i + 1] = col[1]; img.data[i + 2] = col[2]; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 16); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export default function ({ UI, mode, back, done, planetId }) {
  const little = mode === "little", C = CFG[planetId], id = planetId;
  const { say, sayAll, button, goal, ghostHand, stopHand, winCard, giveCard, sfx, el, hud, player } = UI;
  const SP = (player().space || {});
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(65, 1, 0.1, 1200);
  scene.background = new THREE.Color(C.sky); scene.fog = new THREE.Fog(C.fog, 20, C.fogD);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x404040, 1.6));
  const sunL = new THREE.DirectionalLight(0xffffff, 2.2); sunL.position.set(30, 50, -40); scene.add(sunL);
  const tex = C.ground ? groundTex(C.ground === "bands" || C.ground === "rings" ? C.ground : "plain", C.ground) : new THREE.Texture();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 640), new THREE.MeshStandardMaterial({ map: tex, roughness: 1, transparent: C.ground === "rings", opacity: C.ground === "rings" ? 0.85 : 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, -6, -260); if (C.ground) scene.add(ground);
  // the nursery: glowing gas clouds all around instead of ground
  const clouds = [];
  if (C.dust) {
    const soft = (a, b) => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, a); gr.addColorStop(0.45, b); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); };
    const mats = [soft("rgba(255,120,200,.7)", "rgba(140,40,160,.25)"), soft("rgba(120,170,255,.7)", "rgba(40,60,170,.25)"), soft("rgba(255,180,110,.6)", "rgba(170,70,40,.2)")].map(t => new THREE.SpriteMaterial({ map: t, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    for (let i = 0; i < 40; i++) { const m = new THREE.Sprite(mats[i % 3]); m.position.set((Math.random() - 0.5) * 120, (Math.random() - 0.5) * 60, -Math.random() * 300); m.scale.setScalar(30 + Math.random() * 40); scene.add(m); clouds.push(m); }
  }
  if (C.sunBig) { const s = new THREE.Mesh(new THREE.SphereGeometry(40, 32, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.8, 1.0), fog: false })); s.position.set(140, 90, -500); scene.add(s); }
  if (C.bigPlanet) { const s = new THREE.Mesh(new THREE.SphereGeometry(160, 48, 48), new THREE.MeshStandardMaterial({ color: C.bigPlanet, roughness: 1, fog: false })); s.position.set(-90, 70, -700); scene.add(s); }
  const ship = makeShip(PAINTS.find(p => p.id === (SP.paint || "white")).color); const tr = TRAILS.find(t => t.id === (SP.trail || "blue")); if (tr && tr.color) ship.userData.setTrail(tr.color);
  ship.scale.setScalar(0.8); scene.add(ship);
  camera.position.set(0, 3.5, 11); camera.lookAt(0, 0.5, -20);

  // things that come toward you
  const gemGeo = new THREE.OctahedronGeometry(0.7, 0), gemMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(...C.gem.map(v => v * 0.45)) });
  const rockGeo = new THREE.IcosahedronGeometry(1.4, 0), rockMat = new THREE.MeshStandardMaterial({ color: C.rock, flatShading: true, roughness: 0.9 });
  const shadeMat = new THREE.MeshBasicMaterial({ color: 0x1a2a66, transparent: true, opacity: 0.55, depthWrite: false });
  const acidMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 2.4, 0.2) });
  const gateMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.8, 2.6, 2.6) });
  const things = []; let spawnZ = 0, gemsSpawned = 0;
  function spawn(z) {
    const lane = (Math.random() - 0.5) * 14, hgt = Math.random() * 5 - 1;
    const r = Math.random();
    if (C.heat && !C.slowHeat && r < 0.35) { const m = new THREE.Mesh(new THREE.CircleGeometry(5 + Math.random() * 3, 24), shadeMat); m.rotation.x = -Math.PI / 2; m.position.set(lane, -5.9, z); scene.add(m); things.push({ m, kind: "shade", r: 6 }); return; }
    if (C.gates && r < 0.22) { const m = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.25, 10, 40), gateMat); m.position.set(lane * 0.7, 1, z); scene.add(m); things.push({ m, kind: "gate", r: 3.2 }); return; }
    if (r < (little ? 0.75 : 0.62)) {
      // a little line of gems
      for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(gemGeo, gemMat); m.position.set(lane + Math.sin(k) * 0.6, hgt, z - k * 5); scene.add(m); things.push({ m, kind: "gem" }); gemsSpawned++; }
      return;
    }
    if (C.acid) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 12), acidMat); m.position.set(lane, 10, z); scene.add(m); things.push({ m, kind: "rock", fall: true, r: 1.3 }); return; }
    if (C.lightning && Math.random() < 0.4) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 16, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3, 1.5), transparent: true })); m.position.set(lane, 2, z); scene.add(m); things.push({ m, kind: "rock", bolt: true, r: 1.2 }); return; }
    const m = new THREE.Mesh(rockGeo, rockMat); const s = (C.ice ? 0.6 + Math.random() * 1.8 : 0.8 + Math.random()) * (little ? 0.8 : 1);
    m.scale.setScalar(s); m.position.set(lane, C.ice ? hgt : -5 + s * 1.2, z); m.rotation.set(Math.random() * 3, Math.random() * 3, 0); scene.add(m); things.push({ m, kind: "rock", r: 1.4 * s, spin: Math.random() - 0.5 });
  }
  for (let z = -30; z > -240; z -= 9) spawn(z);
  spawnZ = -240;

  // HUD: gem count, a progress bar, a heat meter where it matters, wind arrows on Neptune
  const gems$ = el("div", "btn dustc"); gems$.style.pointerEvents = "none"; hud.appendChild(gems$);
  const prog = el("div", "prog", "<i></i>"); hud.appendChild(prog);
  const heat$ = C.heat ? el("div", "heat", "<span>🌡️</span><b><i></i></b>") : null; if (heat$) hud.appendChild(heat$);
  const wind$ = C.wind ? el("div", "wind", "") : null; if (wind$) hud.appendChild(wind$);
  button("◀ Back", "back", () => back());

  let state = "intro", t0 = 0, got = 0, heat = 0, hitT = 0, sx = 0, sy = 0.5, vx = 0, vy = 0, drag = null, windF = 0, windT = 3, pullF = 0, box = null, factsSaid = 0, gatesGot = 0;
  const DUR = location.hash.includes("fast") ? 5 : 45, SPEED = little ? 34 : 42;
  const showGems = () => { gems$.innerHTML = `<span style="color:rgb(${C.gem.map(v => Math.min(255, v * 85)).join(",")})">◆</span> ${got}`; };
  showGems();
  const cv = document.querySelector("#stage canvas");
  const pd = e => { drag = { x: e.clientX, y: e.clientY, sx, sy }; stopHand(); if (state === "intro") go(); try { cv.setPointerCapture(e.pointerId); } catch (_) {} };
  const pm = e => { if (!drag) return; sx = Math.max(-8, Math.min(8, drag.sx + (e.clientX - drag.x) / 28)); sy = Math.max(-3, Math.min(5, drag.sy - (e.clientY - drag.y) / 32)); };
  const pu = () => { drag = null; };
  cv.addEventListener("pointerdown", pd); cv.addEventListener("pointermove", pm); cv.addEventListener("pointerup", pu); cv.addEventListener("pointercancel", pu);
  const keys = {}; const kd = e => { keys[e.key] = true; if (state === "intro") go(); }, ku = e => { keys[e.key] = false; }; addEventListener("keydown", kd); addEventListener("keyup", ku);

  function go() { if (state !== "intro") return; state = "run"; t0 = 0; }
  async function intro() {
    goal([{ svg: `<svg viewBox="0 0 40 40"><path d="M20 4l10 16-10 16-10-16z" fill="rgb(${C.gem.map(v => Math.min(255, v * 85)).join(",")})"/></svg>` }], id + ".how");
    await sayAll([id + ".hello", id + ".how"]);
    if (state === "intro") { const c = { x: innerWidth / 2, y: innerHeight * 0.7 }; ghostHand(c, { x: c.x + 120, y: c.y - 30 }); await say("run.start"); go(); }
  }
  async function finish() {
    state = "done";
    if (C.finale === "star") {
      // all the gas you gathered falls together, gets hotter and hotter, and lights up as a brand new star
      say("nursery.ignite");
      const star = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 0.1, 0.1), fog: false }));
      star.position.set(0, 3, -26); scene.add(star);
      const gc = document.createElement("canvas"); gc.width = gc.height = 128; const gg = gc.getContext("2d"), gr = gg.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "rgba(255,250,220,1)"); gr.addColorStop(0.3, "rgba(255,210,120,.5)"); gr.addColorStop(1, "rgba(0,0,0,0)"); gg.fillStyle = gr; gg.fillRect(0, 0, 128, 128);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(gc), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); glow.position.copy(star.position); scene.add(glow);
      await new Promise(res => { const t0 = performance.now(); const step = () => { const u = Math.min(1, (performance.now() - t0) / 3200); star.scale.setScalar(1 + u * 4); const c = u < 0.5 ? [0.5 + u * 2, 0.1 + u * 1.2, 0.08 + u * 0.4] : [1.4 + u * 0.4, 0.6 + u * 0.9, 0.3 + u * 1.0]; star.material.color.setRGB(...c); glow.material.opacity = Math.max(0, u - 0.6) * 0.9; glow.scale.setScalar(12 + u * 14); if (u < 1) requestAnimationFrame(step); else res(); }; step(); });
      await UI.wait(700);
    }
    sfx.win();
    const share = gemsSpawned ? got / Math.max(1, gemsSpawned * 0.85) : 0;
    const stars = little ? (share > 0.55 ? 3 : 2) : share > 0.75 ? 3 : share > 0.45 ? 2 : 1;
    done(stars);
    if (SP) { SP.dust = (SP.dust || 0) + got; UI.persist(); }
    const isNew = giveCard(C.card);
    box = winCard({ stars, card: isNew ? C.card : null, buttons: [["↺ Again", "", () => back(true)], ["✔ Fly on", "go", () => back()]] });
    await say(id + ".win"); if (isNew) { await say("card.new"); await say(C.card); }
  }
  const hitShip = () => { if (hitT > 0) return; hitT = 1.2; sfx.bonk(); const lose = Math.min(got, 3); got -= lose; showGems(); };

  const screen = {
    scene, camera,
    resize() {},
    update(dt, t) {
      const running = state === "run";
      const speed = running ? SPEED : state === "intro" ? 8 : 4;
      tex.offset.y += speed * dt / 40;
      clouds.forEach(c => { c.position.z += speed * dt * 0.6; if (c.position.z > 30) c.position.z -= 330; });
      // steer: keys too, for the laptop
      if (keys.ArrowLeft) sx -= dt * 14; if (keys.ArrowRight) sx += dt * 14; if (keys.ArrowUp) sy += dt * 10; if (keys.ArrowDown) sy -= dt * 10;
      // Neptune's gusts and Jupiter's storm push the ship
      if (running && C.wind) { windT -= dt; if (windT < 0) { windF = (Math.random() < 0.5 ? -1 : 1) * (little ? 5 : 8); windT = 2.5 + Math.random() * 2; say("neptune.gust"); setTimeout(() => (windF = 0), 1600); } sx += windF * dt; wind$.textContent = windF ? (windF > 0 ? "💨 ➡➡➡" : "⬅⬅⬅ 💨") : ""; }
      if (running && C.pull) { pullF = Math.sin(t * 0.7) * (little ? 3 : 5); sx += pullF * dt; }
      sx = Math.max(-8, Math.min(8, sx)); sy = Math.max(-3, Math.min(5, sy));
      vx += (sx - ship.position.x) * Math.min(1, dt * 8); vy += (sy - ship.position.y) * Math.min(1, dt * 8);
      ship.position.x += (sx - ship.position.x) * Math.min(1, dt * 7); ship.position.y += (sy - ship.position.y) * Math.min(1, dt * 7);
      ship.rotation.z = -(sx - ship.position.x) * 0.25 + Math.sin(t * 2) * 0.03; ship.rotation.x = (sy - ship.position.y) * 0.1;
      ship.userData.flame(running ? 1 : 0.4);
      if (hitT > 0) { hitT -= dt; ship.visible = Math.floor(hitT * 12) % 2 === 0; } else ship.visible = true;
      camera.position.x += (ship.position.x * 0.6 - camera.position.x) * Math.min(1, dt * 3); camera.lookAt(ship.position.x * 0.4, 0.5, -20);
      // move everything toward the player
      for (let i = things.length - 1; i >= 0; i--) {
        const o = things[i]; o.m.position.z += speed * dt;
        if (o.kind === "gem") { o.m.rotation.y += dt * 3; if (little && o.m.position.distanceTo(ship.position) < 5) o.m.position.lerp(ship.position, dt * 4); }
        if (o.spin) { o.m.rotation.x += o.spin * dt; o.m.rotation.y += o.spin * dt; }
        if (o.fall) { o.m.position.y -= dt * 7; if (o.m.position.y < -6) o.m.position.y = 10; }
        if (o.bolt) o.m.material.opacity = Math.sin(t * 20 + i) > 0.2 ? 1 : 0.1;
        const dz = Math.abs(o.m.position.z - ship.position.z);
        if (running && dz < 1.6) {
          const d = Math.hypot(o.m.position.x - ship.position.x, o.m.position.y - ship.position.y);
          if (o.kind === "gem" && d < (little ? 2.4 : 1.8)) { got++; showGems(); sfx.ding(); scene.remove(o.m); things.splice(i, 1); continue; }
          if (o.kind === "rock" && d < o.r + 0.6 && !(o.bolt && o.m.material.opacity < 0.5)) hitShip();
          if (o.kind === "gate" && !o.done && d < o.r) { o.done = true; got += 3; gatesGot++; showGems(); sfx.star(); o.m.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 2.5, 0.6) }); }
        }
        if (o.m.position.z > 14) { scene.remove(o.m); things.splice(i, 1); }
      }
      spawnZ += speed * dt; while (spawnZ > -231) { spawnZ -= 9; spawn(-240); }
      // heat: Mercury cools in shade, Venus just keeps heating
      if (C.heat && running) {
        const inShade = things.some(o => o.kind === "shade" && Math.hypot(o.m.position.x - ship.position.x, o.m.position.z - ship.position.z) < o.r);
        heat += (C.slowHeat ? 0.05 : inShade ? -0.35 : 0.16) * dt * (little ? 0.6 : 1); heat = Math.max(0, Math.min(1, heat));
        heat$.querySelector("i").style.width = heat * 100 + "%"; heat$.classList.toggle("hot", heat > 0.75);
        if (heat >= 1 && hitT <= 0) { hitShip(); heat = 0.6; say("run.hot"); }
      }
      if (running) {
        t0 += dt; prog.firstChild.style.width = Math.min(100, t0 / DUR * 100) + "%";
        if (factsSaid === 0 && t0 > 12) { factsSaid = 1; say(id + ".f1"); }
        if (factsSaid === 1 && t0 > 28) { factsSaid = 2; say(id + ".f2"); }
        if (t0 >= DUR) finish();
      }
    },
    dispose() { cv.removeEventListener("pointerdown", pd); cv.removeEventListener("pointermove", pm); cv.removeEventListener("pointerup", pu); cv.removeEventListener("pointercancel", pu); removeEventListener("keydown", kd); removeEventListener("keyup", ku); stopHand(); },
  };
  setTimeout(intro, 50);
  return screen;
}
