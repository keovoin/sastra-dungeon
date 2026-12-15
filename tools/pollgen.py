#!/usr/bin/env python3
"""Free image generation via Pollinations (no account, no API key).

Rate limit: 1 image / 45 s per network. HTTP 402 = FREE_LIMIT (wait),
503 = classic API saturated (wait and retry).

Usage:
  python tools/pollgen.py --batch docs/art-gen/batch_remaining.json
  python tools/pollgen.py "PROMPT" out.png --w 512 --h 768
"""
import argparse
import json
import sys
import time
import urllib.parse
import urllib.request
import urllib.error


BASE = "https://image.pollinations.ai/prompt/"


def fetch_one(prompt, out, w=512, h=768, seed=None, tries=8):
    q = {"width": w, "height": h, "nologo": "true"}
    if seed is not None:
        q["seed"] = seed
    url = BASE + urllib.parse.quote(prompt, safe="") + "?" + urllib.parse.urlencode(q)
    last = "no attempt made"
    for attempt in range(1, tries + 1):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(req, timeout=180) as r:
                data = r.read()
            if len(data) > 5000 and data[:2] == b"\xff\xd8":  # jpeg magic
                open(out, "wb").write(data)
                return True, f"ok {len(data)//1024}KB"
            # some responses carry a body explaining the limit
            msg = data[:160].decode("utf-8", "replace")
            if b"FREE_LIMIT" in data and b"Retry after" in data:
                wait = 50
            else:
                wait = 50
            last = msg
        except urllib.error.HTTPError as e:
            body = e.read()[:200].decode("utf-8", "replace")
            if e.code == 402:
                wait = 50
            elif e.code == 503:
                wait = 35
            else:
                wait = 30
            last = f"HTTP {e.code} {body[:120]}"
        except Exception as e:
            wait = 30
            last = repr(e)[:120]
        print(f"    retry {attempt}/{tries} ({last}) sleeping {wait}s", flush=True)
        time.sleep(wait)
    return False, last


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("prompt", nargs="?")
    ap.add_argument("out", nargs="?")
    ap.add_argument("--w", type=int, default=512)
    ap.add_argument("--h", type=int, default=768)
    ap.add_argument("--batch", help="JSON list of jobs ({prompt,out,w,h,seed})")
    ap.add_argument("--skip-existing", action="store_true", default=True)
    a = ap.parse_args()

    if a.batch:
        jobs = json.load(open(a.batch, encoding="utf-8"))
        ok = 0
        for i, j in enumerate(jobs, 1):
            out = j["out"]
            if a.skip_existing and __import__("os").path.exists(out):
                print(f"[{i}/{len(jobs)}] skip existing {out}", flush=True)
                continue
            t = time.time()
            good, msg = fetch_one(j["prompt"], out, j.get("w", 512), j.get("h", 768), j.get("seed"))
            print(f"[{i}/{len(jobs)}] {'OK' if good else 'FAIL'} {out} ({msg}, {time.time()-t:.0f}s)", flush=True)
            ok += 1 if good else 0
            time.sleep(46)  # respect the per-network window
        print(f"done {ok}/{len(jobs)}", flush=True)
        return 0

    if not (a.prompt and a.out):
        ap.error("prompt and out required unless --batch")
    good, msg = fetch_one(a.prompt, a.out, a.w, a.h)
    print(("OK " if good else "FAIL ") + msg)
    return 0 if good else 1


if __name__ == "__main__":
    sys.exit(main())
