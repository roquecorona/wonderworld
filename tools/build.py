"""Make the app icon, the install manifest and the offline service worker (which lists every file so the game works with no internet).
Run after any change:  python tools/build.py   (bumps the cache version so installed copies refresh)
"""
import json, os, struct, zlib, math, hashlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SKIP = {"prototype.html", "tools", ".git", ".gitignore", "mockup-1-space-map.jpg", "mockup-2-orbit-slingshot.jpg", "audio/_made.json", "sw.js", "README.md"}


def png(path, w, h, px):
    raw = b"".join(b"\x00" + bytes(px[y * w * 4:(y + 1) * w * 4]) for y in range(h))
    def chunk(t, d):
        c = struct.pack(">I", len(d)) + t + d
        return c + struct.pack(">I", zlib.crc32(t + d) & 0xffffffff)
    open(path, "wb").write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))


def icon(S, name):
    # a blue planet with a ring and a little rocket on a deep space background
    px = bytearray(S * S * 4)
    for y in range(S):
        for x in range(S):
            u, v = (x + 0.5) / S, (y + 0.5) / S
            col = (int(14 + 20 * v), int(18 + 24 * v), int(52 + 40 * v))
            h = math.sin(x * 12.9898 + y * 78.233) * 43758.5453
            if (h - math.floor(h)) > 0.996: col = (255, 255, 255)
            dx, dy = u - 0.46, v - 0.56
            d = math.hypot(dx, dy)
            ring = abs((dx * 0.95 + dy * 0.3) ** 2 / 0.16 + (dy * 0.95 - dx * 0.3) ** 2 / 0.012 - 1) < 0.18
            if d < 0.26:
                lit = max(0.25, min(1, 0.9 - (dx + dy) * 1.6))
                col = (int(47 * lit), int(155 * lit), int(216 * lit))
                if math.sin(u * 30) * math.cos(v * 26) > 0.45: col = (int(70 * lit), int(160 * lit), int(70 * lit))
            if ring and not (d < 0.26 and (dy * 0.95 - dx * 0.3) < 0): col = (255, 196, 90)
            # rocket in the top right
            rx, ry = u - 0.76, v - 0.24
            ax, ay = rx * 0.7 + ry * 0.7, -rx * 0.7 + ry * 0.7
            if abs(ax) < 0.05 - max(0, -ay - 0.06) * 0.6 and -0.12 < ay < 0.1: col = (242, 244, 248)
            if (ax ** 2 + (ay + 0.01) ** 2) < 0.0006: col = (95, 208, 255)
            if 0.1 <= ay < 0.17 and abs(ax) < 0.03: col = (255, 154, 61)
            i = (y * S + x) * 4
            px[i:i + 4] = bytes((col[0], col[1], col[2], 255))
    png(os.path.join(ROOT, name), S, S, px)


for s in (512, 192, 180):
    icon(s, f"icon-{s}.png")

json.dump({
    "name": "Wonder World", "short_name": "Wonder World", "description": "Play and learn with Cosmo the robot.",
    "start_url": "./", "scope": "./", "display": "fullscreen", "orientation": "landscape",
    "background_color": "#5fb8ff", "theme_color": "#5fb8ff",
    "icons": [{"src": "icon-192.png", "sizes": "192x192", "type": "image/png"}, {"src": "icon-512.png", "sizes": "512x512", "type": "image/png"},
              {"src": "icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}],
}, open(os.path.join(ROOT, "manifest.webmanifest"), "w"), indent=2)

files, h = [], hashlib.sha1()
for d, dirs, fs in os.walk(ROOT):
    rel = os.path.relpath(d, ROOT).replace("\\", "/")
    dirs[:] = [x for x in dirs if x not in SKIP]
    for f in sorted(fs):
        p = f if rel == "." else rel + "/" + f
        if p in SKIP or f in SKIP: continue
        files.append(p); h.update(open(os.path.join(d, f), "rb").read())
version = h.hexdigest()[:10]
sw = """// Space Explorers offline support: every file the game needs is saved on the first visit.
const CACHE = "wonder-world-%s";
const FILES = %s;
// cache: "reload" makes every file come fresh from the site, never from the browser's own short-term cache
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(["./", ...FILES].map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(r => { if (r && r.ok) caches.open(CACHE).then(c => c.put(e.request, r.clone())); return r; })));
});
""" % (version, json.dumps(files))
open(os.path.join(ROOT, "sw.js"), "w", encoding="utf-8", newline="\n").write(sw)
print(len(files), "files, cache", version)
