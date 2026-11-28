// Warp speed: a few seconds in a tunnel of streaking stars, between the solar system and deep space.
import { THREE } from "./engine.js";
import { makeShip, PAINTS } from "./ship.js";

export default function ({ UI, back, launch, warpTo }) {
  const { say, sfx, player } = UI;
  const SP = player().space || {};
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(75, 1, 0.1, 2000);
  scene.background = new THREE.Color(0x05030f);
  scene.add(new THREE.AmbientLight(0xffffff, 1.2));
  const N = 900, pos = new Float32Array(N * 6), col = new Float32Array(N * 6), seeds = [];
  for (let i = 0; i < N; i++) { const a = Math.random() * Math.PI * 2, r = 3 + Math.random() * 30; seeds.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, z: -Math.random() * 400 }); const c = new THREE.Color().setHSL(0.55 + Math.random() * 0.25, 1, 0.7); col.set([c.r * 2, c.g * 2, c.b * 2, c.r * 0.3, c.g * 0.3, c.b * 0.3], i * 6); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  scene.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending })));
  const ship = makeShip(PAINTS.find(p => p.id === (SP.paint || "white")).color); ship.position.set(0, -1.5, -8); scene.add(ship);
  camera.position.set(0, 0, 0); camera.lookAt(0, 0, -10);
  let t0 = 0, done = false, speed = 0;
  sfx.whoosh(); setTimeout(() => sfx.whoosh(), 400);
  say(warpTo === "deep" ? "warp.out" : "warp.home");
  return {
    scene, camera, resize() {},
    update(dt) {
      t0 += dt; speed = Math.min(420, speed + dt * 260);
      seeds.forEach((s, i) => { s.z += speed * dt; if (s.z > 2) s.z = -400; const len = 2 + speed * 0.08; pos.set([s.x, s.y, s.z, s.x, s.y, s.z - len], i * 6); });
      g.attributes.position.needsUpdate = true;
      ship.position.x = Math.sin(t0 * 3) * 0.3; ship.rotation.z = Math.sin(t0 * 2) * 0.15; ship.userData.flame(1);
      camera.fov = 75 + Math.min(25, t0 * 10); camera.updateProjectionMatrix();
      if (!done && t0 > 5.5) { done = true; launch(warpTo === "deep" ? "deep" : "flight"); }
    },
    dispose() {},
  };
}
