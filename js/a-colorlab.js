// Color lab: drag two paints into the bowl to discover mixed colors, then paint a picture with them.
// Teaches primary and secondary colors, and (for the older reader) tints with white and shades with black.
import { stage, palette, addToGallery, BW, BH, roundRect } from "./art.js";

const PAINT = { red: "#e8322b", yellow: "#ffd21f", blue: "#2a62d8", white: "#ffffff", black: "#1d1d24" };
const MIX = {
  "red+yellow": ["orange", "#ff8a1c"], "blue+yellow": ["green", "#3fae3f"], "blue+red": ["purple", "#8e44c9"],
  "red+white": ["pink", "#ff9ec4"], "black+blue": ["navy", "#1d2f73"], "black+red": ["maroon", "#7a1a28"],
  "white+yellow": ["cream", "#fff1a8"], "blue+white": ["sky blue", "#9fd3ff"], "black+yellow": ["olive", "#7a7420"], "black+white": ["gray", "#8d8d93"],
};
const mixOf = (a, b) => a === b ? [a, PAINT[a]] : MIX[[a, b].sort().join("+")];
const TASKS = [
  { name: "orange", line: "mix.orange", pots: ["red", "yellow", "blue"] },
  { name: "green", line: "mix.green", pots: ["red", "yellow", "blue"] },
  { name: "purple", line: "mix.purple", pots: ["red", "yellow", "blue"] },
  { name: "pink", line: "mix.pink", pots: ["red", "yellow", "blue", "white"] },
  { name: "navy", line: "mix.navy", pots: ["red", "yellow", "blue", "white", "black"], bigOnly: true },
];
const HINT = { orange: "pumpkin", green: "leaf", purple: "grapes", pink: "flower", navy: "sky" };

export default function ({ UI, mode, back, done }) {
  const little = mode === "little";
  const { say, sayAll, button, goal, ghostHand, stopHand, winCard, giveCard, sfx } = UI;
  const tasks = TASKS.filter(t => !(little && t.bigOnly));
  const S = stage(UI, { palette: false });
  button("◀ Back", "back", () => back());
  let ti = 0, phase = "mix", bowl = [], mixed = null, mixT = 0, drag = null, made = [], busy = true, pal = null, fills = {}, box = null;
  const potPos = n => Array.from({ length: n }, (_, i) => ({ x: 110, y: 90 + i * (n > 3 ? 125 : 170) + (n > 3 ? 0 : 40) }));
  const BOWL = { x: 500, y: 430, r: 150 };

  function begin(i) {
    ti = i; bowl = []; mixed = null; busy = true; const t = tasks[i];
    goal([{ svg: blobSvg(PAINT.red) }, { svg: blobSvg(PAINT.yellow) }, { svg: blobSvg(MIX["red+yellow"][1]).replace(/#[0-9a-f]{6}/, colorOf(t.name)) }], t.line);
    const lines = i === 0 ? ["mix.teach", "mix.how", t.line] : [t.line];
    sayAll(lines).then(() => { busy = false; });
    busy = false;
    if (i === 0) { const a = S.toScreen(110, 130), b = S.toScreen(BOWL.x, BOWL.y); ghostHand(a, b); }
  }
  const colorOf = name => Object.values(MIX).find(m => m[0] === name)[1];
  const blobSvg = c => `<svg viewBox="0 0 40 40"><path d="M20 4c9 0 16 7 15 16-1 10-8 16-16 16S4 29 5 19C6 10 11 4 20 4z" fill="${c}" stroke="#00000033" stroke-width="2"/></svg>`;

  // ---- the coloring picture: each part is a shape you tap to fill
  const REG = [];
  const reg = (name, want, build) => { const p = new Path2D(); build(p); REG.push({ name, want, p }); };
  reg("sky", "navy", p => p.rect(0, 0, BW, 430));
  reg("moon", "cream", p => p.arc(860, 110, 55, 0, Math.PI * 2));
  reg("ground", "green", p => p.rect(0, 430, BW, BH - 430));
  reg("flowerA", "pink", p => { for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; p.moveTo(620 + Math.cos(a) * 60 + 30, 300 + Math.sin(a) * 60); p.arc(620 + Math.cos(a) * 60, 300 + Math.sin(a) * 60, 30, 0, Math.PI * 2); } });
  reg("flowerC", "yellow", p => p.arc(620, 300, 30, 0, Math.PI * 2));
  reg("stemF", "green", p => p.rect(612, 360, 16, 160));
  reg("pumpkin", "orange", p => p.ellipse(300, 545, 160, 110, 0, 0, Math.PI * 2));
  reg("stem", "green", p => { p.moveTo(285, 450); p.lineTo(315, 450); p.lineTo(325, 395); p.lineTo(298, 390); p.closePath(); });
  reg("grapes", "purple", p => { [[820, 470], [870, 470], [795, 515], [845, 515], [895, 515], [820, 560], [870, 560], [845, 605]].forEach(([x, y]) => { p.moveTo(x + 30, y); p.arc(x, y, 30, 0, Math.PI * 2); }); });
  reg("leaf", "green", p => { p.moveTo(845, 440); p.quadraticCurveTo(900, 380, 960, 410); p.quadraticCurveTo(910, 450, 845, 440); });

  function startPainting() {
    phase = "paint"; stopHand();
    goal([{ svg: blobSvg("#ff8a1c") }, { svg: `<svg viewBox="0 0 40 40"><path d="M8 32l6-2 18-18-4-4-18 18z" fill="#c98a4a"/><path d="M28 8l4 4 3-3-4-4z" fill="#555"/></svg>` }], "mix.paint");
    const cols = [PAINT.red, PAINT.yellow, PAINT.blue, ...made.map(m => m[1]), PAINT.white];
    pal = palette(UI, cols, () => {});
    say("mix.paint");
    button("✔ Done", "go done-btn", finish);
  }
  async function finish() {
    if (box) return; phase = "done";
    addToGallery(UI, S.snapshot(), "Color lab");
    sfx.win(); done(3);
    const isNew = giveCard("card.colors");
    box = winCard({ stars: 3, card: isNew ? "card.colors" : null, buttons: [["✔ Done", "go", () => back()]] });
    await say("mix.done"); if (isNew) { await say("card.new"); await say("card.colors"); }
  }

  S.onDown = p => {
    if (phase === "mix" && !mixed) {
      const t = tasks[ti], pp = potPos(t.pots.length);
      t.pots.forEach((name, i) => { if (Math.hypot(p.x - pp[i].x, p.y - pp[i].y) < 70) { drag = { name, x: p.x, y: p.y }; stopHand(); sfx.tap(); } });
    } else if (phase === "paint" && pal) {
      for (let i = REG.length - 1; i >= 0; i--) { if (S.g.isPointInPath(REG[i].p, p.x, p.y)) { fills[REG[i].name] = pal.color(); sfx.tap(); break; } }
    }
  };
  // isPointInPath uses the current transform, so test on a plain context instead
  const tester = document.createElement("canvas").getContext("2d");
  S.g.isPointInPath = (path, x, y) => tester.isPointInPath(path, x, y);
  S.onMove = (p, down) => { if (drag) { drag.x = p.x; drag.y = p.y; } };
  S.onUp = p => {
    if (!drag) return;
    const d = drag; drag = null;
    if (Math.hypot(p.x - BOWL.x, p.y - BOWL.y) < BOWL.r + 20 && bowl.length < 2) {
      bowl.push(d.name); sfx.ding();
      if (bowl.length === 2) { mixed = mixOf(bowl[0], bowl[1]); mixT = 0; setTimeout(check, 1300); }
    }
  };
  async function check() {
    const t = tasks[ti];
    if (mixed[0] === t.name) {
      sfx.star(); made.push(mixed); await say("mix.yes");
      if (ti < tasks.length - 1) begin(ti + 1); else startPainting();
    } else { sfx.bonk(); await say("mix.try"); bowl = []; mixed = null; }
  }

  S.render = (g, t, snap) => {
    if (phase === "mix" && !snap) {
      // table, pots, bowl, and the target color
      const tk = tasks[ti], pp = potPos(tk.pots.length);
      g.fillStyle = "#f3ead8"; g.fillRect(0, 0, BW, BH);
      tk.pots.forEach((name, i) => {
        const { x, y } = pp[i];
        g.fillStyle = "#d9c7a6"; g.beginPath(); g.ellipse(x, y + 46, 66, 16, 0, 0, Math.PI * 2); g.fill();
        if (!(drag && drag.name === name)) blob(g, x, y, 58, PAINT[name], t + i);
      });
      // the bowl
      g.fillStyle = "#c9d6e4"; g.beginPath(); g.ellipse(BOWL.x, BOWL.y + 40, BOWL.r + 30, 40, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#eef3f8"; g.beginPath(); g.arc(BOWL.x, BOWL.y, BOWL.r, 0, Math.PI); g.lineTo(BOWL.x - BOWL.r - 20, BOWL.y); g.closePath(); g.fill();
      g.strokeStyle = "#8aa0b8"; g.lineWidth = 6; g.beginPath(); g.ellipse(BOWL.x, BOWL.y, BOWL.r + 10, 34, 0, 0, Math.PI * 2); g.stroke();
      if (bowl.length) {
        mixT += 1 / 60;
        const swirl = mixed ? Math.min(1, mixT / 1.1) : 0;
        g.save(); g.beginPath(); g.ellipse(BOWL.x, BOWL.y + 4, BOWL.r, 28, 0, 0, Math.PI * 2); g.clip();
        if (mixed && swirl >= 1) { g.fillStyle = mixed[1]; g.fillRect(BOWL.x - BOWL.r, BOWL.y - 40, BOWL.r * 2, 80); }
        else bowl.forEach((name, i) => { g.fillStyle = PAINT[name]; g.beginPath(); const a = t * 6 * swirl + i * Math.PI; g.ellipse(BOWL.x + Math.cos(a) * 50 * (1 - swirl * 0.6), BOWL.y + 2, 90, 26, 0, 0, Math.PI * 2); g.fill(); });
        g.restore();
      }
      // the goal: a picture of the thing, in the color to make
      const want = colorOf(tk.name);
      g.fillStyle = "#fff"; roundRect(g, 760, 60, 200, 230, 24); g.fill(); g.strokeStyle = "#e2d5bb"; g.lineWidth = 4; g.stroke();
      thing(g, HINT[tk.name], 860, 165, want);
      g.fillStyle = "#6b5a3a"; g.font = "bold 34px Trebuchet MS, sans-serif"; g.textAlign = "center"; g.fillText(little ? "" : tk.name, 860, 270);
      // made colors so far
      made.forEach((m, i) => blob(g, 560 + i * 80, 650, 30, m[1], 0));
      if (drag) blob(g, drag.x, drag.y, 62, PAINT[drag.name], t);
      return;
    }
    // the coloring picture
    REG.forEach(r => { g.fillStyle = fills[r.name] || "#ffffff"; g.fill(r.p); });
    // stars in the sky, pumpkin ridges, outlines
    g.strokeStyle = "#2a2a33"; g.lineWidth = 5; g.lineJoin = "round";
    REG.forEach(r => g.stroke(r.p));
    g.lineWidth = 4; g.beginPath(); g.ellipse(300, 545, 60, 108, 0, 0, Math.PI * 2); g.moveTo(300, 437); g.lineTo(300, 653); g.stroke();
    g.fillStyle = "#2a2a33"; g.beginPath(); g.moveTo(60, 60); g.lineTo(80, 60); g.moveTo(70, 50); g.lineTo(70, 70); g.stroke();
  };
  function blob(g, x, y, r, c, t) {
    g.save(); g.translate(x, y); g.fillStyle = c;
    g.beginPath(); for (let k = 0; k <= 24; k++) { const a = k / 24 * Math.PI * 2, rr = r * (1 + Math.sin(a * 3 + t * 2) * 0.06); k ? g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fill();
    g.strokeStyle = "rgba(0,0,0,.18)"; g.lineWidth = 3; g.stroke();
    g.fillStyle = "rgba(255,255,255,.45)"; g.beginPath(); g.ellipse(-r * 0.3, -r * 0.35, r * 0.25, r * 0.15, -0.5, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  function thing(g, kind, x, y, c) {
    g.save(); g.translate(x, y); g.fillStyle = c; g.strokeStyle = "#2a2a33"; g.lineWidth = 4;
    if (kind === "pumpkin") { g.beginPath(); g.ellipse(0, 10, 70, 52, 0, 0, Math.PI * 2); g.fill(); g.stroke(); g.beginPath(); g.ellipse(0, 10, 26, 50, 0, 0, Math.PI * 2); g.stroke(); g.fillStyle = "#3fae3f"; g.fillRect(-6, -55, 12, 20); }
    else if (kind === "leaf") { g.beginPath(); g.moveTo(-60, 40); g.quadraticCurveTo(-40, -60, 60, -50); g.quadraticCurveTo(50, 40, -60, 40); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-60, 40); g.lineTo(40, -35); g.stroke(); }
    else if (kind === "grapes") { [[0, -40], [-25, -10], [25, -10], [-12, 20], [12, 20], [0, 48]].forEach(([a, b]) => { g.beginPath(); g.arc(a, b, 22, 0, Math.PI * 2); g.fill(); g.stroke(); }); }
    else if (kind === "flower") { for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; g.beginPath(); g.arc(Math.cos(a) * 36, Math.sin(a) * 36, 24, 0, Math.PI * 2); g.fill(); g.stroke(); } g.fillStyle = "#ffd21f"; g.beginPath(); g.arc(0, 0, 20, 0, Math.PI * 2); g.fill(); g.stroke(); }
    else if (kind === "sky") { g.beginPath(); roundRect(g, -80, -60, 160, 110, 14); g.fill(); g.fillStyle = "#fff1a8"; g.beginPath(); g.arc(40, -20, 18, 0, Math.PI * 2); g.fill(); g.fillStyle = "#fff"; [[-50, -30], [-20, 10], [10, -40], [-55, 30]].forEach(([a, b]) => { g.beginPath(); g.arc(a, b, 3, 0, Math.PI * 2); g.fill(); }); }
    g.restore();
  }
  setTimeout(() => begin(0), 50);
  return { dispose() { S.dispose(); pal && pal.remove(); stopHand(); } };
}
