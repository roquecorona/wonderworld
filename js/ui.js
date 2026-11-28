// Cosmo (the voice and the robot in the corner), the goal bar, buttons, the ghost hand, and sounds.
export const hud = document.getElementById("hud");
export const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

// ------------------------------------------------------------------ saves
const KEY = "explorer.v1";
export const save = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })();
save.players = save.players || { little: { stars: {}, cards: [] }, big: { stars: {}, cards: [] } };
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} }
export const player = () => save.players[save.mode || "big"];
export const mode = () => save.mode || "big";

// ------------------------------------------------------------------ Cosmo's voice
let LINES = {};
export async function loadLines() { LINES = await (await fetch("lines.json")).json(); }
const audio = new Audio(); audio.preload = "auto";
let speakId = 0, lastLine = null, pending = null;
const cosmo = el("div", "cosmo", `
  <svg viewBox="0 0 100 100" aria-hidden="true">
    <line x1="50" y1="14" x2="50" y2="4" stroke="#cfd8e6" stroke-width="4" stroke-linecap="round"/>
    <circle class="tip" cx="50" cy="5" r="6" fill="#ff7a3d"/>
    <rect x="12" y="14" width="76" height="62" rx="24" fill="#eef3fa" stroke="#9fb0c8" stroke-width="3"/>
    <rect x="22" y="26" width="56" height="34" rx="14" fill="#1b2340"/>
    <ellipse class="eye" cx="38" cy="42" rx="6" ry="8" fill="#7ff3ff"/>
    <ellipse class="eye" cx="62" cy="42" rx="6" ry="8" fill="#7ff3ff"/>
    <rect class="mouth" x="42" y="52" width="16" height="3" rx="1.5" fill="#7ff3ff"/>
    <circle cx="10" cy="45" r="7" fill="#9fb0c8"/><circle cx="90" cy="45" r="7" fill="#9fb0c8"/>
    <rect x="30" y="76" width="40" height="18" rx="8" fill="#dfe6f2" stroke="#9fb0c8" stroke-width="3"/>
  </svg>`);
const bar = document.getElementById("bar"); bar.appendChild(cosmo);
// Cosmo lives in his own bar along the bottom of the screen: what he says is written there, and 🔊 says it again.
// The game is drawn only above the bar, so his words can never cover anything.
const caption = el("div", "caption", `<span class="t"></span>`); bar.appendChild(caption);
const again = el("div", "again", "🔊"); bar.appendChild(again);
again.addEventListener("pointerdown", e => { e.stopPropagation(); if (lastLine) say(lastLine); });
function placeCaption() {}
cosmo.addEventListener("pointerdown", e => { e.stopPropagation(); if (lastLine) say(lastLine); });
const bubbleTxt = caption.querySelector(".t");
export function lineText(id) { const L = LINES[id] || {}; return L[mode()] || L.both || ""; }
export function say(id) {
  const L = LINES[id]; if (!L) return Promise.resolve();
  const variant = L[mode()] ? mode() : "both", text = L[variant], my = ++speakId;
  lastLine = id;
  bubbleTxt.textContent = text; cosmo.classList.add("talk"); placeCaption(); caption.classList.add("open");
  if (pending) pending();
  return new Promise(res => {
    pending = res;
    // when Cosmo stops talking the bubble fades away, so it never sits on top of the game; tapping Cosmo brings the line back
    const done = () => { if (my !== speakId) return; cosmo.classList.remove("talk"); pending = null; res(); };
    audio.onended = done; audio.onerror = () => setTimeout(done, text.length * 55);
    audio.src = "audio/" + id + "." + variant + ".mp3";
    const p = audio.play(); if (p && p.catch) p.catch(() => setTimeout(done, text.length * 55));
  });
}
// a few lines in a row; a newer say() cancels the rest
let seq = null;
export async function sayAll(ids) { const my = seq = {}; for (const id of ids) { if (seq !== my) return false; await say(id); await wait(300); } return seq === my; }
export const wait = ms => new Promise(r => setTimeout(r, ms));
// leaving a screen: stop talking, and leave any waiting line unanswered so the old screen's chain of lines ends here
export function quiet() { seq = null; speakId++; audio.pause(); cosmo.classList.remove("talk"); caption.classList.remove("open"); pending = null; }
export function hideBubble() { caption.classList.remove("open"); }

// ------------------------------------------------------------------ the goal bar: pictures first, so a non-reader knows the job
const goalBar = el("div", "goal"); hud.appendChild(goalBar);
export function goal(icons, lineId) {
  goalBar.innerHTML = ""; if (!icons) { goalBar.classList.remove("on"); return; }
  icons.forEach((ic, i) => { if (i) goalBar.appendChild(el("span", "arrow", "➜")); goalBar.appendChild(el("span", "gi " + (ic.done ? "done" : ""), ic.svg)); });
  if (lineId) { const b = el("span", "gi speak", "🔊"); b.onpointerdown = e => { e.stopPropagation(); say(lineId); }; goalBar.appendChild(b); }
  goalBar.classList.add("on");
}
export const ICON = {
  rocket: `<svg viewBox="0 0 40 40"><path d="M20 3c6 5 8 12 8 19l4 6-5 1-2 4h-10l-2-4-5-1 4-6c0-7 2-14 8-19z" fill="#f2f4f8" stroke="#e8432e" stroke-width="2"/><circle cx="20" cy="17" r="4" fill="#5fd0ff"/></svg>`,
  ring: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="13" fill="none" stroke="#5ff08f" stroke-width="5"/></svg>`,
  star: `<svg viewBox="0 0 40 40"><path d="M20 4l4.8 10 11 1.3-8.1 7.5 2.2 10.9L20 28.2l-9.9 5.5 2.2-10.9-8.1-7.5 11-1.3z" fill="#ffc83a"/></svg>`,
  sun: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="9" fill="#ffc83a"/><g stroke="#ffc83a" stroke-width="3" stroke-linecap="round"><path d="M20 3v5M20 32v5M3 20h5M32 20h5M8 8l3.5 3.5M28.5 28.5L32 32M8 32l3.5-3.5M28.5 11.5L32 8"/></g></svg>`,
  moon: `<svg viewBox="0 0 40 40"><path d="M26 6a14 14 0 1 0 8 22A12 12 0 0 1 26 6z" fill="#e8e6df"/></svg>`,
  house: `<svg viewBox="0 0 40 40"><path d="M6 20L20 8l14 12v14H6z" fill="#ffd27a"/><rect x="16" y="24" width="8" height="10" fill="#8a4f28"/><path d="M4 21L20 7l16 14" fill="none" stroke="#e8432e" stroke-width="3"/></svg>`,
  sleep: `<svg viewBox="0 0 40 40"><text x="8" y="28" font-size="22" font-weight="900" fill="#9fb4ff">Zz</text></svg>`,
  spin: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="11" fill="#2f9bd8"/><path d="M5 14a16 16 0 0 1 28-4M35 26a16 16 0 0 1-28 4" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>`,
  hole: `<svg viewBox="0 0 40 40"><ellipse cx="20" cy="20" rx="17" ry="7" fill="none" stroke="#ff9a3d" stroke-width="3"/><circle cx="20" cy="20" r="7" fill="#000" stroke="#ffd27a" stroke-width="1.5"/></svg>`,
};
export function moonIcon(phase) {   // 0 new, 0.25 half, 0.5 full, 0.12 crescent
  const lit = phase === "full" ? `<circle cx="20" cy="20" r="14" fill="#f2efe4"/>` :
    phase === "half" ? `<path d="M20 6a14 14 0 0 1 0 28z" fill="#f2efe4"/>` :
    phase === "crescent" ? `<path d="M20 6a14 14 0 0 1 0 28a9 14 0 0 0 0-28z" fill="#f2efe4"/>` : "";
  return `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="14" fill="#2a2f45" stroke="#555d7a" stroke-width="1.5" stroke-dasharray="${phase === "new" ? "3 3" : "0"}"/>${lit}</svg>`;
}

// ------------------------------------------------------------------ buttons, the ghost hand, the win card, the star burst
// one tap, one action: a second tap within a moment (a double tap, or a finger that bounces) is ignored,
// so Back or Done can never fire twice or land on the next screen's buttons
let lastTap = 0;
export const tapOK = () => { const now = performance.now(); if (now - lastTap < 450) return false; lastTap = now; return true; };
export function button(text, cls, onTap, parent = hud) {
  const b = el("div", "btn " + (cls || ""), text);
  const hold = /thrust|boost/.test(cls || "");    // hold-down buttons (engine, boost) must respond every time
  b.addEventListener("pointerdown", e => { e.stopPropagation(); e.preventDefault(); if (!hold && !tapOK()) return; sfx.tap(); onTap(e); });
  parent.appendChild(b); return b;
}
const hand = el("div", "hand", `<svg viewBox="0 0 60 60"><path d="M24 50c-6-4-12-12-12-16 0-3 4-4 6-1l4 4V14c0-3 5-3 5 0v14c0-3 5-3 5 0v2c0-3 5-3 5 0v2c0-3 5-3 5 0v10c0 6-3 10-6 12z" fill="#fff" stroke="#1b2340" stroke-width="2.5" stroke-linejoin="round"/></svg>`);
hud.appendChild(hand);
let handAnim = null;
export function ghostHand(from, to) {
  stopHand(); hand.style.display = "block";
  const dur = 1800, t0 = performance.now();
  const step = now => {
    const k = ((now - t0) % (dur + 700)) / dur, u = Math.min(1, k), e = u < 0.15 ? 0 : (u - 0.15) / 0.85, s = e * e * (3 - 2 * e);
    hand.style.left = from.x + (to.x - from.x) * s + "px"; hand.style.top = from.y + (to.y - from.y) * s + "px";
    hand.style.opacity = k > 1 ? 0 : 1; hand.classList.toggle("press", u > 0.1 && u < 0.98);
    handAnim = requestAnimationFrame(step);
  };
  handAnim = requestAnimationFrame(step);
}
export function stopHand() { if (handAnim) cancelAnimationFrame(handAnim); handAnim = null; hand.style.display = "none"; }

export function winCard({ stars = 3, card = null, buttons = [] }) {
  const box = el("div", "win");
  box.appendChild(el("div", "wstars", [0, 1, 2].map(i => `<span class="${i < stars ? "on" : ""}" style="animation-delay:${0.25 + i * 0.25}s">★</span>`).join("")));
  if (card) { const c = el("div", "card new", cardFace(card)); c.onpointerdown = e => { e.stopPropagation(); say(card); }; box.appendChild(c); }
  const row = el("div", "row"); buttons.forEach(([t, cls, fn]) => button(t, cls, fn, row)); box.appendChild(row);
  hud.appendChild(box); confetti();
  return box;
}
export const CARDS = {
  "card.gravity": { title: "Gravity", art: `<circle cx="50" cy="62" r="26" fill="#2f9bd8"/><path d="M38 52q6-6 14 0q4 8-4 10q-10 2-10-10z" fill="#5fd38a"/><circle cx="50" cy="16" r="7" fill="#e8432e"/><path d="M50 26v12m-5-5l5 6 5-6" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>` },
  "card.moon": { title: "The Moon", art: `<circle cx="50" cy="50" r="32" fill="#cfccc4"/><circle cx="40" cy="40" r="7" fill="#a9a59c"/><circle cx="62" cy="58" r="9" fill="#a9a59c"/><circle cx="58" cy="34" r="4" fill="#a9a59c"/>` },
  "card.daynight": { title: "Day and night", art: `<circle cx="50" cy="50" r="30" fill="#1b2a55"/><path d="M50 20a30 30 0 0 1 0 60z" fill="#2f9bd8"/><circle cx="14" cy="50" r="8" fill="#ffc83a"/>` },
  "card.phases": { title: "Moon shapes", art: `<g>${[18, 50, 82].map((x, i) => `<circle cx="${x}" cy="50" r="13" fill="#2a2f45"/>` + (i === 0 ? `<path d="M${x} 37a13 13 0 0 1 0 26a8 13 0 0 0 0-26z" fill="#f2efe4"/>` : i === 1 ? `<path d="M${x} 37a13 13 0 0 1 0 26z" fill="#f2efe4"/>` : `<circle cx="${x}" cy="50" r="13" fill="#f2efe4"/>`)).join("")}</g>` },
  "card.blackhole": { title: "Black holes", art: `<ellipse cx="50" cy="52" rx="44" ry="14" fill="none" stroke="#ff9a3d" stroke-width="6"/><circle cx="50" cy="50" r="18" fill="#000" stroke="#ffd27a" stroke-width="2"/><path d="M14 52a36 14 0 0 0 72 0" fill="none" stroke="#ffc070" stroke-width="6"/>` },
  "card.mercury": { title: "Mercury", art: `<circle cx="50" cy="50" r="30" fill="#a9a59c"/><circle cx="40" cy="42" r="5" fill="#8a8680"/><circle cx="60" cy="60" r="7" fill="#8a8680"/><circle cx="12" cy="20" r="10" fill="#ffc83a"/>` },
  "card.venus": { title: "Venus", art: `<circle cx="50" cy="50" r="30" fill="#e8c07a"/><path d="M22 44q28-10 56 0M24 58q26 8 52 0" stroke="#f6dca8" stroke-width="5" fill="none"/>` },
  "card.mars": { title: "Mars", art: `<circle cx="50" cy="50" r="30" fill="#d0603a"/><path d="M36 62l14-22 14 22z" fill="#a84a2a"/><path d="M28 30q8-4 14 0" stroke="#fff" stroke-width="4" fill="none"/>` },
  "card.jupiter": { title: "Jupiter", art: `<circle cx="50" cy="50" r="30" fill="#d8b48a"/><path d="M22 40h56M20 52h60M24 64h52" stroke="#b07a50" stroke-width="5"/><ellipse cx="62" cy="60" rx="9" ry="5" fill="#c4502f"/>` },
  "card.saturn": { title: "Saturn", art: `<circle cx="50" cy="50" r="30" fill="#e6cf96"/><ellipse cx="50" cy="52" rx="46" ry="12" fill="none" stroke="#c9a868" stroke-width="5" transform="rotate(-15 50 52)"/>` },
  "card.uranus": { title: "Uranus", art: `<circle cx="50" cy="50" r="30" fill="#9fe3ea"/><ellipse cx="50" cy="50" rx="10" ry="44" fill="none" stroke="#c8f4f8" stroke-width="3"/>` },
  "card.neptune": { title: "Neptune", art: `<circle cx="50" cy="50" r="30" fill="#3f6fe8"/><ellipse cx="60" cy="56" rx="8" ry="5" fill="#1f3a9a"/><path d="M24 42q14-6 30 0" stroke="#bcd0ff" stroke-width="3" fill="none"/>` },
  "card.pluto": { title: "Pluto", art: `<circle cx="50" cy="50" r="30" fill="#c8a888"/><path d="M56 70C46 62 42 56 45 51s8-3 10 1c2-4 8-6 10-1s0 11-9 19z" fill="#fff"/>` },
  "card.nursery": { title: "Star nursery", art: `<circle cx="40" cy="45" r="30" fill="#ff78c8" opacity=".45"/><circle cx="62" cy="58" r="28" fill="#7aa8ff" opacity=".45"/><circle cx="52" cy="50" r="9" fill="#fff8d0"/>` },
  "card.constellations": { title: "Constellations", art: `<path d="M12 40L28 34 42 42 56 46 60 66 80 70 84 50 56 46" fill="none" stroke="#8fb0ff" stroke-width="3"/>${[[12, 40], [28, 34], [42, 42], [56, 46], [60, 66], [80, 70], [84, 50]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#fff"/>`).join("")}<circle cx="90" cy="14" r="5" fill="#ffd84a"/>` },
  "card.milkyway": { title: "Milky Way", art: `<ellipse cx="50" cy="50" rx="42" ry="16" fill="#b8a8ff" opacity=".35"/><ellipse cx="50" cy="50" rx="14" ry="8" fill="#ffe8b0"/><circle cx="74" cy="56" r="3.5" fill="#ffd84a"/>` },
  "card.andromeda": { title: "Andromeda", art: `<ellipse cx="50" cy="50" rx="44" ry="18" fill="#ffd0b0" opacity=".35" transform="rotate(-25 50 50)"/><ellipse cx="50" cy="50" rx="12" ry="7" fill="#fff0e0" transform="rotate(-25 50 50)"/>` },
  "card.colors": { title: "Mixing colors", art: `<circle cx="34" cy="38" r="20" fill="#e8322b"/><circle cx="66" cy="38" r="20" fill="#ffd21f" opacity=".9"/><circle cx="50" cy="66" r="20" fill="#2a62d8" opacity=".85"/>` },
  "card.shapes": { title: "Shapes", art: `<circle cx="30" cy="34" r="16" fill="none" stroke="#7ff3ff" stroke-width="6"/><path d="M70 18l18 32H52z" fill="none" stroke="#ffd84a" stroke-width="6" stroke-linejoin="round"/><rect x="22" y="60" width="56" height="26" fill="none" stroke="#ff8fd0" stroke-width="6"/>` },
  "card.light": { title: "Light and shadow", art: `<circle cx="20" cy="20" r="12" fill="#ffd21f"/><circle cx="56" cy="52" r="26" fill="#e8322b"/><path d="M56 26a26 26 0 0 1 0 52a16 26 0 0 0 0-52z" fill="#00000066" transform="rotate(45 56 52)"/><circle cx="46" cy="42" r="6" fill="#fff"/><ellipse cx="70" cy="86" rx="26" ry="6" fill="#00000055"/>` },
  "card.symmetry": { title: "Symmetry", art: `<path d="M50 50C38 18 8 20 12 42s24 18 38 8zM50 50c12-32 42-30 38-8s-24 18-38 8z" fill="#ff6fb5"/><path d="M50 52c-12 6-30 16-26 28s20-6 26-28zM50 52c12 6 30 16 26 28s-20-6-26-28z" fill="#ffd21f"/><path d="M50 14v76" stroke="#7ff3ff" stroke-width="2" stroke-dasharray="4 4"/>` },
  "card.sun": { title: "The Sun", art: `<circle cx="50" cy="50" r="26" fill="#ffc83a"/><circle cx="50" cy="50" r="34" fill="none" stroke="#ff9a3d" stroke-width="4" stroke-dasharray="6 6"/>` },
};
export function cardFace(id) { const c = CARDS[id]; return `<svg viewBox="0 0 100 100">${c.art}</svg><b>${c.title}</b>`; }
export function giveCard(id) { const p = player(); if (!p.cards.includes(id)) { p.cards.push(id); persist(); return true; } return false; }
export function setStars(key, n) { const p = player(); p.stars[key] = Math.max(p.stars[key] || 0, n); persist(); }

export function confetti() {
  for (let i = 0; i < 26; i++) {
    const s = el("span", "conf", "★"); s.style.left = Math.random() * 100 + "vw"; s.style.color = ["#ffd84a", "#5ff08f", "#7ff3ff", "#ff8fd0"][i % 4];
    s.style.animationDuration = 1.3 + Math.random() + "s"; s.style.fontSize = 18 + Math.random() * 22 + "px"; hud.appendChild(s); setTimeout(() => s.remove(), 2600);
  }
}
export function clearHud() { [...hud.children].forEach(c => { if (c !== goalBar && c !== hand) c.remove(); }); goal(null); stopHand(); }

// ------------------------------------------------------------------ little sounds made on the spot
let actx = null;
export function unlockAudio() { try { if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)(); if (actx.state !== "running") actx.resume(); } catch (e) {} audio.play().catch(() => {}); audio.pause(); }
function tone(f, d, type = "sine", v = 0.12, delay = 0, to) {
  if (!actx) return; const t0 = actx.currentTime + delay, o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t0); if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + d);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
  o.connect(g); g.connect(actx.destination); o.start(t0); o.stop(t0 + d + 0.05);
}
export const sfx = {
  tap: () => tone(660, 0.07, "triangle", 0.08),
  launch: () => { tone(180, 0.6, "sawtooth", 0.05, 0, 600); tone(90, 0.5, "triangle", 0.08, 0, 300); },
  star: () => [880, 1175, 1568].forEach((f, i) => tone(f, 0.15, "triangle", 0.1, i * 0.07)),
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.2, "triangle", 0.12, i * 0.1)),
  bonk: () => tone(200, 0.3, "square", 0.06, 0, 90),
  whoosh: () => tone(300, 0.4, "sine", 0.05, 0, 900),
  ding: () => tone(1046, 0.25, "sine", 0.1),
};
