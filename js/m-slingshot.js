// Rocket slingshot: pull back, let go, and gravity bends the path. Teaches that gravity is a pull and that bigger things pull harder.
import { THREE, planet, starfield, rocket, goldStar, goalRing, fitView, pointerOnPlane, renderer, screenPos } from "./engine.js";

// levels checked by simulation: each can be won, and level 3 is only won by curving round the Moon
const LEVELS = [
  { line: "sling.goal1", moon: null, ring: [6, 2.5], star: [2.5, 2.0], card: "card.gravity" },
  { line: "sling.goal2", moon: [3.2, 3.2], ring: [9, 3], star: [4.8, 1.2], card: "card.moon" },
  { line: "sling.goal3", moon: [3, 2], ring: [5.9, 3.3], star: [3.0, 4.0], card: null },
];

export default function ({ UI, mode, back, done }) {
  const little = mode === "little";
  const { say, sayAll, button, goal, ICON, ghostHand, stopHand, winCard, giveCard, sfx, el, hud } = UI;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(45, 1, 0.1, 2000);
  starfield(scene);
  scene.add(new THREE.AmbientLight(0x3a4a77, 0.7));
  const light = new THREE.DirectionalLight(0xfff4e6, 3.4); light.position.set(6, 8, 20); scene.add(light);
  const START = new THREE.Vector3(-4.4, -1.2, 0), EARTH = { pos: new THREE.Vector3(-9, -4.5, 0), r: 4.2, mu: 26 };
  const earth = planet(EARTH.r, "earth", { clouds: true, atmo: 0x5ab0ff, tilt: 0.41, w: 768 }); earth.position.copy(EARTH.pos); scene.add(earth);
  const moon = planet(1.1, "rock"); scene.add(moon);
  const pullZone = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.03, 8, 96), new THREE.MeshBasicMaterial({ color: 0x8fa0ff, transparent: true, opacity: 0.35 })); moon.add(pullZone);
  const ringR = little ? 1.6 : 1.05;
  const ring = goalRing(ringR); ring.rotation.y = -0.35; scene.add(ring);
  const star = goldStar(); scene.add(star);
  const ship = rocket(); ship.scale.setScalar(0.6); scene.add(ship);
  const dotGeo = new THREE.SphereGeometry(0.08, 10, 10), dots = [];
  for (let i = 0; i < 60; i++) { const d = new THREE.Mesh(dotGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.2, 0.7), transparent: true, opacity: 1 - i / 64 })); d.visible = false; scene.add(d); dots.push(d); }
  const band = new THREE.Line(new THREE.BufferGeometry().setFromPoints([START, START]), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 })); scene.add(band);
  const trail = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: new THREE.Color(2, 1.2, 0.5), transparent: true, opacity: 0.6 })); scene.add(trail);
  const moonLabel = el("div", "label", "Moon"); hud.appendChild(moonLabel);
  const earthLabel = el("div", "label", "Earth"); hud.appendChild(earthLabel);
  button("◀ Back", "back", () => back());

  let L = 0, lv = LEVELS[0], MOON = null, state = "intro", pull = new THREE.Vector3(), pos = START.clone(), vel = new THREE.Vector3();
  let tries = 0, gotStar = false, trailPts = [], flightT = 0, nearMoon = false, toldCurve = false, completed = 0, dragging = false, box = null, demo = true;
  const bodies = () => (MOON ? [EARTH, MOON] : [EARTH]);
  const a = new THREE.Vector3();
  const accel = (p, out) => { out.set(0, 0, 0); for (const b of bodies()) { const d = b.pos.clone().sub(p), r2 = Math.max(d.lengthSq(), 0.5); out.addScaledVector(d.normalize(), b.mu / r2); } return out; };
  const launchVel = p => p.clone().multiplyScalar(3.1).clampLength(0, 12);

  function setLevel(i) {
    L = i; lv = LEVELS[i]; tries = 0; if (box) { box.remove(); box = null; }
    MOON = lv.moon ? { pos: new THREE.Vector3(lv.moon[0], lv.moon[1], 0), r: 1.1, mu: 11 } : null;
    moon.visible = !!MOON; moonLabel.style.display = MOON ? "" : "none"; if (MOON) moon.position.copy(MOON.pos);
    ring.position.set(lv.ring[0], lv.ring[1], 0);
    star.position.set(lv.star[0], lv.star[1], 0);
    resetShot();
    goal([{ svg: ICON.rocket }, { svg: ICON.ring }], lv.line);
    const lines = i === 0 ? ["sling.teach", "sling.how", lv.line] : [lv.line];
    state = "aim";
    sayAll(lines);
    if (demo) showDemo();
  }
  function showDemo() {
    const p0 = screenPos(ship, camera), dir = new THREE.Vector3(lv.ring[0], lv.ring[1], 0).sub(START).normalize();
    const p1 = screenPos({ getWorldPosition: v => v.copy(START).addScaledVector(dir, -2.6) }, camera);
    ghostHand(p0, p1);
  }
  function resetShot() {
    state = "aim"; pos.copy(START); vel.set(0, 0, 0); pull.set(0, 0, 0); gotStar = false; star.visible = true; trailPts = []; trail.geometry.setFromPoints([START, START]); nearMoon = false;
  }
  function win() {
    state = "done"; sfx.win(); completed = Math.max(completed, L + 1); done(Math.min(3, completed));
    const stars = little ? 2 + (gotStar ? 1 : 0) : 1 + (gotStar ? 1 : 0) + (tries <= 2 ? 1 : 0);
    const isNew = lv.card && giveCard(lv.card);
    const last = L === LEVELS.length - 1;
    box = winCard({ stars, card: isNew ? lv.card : null, buttons: [["↺ Again", "", () => setLevel(L)], last ? ["✔ Done", "go", () => back()] : ["Next ▶", "go", () => setLevel(L + 1)]] });
    (async () => { await say("sling.win"); if (isNew) { await UI.wait(300); await say("card.new"); await say(lv.card); } })();
  }
  function fail(line) { state = "done"; sfx.bonk(); say(line); setTimeout(() => { if (state === "done" && !box) resetShot(); }, 2200); }

  // pulling back the rocket
  const cv = renderer.domElement;
  const down = e => { if (state !== "aim") return; dragging = true; demo = false; stopHand(); try { cv.setPointerCapture(e.pointerId); } catch (_) {} };
  const move = e => { if (!dragging) return; const w = pointerOnPlane(e, camera); if (w) pull.copy(START).sub(w).clampLength(0, 3.8); };
  const up = () => {
    if (!dragging) return; dragging = false;
    if (pull.length() < 0.4) { pull.set(0, 0, 0); return; }
    vel.copy(launchVel(pull)); state = "fly"; flightT = 0; tries++; dots.forEach(d => (d.visible = false)); sfx.launch();
  };
  cv.addEventListener("pointerdown", down); cv.addEventListener("pointermove", move); cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);

  const screen = {
    scene, camera,
    resize() { fitView(camera, 12.6, 8.4, 0.6, 0.6); },
    update(dt, t) {
      earth.userData.body.rotation.y += dt * 0.05; earth.userData.clouds.rotation.y += dt * 0.07; moon.userData.body.rotation.y += dt * 0.05;
      ring.userData.inner.rotation.z += dt * 0.8; star.rotation.y += dt * 2; pullZone.material.opacity = 0.25 + Math.sin(t * 3) * 0.1;
      const lp = (d, o, dy) => { const p = screenPos(o, camera, dy); d.style.left = p.x + "px"; d.style.top = p.y + "px"; };
      lp(moonLabel, moon, 1.5); lp(earthLabel, earth, 4.6);
      if (state === "aim") {
        pos.copy(START).addScaledVector(pull, -0.35);
        band.geometry.setFromPoints([START, pos]);
        const p = START.clone(), v = launchVel(pull), show = pull.length() > 0.4, n = little ? 60 : 24;
        for (let i = 0; i < dots.length; i++) {
          for (let k = 0; k < 4; k++) { v.addScaledVector(accel(p, a), 0.012); p.addScaledVector(v, 0.012); }
          dots[i].visible = show && i < n; dots[i].position.copy(p);
        }
        const dir = pull.length() > 0.1 ? pull.clone().normalize() : new THREE.Vector3(1, 0.6, 0).normalize();
        ship.position.copy(pos); ship.lookAt(pos.clone().add(dir)); ship.rotateX(Math.PI / 2); ship.userData.flicker(false);
      } else if (state === "fly") {
        band.geometry.setFromPoints([START, START]);
        flightT += dt;
        const steps = 8, h = dt / steps;
        for (let k = 0; k < steps; k++) {
          vel.addScaledVector(accel(pos, a), h);
          if (little) { const d = ring.position.clone().sub(pos), dl = d.length(); if (dl < 3) vel.addScaledVector(d.normalize(), (3 - dl) * 4 * h); }   // a gentle magnet for small hands
          pos.addScaledVector(vel, h);
        }
        ship.position.copy(pos); ship.lookAt(pos.clone().add(vel)); ship.rotateX(Math.PI / 2); ship.userData.flicker(true);
        trailPts.push(pos.clone()); if (trailPts.length > 140) trailPts.shift(); if (trailPts.length > 1) trail.geometry.setFromPoints(trailPts);
        if (MOON && pos.distanceTo(MOON.pos) < 2.6) nearMoon = true;
        if (star.visible && pos.distanceTo(star.position) < (little ? 1.2 : 0.8)) { star.visible = false; gotStar = true; sfx.star(); say("sling.star"); }
        if (pos.distanceTo(ring.position) < ringR) win();
        else if (pos.distanceTo(EARTH.pos) < EARTH.r || (MOON && pos.distanceTo(MOON.pos) < MOON.r)) fail("sling.bonk");
        else if (Math.abs(pos.x) > 22 || Math.abs(pos.y) > 13 || flightT > 9) fail("sling.lost");
        else if (nearMoon && !toldCurve && MOON && pos.distanceTo(MOON.pos) > 3) { toldCurve = true; say("sling.curve"); }
      }
    },
    dispose() { cv.removeEventListener("pointerdown", down); cv.removeEventListener("pointermove", move); cv.removeEventListener("pointerup", up); cv.removeEventListener("pointercancel", up); stopHand(); },
  };
  screen.resize();
  setTimeout(() => setLevel(0), 50);
  return screen;
}
