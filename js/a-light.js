// Make it 3D: a flat circle becomes a ball with a shadow on the side away from the sun, a shiny highlight, and a shadow on the ground.
import { stage, addToGallery, coverage, paintLayer, BW, BH } from "./art.js";

export default function ({ UI, mode, back, done }) {
  const little = mode === "little";
  const { say, sayAll, button, goal, ghostHand, stopHand, winCard, giveCard, sfx } = UI;
  const S = stage(UI, { palette: false });
  button("◀ Back", "back", () => back());
  const C = { x: 500, y: 330, r: 160 }, GROUND = 500;
  let round = 0, side = -1, phase = "shadow", shadow = paintLayer(), cast = paintLayer(), shine = null, last = null, warned = false, box = null, checkT = 0;
  const ballColor = ["#e8322b", "#2a62d8"];
  const sunPos = () => ({ x: C.x + side * 360, y: 120 });
  const sunDir = () => { const s = sunPos(), dx = s.x - C.x, dy = s.y - C.y, l = Math.hypot(dx, dy); return { x: dx / l, y: dy / l }; };
  const castTarget = () => ({ x: C.x - side * 120, y: GROUND + 10, rx: 190, ry: 34 });
  const ICON_SH = `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="14" fill="#e8322b"/><path d="M20 6a14 14 0 0 1 0 28a9 14 0 0 0 0-28z" fill="#00000066"/></svg>`;
  const ICON_HI = `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="14" fill="#e8322b"/><circle cx="14" cy="14" r="5" fill="#fff"/></svg>`;
  const ICON_CA = `<svg viewBox="0 0 40 40"><ellipse cx="22" cy="33" rx="14" ry="4" fill="#00000066"/><circle cx="18" cy="18" r="12" fill="#e8322b"/></svg>`;

  function begin(r) {
    round = r; side = r === 0 ? -1 : 1; phase = "shadow"; shadow = paintLayer(); cast = paintLayer(); shine = null; warned = false; if (box) { box.remove(); box = null; }
    goal([{ svg: ICON_SH }, { svg: ICON_HI }, { svg: ICON_CA }], "light.shadow");
    sayAll(r === 0 ? ["light.teach", "light.shadow"] : ["light.again", "light.shadow"]);
    if (r === 0) { const a = S.toScreen(C.x + 90, C.y - 40), b = S.toScreen(C.x + 90, C.y + 80); ghostHand(a, b); }
  }
  const inBall = (x, y) => Math.hypot(x - C.x, y - C.y) < C.r;
  const facing = (x, y) => { const d = sunDir(); return ((x - C.x) * d.x + (y - C.y) * d.y) / C.r; };   // +1 toward the sun, -1 away
  function brush(ctx, a, b, color, size, clip) {
    ctx.save(); clip(ctx); ctx.strokeStyle = color; ctx.lineWidth = size; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.restore();
  }
  const clipBall = c => { c.beginPath(); c.arc(C.x, C.y, C.r, 0, Math.PI * 2); c.clip(); };
  const clipGround = c => { c.beginPath(); c.rect(0, GROUND - 40, BW, BH); c.clip(); };
  const goalSet = i => goal([{ svg: ICON_SH, done: i > 0 }, { svg: ICON_HI, done: i > 1 }, { svg: ICON_CA, done: i > 2 }], ["light.shadow", "light.shine", "light.cast"][i] || null);

  S.onDown = p => {
    stopHand(); last = p;
    if (phase === "shine") {
      const d = sunDir(), ideal = { x: C.x + d.x * C.r * 0.45, y: C.y + d.y * C.r * 0.45 };
      if (Math.hypot(p.x - ideal.x, p.y - ideal.y) < C.r * (little ? 0.55 : 0.4)) { shine = ideal; sfx.star(); phase = "cast"; goalSet(2); say("light.cast"); }
      else { sfx.bonk(); say("light.shine"); }
    }
  };
  S.onMove = (p, down) => {
    if (!down || !last) return;
    if (phase === "shadow") brush(shadow, last, p, "rgba(30,20,60,0.16)", little ? 70 : 54, clipBall);
    if (phase === "cast") brush(cast, last, p, "rgba(30,20,60,0.2)", little ? 60 : 44, clipGround);
    last = p;
    if (performance.now() - checkT > 250) { checkT = performance.now(); check(); }
  };
  S.onUp = () => { last = null; check(); };
  function check() {
    if (phase === "shadow") {
      const far = coverage(shadow, (x, y) => inBall(x, y) && facing(x, y) < -0.25), near = coverage(shadow, (x, y) => inBall(x, y) && facing(x, y) > 0.3);
      if (near > 0.3 && !warned) { warned = true; sfx.bonk(); say("light.wrong"); shadow.clearRect(0, 0, BW, BH); return; }
      if (far > (little ? 0.45 : 0.6)) { phase = "shine"; sfx.star(); goalSet(1); say("light.shine"); }
    } else if (phase === "cast") {
      const T = castTarget(); const inT = (x, y) => ((x - T.x) / T.rx) ** 2 + ((y - T.y) / T.ry) ** 2 < 1;
      if (coverage(cast, inT, 8) > (little ? 0.4 : 0.55)) finishRound();
    }
  }
  async function finishRound() {
    phase = "done"; goalSet(3); sfx.win();
    await say("light.wow");
    if (round === 0) { await UI.wait(400); begin(1); return; }
    addToGallery(UI, S.snapshot(), "3D ball");
    done(3);
    const isNew = giveCard("card.light");
    box = winCard({ stars: 3, card: isNew ? "card.light" : null, buttons: [["↺ Again", "", () => begin(0)], ["✔ Done", "go", () => back()]] });
    if (isNew) { await say("card.new"); await say("card.light"); }
  }

  S.render = (g, t) => {
    // sky and ground
    g.fillStyle = "#eaf4ff"; g.fillRect(0, 0, BW, GROUND); g.fillStyle = "#cfe8b8"; g.fillRect(0, GROUND, BW, BH - GROUND);
    // the sun and its rays toward the ball
    const s = sunPos(), d = sunDir();
    g.save(); g.translate(s.x, s.y); g.strokeStyle = "#ffb21f"; g.lineWidth = 7; g.lineCap = "round";
    for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 + t * 0.4; g.beginPath(); g.moveTo(Math.cos(a) * 62, Math.sin(a) * 62); g.lineTo(Math.cos(a) * 86, Math.sin(a) * 86); g.stroke(); }
    g.fillStyle = "#ffd21f"; g.beginPath(); g.arc(0, 0, 52, 0, Math.PI * 2); g.fill(); g.restore();
    g.strokeStyle = "rgba(255,178,31,.5)"; g.setLineDash([14, 14]); g.lineDashOffset = -t * 40; g.lineWidth = 5;
    [-50, 0, 50].forEach(o => { g.beginPath(); g.moveTo(s.x - d.x * 95 - d.y * o, s.y - d.y * 95 + d.x * o); g.lineTo(C.x + d.x * (C.r + 25) - d.y * o, C.y + d.y * (C.r + 25) + d.x * o); g.stroke(); });
    g.setLineDash([]);
    // the cast shadow target (a faint dashed oval) while that step is on
    if (phase === "cast") { const T = castTarget(); g.strokeStyle = `rgba(60,60,90,${0.35 + Math.sin(t * 5) * 0.2})`; g.setLineDash([10, 10]); g.lineWidth = 4; g.beginPath(); g.ellipse(T.x, T.y, T.rx, T.ry, 0, 0, Math.PI * 2); g.stroke(); g.setLineDash([]); }
    g.drawImage(cast.canvas, 0, 0, BW, BH);
    // the ball: flat color, then the painted shadow, then the highlight
    g.fillStyle = ballColor[round]; g.beginPath(); g.arc(C.x, C.y, C.r, 0, Math.PI * 2); g.fill();
    g.drawImage(shadow.canvas, 0, 0, BW, BH);
    if (shine) { const gr = g.createRadialGradient(shine.x, shine.y, 0, shine.x, shine.y, 55); gr.addColorStop(0, "rgba(255,255,255,.95)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.beginPath(); g.arc(shine.x, shine.y, 55, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = "#2a2a33"; g.lineWidth = 5; g.beginPath(); g.arc(C.x, C.y, C.r, 0, Math.PI * 2); g.stroke();
    // a pulsing hint of where the shadow belongs, for the youngest
    if (phase === "shadow" && little) { g.strokeStyle = `rgba(40,30,90,${0.25 + Math.sin(t * 4) * 0.2})`; g.setLineDash([8, 10]); g.lineWidth = 4; g.beginPath(); const a0 = Math.atan2(-d.y, -d.x); g.arc(C.x, C.y, C.r - 14, a0 - 1.2, a0 + 1.2); g.stroke(); g.setLineDash([]); }
  };
  setTimeout(() => begin(0), 50);
  return { dispose() { S.dispose(); stopHand(); } };
}
