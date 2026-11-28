// Day and night: spin the Earth to wake Maya up, put her to bed, then see that Leo, on the far side, has the opposite.
import { THREE, planet, starfield, sun, renderer, screenPos } from "./engine.js";

function house(roofColor) {
  const g = new THREE.Group();
  const wall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 0.45), new THREE.MeshStandardMaterial({ color: 0xffe2a8, roughness: 0.8 }));
  wall.position.y = 0.2; g.add(wall);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.32, 4), new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.7 }));
  roof.position.y = 0.56; roof.rotation.y = Math.PI / 4; g.add(roof);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.14), new THREE.MeshBasicMaterial({ color: 0x334055 }));
  win.position.set(0, 0.24, 0.226); g.add(win);
  const tree = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), new THREE.MeshStandardMaterial({ color: 0x3f9a3a })); tree.position.set(0.42, 0.3, 0); g.add(tree);
  g.userData.win = win; g.scale.setScalar(2);
  return g;
}

export default function ({ UI, mode, back, done }) {
  const little = mode === "little";
  const { say, sayAll, button, goal, ICON, ghostHand, stopHand, winCard, giveCard, sfx, el, hud } = UI;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, 0.1, 2000);
  starfield(scene);
  scene.add(new THREE.AmbientLight(0x30406a, 0.35));
  const S = sun(3.2); S.position.set(-15, 0.5, -2); scene.add(S);
  const light = new THREE.DirectionalLight(0xfff4e0, 4); light.position.copy(S.position); scene.add(light);
  // sun rays streaming toward Earth
  const rays = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(6, 0.06), new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 1.6, 0.6), transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }));
    r.position.set(-9, -2.4 + i * 0.8, 0); rays.add(r);
  }
  scene.add(rays);
  const R = 3.6, earth = planet(R, "earth", { clouds: true, atmo: 0x5ab0ff, w: 768 }); earth.position.set(2, 0, 0); scene.add(earth);
  const body = earth.userData.body;
  const maya = house(0xe8432e), leo = house(0x4e7cff);
  const put = (h, lon) => { const n = new THREE.Vector3(Math.cos(lon), 0.18, Math.sin(lon)).normalize(); h.position.copy(n).multiplyScalar(R * 0.99); h.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n); body.add(h); };
  put(maya, 0.6); put(leo, 0.6 + Math.PI);
  leo.visible = false;
  const mayaL = el("div", "label", ""), leoL = el("div", "label", ""); hud.appendChild(mayaL); hud.appendChild(leoL); leoL.style.display = "none";
  button("◀ Back", "back", () => back());

  // is a house in daylight? compare its "up" with the direction to the Sun
  const sunDir = () => S.position.clone().sub(earth.position).normalize();
  const light01 = h => { const n = new THREE.Vector3(0, 1, 0).applyQuaternion(h.getWorldQuaternion(new THREE.Quaternion())); return n.dot(sunDir()); };
  const isDay = h => light01(h) > 0.35, isNight = h => light01(h) < -0.25;

  let step = 0, spin = 0, vel = 0, dragging = false, lastX = 0, busy = true, box = null;
  body.rotation.y = 0;    // Maya starts facing away from the Sun (night)
  const steps = [
    { line: "day.goal1", icons: () => [{ svg: ICON.spin }, { svg: ICON.house }, { svg: ICON.sun }], test: () => isDay(maya), reply: "day.morning" },
    { line: "day.goal2", icons: () => [{ svg: ICON.spin }, { svg: ICON.house }, { svg: ICON.sleep }], test: () => isNight(maya), reply: "day.night" },
    { line: "day.goal3", icons: () => [{ svg: ICON.spin }, { svg: ICON.house.replace("#e8432e", "#4e7cff") }, { svg: ICON.sleep }], test: () => isNight(leo), reply: "day.both" },
  ];
  async function begin(i) {
    step = i; busy = true; const s = steps[i];
    goal(s.icons(), s.line);
    if (i === 2) { leo.visible = true; leoL.style.display = ""; }
    if (i === 0) { await sayAll(["day.teach", s.line, "day.how"]); }
    else await say(s.line);
    busy = false;
    if (i === 0) { const c = screenPos(earth, camera); ghostHand({ x: c.x + 120, y: c.y }, { x: c.x - 140, y: c.y }); }
  }
  async function solved() {
    busy = true; sfx.star(); stopHand();
    const s = steps[step];
    await say(s.reply);
    if (step < 2) { await UI.wait(400); begin(step + 1); return; }
    sfx.win(); done(3);
    const isNew = giveCard("card.daynight");
    box = winCard({ stars: 3, card: isNew ? "card.daynight" : null, buttons: [["↺ Again", "", () => { box.remove(); leo.visible = false; leoL.style.display = "none"; body.rotation.y = 0; begin(0); }], ["✔ Done", "go", () => back()]] });
    if (isNew) { await say("card.new"); await say("card.daynight"); }
  }

  const cv = renderer.domElement;
  const down = e => { dragging = true; lastX = e.clientX; stopHand(); try { cv.setPointerCapture(e.pointerId); } catch (_) {} };
  const move = e => { if (!dragging) return; const dx = e.clientX - lastX; lastX = e.clientX; vel = dx * 0.006; body.rotation.y += vel; };
  const up = () => { dragging = false; };
  cv.addEventListener("pointerdown", down); cv.addEventListener("pointermove", move); cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);

  const label = (h, name) => { const d = light01(h); return name + " " + (d > 0.35 ? "☀️" : d < -0.25 ? "😴" : "🌅"); };
  const screen = {
    scene, camera,
    resize() { const tn = Math.tan(THREE.MathUtils.degToRad(21)); const d = Math.max(6.5 / tn, 11 / (tn * camera.aspect)); camera.position.set(-2.5, 2.6, d); camera.lookAt(-2.5, 0, 0); },
    update(dt, t) {
      if (!dragging) { body.rotation.y += vel; vel *= 0.92; }
      earth.userData.clouds.rotation.y = body.rotation.y * 1.02;
      rays.children.forEach((r, i) => { r.material.opacity = 0.25 + Math.sin(t * 2 + i) * 0.15; r.position.x = -9 + ((t * 2 + i * 0.7) % 3); });
      [maya, leo].forEach(h => { const d = light01(h); h.userData.win.material.color.setHex(d < 0 ? 0xffd25a : 0x334055); });
      const place = (d, h, name) => { const p = screenPos(h, camera, 0.9); d.style.left = p.x + "px"; d.style.top = p.y + "px"; d.innerHTML = label(h, name); const front = h.getWorldPosition(new THREE.Vector3()).z > -0.5; d.style.opacity = front ? 1 : 0.35; };
      place(mayaL, maya, "Maya"); if (leo.visible) place(leoL, leo, "Leo");
      if (!busy && !box && steps[step].test()) solved();
    },
    dispose() { cv.removeEventListener("pointerdown", down); cv.removeEventListener("pointermove", move); cv.removeEventListener("pointerup", up); cv.removeEventListener("pointercancel", up); stopHand(); },
  };
  screen.resize();
  setTimeout(() => begin(0), 50);
  return screen;
}
