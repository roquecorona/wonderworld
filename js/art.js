// The Art Studio's shared tools: a paper board that fits any screen, a paint palette, soft brushes, and the gallery.
export const BW = 1000, BH = 700;   // every art activity draws on a 1000 x 700 board

export function stage(UI, opts = {}) {
  const { el, hud } = UI;
  const layer = el("div", "studio"); hud.appendChild(layer);
  const cv = document.createElement("canvas"); layer.appendChild(cv);
  const g = cv.getContext("2d");
  let scale = 1, ox = 0, oy = 0, dpr = 1, raf = 0, alive = true;
  const s = { layer, g, render: null, onDown: null, onMove: null, onUp: null };
  function fit() {
    dpr = Math.min(2, devicePixelRatio || 1);
    const right = opts.palette === false ? 20 : (innerWidth < 760 ? 96 : 132), top = 84, bottom = 16, left = 20;
    const H = layer.clientHeight || innerHeight; const aw = innerWidth - left - right, ah = H - top - bottom;
    scale = Math.min(aw / BW, ah / BH); ox = left + (aw - BW * scale) / 2; oy = top + (ah - BH * scale) / 2;
    cv.width = innerWidth * dpr; cv.height = H * dpr; cv.style.width = innerWidth + "px"; cv.style.height = H + "px";
  }
  fit(); addEventListener("resize", fit);
  s.toBoard = e => ({ x: (e.clientX - ox) / scale, y: (e.clientY - oy) / scale });
  s.toScreen = (x, y) => ({ x: ox + x * scale, y: oy + y * scale });
  s.scale = () => scale;
  const frame = t => {
    if (!alive) return;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    g.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
    // the sheet of paper, with a soft shadow
    g.save(); g.shadowColor = "rgba(60,30,0,.35)"; g.shadowBlur = 24; g.shadowOffsetY = 8; g.fillStyle = opts.dark ? "#070b26" : "#fffdf6"; roundRect(g, 0, 0, BW, BH, 18); g.fill(); g.restore();
    g.save(); roundRect(g, 0, 0, BW, BH, 18); g.clip();
    if (s.render) s.render(g, t / 1000);
    g.restore();
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  let down = false;
  const pd = e => { down = true; try { cv.setPointerCapture(e.pointerId); } catch (_) {} s.onDown && s.onDown(s.toBoard(e), e); };
  const pm = e => { s.onMove && s.onMove(s.toBoard(e), down, e); };
  const pu = e => { if (!down) return; down = false; s.onUp && s.onUp(s.toBoard(e), e); };
  cv.addEventListener("pointerdown", pd); cv.addEventListener("pointermove", pm); cv.addEventListener("pointerup", pu); cv.addEventListener("pointercancel", pu);
  // a picture of the board for the gallery
  s.snapshot = () => {
    const c = document.createElement("canvas"); c.width = 500; c.height = 350; const x = c.getContext("2d");
    x.scale(0.5, 0.5); x.fillStyle = opts.dark ? "#070b26" : "#fffdf6"; x.fillRect(0, 0, BW, BH); s.render && s.render(x, performance.now() / 1000, true);
    return c.toDataURL("image/jpeg", 0.8);
  };
  s.dispose = () => { alive = false; cancelAnimationFrame(raf); removeEventListener("resize", fit); layer.remove(); };
  return s;
}

export function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

// a column of paint pots on the right; returns { set(colors), pick(i), color() }
export function palette(UI, colors, onPick) {
  const { el, hud, sfx } = UI;
  const box = el("div", "palette"); hud.appendChild(box);
  let cur = 0, list = [];
  const draw = () => {
    box.innerHTML = "";
    list.forEach((c, i) => {
      const b = el("div", "pot" + (i === cur ? " on" : "")); b.style.background = c;
      b.onpointerdown = e => { e.stopPropagation(); cur = i; sfx.tap(); draw(); onPick && onPick(c, i); };
      box.appendChild(b);
    });
  };
  const api = { set(cs) { list = cs.slice(); if (cur >= list.length) cur = 0; draw(); }, color: () => list[cur], pick(i) { cur = i; draw(); }, el: box, remove: () => box.remove() };
  api.set(colors);
  return api;
}

// gallery of finished pictures, kept per player, newest first, at most 30
export function addToGallery(UI, img, title) {
  const p = UI.player(); p.gallery = p.gallery || [];
  p.gallery.unshift({ img, title, at: Date.now() }); p.gallery.length = Math.min(p.gallery.length, 30);
  UI.persist();
}

// how much of a region is painted: sample a grid of points; inside(x,y) says which points belong to the region
export function coverage(ctx, inside, step = 14) {
  const { width: w, height: h } = ctx.canvas, data = ctx.getImageData(0, 0, w, h).data, k = w / BW;
  let n = 0, hit = 0;
  for (let y = step / 2; y < BH; y += step) for (let x = step / 2; x < BW; x += step) {
    if (!inside(x, y)) continue; n++;
    if (data[(Math.floor(y * k) * w + Math.floor(x * k)) * 4 + 3] > 40) hit++;
  }
  return n ? hit / n : 0;
}
// a paint layer the size of the board, at double resolution for crisp strokes
export function paintLayer() { const c = document.createElement("canvas"); c.width = BW * 2; c.height = BH * 2; const x = c.getContext("2d"); x.scale(2, 2); x.lineCap = x.lineJoin = "round"; return x; }
