// The player's spaceship: a rounded body with a glass cockpit, wings, two glowing engines. Paint color is chosen in the hangar.
import { THREE } from "./engine.js";

export const PAINTS = [
  { id: "white", color: 0xf2f4f8, cost: 0 }, { id: "red", color: 0xe8432e, cost: 40 }, { id: "blue", color: 0x2f7bff, cost: 40 },
  { id: "green", color: 0x2fbf5b, cost: 60 }, { id: "purple", color: 0x9b5cff, cost: 60 }, { id: "gold", color: 0xffc02e, cost: 120 },
];
export const TRAILS = [
  { id: "blue", color: [0.5, 1.6, 3], cost: 0 }, { id: "fire", color: [3, 1.2, 0.3], cost: 60 }, { id: "green", color: [0.6, 3, 1], cost: 80 },
  { id: "pink", color: [3, 0.8, 2.4], cost: 80 }, { id: "rainbow", color: null, cost: 200 },
];

export function makeShip(paintHex = 0xf2f4f8) {
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: paintHex, roughness: 0.3, metalness: 0.35 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a2f3a, roughness: 0.4, metalness: 0.7 });
  const accent = new THREE.MeshStandardMaterial({ color: 0xff7a3d, roughness: 0.4, metalness: 0.3 });
  // body: a capsule lying along -z (forward)
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.7, 2.2, 8, 24), paint); body.rotation.x = Math.PI / 2; body.scale.set(1, 1, 0.8); g.add(body);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 16), accent); nose.position.z = -1.85; nose.scale.set(1, 0.8, 1.3); g.add(nose);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.52, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x5fd0ff, emissive: 0x1a6fb0, emissiveIntensity: 0.8, roughness: 0.05, metalness: 0.6, transparent: true, opacity: 0.9 }));
  glass.position.set(0, 0.45, -0.55); glass.scale.set(1, 0.8, 1.5); g.add(glass);
  // wings
  const wingShape = new THREE.Shape(); wingShape.moveTo(0, 0.6); wingShape.lineTo(2.1, -0.4); wingShape.lineTo(2.1, -0.9); wingShape.lineTo(0, -0.7); wingShape.closePath();
  const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.12, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1 });
  [-1, 1].forEach(s => { const w = new THREE.Mesh(wingGeo, paint); w.rotation.x = -Math.PI / 2; w.scale.x = s; w.position.set(0, -0.15, 0.3); g.add(w);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.35, 0.7), accent); tip.position.set(s * 2.1, -0.1, 0.95); g.add(tip); });
  // tail fin
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.9, 0.9), accent); fin.position.set(0, 0.7, 1.15); fin.rotation.x = -0.4; g.add(fin);
  // engines with glow
  const glows = [];
  [-0.55, 0.55].forEach(x => {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.9, 16), dark); pod.rotation.x = Math.PI / 2; pod.position.set(x, -0.15, 1.45); g.add(pod);
    const glow = new THREE.Mesh(new THREE.CircleGeometry(0.24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 1.8, 3.5) })); glow.position.set(x, -0.15, 1.91); g.add(glow);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.4, 16, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.8, 1.6, 3.2), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    flame.rotation.x = Math.PI / 2; flame.position.set(x, -0.15, 2.6); g.add(flame); glows.push(glow, flame);
  });
  g.userData.paint = paint;
  g.userData.setTrail = rgb => glows.forEach(m => m.material.color.setRGB(...rgb));
  g.userData.flame = (k) => glows.forEach((m, i) => { if (i % 2) { m.scale.set(1, 0.6 + k * 0.9 + Math.random() * 0.25, 1); m.position.z = 1.95 + (0.6 + k * 0.9) * 0.7; } });
  return g;
}
