#!/usr/bin/env python3
"""Cuts the original files with FFmpeg, using the editor's main track. Standard library only.
  cut.py state.json FOLDER out.mp4 [--dry]
state.json is the editor's `live/state` document; FOLDER holds the original footage.
Makes the cuts, speeds, volumes and framing. Titles, layers, effects and music stay in the editor.
"""
import json, os, subprocess, sys

def probe(f, kind):
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", kind, "-show_entries", "stream=index", "-of", "csv=p=0", f], capture_output=True, text=True)
    return bool(r.stdout.strip())

def tempo(s):  # atempo takes .5 to 2 at a time
    out = []
    while s > 2: out.append("atempo=2"); s /= 2
    while s < .5: out.append("atempo=.5"); s *= 2
    return ",".join(out + [f"atempo={s:.5f}"])

def main():
    if len(sys.argv) < 4: sys.exit(__doc__)
    state, folder, out = json.load(open(sys.argv[1], encoding="utf-8")), sys.argv[2], sys.argv[3]
    if os.path.exists(out): sys.exit(f"{out} already exists. Choose another name.")
    P = state["project"]; names = {m["id"]: m["name"] for m in state["media"]}; main_ = [c for c in P["clips"] if c["lane"] == "main"]
    W, H = {"9:16": (1080, 1920), "4:5": (1080, 1350), "1:1": (1080, 1080), "16:9": (1920, 1080)}[P["ratio"]]
    if not main_: sys.exit("The main track is empty")
    inputs, parts, left = [], [], []; mute = P.get("off", {}).get("main")
    for i, c in enumerate(main_):
        f = os.path.join(folder, os.path.basename(names.get(c.get("a"), "")));
        if not os.path.isfile(f): sys.exit(f"Not in that folder: {names.get(c.get('a'), 'a sample or missing clip')}")
        d, sp = (c["out"] - c["in"]), c.get("speed", 1); inputs += ["-ss", f"{c['in']:.4f}", "-t", f"{d:.4f}", "-i", f]
        fit = f"scale={W}:{H}:force_original_aspect_ratio=decrease,pad={W}:{H}:(ow-iw)/2:(oh-ih)/2" if c.get("fit") == "fit" else f"scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H}"
        parts.append(f"[{i}:v:0]setpts=(PTS-STARTPTS)/{sp},{fit},fps=30,setsar=1,format=yuv420p,trim=duration={d / sp:.4f}[v{i}]")
        parts.append((f"[{i}:a:0]asetpts=PTS-STARTPTS,{tempo(sp)},volume={0 if mute else c.get('vol', 1)}," if probe(f, "a") else "anullsrc=r=48000:cl=stereo,") + f"aformat=sample_rates=48000:channel_layouts=stereo,apad,atrim=duration={d / sp:.4f}[a{i}]")
        if c.get("fx") or c.get("zoom", 1) != 1: left.append(names[c["a"]])
    g = ";".join(parts) + ";" + "".join(f"[v{i}][a{i}]" for i in range(len(main_))) + f"concat=n={len(main_)}:v=1:a=1[v][a]"
    cmd = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-n", *inputs, "-filter_complex", g, "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-crf", "17", "-preset", "medium", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", out]
    if "--dry" in sys.argv: return print(" ".join(cmd))
    subprocess.run(cmd, check=True); print(f"{len(main_)} pieces, {sum((c['out'] - c['in']) / c.get('speed', 1) for c in main_):.2f} s: {out}")
    if left: print("Effects or zoom left out on:", ", ".join(sorted(set(left))))

main()
