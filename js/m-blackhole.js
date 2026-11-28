// Black hole: orbit it and collect stars. Fire the engine to fly out wider, brake to drop closer. Cross the edge and you become spaghetti.
import { THREE, starfield, rocket, goldStar, fitView, renderer, screenPos } from "./engine.js";

function diskTex() {
  const c = document.createElement("canvas"); c.width = c.height = 512; const g = c.getContext("2d");
  const grd = g.createRadialGradient(256, 256, 90, 256, 256, 256);
  grd.addColorStop(0, "rgba(255,250,220,1)"); grd.addColorStop(0.25, "rgba(255,190,90,.95)"); grd.addColorStop(0.6, "rgba(230,90,30,.5)"); grd.addColorStop(1, "rgba(120,20,0,0)");
  g.fillStyle = grd; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3000; i++) {
    const a = Math.random() * Math.PI * 2, r = 95 + Math.pow(Math.random(), 1.4) * 155, hot = 1 - (r - 95) / 155;
    g.strokeStyle = `rgba(255,${150 + hot * 100},${60 + hot * 150},${0.04 + hot * 0.1})`; g.lineWidth = 1 + hot * 2.5;
    g.beginPath(); g.arc(256, 256, r, a, a + 0.2 + Math.random() * 0.8); g.stroke();
  }
  g.globalCompositeOperation = "destination-out"; g.beginPath(); g.arc(256, 256, 88, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export default function ({ UI, mode, back, done }) {
  const little = mode === "little";
  const { say, sayAll, button, goal, ICON, ghostHand, stopHand, winCard, giveCard, sfx, el, hud } = UI;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(45, 1, 0.1, 2000);
  starfield(scene, { count: 6000 });
  scene.add(new THREE.AmbientLight(0x6070a0, 0.9));
  const glow = new THREE.PointLight(0xffa050, 60, 30, 1.5); scene.add(glow);
  const MU = 40, HORIZON = 1.5;
  // the black hole: a perfectly black ball, a bright thin ring of bent light, a tilted glowing disk, and the disk's far side bent up behind it
  const hole = new THREE.Mesh(new THREE.SphereGeometry(HORIZON, 48, 48), new THREE.MeshBasicMaterial({ color: 0x000000, depthTest: false, transparent: true })); hole.renderOrder = 10; scene.add(hole);
  const photon = new THREE.Mesh(new THREE.TorusGeometry(HORIZON * 1.06, 0.06, 12, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.2, 0.75), depthTest: false, transparent: true })); photon.renderOrder = 11; scene.add(photon);
  const tex = diskTex();
  const disk = new THREE.Mesh(new THREE.RingGeometry(HORIZON * 1.5, HORIZON * 4.2, 128), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  disk.rotation.x = -1.25; scene.add(disk);
  const halo = new THREE.Mesh(new THREE.RingGeometry(HORIZON * 1.1, HORIZON * 2.2, 128), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.45, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.position.z = -0.5; scene.add(halo);
  // the danger edge, drawn as a dashed red circle in the play plane
  const edge = new THREE.Mesh(new THREE.RingGeometry(HORIZON + 0.35, HORIZON + 0.45, 96), new THREE.MeshBasicMaterial({ color: 0xff3b3b, transparent: true, opacity: 0.5 })); scene.add(edge);
  const ship = rocket(); ship.scale.setScalar(0.42); scene.add(ship);
  const trail = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: new THREE.Color(1.4, 1.8, 2.4), transparent: true, opacity: 0.55 })); scene.add(trail);
  const STARS = [[4, 0.6], [6.2, 2.2], [3.2, 3.4], [8.2, 4.4], [5, 5.3], [9.5, 0.2]];
  const stars = STARS.map(([r, a]) => { const s = goldStar(); s.scale.setScalar(0.9); s.position.set(Math.cos(a) * r, Math.sin(a) * r, 0); scene.add(s); return s; });
  const count = el("div", "btn topright", ""); count.style.pointerEvents = "none"; hud.appendChild(count);
  button("◀ Back", "back", () => back());
  const slower = button("◀◀<br>Slower", "warm thrust", () => {}); slower.style.left = "auto"; slower.style.right = "196px";
  const faster = button("Faster<br>▶▶", "go thrust", () => {}); faster.style.right = "24px";
  let thrust = 0;
  const hold = (b, v) => { b.addEventListener("pointerdown", e => { e.stopPropagation(); thrust = v; b.classList.add("held"); stopHand(); }); ["pointerup", "pointerleave", "pointercancel"].forEach(ev => b.addEventListener(ev, () => { if (thrust === v) thrust = 0; b.classList.remove("held"); })); };
  hold(slower, -1); hold(faster, 1);

  const pos = new THREE.Vector3(), vel = new THREE.Vector3();
  let state = "intro", got = 0, trailPts = [], spag = 0, box = null, toldClose = false, t0 = 0;
  function reset() {
    pos.set(5.2, 0, 0); vel.set(0, Math.sqrt(MU / 5.2), 0); state = "play"; spag = 0; ship.scale.set(0.42, 0.42, 0.42); trailPts = [];
    stars.forEach(s => (s.visible = true)); got = 0; showCount();
  }
  const showCount = () => { count.innerHTML = "<span style='color:#ffd84a'>★</span> " + got + " / " + stars.length; };
  async function intro() {
    goal([{ svg: ICON.rocket }, { svg: ICON.star }, { svg: ICON.hole.replace('fill="#000"', 'fill="#000"') }], "bh.goal");
    reset(); t0 = performance.now();
    await sayAll(["bh.teach", "bh.goal"]);
    const r = faster.getBoundingClientRect(); ghostHand({ x: r.left + r.width / 2, y: r.top + r.height / 2 + 40 }, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
    setTimeout(() => { if (state === "play") say("bh.disk"); }, 9000);
  }
  async function win() {
    state = "done"; sfx.win(); done(3);
    const isNew = giveCard("card.blackhole");
    box = winCard({ stars: 3, card: isNew ? "card.blackhole" : null, buttons: [["↺ Again", "", () => { box.remove(); box = null; reset(); }], ["✔ Done", "go", () => back()]] });
    await say("bh.win"); if (isNew) { await say("card.new"); await say("card.blackhole"); }
  }
  function lose(line) { state = "lost"; sfx.bonk(); say(line); setTimeout(() => { if (state === "lost") reset(); }, 3200); }

  const screen = {
    scene, camera,
    resize() { fitView(camera, 11, 8.5, 0.5, 0.3); camera.position.y -= 3; camera.lookAt(0.5, 0.3, 0); },
    update(dt, t) {
      disk.rotation.z -= dt * 0.9; halo.rotation.z += dt * 0.6; photon.material.color.setRGB(1.5, 1.2 + Math.sin(t * 5) * 0.15, 0.75);
      stars.forEach((s, i) => { s.rotation.y += dt * 2; s.position.z = Math.sin(t * 2 + i) * 0.1; });
      edge.material.opacity = 0.35 + Math.sin(t * 4) * 0.15;
      if (state === "play" || state === "intro") {
        const steps = 10, h = dt / steps;
        for (let k = 0; k < steps; k++) {
          const r = pos.length(), acc = pos.clone().multiplyScalar(-MU / (r * r * r));
          if (state === "play" && thrust) acc.addScaledVector(vel.clone().normalize(), thrust * 3.2);
          if (little && r > 11) acc.addScaledVector(pos.clone().normalize(), -(r - 11) * 2);        // a soft wall far out
          if (little && r < HORIZON + 0.9) { vel.addScaledVector(pos.clone().normalize(), 6 * h); }   // a gentle push away from the edge
          vel.addScaledVector(acc, h); pos.addScaledVector(vel, h);
        }
        ship.position.copy(pos); ship.lookAt(pos.clone().add(vel)); ship.rotateX(Math.PI / 2); ship.userData.flicker(thrust !== 0);
        trailPts.push(pos.clone()); if (trailPts.length > 160) trailPts.shift(); if (trailPts.length > 1) trail.geometry.setFromPoints(trailPts);
        if (state === "play") {
          stars.forEach(s => { if (s.visible && s.position.distanceTo(pos) < (little ? 1.2 : 0.85)) { s.visible = false; got++; showCount(); sfx.star(); if (got === stars.length) win(); } });
          const r = pos.length();
          if (!toldClose && r < 3.3 && performance.now() - t0 > 5000) { toldClose = true; say("bh.close"); }
          if (r < HORIZON + 0.2) { state = "spag"; sfx.whoosh(); }
          else if (r > 15) lose("bh.escape");
        }
      } else if (state === "spag") {
        // stretched like spaghetti and pulled in
        spag += dt; const dirIn = pos.clone().normalize();
        pos.addScaledVector(dirIn, -dt * 1.2); ship.position.copy(pos); ship.lookAt(new THREE.Vector3()); ship.rotateX(Math.PI / 2);
        ship.scale.set(0.42 * Math.max(0.05, 1 - spag), 0.42 * (1 + spag * 6), 0.42 * Math.max(0.05, 1 - spag));
        if (spag > 1.1) { ship.scale.setScalar(0.001); lose("bh.spaghetti"); }
      }
    },
    dispose() { stopHand(); },
  };
  screen.resize();
  setTimeout(intro, 50);
  return screen;
}
