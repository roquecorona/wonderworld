// Constellations: tap the stars in order to draw the Big Dipper, Orion and Cassiopeia.
// Then follow the Big Dipper's pointer stars to find the North Star, and learn that a star's color tells how hot it is.
import { stage, BW, BH } from "./art.js";

const SKY = [
  { name: "Big Dipper", line: "const.dipper", doneLine: "const.dipperdone",
    stars: [[150, 250, "w"], [270, 225, "w"], [380, 265, "w"], [480, 290, "w"], [520, 420, "w"], [690, 450, "w"], [720, 320, "w"]],
    strokes: [[0, 1, 2, 3, 4, 5, 6, 3]], north: [800, 110],
    art: g => { g.fillStyle = "rgba(140,170,255,.12)"; g.beginPath(); g.moveTo(480, 290); g.lineTo(520, 420); g.lineTo(690, 450); g.lineTo(720, 320); g.closePath(); g.fill(); } },
  { name: "Orion", line: "const.orion", doneLine: "const.oriondone",
    stars: [[380, 170, "r"], [610, 180, "w"], [455, 360, "w"], [505, 350, "w"], [555, 340, "w"], [410, 540, "w"], [640, 530, "b"]],
    strokes: [[0, 2, 3, 4, 1, 0], [2, 5], [4, 6]],
    art: g => { g.strokeStyle = "rgba(140,170,255,.25)"; g.lineWidth = 5; g.beginPath(); g.arc(495, 110, 34, 0, Math.PI * 2); g.moveTo(380, 170); g.quadraticCurveTo(300, 90, 330, 30); g.moveTo(610, 180); g.quadraticCurveTo(720, 230, 690, 330); g.stroke(); } },
  { name: "Cassiopeia", line: "const.cass", doneLine: "const.cassdone",
    stars: [[230, 300, "w"], [360, 430, "w"], [480, 320, "w"], [610, 440, "w"], [740, 300, "w"]],
    strokes: [[0, 1, 2, 3, 4]],
    art: g => { g.fillStyle = "rgba(255,216,120,.12)"; g.beginPath(); g.moveTo(230, 300); [[360, 430], [480, 320], [610, 440], [740, 300], [740, 520], [230, 520]].forEach(p => g.lineTo(...p)); g.closePath(); g.fill(); } },
];
const STAR_COL = { w: "#ffffff", r: "#ff8a5a", b: "#9fc8ff" };

export default function ({ UI, mode, back, done }) {
  const little = mode === "little";
  const { say, sayAll, button, goal, ghostHand, stopHand, winCard, giveCard, sfx } = UI;
  const S = stage(UI, { palette: false, dark: true });
  document.body.classList.add("night");
  button("◀ Back", "back", () => back());
  const bg = Array.from({ length: 260 }, () => [Math.random() * BW, Math.random() * BH, Math.random() * 1.6 + 0.3, Math.random() * 6]);
  let ci = 0, si = 0, k = 0, drawn = [], phase = "connect", box = null, northShown = false, flash = 0;
  const C = () => SKY[ci];
  const nextStar = () => C().strokes[si][k];
  function begin(i) {
    ci = i; si = 0; k = 0; drawn = []; phase = "connect"; if (box) { box.remove(); box = null; }
    goal([{ svg: `<svg viewBox="0 0 40 40"><path d="M6 30L16 12 26 20 34 8" fill="none" stroke="#8fb0ff" stroke-width="3"/>${[[6, 30], [16, 12], [26, 20], [34, 8]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.5" fill="#fff"/>`).join("")}</svg>` }], C().line);
    (i === 0 ? sayAll(["const.hello", "const.how", C().line]) : say(C().line));
    if (i === 0) { const p = S.toScreen(...C().stars[0]); ghostHand(p, p); }
  }
  async function strokeDone() {
    si++; k = 0;
    if (si < C().strokes.length) return;
    phase = "pic"; sfx.star(); flash = 1;
    await say(C().doneLine);
    if (ci === 0 && !little) { phase = "north"; await say("const.north"); return; }
    next();
  }
  async function next() {
    done(Math.min(3, ci + 1));
    if (ci < SKY.length - 1) { await UI.wait(400); begin(ci + 1); return; }
    phase = "done"; sfx.win();
    const isNew = giveCard("card.constellations");
    box = winCard({ stars: 3, card: isNew ? "card.constellations" : null, buttons: [["↺ Again", "", () => begin(0)], ["✔ Fly on", "go", () => back()]] });
    await say("const.win"); if (isNew) { await say("card.new"); await say("card.constellations"); }
  }
  S.onDown = async p => {
    stopHand();
    if (phase === "north") {
      const [nx, ny] = C().north;
      if (Math.hypot(p.x - nx, p.y - ny) < 60) { phase = "pic"; northShown = true; sfx.star(); await say("const.northyes"); next(); }
      else { sfx.bonk(); say("const.northhint"); }
      return;
    }
    if (phase !== "connect") return;
    const [x, y] = C().stars[nextStar()];
    if (Math.hypot(p.x - x, p.y - y) < (little ? 80 : 45)) {
      sfx.ding();
      if (k > 0) drawn.push([C().strokes[si][k - 1], nextStar()]);
      k++;
      if (k >= C().strokes[si].length) strokeDone();
    } else if (C().stars.some(([sx, sy]) => Math.hypot(p.x - sx, p.y - sy) < 40)) { sfx.bonk(); if (little) say("const.thisone"); }
  };
  S.render = (g, t) => {
    // the night sky
    const grd = g.createLinearGradient(0, 0, 0, BH); grd.addColorStop(0, "#050820"); grd.addColorStop(1, "#141a4a"); g.fillStyle = grd; g.fillRect(0, 0, BW, BH);
    bg.forEach(([x, y, r, ph]) => { g.fillStyle = `rgba(255,255,255,${0.35 + Math.sin(t * 2 + ph) * 0.25})`; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); });
    g.fillStyle = "#0b1a10"; g.beginPath(); g.moveTo(0, BH); for (let x = 0; x <= BW; x += 50) g.lineTo(x, BH - 40 - Math.sin(x * 0.01) * 20 - Math.sin(x * 0.033) * 10); g.lineTo(BW, BH); g.fill();
    const c = C();
    if (phase !== "connect") c.art(g);
    // the North Star, and the pointer line once found
    if (ci === 0 && (phase === "north" || northShown)) {
      const [nx, ny] = c.north, [ax, ay] = c.stars[5], [bx, by] = c.stars[6];
      g.strokeStyle = `rgba(255,216,74,${northShown ? 0.7 : 0.25 + Math.sin(t * 4) * 0.2})`; g.setLineDash([10, 12]); g.lineWidth = 3; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.lineTo(nx, ny); g.stroke(); g.setLineDash([]);
      g.fillStyle = "#fff8c8"; g.beginPath(); g.arc(nx, ny, northShown ? 9 : 5, 0, Math.PI * 2); g.fill();
      if (northShown) { g.font = "bold 26px Trebuchet MS, sans-serif"; g.fillStyle = "#ffd84a"; g.textAlign = "left"; g.fillText("North Star", nx + 16, ny + 8); }
    }
    // lines drawn so far, glowing
    g.strokeStyle = "#8fb0ff"; g.lineWidth = 5; g.lineCap = "round"; g.shadowColor = "#8fb0ff"; g.shadowBlur = 14;
    drawn.forEach(([a, b]) => { g.beginPath(); g.moveTo(...c.stars[a].slice(0, 2)); g.lineTo(...c.stars[b].slice(0, 2)); g.stroke(); });
    g.shadowBlur = 0;
    // the stars; the next one pulses, and for the reader its number shows
    let order = []; c.strokes.forEach(st => st.forEach(i => { if (!order.includes(i)) order.push(i); }));
    c.stars.forEach(([x, y, col], i) => {
      const isNext = phase === "connect" && i === nextStar(), r = 9 + (isNext ? 6 + Math.sin(t * 6) * 4 : 0);
      g.fillStyle = STAR_COL[col]; g.shadowColor = STAR_COL[col]; g.shadowBlur = 18; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.shadowBlur = 0;
      if (isNext) { g.strokeStyle = "rgba(255,216,74,.9)"; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r + 12, 0, Math.PI * 2); g.stroke(); }
      if (!little && phase === "connect") { g.fillStyle = "#cfe0ff"; g.font = "bold 22px Trebuchet MS, sans-serif"; g.textAlign = "center"; g.fillText(String(order.indexOf(i) + 1), x + 22, y - 16); }
    });
    if (phase !== "connect") { g.font = "bold 44px Trebuchet MS, sans-serif"; g.fillStyle = `rgba(255,216,74,${Math.min(1, 0.4 + flash)})`; g.textAlign = "center"; g.fillText(c.name, BW / 2, 70); }
    flash = Math.max(0, flash - 0.01);
  };
  setTimeout(() => begin(0), 50);
  return { dispose() { S.dispose(); stopHand(); document.body.classList.remove("night"); } };
}
