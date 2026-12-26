#!/usr/bin/env python3
"""Works with WhisperX's JSON. Standard library only.
  words.py find  talk.json "growth"            where a word or phrase is said, in seconds
  words.py lines talk.json                     the transcript, each line with its start
  words.py pack  talk.json talk.mov out.json   the document to store in the editor's `words` collection
"""
import json, re, sys, time

def load(path):
    d = json.load(open(path, encoding="utf-8")); out = []
    for g in d.get("segments") or [{"words": d.get("word_segments", [])}]:
        for w in g.get("words", []):
            if str(w.get("word", "")).strip(): out.append([w["word"].strip(), w.get("start"), w.get("end")])
        if out: out[-1].append(True)
    if not any(w[1] is not None for w in out): sys.exit("No word timings in this file. Run WhisperX with alignment on and JSON output.")
    return out

norm = lambda w: re.sub(r"[^\w']", "", w.lower().replace("’", "'"))

def main():
    if len(sys.argv) < 3: sys.exit(__doc__)
    cmd, W = sys.argv[1], load(sys.argv[2])
    if cmd == "find" and len(sys.argv) > 3:
        q = [norm(x) for x in sys.argv[3].split()]; N = [norm(w[0]) for w in W]; n = 0
        for i in range(len(N) - len(q) + 1):
            if N[i:i + len(q)] == q:
                n += 1; s = next((w[1] for w in W[i:] if w[1] is not None), None); e = W[i + len(q) - 1][2]
                print(f"{n}. {s} to {e if e is not None else '?'}  ... {' '.join(w[0] for w in W[max(0, i - 4):i + len(q) + 4])} ...")
        if not n: print("Not said")
    elif cmd == "lines":
        L = []
        for w in W:
            L.append(w)
            if len(w) > 3 or re.search(r"[.!?]$", w[0]): print(next((x[1] for x in L if x[1] is not None), "?"), " ".join(x[0] for x in L)); L = []
        if L: print(L[0][1], " ".join(x[0] for x in L))
    elif cmd == "pack" and len(sys.argv) > 4:
        f = lambda v: "" if v is None else f"{v:g}"; t = "\n".join("\t".join((" ".join(w[0].split()), f(w[1]), f(w[2]))) for w in W)
        doc = json.dumps({"file": re.split(r"[\\/]", sys.argv[3])[-1], "at": int(time.time() * 1000), "t": t}, ensure_ascii=False)
        if len(doc.encode()) > 250_000: sys.exit("Too long to send (over about an hour of speech). Drop the WhisperX .json into the editor instead.")
        open(sys.argv[4], "w", encoding="utf-8").write(doc); print(f"{len(W)} words packed")
    else: sys.exit(__doc__)

main()
