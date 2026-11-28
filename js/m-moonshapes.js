// Moon shapes: drag the Moon round the Earth while the Sun shines from one side; a window shows the Moon as seen from Earth.
import { THREE, planet, starfield, sun, renderer, screenPos, gameH } from "./engine.js";

// angle 0 = Moon on the far side of Earth from the Sun (full); PI = between Earth and Sun (new)
const TASKS = [
  { line: "moon.full", shape: "full", ok: a => Math.abs(a) < 0.32, explain: "moon.fullexplain" },
  { line: "moon.half", shape: "half", ok: a => Math.abs(Math.abs(a) - Math.PI / 2) < 0.3 },
  { line: "moon.crescent", shape: "crescent", ok: a => Math.abs(a) > Math.PI - 1.15 && Math.abs(a) < Math.PI - 0.45 },
  { line: "moon.new", shape: "new", ok: a => Math.abs(a) > Math.PI - 0.3, explain: "moon.newexplain" },
];

export default function ({ UI, mode, back, done }) {
  const little = mode === "little";
  const { say, sayAll, button, goal, moonIcon, ICON, ghostHand, stopHand, winCard, giveCard, sfx, el, hud } = UI;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(45, 1, 0.1, 2000);
  starfield(scene);
  scene.add(new THREE.AmbientLight(0x2a3555, 0.12));
  const S = sun(4); S.position.set(-24, 0, 0); scene.add(S);
  const light = new THREE.DirectionalLight(0xfff4e0, 4.2); light.position.set(-30, 0, 0); scene.add(light);
  const earth = planet(1.8, "earth", { clouds: true, atmo: 0x5ab0ff }); scene.add(earth);
  const ORBIT = 6.5, moon = planet(0.75, "rock"); scene.add(moon);
  const path = new THREE.Mesh(new THREE.TorusGeometry(ORBIT, 0.04, 8, 160), new THREE.MeshBasicMaterial({ color: 0x8fa0ff, transparent: true, opacity: 0.45 }));
  path.rotation.x = Math.PI / 2; scene.add(path);
  // sunlight arrows from the left
  const arrows = new THREE.Group();
  for (let i = -3; i <= 3; i++) {
    const a = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(-15, 0.2, i * 2.6), 4, 0xffd84a, 0.7, 0.5);
    a.line.material.transparent = true; a.line.material.opacity = 0.6; arrows.add(a);
  }
  scene.add(arrows);
  // a glow ring that says "drag me"
  const grab = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.25, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2, 0.8), transparent: true, opacity: 0.6, side: THREE.DoubleSide }));
  grab.rotation.x = -Math.PI / 2; scene.add(grab);
  // the view from Earth
  const eyeCam = new THREE.PerspectiveCamera(22, 1, 0.1, 100);
  const inset = el("div", "inset", `<div class="win2"></div><div>Moon from Earth</div>`); hud.appendChild(inset);
  const sunL = el("div", "label", "☀️ Sun"); hud.appendChild(sunL);
  const earthL = el("div", "label", "Earth"); hud.appendChild(earthL);
  button("◀ Back", "back", () => back());

  let ang = 2.2, task = 0, busy = true, dragging = false, box = null, held = 0;
  const setMoon = () => { moon.position.set(Math.cos(ang) * ORBIT, 0, Math.sin(ang) * ORBIT); grab.position.copy(moon.position); };
  setMoon();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hit = new THREE.Vector3();
  const toPlane = e => { ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / gameH()) * 2 + 1); ray.setFromCamera(ndc, camera); return ray.ray.intersectPlane(plane, hit); };

  async function begin(i) {
    task = i; busy = true; held = 0; const t = TASKS[i];
    goal([{ svg: ICON.moon }, { svg: moonIcon(t.shape) }], t.line);
    if (i === 0) await sayAll(["moon.teach", "moon.how", t.line]); else { await say("moon.next"); await say(t.line); }
    busy = false;
    if (i === 0) { const p = screenPos(moon, camera), q = screenPos({ getWorldPosition: v => v.set(Math.cos(ang - 1.2) * ORBIT, 0, Math.sin(ang - 1.2) * ORBIT) }, camera); ghostHand(p, q); }
  }
  async function solved() {
    busy = true; sfx.star(); stopHand(); const t = TASKS[task];
    await say("moon.yes"); if (t.explain) await say(t.explain);
    done(Math.min(3, task + 1));
    if (task < TASKS.length - 1) { await UI.wait(300); begin(task + 1); return; }
    sfx.win();
    const isNew = giveCard("card.phases");
    box = winCard({ stars: 3, card: isNew ? "card.phases" : null, buttons: [["↺ Again", "", () => { box.remove(); box = null; begin(0); }], ["✔ Done", "go", () => back()]] });
    if (isNew) { await say("card.new"); await say("card.phases"); }
  }

  const cv = renderer.domElement;
  const down = e => { const p = toPlane(e); if (p && p.distanceTo(moon.position) < (little ? 3 : 2.2)) { dragging = true; stopHand(); try { cv.setPointerCapture(e.pointerId); } catch (_) {} } };
  const move = e => { if (!dragging) return; const p = toPlane(e); if (p) { ang = Math.atan2(p.z, p.x); setMoon(); } };
  const up = () => { dragging = false; };
  cv.addEventListener("pointerdown", down); cv.addEventListener("pointermove", move); cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);

  const screen = {
    scene, camera,
    resize() { const tn = Math.tan(THREE.MathUtils.degToRad(22.5)); const d = Math.max(9 / tn, 17 / (tn * camera.aspect)); camera.position.set(-3.5, d * 0.92, d * 0.4); camera.lookAt(-3.5, 0, 0.5); },
    update(dt, t) {
      earth.userData.body.rotation.y += dt * 0.2; earth.userData.clouds.rotation.y += dt * 0.25;
      moon.lookAt(earth.position);   // the Moon always shows Earth the same face
      grab.material.opacity = dragging ? 0.9 : 0.35 + Math.sin(t * 4) * 0.25;
      const lp = (d, o, dy) => { const p = screenPos(o, camera, dy); d.style.left = p.x + "px"; d.style.top = p.y + "px"; };
      lp(sunL, S, 5); lp(earthL, earth, 2.6);
      // a phase counts only after it has been held for a moment, so sweeping past does not win
      if (!busy && !box) { if (TASKS[task].ok(ang)) { held += dt; if (held > (dragging ? 0.5 : 0.15)) solved(); } else held = 0; }
    },
    afterRender(r) {
      const rect = inset.firstChild.getBoundingClientRect(), W = r.domElement.clientWidth, H = r.domElement.clientHeight;
      const dir = moon.position.clone().normalize();
      eyeCam.position.copy(dir).multiplyScalar(1.9); eyeCam.up.set(0, 1, 0); eyeCam.lookAt(moon.position);
      eyeCam.aspect = rect.width / rect.height; eyeCam.updateProjectionMatrix();
      r.setScissorTest(true); r.setScissor(rect.left, H - rect.bottom, rect.width, rect.height); r.setViewport(rect.left, H - rect.bottom, rect.width, rect.height);
      grab.visible = path.visible = arrows.visible = S.visible = false;
      r.render(scene, eyeCam);
      grab.visible = path.visible = arrows.visible = S.visible = true;
      r.setScissorTest(false); r.setViewport(0, 0, W, H);
    },
    dispose() { cv.removeEventListener("pointerdown", down); cv.removeEventListener("pointermove", move); cv.removeEventListener("pointerup", up); cv.removeEventListener("pointercancel", up); stopHand(); },
  };
  screen.resize();
  setTimeout(() => begin(0), 50);
  return screen;
}
