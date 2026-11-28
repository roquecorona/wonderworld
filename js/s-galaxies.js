// Galaxies: our galaxy, the Milky Way, seen from far outside. Find the giant black hole at its center, find our Sun
// out in one of the arms, then zoom way out and find our neighbor galaxy, Andromeda.
import { THREE, starfield, renderer, screenPos } from "./engine.js";

function spiral(n, R, arms, tint, tight = 0.11) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const arm = i % arms, r = Math.pow(Math.random(), 0.8) * R, spread = (Math.random() - 0.5) * (r < R * 0.15 ? 6 : 0.55), a = r * tight * 60 / R + arm * Math.PI * 2 / arms + spread;
    pos.set([Math.cos(a) * r, (Math.random() - 0.5) * (R * 0.1) * (1 - r / R), Math.sin(a) * r], i * 3);
    const k = r / R, d = 0.32; col.set([(1.5 - k * 0.8) * tint[0] * d, (1.25 - k * 0.35) * tint[1] * d, (0.7 + k * 1.1) * tint[2] * d], i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ size: R / 70, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
}
function glowTex(a, b) { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, a); gr.addColorStop(0.35, b); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); }

export default function ({ UI, mode, back, done }) {
  const little = mode === "little";
  const { say, sayAll, button, goal, ghostHand, stopHand, winCard, giveCard, sfx, el, hud } = UI;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.1, 20000);
  starfield(scene, { count: 2500 });
  // the Milky Way
  const milky = new THREE.Group(); milky.add(spiral(16000, 60, 4, [1, 1, 1]));
  const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex("rgba(255,240,210,1)", "rgba(255,190,90,.5)"), blending: THREE.AdditiveBlending, depthWrite: false })); core.scale.setScalar(18); core.material.opacity = 0.8; milky.add(core);
  const hole = new THREE.Mesh(new THREE.SphereGeometry(0.9, 20, 20), new THREE.MeshBasicMaterial({ color: 0 })); milky.add(hole);
  milky.rotation.x = 0.9; scene.add(milky);
  // our Sun: a small yellow star about two thirds of the way out, in an arm
  const sunMark = new THREE.Group(); const sunDot = new THREE.Mesh(new THREE.SphereGeometry(little ? 1.3 : 0.8, 16, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.6, 0.6) })); sunMark.add(sunDot);
  const sunRing = new THREE.Mesh(new THREE.RingGeometry(2.4, 2.9, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 2.2, 0.5), transparent: true, side: THREE.DoubleSide })); sunRing.visible = false; sunMark.add(sunRing);
  sunMark.position.set(Math.cos(38 * 0.11) * 38, 0.4, Math.sin(38 * 0.11) * 38);   // on an arm, about two thirds of the way out milky.add(sunMark);
  // other galaxies, far away, and Andromeda, the big spiral neighbor
  const andro = new THREE.Group(); andro.add(spiral(12000, 75, 2, [1.05, 0.95, 1.1], 0.09)); const ac = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex("rgba(255,235,220,1)", "rgba(255,180,120,.45)"), blending: THREE.AdditiveBlending, depthWrite: false })); ac.scale.setScalar(34); andro.add(ac);
  andro.position.set(700, 160, -900); andro.rotation.set(1.2, 0, 0.5); andro.visible = false; scene.add(andro);
  const others = [];
  [[-650, -120, -800, [1.3, 1, 0.7]], [300, -300, -1300, [0.8, 1, 1.4]], [-300, 330, -1100, [1.2, 1.1, 1]]].forEach(([x, y, z, tint], i) => {
    const o = new THREE.Group(); if (i === 1) o.add(spiral(5000, 40, 3, tint)); else { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex("rgba(255,230,200,1)", "rgba(200,140,90,.4)"), blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.set(70, 45, 1); o.add(s); }
    o.position.set(x, y, z); o.visible = false; scene.add(o); others.push(o);
  });
  const label = el("div", "label", ""); hud.appendChild(label); label.style.display = "none";
  button("◀ Back", "back", () => back());

  let round = 0, busy = true, camTarget = { pos: new THREE.Vector3(0, 70, 95), look: new THREE.Vector3(0, 0, 0) }, box = null, tries = 0;
  camera.position.set(0, 160, 260); camera.lookAt(0, 0, 0);
  const ROUNDS = [
    { line: "gal.center", yes: "gal.centeryes", target: hole, r: little ? 120 : 80 },
    { line: "gal.sun", yes: "gal.sunyes", target: sunDot, r: little ? 90 : 55 },
    { line: "gal.andro", yes: "gal.androyes", target: ac, r: little ? 150 : 110 },
  ];
  async function begin(i) {
    round = i; busy = true; tries = 0;
    if (i === 2) { camTarget = { pos: new THREE.Vector3(-80, 200, 900), look: new THREE.Vector3(150, 40, -500) }; andro.visible = true; others.forEach(o => (o.visible = true)); }
    goal([{ svg: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="12" fill="none" stroke="#ffd84a" stroke-width="3"/><path d="M20 4v8M20 28v8M4 20h8M28 20h8" stroke="#ffd84a" stroke-width="3"/></svg>` }], ROUNDS[i].line);
    if (i === 0) await sayAll(["gal.hello", ROUNDS[0].line]); else await say(ROUNDS[i].line);
    busy = false;
  }
  async function found() {
    busy = true; sfx.star(); stopHand();
    const R = ROUNDS[round];
    if (round === 0) { camTarget = { pos: new THREE.Vector3(0, 22, 32), look: new THREE.Vector3(0, 0, 0) }; label.innerHTML = "Giant black hole"; label.style.display = ""; label.dataset.t = "hole"; }
    if (round === 1) { sunRing.visible = true; const w = sunMark.getWorldPosition(new THREE.Vector3()); camTarget = { pos: w.clone().add(new THREE.Vector3(0, 30, 40)), look: w }; label.innerHTML = "☀️ You are here!"; label.style.display = ""; label.dataset.t = "sun"; }
    if (round === 2) { camTarget = { pos: andro.position.clone().add(new THREE.Vector3(0, 60, 260)), look: andro.position.clone() }; label.innerHTML = "Andromeda"; label.style.display = ""; label.dataset.t = "andro"; }
    await say(R.yes);
    done(round + 1);
    if (round < 2) { await UI.wait(500); if (round === 0) camTarget = { pos: new THREE.Vector3(0, 70, 95), look: new THREE.Vector3(0, 0, 0) }; label.style.display = "none"; begin(round + 1); return; }
    sfx.win();
    const n1 = giveCard("card.milkyway"), n2 = giveCard("card.andromeda");
    box = winCard({ stars: 3, card: n1 ? "card.milkyway" : n2 ? "card.andromeda" : null, buttons: [["↺ Again", "", () => back(true)], ["✔ Fly on", "go", () => back()]] });
    await say("gal.win"); if (n1) { await say("card.new"); await say("card.milkyway"); }
  }
  const cv = renderer.domElement;
  const pd = e => {
    if (busy || box) return;
    const R = ROUNDS[round], p = screenPos(R.target, camera);
    if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < R.r) found();
    else { tries++; sfx.bonk(); say(tries > 1 && little ? "gal.hint" : "gal.try"); if (tries > 1) { ghostHand(p, p); } }
  };
  cv.addEventListener("pointerdown", pd);
  setTimeout(() => begin(0), 50);
  return {
    scene, camera, resize() {},
    update(dt, t) {
      milky.rotation.y += dt * 0.03; andro.rotation.z += dt * 0.01;
      camera.position.lerp(camTarget.pos, Math.min(1, dt * 1.2));
      const look = new THREE.Vector3(); camera.getWorldDirection(look); const want = camTarget.look.clone().sub(camera.position).normalize(); look.lerp(want, Math.min(1, dt * 2)); camera.lookAt(camera.position.clone().add(look));
      sunDot.scale.setScalar(1 + Math.sin(t * 5) * (little ? 0.35 : 0.2)); sunRing.rotation.z += dt;
      if (label.style.display !== "none") { const o = label.dataset.t === "hole" ? hole : label.dataset.t === "sun" ? sunDot : ac; const p = screenPos(o, camera, label.dataset.t === "andro" ? 60 : 3); label.style.left = p.x + "px"; label.style.top = p.y + "px"; }
    },
    dispose() { cv.removeEventListener("pointerdown", pd); stopHand(); },
  };
}
