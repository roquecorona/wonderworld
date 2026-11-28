"""Make Cosmo's voice: one mp3 per line and reading level, from lines.json, with Microsoft's neural voice Ana.

Run from anywhere:  python tools/make_voice.py          (only makes files that are missing or whose text changed)
                    python tools/make_voice.py --all    (remakes everything)
"""
import asyncio, hashlib, json, os, sys
import edge_tts

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VOICE, RATE, PITCH = "en-US-AnaNeural", "-6%", "+0Hz"
OUT = os.path.join(ROOT, "audio")
os.makedirs(OUT, exist_ok=True)
lines = json.load(open(os.path.join(ROOT, "lines.json"), encoding="utf-8"))
stamp_path = os.path.join(OUT, "_made.json")
made = json.load(open(stamp_path, encoding="utf-8")) if os.path.exists(stamp_path) and "--all" not in sys.argv else {}


async def one(name, text):
    key = hashlib.sha1((VOICE + RATE + text).encode()).hexdigest()
    path = os.path.join(OUT, name + ".mp3")
    if made.get(name) == key and os.path.exists(path):
        return 0
    for attempt in range(4):
        try:
            await edge_tts.Communicate(text, VOICE, rate=RATE, pitch=PITCH).save(path)
            made[name] = key
            return 1
        except Exception:
            await asyncio.sleep(2 + attempt * 3)
    print("FAILED", name)
    return 0


async def main():
    jobs = []
    for lid, v in lines.items():
        for mode, text in v.items():
            jobs.append((lid + "." + mode, text))
    n = 0
    sem = asyncio.Semaphore(4)

    async def run(j):
        nonlocal n
        async with sem:
            n += await one(*j)
    await asyncio.gather(*(run(j) for j in jobs))
    json.dump(made, open(stamp_path, "w", encoding="utf-8"), indent=0)
    print("made", n, "of", len(jobs))

asyncio.run(main())
