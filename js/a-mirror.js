// Butterfly mirror: paint one wing and the other wing paints itself. Teaches symmetry; it is also free painting.
import { stage, palette, addToGallery, paintLayer, BW, BH } from "./art.js";

const COLORS = ["#e8322b", "#ff8a1c", "#ffd21f", "#3fae3f", "#21b8c9", "#2a62d8", "#8e44c9", "#ff6fb5", "#1d1d24", "#ffffff"];

export default function ({ UI, mode, back, done }) {
  const little = mode === "little";
  const { say, sayAll, button, goal, ghostHand, stopHand, winCard, giveCard, sfx, el, hud } = UI;
  const S = stage(UI);
  button("◀ Back", "back", () => back());
  const paint = paintLayer(), MID = BW / 2;
  let last = null, size = little ? 34 : 22, box = null, strokes = 0;
  const pal = palette(UI, COLORS);
  // brush sizes, as three dots
  const sizes = el("div", "sizes"); hud.appendChild(sizes);
  [12, 22, 40].forEach(sz => { const b = el("div", "sz" + (sz === size ? " on" : "")); b.innerHTML = `<i style="width:${sz}px;height:${sz}px"></i>`; b.onpointerdown = e => { e.stopPropagation(); size = little ? sz * 1.5 : sz; [...sizes.children].forEach(c => c.classList.remove("on")); b.classList.add("on"); sfx.tap(); }; sizes.appendChild(b); });
  const doneBtn = button("✔ Done", "go done-btn", finish);
  // wing shapes, used to keep paint inside the wings
  const wing = new Path2D();
  const half = (s) => { wing.moveTo(MID, 330); wing.bezierCurveTo(MID + s * 120, 40, MID + s * 470, 30, MID + s * 440, 250); wing.bezierCurveTo(MID + s * 420, 340, MID + s * 200, 350, MID, 360); wing.bezierCurveTo(MID + s * 220, 380, MID + s * 400, 470, MID + s * 330, 610); wing.bezierCurveTo(MID + s * 260, 690, MID + s * 90, 600, MID, 400); };
  half(-1); half(1);
  goal([{ svg: `<svg viewBox="0 0 40 40"><path d="M20 20C12 4 2 6 4 16s10 8 16 4zM20 20c8-16 18-14 16-4s-10 8-16 4z" fill="#ff8a1c"/><path d="M20 20c-6 4-14 8-12 14s10-2 12-14zM20 20c6 4 14 8 12 14s-10-2-12-14z" fill="#ffd21f"/></svg>` }], "sym.how");
  sayAll(["sym.teach", "sym.how"]);
  { const a = S.toScreen(330, 200), b = S.toScreen(250, 300); ghostHand(a, b); }

  const dab = (a, b) => {
    paint.save(); paint.clip(wing); paint.strokeStyle = pal.color(); paint.lineWidth = size; paint.lineCap = "round";
    paint.beginPath(); paint.moveTo(a.x, a.y); paint.lineTo(b.x, b.y); paint.moveTo(BW - a.x, a.y); paint.lineTo(BW - b.x, b.y); paint.stroke(); paint.restore();
  };
  S.onDown = p => { stopHand(); last = p; dab(p, { x: p.x + 0.1, y: p.y }); strokes++; };
  S.onMove = (p, down) => { if (down && last) { dab(last, p); last = p; } };
  S.onUp = () => { last = null; };
  async function finish() {
    if (box) return;
    addToGallery(UI, S.snapshot(), "Butterfly");
    sfx.win(); done(3);
    const isNew = giveCard("card.symmetry");
    box = winCard({ stars: 3, card: isNew ? "card.symmetry" : null, buttons: [["New butterfly", "", () => { paint.clearRect(0, 0, BW, BH); box.remove(); box = null; }], ["✔ Done", "go", () => back()]] });
    await say("sym.done"); if (isNew) { await say("card.new"); await say("card.symmetry"); }
  }
  S.render = (g, t, snap) => {
    g.fillStyle = "#eef7ff"; g.fillRect(0, 0, BW, BH);
    // flowers at the bottom for fun
    [[90, 640, "#ff6fb5"], [190, 660, "#ffd21f"], [820, 650, "#8e44c9"], [920, 630, "#ff8a1c"]].forEach(([x, y, c]) => { g.fillStyle = "#3fae3f"; g.fillRect(x - 3, y, 6, 80); g.fillStyle = c; for (let k = 0; k < 5; k++) { const a = k * 1.256; g.beginPath(); g.arc(x + Math.cos(a) * 16, y + Math.sin(a) * 16, 12, 0, Math.PI * 2); g.fill(); } g.fillStyle = "#fff6a8"; g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.fill(); });
    g.fillStyle = "#ffffff"; g.fill(wing);
    g.drawImage(paint.canvas, 0, 0, BW, BH);
    g.strokeStyle = "#2a2a33"; g.lineWidth = 6; g.stroke(wing);
    // the body and antennae
    g.fillStyle = "#3a2a20"; g.beginPath(); g.ellipse(MID, 380, 22, 190, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#3a2a20"; g.lineWidth = 6; g.beginPath(); g.moveTo(MID - 6, 200); g.quadraticCurveTo(MID - 40, 120, MID - 70, 110); g.moveTo(MID + 6, 200); g.quadraticCurveTo(MID + 40, 120, MID + 70, 110); g.stroke();
    g.fillStyle = "#3a2a20"; g.beginPath(); g.arc(MID - 72, 108, 10, 0, Math.PI * 2); g.arc(MID + 72, 108, 10, 0, Math.PI * 2); g.fill();
    // the magic mirror line
    if (!snap) { g.strokeStyle = `rgba(120,140,255,${0.35 + Math.sin(t * 3) * 0.2})`; g.setLineDash([12, 12]); g.lineWidth = 3; g.beginPath(); g.moveTo(MID, 20); g.lineTo(MID, BH - 20); g.stroke(); g.setLineDash([]); }
  };
  return { dispose() { S.dispose(); pal.remove(); sizes.remove(); stopHand(); } };
}
