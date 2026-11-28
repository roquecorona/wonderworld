// Draw with shapes: trace simple shapes one at a time until they become a cat, a house, a fish. Then color it in.
// Teaches the artist's habit of building any drawing from circles, ovals, triangles and rectangles.
import { stage, palette, addToGallery, BW, BH } from "./art.js";

const ell = (cx, cy, rx, ry) => { const n = Math.max(24, Math.round((rx + ry) / 5)); return Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2; return [cx + Math.cos(t) * rx, cy + Math.sin(t) * ry]; }); };
const poly = (...pts) => { const out = []; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], n = Math.max(2, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 8)); for (let k = 0; k < n; k++) out.push([p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n]); }); return out; };
const rect = (x0, y0, x1, y1) => poly([x0, y0], [x1, y0], [x1, y1], [x0, y1]);

const DRAWINGS = [
  { line: "shape.cat", title: "Cat", steps: [
    { kind: "oval", pts: ell(500, 480, 150, 105) },
    { kind: "circle", pts: ell(500, 285, 95, 95) },
    { kind: "triangle", pts: poly([420, 235], [440, 140], [490, 200]) },
    { kind: "triangle", pts: poly([510, 200], [560, 140], [580, 235]) },
    { kind: "oval", pts: ell(690, 470, 70, 24) },
  ], details: g => {
    g.fillStyle = "#2a2a33"; [[465, 280], [535, 280]].forEach(([x, y]) => { g.beginPath(); g.ellipse(x, y, 11, 15, 0, 0, Math.PI * 2); g.fill(); });
    g.fillStyle = "#ff7aa8"; g.beginPath(); g.moveTo(490, 310); g.lineTo(510, 310); g.lineTo(500, 322); g.closePath(); g.fill();
    g.strokeStyle = "#2a2a33"; g.lineWidth = 3; [[-1, 300], [-1, 318], [1, 300], [1, 318]].forEach(([s, y]) => { g.beginPath(); g.moveTo(500 + s * 30, y + 10); g.lineTo(500 + s * 95, y); g.stroke(); });
  } },
  { line: "shape.house", title: "House", steps: [
    { kind: "rect", pts: rect(330, 330, 670, 600) },
    { kind: "triangle", pts: poly([300, 330], [500, 165], [700, 330]) },
    { kind: "rect", pts: rect(455, 470, 545, 600) },
    { kind: "rect", pts: rect(365, 380, 435, 445) },
    { kind: "circle", pts: ell(850, 130, 60, 60) },
  ], details: g => { g.fillStyle = "#2a2a33"; g.beginPath(); g.arc(530, 540, 7, 0, Math.PI * 2); g.fill(); g.strokeStyle = "#2a2a33"; g.lineWidth = 4; g.beginPath(); g.moveTo(400, 380); g.lineTo(400, 445); g.moveTo(365, 412); g.lineTo(435, 412); g.stroke(); } },
  { line: "shape.fish", title: "Fish", steps: [
    { kind: "oval", pts: ell(470, 350, 210, 125) },
    { kind: "triangle", pts: poly([670, 350], [830, 230], [830, 470]) },
    { kind: "triangle", pts: poly([400, 232], [470, 150], [540, 236]) },
    { kind: "circle", pts: ell(360, 320, 28, 28) },
  ], details: g => { g.fillStyle = "#2a2a33"; g.beginPath(); g.arc(365, 322, 12, 0, Math.PI * 2); g.fill(); g.strokeStyle = "#2a2a33"; g.lineWidth = 4; g.beginPath(); g.arc(300, 380, 30, 0.2, 1.2); g.stroke(); [[520, 330], [580, 360], [520, 390]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 26, -0.9, 0.9); g.stroke(); }); } },
];
const COLORS = ["#e8322b", "#ff8a1c", "#ffd21f", "#3fae3f", "#2a62d8", "#8e44c9", "#ff9ec4", "#8a5a2b", "#8d8d93", "#ffffff"];
const ICONS = {
  circle: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="14" fill="none" stroke="#7ff3ff" stroke-width="4"/></svg>`,
  oval: `<svg viewBox="0 0 40 40"><ellipse cx="20" cy="20" rx="17" ry="10" fill="none" stroke="#7ff3ff" stroke-width="4"/></svg>`,
  triangle: `<svg viewBox="0 0 40 40"><path d="M20 5L36 34H4z" fill="none" stroke="#7ff3ff" stroke-width="4" stroke-linejoin="round"/></svg>`,
  rect: `<svg viewBox="0 0 40 40"><rect x="6" y="9" width="28" height="22" fill="none" stroke="#7ff3ff" stroke-width="4"/></svg>`,
};

export default function ({ UI, mode, back, done }) {
  const little = mode === "little";
  const { say, sayAll, button, goal, ghostHand, stopHand, winCard, giveCard, sfx } = UI;
  const S = stage(UI);
  button("◀ Back", "back", () => back());
  const TOL = little ? 48 : 30, NEED = little ? 0.8 : 0.88;
  let di = 0, si = 0, phase = "trace", hit = [], stroke = [], strokes = [], pal = null, fills = [], box = null, doneBtn = null;
  const D = () => DRAWINGS[di];
  const path = pts => { const p = new Path2D(); pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p; };

  function begin(d) {
    di = d; si = 0; phase = "trace"; fills = D().steps.map(() => null); strokes = []; if (box) { box.remove(); box = null; } if (pal) { pal.remove(); pal = null; } if (doneBtn) { doneBtn.remove(); doneBtn = null; }
    const lines = d === 0 ? ["shape.teach", D().line, "shape.trace"] : [D().line];
    sayAll(lines).then(() => say("shape." + D().steps[0].kind));
    step(0, false);
  }
  function step(i, speak = true) {
    si = i; hit = D().steps[i].pts.map(() => false); stroke = [];
    goal(D().steps.map((s, k) => ({ svg: ICONS[s.kind], done: k < i })), null);
    if (speak) say("shape." + D().steps[i].kind);
    if (di === 0 && i === 0) { const p = D().steps[0].pts, a = S.toScreen(...p[0]), b = S.toScreen(...p[Math.floor(p.length / 4)]); ghostHand(a, b); }
  }
  async function shapeDone() {
    sfx.star(); strokes = [];
    if (si < D().steps.length - 1) { step(si + 1); return; }
    phase = "color"; goal(null); stopHand();
    pal = palette(UI, COLORS);
    doneBtn = button("✔ Done", "go done-btn", finish);
    await say("shape.color");
  }
  async function finish() {
    if (box) return;
    addToGallery(UI, S.snapshot(), D().title);
    sfx.win(); done(Math.min(3, di + 1));
    const isNew = giveCard("card.shapes"), last = di === DRAWINGS.length - 1;
    box = winCard({ stars: 3, card: isNew ? "card.shapes" : null, buttons: [["↺ Again", "", () => begin(di)], last ? ["✔ Done", "go", () => back()] : ["Next ▶", "go", () => begin(di + 1)]] });
    await say("shape.done"); if (isNew) { await say("card.new"); await say("card.shapes"); }
  }
  const mark = p => { const pts = D().steps[si].pts; pts.forEach(([x, y], k) => { if (!hit[k] && Math.hypot(p.x - x, p.y - y) < TOL) hit[k] = true; }); };
  S.onDown = p => {
    if (phase === "trace") { stopHand(); stroke = [p]; strokes.push(stroke); mark(p); }
    else if (phase === "color" && pal) {
      const tester = document.createElement("canvas").getContext("2d");
      for (let i = D().steps.length - 1; i >= 0; i--) if (tester.isPointInPath(path(D().steps[i].pts), p.x, p.y)) { fills[i] = pal.color(); sfx.tap(); break; }
    }
  };
  S.onMove = (p, down) => { if (phase === "trace" && down) { stroke.push(p); mark(p); if (hit.filter(Boolean).length / hit.length >= NEED) { phase = "snap"; setTimeout(() => { phase = "trace"; shapeDone(); }, 350); } } };
  S.onUp = () => {};

  S.render = (g, t, snap) => {
    const d = D();
    // shapes already finished, filled with their colors, drawn back to front
    const upto = phase === "color" || snap ? d.steps.length : si + (phase === "snap" ? 1 : 0);
    for (let k = 0; k < upto; k++) { const p = path(d.steps[k].pts); g.fillStyle = fills[k] || "#ffffff"; g.fill(p); }
    g.strokeStyle = "#2a2a33"; g.lineWidth = 6; g.lineJoin = "round";
    for (let k = 0; k < upto; k++) g.stroke(path(d.steps[k].pts));
    if (phase === "color" || snap) { d.details(g); return; }
    if (phase === "trace") {
      // the dotted guide; dots turn green where the finger has been
      const pts = d.steps[si].pts;
      pts.forEach(([x, y], k) => { if (k % 2) return; g.fillStyle = hit[k] ? "#2fbf5b" : `rgba(80,120,255,${0.55 + Math.sin(t * 5 + k * 0.3) * 0.25})`; g.beginPath(); g.arc(x, y, hit[k] ? 7 : 6, 0, Math.PI * 2); g.fill(); });
      g.strokeStyle = "rgba(255,120,40,.85)"; g.lineWidth = 10; g.lineCap = "round";
      strokes.forEach(s => { g.beginPath(); s.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke(); });
    }
  };
  setTimeout(() => begin(0), 50);
  return { dispose() { S.dispose(); pal && pal.remove(); stopHand(); } };
}
