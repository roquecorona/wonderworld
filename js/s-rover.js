// Mars rover: drive across the red planet. Tap to jump; Mars has weak gravity, so jumps are huge and floaty.
// Collect rock samples, hop over boulders and craters, and reach the giant volcano Olympus Mons.
import { THREE, fbm } from "./engine.js";

export default function ({ UI, mode, back, done }) {
  const little = mode === "little";
  const { say, sayAll, button, goal, ghostHand, stopHand, winCard, giveCard, sfx, el, hud, player } = UI;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1500);
  scene.background = new THREE.Color(0xe8a070); scene.fog = new THREE.Fog(0xe8a070, 60, 260);
  scene.add(new THREE.HemisphereLight(0xffe2c8, 0x5a2a18, 1.5));
  const sunL = new THREE.DirectionalLight(0xfff0e0, 2.4); sunL.position.set(-20, 40, 30); scene.add(sunL);
  // the ground: a long strip of hills, made fresh as the rover drives
  const H = x => Math.sin(x * 0.05) * 2.2 + Math.sin(x * 0.13 + 1) * 1.1 + fbm(x * 0.03, 1, 1, 3) * 3;
  const SEG = 400, W = 600, groundGeo = new THREE.PlaneGeometry(W, 30, SEG, 4);
  const ground = new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ color: 0xc0603a, roughness: 1, flatShading: true }));
  ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const shapeGround = off => { const p = groundGeo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + off, z = p.getY(i); p.setZ(i, H(x) + (Math.abs(z) > 6 ? fbm(x * 0.2, z * 0.2, 2, 2) * 2 : 0)); } p.needsUpdate = true; groundGeo.computeVertexNormals(); };
  // far hills and Olympus Mons on the horizon, which grows as you get closer
  const olympus = new THREE.Mesh(new THREE.ConeGeometry(120, 40, 48, 1), new THREE.MeshStandardMaterial({ color: 0xa85a3a, roughness: 1, flatShading: true }));
  olympus.position.set(420, 8, -180); scene.add(olympus);
  const crater = new THREE.Mesh(new THREE.CylinderGeometry(14, 10, 4, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0x8a3a22, side: THREE.DoubleSide })); crater.position.set(420, 28, -180); scene.add(crater);
  // the rover
  const rover = new THREE.Group();
  const bodyM = new THREE.MeshStandardMaterial({ color: 0xf2f4f8, roughness: 0.4, metalness: 0.3 }), darkM = new THREE.MeshStandardMaterial({ color: 0x2a2f3a, roughness: 0.6 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.9, 2), bodyM); body.position.y = 1.5; rover.add(body);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.6, 1.4), new THREE.MeshStandardMaterial({ color: 0xff8a3d })); deck.position.set(-0.8, 2.2, 0); rover.add(deck);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.6), darkM); mast.position.set(1, 2.7, 0.5); rover.add(mast);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.35, 0.4), bodyM); head.position.set(1.1, 3.5, 0.5); rover.add(head);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 2, 3) })); eye.position.set(1.42, 3.52, 0.5); rover.add(eye);
  const panel = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.06, 2.6), new THREE.MeshStandardMaterial({ color: 0x2a4a9a, metalness: 0.6, roughness: 0.3 })); panel.position.set(-0.6, 2.05, 0); rover.add(panel);
  const wheels = [];
  [-1.2, 0, 1.2].forEach(x => [-1.1, 1.1].forEach(z => { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.4, 16), darkM); w.rotation.x = Math.PI / 2; w.position.set(x, 0.5, z); rover.add(w); wheels.push(w); }));
  scene.add(rover);

  // samples (glowing rocks) and obstacles (boulders)
  const things = [];
  const gemM = new THREE.MeshStandardMaterial({ color: 0xff5a3a, emissive: 0xff3a1a, emissiveIntensity: 0.7, flatShading: true });
  const boulderM = new THREE.MeshStandardMaterial({ color: 0x7a3a24, flatShading: true, roughness: 1 });
  let nextX = 30;
  function spawnAhead(x) {
    while (nextX < x + 140) {
      const r = Math.random();
      if (r < 0.55) { const n = 1 + Math.floor(Math.random() * 3), high = Math.random() < 0.5; for (let k = 0; k < n; k++) { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.6, 0), gemM); m.position.set(nextX + k * 3, H(nextX + k * 3) + (high ? 7 + k * 1.5 : 1.4), 0); scene.add(m); things.push({ m, kind: "gem" }); } }
      else { const s = little ? 1.1 : 1.3 + Math.random() * 0.6; const m = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), boulderM); m.position.set(nextX, H(nextX) + s * 0.6, 0); m.rotation.set(Math.random() * 3, Math.random() * 3, 0); scene.add(m); things.push({ m, kind: "rock", r: s }); }
      nextX += 14 + Math.random() * 12;
    }
  }
  const gems$ = el("div", "btn dustc"); gems$.style.pointerEvents = "none"; hud.appendChild(gems$);
  const prog = el("div", "prog", "<i></i>"); hud.appendChild(prog);
  button("◀ Back", "back", () => back());

  let state = "intro", x = 0, y = H(0), vy = 0, onGround = true, got = 0, hitT = 0, box = null, factsSaid = 0, dist = 0;
  const GOAL = location.hash.includes("fast") ? 40 : 380, G = 3.7, JUMP = 11, SPEED = little ? 10 : 13;
  const showGems = () => { gems$.innerHTML = `<span style="color:#ff6a3a">◆</span> ${got}`; }; showGems();
  const cv = document.querySelector("#stage canvas");
  const jump = () => { stopHand(); if (state === "intro") { state = "run"; } if (state === "run" && onGround) { vy = JUMP; onGround = false; sfx.whoosh(); } };
  const pd = e => jump(); const kd = e => { if (e.key === " " || e.key === "ArrowUp") jump(); };
  cv.addEventListener("pointerdown", pd); addEventListener("keydown", kd);
  async function intro() {
    goal([{ svg: `<svg viewBox="0 0 40 40"><rect x="6" y="14" width="26" height="10" rx="3" fill="#f2f4f8"/><circle cx="11" cy="28" r="4" fill="#2a2f3a"/><circle cx="27" cy="28" r="4" fill="#2a2f3a"/></svg>` }, { svg: `<svg viewBox="0 0 40 40"><path d="M20 6l12 10-5 16H13L8 16z" fill="#ff5a3a"/></svg>` }], "mars.how");
    await sayAll(["mars.hello", "mars.how"]);
    if (state === "intro") { const c = { x: innerWidth / 2, y: innerHeight / 2 }; ghostHand(c, c); await UI.wait(1500); if (state === "intro") state = "run"; }
  }
  async function finish() {
    state = "done"; sfx.win();
    const stars = little ? (got > 6 ? 3 : 2) : got > 16 ? 3 : got > 8 ? 2 : 1;
    done(stars); const SP = player().space; if (SP) { SP.dust = (SP.dust || 0) + got; UI.persist(); }
    const isNew = giveCard("card.mars");
    box = winCard({ stars, card: isNew ? "card.mars" : null, buttons: [["↺ Again", "", () => back(true)], ["✔ Fly on", "go", () => back()]] });
    await say("mars.win"); if (isNew) { await say("card.new"); await say("card.mars"); }
  }
  shapeGround(0);
  let shaped = 0;
  const screen = {
    scene, camera, resize() {},
    update(dt, t) {
      if (state === "run") x += SPEED * dt; else if (state === "intro") x += 0;
      // gravity on Mars is weak: the jump hangs in the air
      if (!onGround) { vy -= G * 1.9 * dt; y += vy * dt; if (y <= H(x)) { y = H(x); vy = 0; onGround = true; } }
      else y = H(x);
      rover.position.set(x, y, 0);
      const slope = (H(x + 1) - H(x - 1)) / 2; rover.rotation.z = onGround ? Math.atan(slope) : rover.rotation.z * 0.98 + 0.002;
      wheels.forEach(w => (w.rotation.y += dt * (state === "run" ? 8 : 0)));
      if (hitT > 0) { hitT -= dt; rover.visible = Math.floor(hitT * 12) % 2 === 0; } else rover.visible = true;
      // the ground follows the rover
      if (Math.abs(x - shaped) > 60) { shaped = Math.round(x); shapeGround(shaped); }
      ground.position.x = shaped;
      spawnAhead(x);
      for (let i = things.length - 1; i >= 0; i--) {
        const o = things[i]; if (o.kind === "gem") o.m.rotation.y += dt * 2;
        const d = o.m.position.distanceTo(rover.position.clone().add(new THREE.Vector3(0, 1.4, 0)));
        if (state === "run" && o.kind === "gem" && d < (little ? 2.8 : 2.2)) { got++; showGems(); sfx.ding(); scene.remove(o.m); things.splice(i, 1); continue; }
        if (state === "run" && o.kind === "rock" && hitT <= 0 && Math.abs(o.m.position.x - x) < o.r + 1 && y < o.m.position.y + o.r * 0.5) { hitT = 1.2; sfx.bonk(); got = Math.max(0, got - 2); showGems(); }
        if (o.m.position.x < x - 40) { scene.remove(o.m); things.splice(i, 1); }
      }
      camera.position.set(x + 6, y + 6, 26); camera.lookAt(x + 8, y + 2.5, 0);
      if (state === "run") {
        dist = x; prog.firstChild.style.width = Math.min(100, dist / GOAL * 100) + "%";
        olympus.position.x = x + 420 - dist * 0.55; crater.position.x = olympus.position.x;
        if (factsSaid === 0 && dist > 90) { factsSaid = 1; say("mars.f1"); }
        if (factsSaid === 1 && dist > 230) { factsSaid = 2; say("mars.f2"); }
        if (dist >= GOAL) finish();
      }
    },
    dispose() { cv.removeEventListener("pointerdown", pd); removeEventListener("keydown", kd); stopHand(); },
  };
  setTimeout(intro, 50);
  return screen;
}
