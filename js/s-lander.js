// Pluto landing: guide your lander down onto Pluto's giant heart. Hold the engine button to slow down;
// steer left and right. Land gently on the heart for three stars.
import { THREE, planet, starfield } from "./engine.js";

export default function ({ UI, mode, back, done }) {
  const little = mode === "little";
  const { say, sayAll, button, goal, ghostHand, stopHand, winCard, giveCard, sfx, el, hud, player } = UI;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, 1, 0.1, 3000);
  starfield(scene, { count: 3000 });
  scene.add(new THREE.AmbientLight(0x8a90b0, 0.7));
  const sunL = new THREE.DirectionalLight(0xfff4e6, 1.6); sunL.position.set(-40, 30, 20); scene.add(sunL);
  // a tiny bright Sun far away: that is how the Sun looks from Pluto
  const tiny = new THREE.Mesh(new THREE.SphereGeometry(1.2, 16, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 3.6, 2.6) })); tiny.position.set(-160, 90, -300); scene.add(tiny);
  // Pluto's surface: a big curve of ground with the white heart in the middle
  const R = 400, pl = planet(R, "pluto", { w: 1024 }); pl.position.set(0, -R, 0); pl.rotation.y = Math.PI; scene.add(pl);
  const heart = new THREE.Shape(); heart.moveTo(0, -9); heart.bezierCurveTo(-4, -5, -15, -1, -12, 6); heart.bezierCurveTo(-10, 11, -3, 11, 0, 6); heart.bezierCurveTo(3, 11, 10, 11, 12, 6); heart.bezierCurveTo(15, -1, 4, -5, 0, -9);
  const heartM = new THREE.Mesh(new THREE.ShapeGeometry(heart), new THREE.MeshStandardMaterial({ color: 0xf8f2ea, roughness: 0.6, emissive: 0x332c28 })); heartM.rotation.x = -Math.PI / 2; heartM.position.y = 0.05; heartM.scale.setScalar(little ? 2.2 : 1.6); scene.add(heartM);
  const padR = little ? 22 : 15;
  // the lander
  const L = new THREE.Group();
  const pod = new THREE.Mesh(new THREE.SphereGeometry(1.4, 24, 16), new THREE.MeshStandardMaterial({ color: 0xf2f4f8, metalness: 0.3, roughness: 0.4 })); pod.scale.y = 0.85; pod.position.y = 2.2; L.add(pod);
  const win = new THREE.Mesh(new THREE.SphereGeometry(0.6, 16, 12), new THREE.MeshStandardMaterial({ color: 0x5fd0ff, emissive: 0x1a6fb0, emissiveIntensity: 0.8 })); win.position.set(0, 2.5, 1.05); win.scale.z = 0.5; L.add(win);
  [0, 1, 2, 3].forEach(k => { const a = k * Math.PI / 2 + Math.PI / 4; const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.8), new THREE.MeshStandardMaterial({ color: 0xffb21f })); leg.position.set(Math.cos(a) * 1.1, 0.9, Math.sin(a) * 1.1); leg.rotation.set(Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4); L.add(leg); const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 12), leg.material); foot.position.set(Math.cos(a) * 1.5, 0.05, Math.sin(a) * 1.5); L.add(foot); });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.6, 2.4, 16, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.6, 0.5), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  flame.rotation.x = Math.PI; flame.position.y = 0.2; L.add(flame);
  L.scale.setScalar(1.6); scene.add(L);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.6, 24), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.35, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.06; scene.add(shadow);

  // controls: left, right, and the big engine button
  button("◀ Back", "back", () => back());
  const leftB = button("◀", "warm thrust side", () => {}), rightB = button("▶", "warm thrust side", () => {}), fire = button("ENGINE<br>🔥", "go thrust", () => {});
  leftB.style.right = "330px"; leftB.style.bottom = "40px"; rightB.style.right = "196px"; rightB.style.bottom = "40px"; fire.style.right = "24px";
  let inL = 0, inR = 0, inF = 0;
  const hold = (b, set) => { b.addEventListener("pointerdown", e => { e.stopPropagation(); set(1); b.classList.add("held"); stopHand(); if (state === "intro") state = "fly"; }); ["pointerup", "pointerleave", "pointercancel"].forEach(ev => b.addEventListener(ev, () => { set(0); b.classList.remove("held"); })); };
  hold(leftB, v => (inL = v)); hold(rightB, v => (inR = v)); hold(fire, v => (inF = v));
  const keys = {}; const kd = e => { keys[e.key] = true; if (state === "intro") state = "fly"; }, ku = e => (keys[e.key] = false); addEventListener("keydown", kd); addEventListener("keyup", ku);
  const speed$ = el("div", "btn dustc"); speed$.style.pointerEvents = "none"; hud.appendChild(speed$);

  let state = "intro", pos = new THREE.Vector3(little ? 6 : 14, 46, 0), vel = new THREE.Vector3(little ? -0.6 : -1.2, -1, 0), tries = 0, box = null, toldSlow = false;
  const G = 1.2, SAFE = little ? 4 : 2.6;
  async function intro() {
    goal([{ svg: `<svg viewBox="0 0 40 40"><circle cx="20" cy="15" r="9" fill="#f2f4f8"/><path d="M12 22l-5 10M28 22l5 10" stroke="#ffb21f" stroke-width="3"/></svg>` }, { svg: `<svg viewBox="0 0 40 40"><path d="M20 34C8 25 4 18 8 12s10-4 12 2c2-6 8-8 12-2s0 13-12 22z" fill="#fff"/></svg>` }], "pluto.how");
    await sayAll(["pluto.hello", "pluto.how"]);
    if (state === "intro") { state = "fly"; const r = fire.getBoundingClientRect(); ghostHand({ x: r.left + r.width / 2, y: r.top + r.height / 2 + 40 }, { x: r.left + r.width / 2, y: r.top + r.height / 2 }); }
  }
  function reset() { pos.set(little ? 6 : 14, 46, (Math.random() - 0.5) * 4); vel.set(little ? -0.6 : -1.2, -1, 0); state = "fly"; L.rotation.set(0, 0, 0); }
  async function landed(soft, onHeart) {
    tries++;
    if (soft && onHeart) {
      state = "done"; sfx.win(); const stars = little ? 3 : tries === 1 ? 3 : tries <= 3 ? 2 : 1;
      done(stars); const SP = player().space; if (SP) { SP.dust = (SP.dust || 0) + 15; UI.persist(); }
      const isNew = giveCard("card.pluto");
      box = winCard({ stars, card: isNew ? "card.pluto" : null, buttons: [["↺ Again", "", () => back(true)], ["✔ Fly on", "go", () => back()]] });
      await say("pluto.win"); await say("pluto.f1"); if (isNew) { await say("card.new"); await say("card.pluto"); }
      return;
    }
    state = "crash"; sfx.bonk(); await say(soft ? "pluto.miss" : "pluto.hard"); setTimeout(reset, 600);
  }
  const screen = {
    scene, camera, resize() {},
    update(dt, t) {
      const f = inF || keys.ArrowUp || keys[" "], l = inL || keys.ArrowLeft, r = inR || keys.ArrowRight;
      if (state === "fly") {
        vel.y -= G * dt; if (f) vel.y += (little ? 3.4 : 3) * dt;
        vel.x += ((r ? 1 : 0) - (l ? 1 : 0)) * 2.2 * dt; vel.x *= 0.995;
        if (little) vel.y = Math.max(vel.y, -SAFE * 0.85);   // the youngest always comes down gently; her job is steering onto the heart
        pos.addScaledVector(vel, dt * 2.2);
        if (!toldSlow && pos.y < 22 && vel.y < -SAFE) { toldSlow = true; say("pluto.slow"); }
        if (pos.y <= 0) { pos.y = 0; const soft = -vel.y <= SAFE, onHeart = Math.hypot(pos.x, pos.z) < padR; landed(soft, onHeart); vel.set(0, 0, 0); }
      }
      L.position.copy(pos); L.rotation.z = -vel.x * 0.08;
      flame.visible = state === "fly" && f; flame.scale.y = 0.8 + Math.random() * 0.4;
      shadow.position.set(pos.x, 0.06, pos.z); shadow.scale.setScalar(1 + pos.y * 0.02); shadow.material.opacity = Math.max(0.05, 0.4 - pos.y * 0.006);
      const vs = Math.abs(vel.y).toFixed(1), ok = Math.abs(vel.y) <= SAFE;
      speed$.innerHTML = `${ok ? "🟢" : "🔴"} ${little ? (ok ? "Slow" : "Fast!") : "Speed " + vs}`;
      camera.position.set(pos.x * 0.6, pos.y * 0.35 + 14, 70); camera.lookAt(pos.x * 0.7, pos.y * 0.5, 0);
      heartM.material.emissiveIntensity = 0.6 + Math.sin(t * 3) * 0.4;
    },
    dispose() { removeEventListener("keydown", kd); removeEventListener("keyup", ku); stopHand(); },
  };
  setTimeout(intro, 50);
  if (location.hash.startsWith("#test")) window.__ld = { pos, vel, st: () => state };
  return screen;
}
