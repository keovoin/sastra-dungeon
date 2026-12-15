#!/usr/bin/env python3
"""Free cloud image generation via Hugging Face Spaces (FLUX.1-schnell).

No API key, no signup, no local GPU. Runs on Hugging Face's servers.

Usage:
  uv run --with gradio_client python tools/fluxgen.py "PROMPT" out.png
  uv run --with gradio_client python tools/fluxgen.py "PROMPT" out.png --w 768 --h 1024 --seed 7
  uv run --with gradio_client python tools/fluxgen.py --batch prompts.json

Batch file: JSON list of {"prompt": str, "out": str, "w": int, "h": int, "seed": int}
"""
import argparse
import json
import os
import shutil
import sys
import time


SPACE = "black-forest-labs/FLUX.1-schnell"
TOKEN = os.environ.get("HF_TOKEN") or os.environ.get("HUGGINGFACE_HUB_TOKEN")


def gen(client, prompt, out, w=768, h=1024, seed=7, steps=4):
    res, used_seed = client.predict(
        prompt=prompt, seed=seed, randomize_seed=False,
        width=w, height=h, num_inference_steps=steps, api_name="/infer")
    path = res if isinstance(res, str) else res.get("path")
    shutil.copy(path, out)
    return used_seed


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("prompt", nargs="?", help="text prompt")
    ap.add_argument("out", nargs="?", help="output image path")
    ap.add_argument("--w", type=int, default=768)
    ap.add_argument("--h", type=int, default=1024)
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--steps", type=int, default=4)
    ap.add_argument("--batch", help="JSON list of jobs")
    a = ap.parse_args()

    from gradio_client import Client
    client = Client(SPACE, token=TOKEN) if TOKEN else Client(SPACE)

    if a.batch:
        jobs = json.load(open(a.batch, encoding="utf-8"))
        for i, j in enumerate(jobs, 1):
            t = time.time()
            seed = gen(client, j["prompt"], j["out"], j.get("w", 768), j.get("h", 1024),
                       j.get("seed", 7), j.get("steps", 4))
            print(f"[{i}/{len(jobs)}] {j['out']} ({time.time()-t:.1f}s, seed {seed})")
        return

    if not (a.prompt and a.out):
        ap.error("prompt and out required unless --batch")

    t = time.time()
    seed = gen(client, a.prompt, a.out, a.w, a.h, a.seed, a.steps)
    print(f"saved {a.out} ({time.time()-t:.1f}s, seed {seed})")


if __name__ == "__main__":
    sys.exit(main())
