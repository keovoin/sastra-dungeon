#!/usr/bin/env python3
"""Pollinations image generation via the authenticated gen.pollinations.ai API.

Uses the sk_ key from enter.pollinations.ai (Bearer header) — no 45s per-IP
limit, no logo. Reads POLLINATIONS_API_KEY from env.

Usage:
  python tools/genpollgen.py --batch docs/art-gen/batch_remaining.json
  python tools/genpollgen.py "PROMPT" out.png --w 512 --h 768
"""
import argparse
import json
import os
import sys
import time
import urllib.parse
import urllib.request
import urllib.error


BASE = "https://gen.pollinations.ai/image/"


def fetch_one(prompt, out, w=512, h=768, model="flux", key=None, tries=3):
    key = key or os.environ.get("POLLINATIONS_API_KEY") or ""
    q = {"width": w, "height": h, "model": model}
    url = BASE + urllib.parse.quote(prompt, safe="") + "?" + urllib.parse.urlencode(q)
    last = "no attempt made"
    for attempt in range(1, tries + 1):
        try:
            req = urllib.request.Request(url, headers={
                "Authorization": f"Bearer {key}",
                "User-Agent": "Mozilla/5.0",
            })
            with urllib.request.urlopen(req, timeout=180) as r:
                data = r.read()
            if len(data) > 5000:
                open(out, "wb").write(data)
                return True, f"ok {len(data)//1024}KB"
            last = f"short body {len(data)}B"
        except urllib.error.HTTPError as e:
            last = f"HTTP {e.code} {e.read()[:160]!r}"
        except Exception as e:
            last = repr(e)[:160]
        if attempt < tries:
            time.sleep(4 * attempt)
    return False, last


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("prompt", nargs="?")
    ap.add_argument("out", nargs="?")
    ap.add_argument("--w", type=int, default=512)
    ap.add_argument("--h", type=int, default=768)
    ap.add_argument("--model", default="flux")
    ap.add_argument("--batch", help="JSON list of jobs")
    ap.add_argument("--skip-existing", action="store_true", default=True)
    a = ap.parse_args()

    key = os.environ.get("POLLINATIONS_API_KEY") or ""
    if not key:
        print("POLLINATIONS_API_KEY not set", file=sys.stderr)
        return 2

    if a.batch:
        jobs = json.load(open(a.batch, encoding="utf-8"))
        ok = 0
        for i, j in enumerate(jobs, 1):
            out = j["out"]
            if a.skip_existing and os.path.exists(out) and os.path.getsize(out) > 5000:
                print(f"[{i}/{len(jobs)}] skip existing {out}", flush=True)
                continue
            t = time.time()
            good, msg = fetch_one(j["prompt"], out, j.get("w", 512), j.get("h", 768),
                                  a.model, key)
            print(f"[{i}/{len(jobs)}] {'OK' if good else 'FAIL'} {out} ({msg}, {time.time()-t:.0f}s)", flush=True)
            ok += 1 if good else 0
        print(f"done {ok}/{len(jobs)}", flush=True)
        return 0

    if not (a.prompt and a.out):
        ap.error("prompt and out required unless --batch")
    good, msg = fetch_one(a.prompt, a.out, a.w, a.h, a.model, key)
    print(("OK " if good else "FAIL ") + msg)
    return 0 if good else 1


if __name__ == "__main__":
    sys.exit(main())
