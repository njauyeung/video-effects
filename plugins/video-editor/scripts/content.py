#!/usr/bin/env python3
"""The content engine's bookkeeping: formats, the board, and turning a format plus footage into an editable project.

Plain Python, nothing to install. It decides nothing about ideas or taste; it keeps the records straight.

  content.py VIDEOS formats                       list formats and their status
  content.py VIDEOS new-format NAME               start a format card
  content.py VIDEOS add TITLE --format F [...]    put a video idea on the board
  content.py VIDEOS move ID STAGE [--approved "his words"]
  content.py VIDEOS results ID views=1200 shares=30 [...]
  content.py VIDEOS build PROJECT --format F [--text id="..."]   make the timeline from the footage
  content.py VIDEOS status                        what is where, and who it waits on
  content.py VIDEOS check                         find mistakes in formats and the board
"""
import argparse, datetime, hashlib, json, os, re, shutil, statistics, sys

STAGES = ["idea", "script", "film", "edit", "review", "ready", "posted", "measured", "dropped"]
WAITS = {"idea": "Nathan picks", "script": "Nathan approves the script", "film": "Nathan films", "edit": "the engine edits", "review": "Nathan approves the cut", "ready": "Nathan posts", "posted": "numbers, a week after posting", "measured": "-", "dropped": "-"}
NEEDS_YES = {"script": "picking the idea", "film": "the script", "ready": "the final cut"}
FORMAT_STATUS = ["Idea", "Ready", "Proven", "Retired"]
VIDEO = (".mp4", ".mov", ".m4v", ".webm"); IMAGE = (".jpg", ".jpeg", ".png", ".webp"); AUDIO = (".mp3", ".wav", ".m4a", ".aac")
NUMBERS = ["views", "reach", "likes", "comments", "shares", "saves", "follows", "completion", "usual_views"]


def die(m): sys.exit("Stopped: " + m)
def today(): return datetime.date.today().isoformat()
def slug(n): return re.sub(r"[^a-z0-9]+", "-", n.lower()).strip("-")
def natural(s): return [int(t) if t.isdigit() else t.lower() for t in re.split(r"(\d+)", s)]
def kind(p): e = os.path.splitext(p)[1].lower(); return "video" if e in VIDEO else "image" if e in IMAGE else "audio" if e in AUDIO else None
def read(p, d=None):
    if d is not None and not os.path.exists(p): return d
    with open(p, encoding="utf-8") as f: return json.load(f) if p.endswith(".json") else f.read()
def write(p, v):
    os.makedirs(os.path.dirname(p), exist_ok=True); t = p + ".tmp"
    with open(t, "w", encoding="utf-8") as f: f.write(v if isinstance(v, str) else json.dumps(v, indent=1, ensure_ascii=False) + "\n")
    os.replace(t, p)


class Engine:
    def __init__(self, root):
        self.root = os.path.abspath(os.path.expanduser(root))
        if not os.path.isdir(os.path.join(self.root, "assets")): die(f"{root} is not a Videos folder (it has no assets folder)")
        self.formats_dir = os.path.join(self.root, "assets", "formats"); self.board_file = os.path.join(self.root, "content", "videos.json")

    # ---- formats
    def formats(self):
        out = {}
        for s in sorted(os.listdir(self.formats_dir)) if os.path.isdir(self.formats_dir) else []:
            p = os.path.join(self.formats_dir, s, "format.md")
            if os.path.exists(p): out[s] = {**front(read(p)), "slug": s, "template": os.path.exists(os.path.join(self.formats_dir, s, "template.json"))}
        return out

    def format(self, s):
        F = self.formats()
        if s not in F: die(f'there is no format "{s}". There are: {", ".join(F) or "none"}')
        return F[s]

    # ---- the board
    def board(self): return read(self.board_file, {"videos": []})
    def save(self, b): write(self.board_file, b); write(os.path.join(self.root, "content", "board.md"), self.page(b))
    def find(self, b, i): return next((v for v in b["videos"] if v["id"].lower() == i.lower()), None) or die(f"no video {i} on the board")

    def page(self, b):
        F = self.formats(); L = ["# Video board", "", "Written by `content.py`. Change it through the engine, not by hand.", ""]
        for s in STAGES:
            V = [v for v in b["videos"] if v["stage"] == s]
            if not V: continue
            L += [f"## {s.capitalize()} ({len(V)}): " + WAITS[s] if WAITS[s] != "-" else f"## {s.capitalize()} ({len(V)})", "", "| Id | Video | Format | Kind | Post by | Note |", "|---|---|---|---|---|---|"]
            L += [f'| {v["id"]} | {cell(v["title"])} | {F.get(v["format"], {}).get("name", v["format"])} | {v.get("kind") or "-"} | {v.get("post_by") or "-"} | {cell(v.get("link") or v.get("note"))} |' for v in V] + [""]
        R = self.learned(b)
        if R: L += ["## What the numbers say", "", "| Format | Videos measured | Middle views | Against his usual | Shares per 1,000 views | Saves per 1,000 views |", "|---|---|---|---|---|---|"] + ["| " + " | ".join(r) + " |" for r in R] + [""]
        return "\n".join(L)

    def learned(self, b):
        G = {}
        for v in b["videos"]:
            if (v.get("results") or {}).get("views"): G.setdefault(v["format"], []).append(v["results"])
        F = self.formats(); mid = lambda X: statistics.median(X) if X else None; show = lambda x, f="{:.1f}": "not available" if x is None else f.format(x)
        return [[F.get(s, {}).get("name", s), str(len(R)), show(mid([r["views"] for r in R]), "{:,.0f}"), show(mid([r["views"] / r["usual_views"] for r in R if r.get("usual_views")]), "{:.1f}x"), show(mid([1000 * r["shares"] / r["views"] for r in R if "shares" in r])), show(mid([1000 * r["saves"] / r["views"] for r in R if "saves" in r]))] for s, R in G.items()]

    # ---- from a format and footage to a timeline
    def build(self, project, fmt, texts, again):
        f = self.format(fmt); home = os.path.join(self.formats_dir, fmt); P = os.path.join(self.root, "projects", project); raw = os.path.join(P, "01_raw"); out = os.path.join(P, "03_drafts", "project.json")
        if not f["template"]: die(f'"{f["name"]}" is a guide with no template yet. Edit it by its beats instead')
        if not os.path.isdir(raw): die(f'there is no project "{project}". Make it with new-project.sh first')
        if os.path.exists(out) and not again: die("this project already has a timeline. Add --again to rebuild it; the current one is kept in 03_drafts/older")
        T, spec = read(os.path.join(home, "template.json")), read(os.path.join(home, "format.json")); clips = {c["id"]: c for c in T["clips"]}; files, media, said = {}, [], []
        def use(path):
            i = "m" + hashlib.md5((project + "/" + path).encode()).hexdigest()[:9]
            if i not in files: files[i] = {"path": path, "kind": kind(path), "size": os.path.getsize(os.path.join(P, path))}; media.append(i)
            return i
        def keep(name):  # a file that belongs to the format, such as its music
            to = os.path.join(raw, "format", os.path.basename(name)); os.makedirs(os.path.dirname(to), exist_ok=True)
            if not os.path.exists(to): shutil.copyfile(os.path.join(home, "files", name), to)
            return use("01_raw/format/" + os.path.basename(name))
        for s in spec["slots"]:
            d = os.path.join(raw, s["folder"]); L = [f'01_raw/{s["folder"]}/{n}' for n in sorted(os.listdir(d), key=natural) if kind(n) in ("video", "image") and not n.startswith(".")] if os.path.isdir(d) else []
            if not L and s.get("default"): said.append(f'{s["ask"]}: used the one that comes with the format'); ids = [keep(s["default"])]
            else:
                if len(L) < s.get("min", 1): die(f'{s["ask"]}: needs {s.get("min", 1)} in 01_raw/{s["folder"]}, found {len(L)}')
                ids = [use(p) for p in L]
            if s["kind"] == "many":
                for t in s["into"]: k = t.get("from", 0) % len(ids); clips[t["clip"]]["set"]["ids"] = ids[k:] + ids[:k]
                if len(ids) < s.get("best", 0): said.append(f'{s["ask"]}: {len(ids)} works, but {s["best"]} means nothing repeats')
            else:
                for n, group in enumerate(s["into"]):
                    for c in group: clips[c]["a"] = ids[n % len(ids)]
                if len(ids) < len(s["into"]): said.append(f'{s["ask"]}: {len(ids)} for {len(s["into"])} places, so some repeat')
        for name, cs in spec.get("keep", {}).items():
            for c in cs: clips[c]["a"] = keep(name)
        known = {t["id"]: t for t in spec.get("texts", [])}
        for k in texts:
            if k not in known: die(f'this format has no text called "{k}". It has: {", ".join(known)}')
        for k, t in known.items():
            for c in t["clips"]: clips[c]["text"] = texts.get(k, t["default"])
            if k not in texts: said.append(f'text "{k}" still says "{t["default"]}"')
        lost = [c["id"] for c in T["clips"] if c["kind"] == "media" and c.get("a") not in files or c["kind"] == "set" and not c["set"]["ids"]]
        if lost: die("the format leaves these clips empty: " + ", ".join(lost))
        if os.path.exists(out):
            o = os.path.join(P, "03_drafts", "older"); os.makedirs(o, exist_ok=True); os.replace(out, os.path.join(o, f"project {datetime.datetime.now():%Y-%m-%d %H.%M.%S}.json"))
        plan = {}
        for k, n in (("style", "mystyle.md"), ("board", "storyboard.md")):
            p = os.path.join(home, n)
            if os.path.exists(p):
                plan[k] = {"md": read(p), "ok": f.get("status") in ("Ready", "Proven")}  # an approved format is an approved style and storyboard
                if not os.path.exists(os.path.join(P, "03_drafts", n)): shutil.copyfile(p, os.path.join(P, "03_drafts", n))
        now = datetime.datetime.now(datetime.timezone.utc)
        doc = {**{k: v for k, v in T.items() if k != "clips"}, "name": project, "media": media, "plan": plan, "clips": T["clips"]}
        write(out, {"app": "video-editor", "format": 1, "id": "p" + hashlib.md5(f"{project}{now}".encode()).hexdigest()[:9], "name": project, "saved": now.strftime("%Y-%m-%dT%H:%M:%S.000Z"), "files": files, "doc": doc, "history": [{"t": int(now.timestamp() * 1000), "by": "Content engine", "what": f'Built from the format "{f["name"]}"'}]})
        return said

    def check(self):
        bad = []; F = self.formats()
        for s, f in F.items():
            h = os.path.join(self.formats_dir, s)
            for k in ("name", "status", "kind", "length", "ratio"):
                if not f.get(k): bad.append(f"format {s}: no {k}")
            if f.get("status") not in FORMAT_STATUS: bad.append(f"format {s}: status must be one of {', '.join(FORMAT_STATUS)}")
            if f["template"]:
                T, spec = read(os.path.join(h, "template.json")), read(os.path.join(h, "format.json")); ids = {c["id"]: c for c in T["clips"]}; fill = set()
                for q in spec["slots"]: fill |= {t["clip"] for t in q["into"]} if q["kind"] == "many" else {c for g in q["into"] for c in g}
                for n, cs in spec.get("keep", {}).items():
                    fill |= set(cs)
                    if not os.path.exists(os.path.join(h, "files", n)): bad.append(f"format {s}: files/{n} is missing")
                for q in spec["slots"]:
                    if q.get("default") and not os.path.exists(os.path.join(h, "files", q["default"])): bad.append(f'format {s}: files/{q["default"]} is missing')
                bad += [f"format {s}: clip {i} has nothing to fill it" for i, c in ids.items() if c["kind"] in ("media", "set") and i not in fill]
                bad += [f"format {s}: it names clip {i}, which is not in the template" for i in fill | {c for t in spec.get("texts", []) for c in t["clips"]} if i not in ids]
        seen = set()
        for v in self.board()["videos"]:
            if v["id"] in seen: bad.append(f'{v["id"]} is on the board twice')
            seen.add(v["id"])
            if v["stage"] not in STAGES: bad.append(f'{v["id"]}: unknown stage {v["stage"]}')
            if v["format"] not in F: bad.append(f'{v["id"]}: no format called {v["format"]}')
            if v["stage"] == "posted" and not v.get("link"): bad.append(f'{v["id"]}: posted, but no link')
        return bad


def cell(v): return re.sub(r"\s+", " ", str(v or "-")).replace("|", "\\|")
def front(md):
    m = re.match(r"---\n(.*?)\n---", md, re.S); return {k.strip(): v.strip().strip('"') for k, v in (l.split(":", 1) for l in (m.group(1).split("\n") if m else []) if ":" in l)}
def pairs(L, what):
    out = {}
    for x in L or []:
        if "=" not in x: die(f"{what} must look like name=value")
        k, v = x.split("=", 1); out[k] = v.replace("\\n", "\n")
    return out

CARD = """---
name: {name}
status: Idea
kind:
length:
ratio: 9:16
seen: {day}
source:
---

# {name}

**Use it when**

**Hook** (first 2 seconds, works with the sound off)

## Beats

| Time | On screen | Said | Text on screen |
|---|---|---|---|

## Film

## Edit

## Why it works

## What we learned
"""


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); p.add_argument("videos"); c = p.add_subparsers(dest="do", required=True)
    c.add_parser("formats"); c.add_parser("status"); c.add_parser("check"); a = c.add_parser("new-format"); a.add_argument("name")
    a = c.add_parser("add"); a.add_argument("title"); a.add_argument("--format", required=True)
    for k in ("kind", "story", "lane", "post-by", "project", "note", "source"): a.add_argument("--" + k)
    a = c.add_parser("move"); a.add_argument("id"); a.add_argument("stage", choices=STAGES); a.add_argument("--approved", help="what he said, for the steps that need his yes"); a.add_argument("--link"); a.add_argument("--project"); a.add_argument("--note")
    a = c.add_parser("results"); a.add_argument("id"); a.add_argument("numbers", nargs="+")
    a = c.add_parser("build"); a.add_argument("project"); a.add_argument("--format", required=True); a.add_argument("--text", action="append"); a.add_argument("--again", action="store_true")
    o = p.parse_args(); E = Engine(o.videos)
    if o.do == "formats":
        for s, f in E.formats().items(): print(f'{s}  |  {f.get("name")}  |  {f.get("status")}  |  {f.get("kind")}  |  {f.get("length")}  |  {"template" if f["template"] else "guide only"}')
    elif o.do == "new-format":
        t = os.path.join(E.formats_dir, slug(o.name), "format.md")
        if os.path.exists(t): die("that format already exists")
        write(t, CARD.format(name=o.name, day=today())); print(t)
    elif o.do == "add":
        b = E.board(); f = E.format(o.format); n = max([int(v["id"][1:]) for v in b["videos"]] or [0]) + 1
        if any(v["title"].lower() == o.title.lower() and v["stage"] != "dropped" for v in b["videos"]): die("a video with that title is already on the board")
        v = {"id": f"V{n:03}", "title": o.title, "format": o.format, "kind": o.kind or f.get("kind"), "stage": "idea", "story": o.story, "lane": o.lane, "post_by": o.post_by, "project": o.project, "note": o.note, "source": o.source, "added": today(), "log": []}
        b["videos"].append(v); E.save(b); print(v["id"])
    elif o.do == "move":
        b = E.board(); v = E.find(b, o.id)
        if o.stage in NEEDS_YES and not (o.approved or "").strip(): die(f'"{o.stage}" needs Nathan\'s yes on {NEEDS_YES[o.stage]}. Add --approved with what he said')
        forward = STAGES.index(o.stage) - STAGES.index(v["stage"])
        if o.stage != "dropped" and forward > 1: die(f'{v["id"]} is at "{v["stage"]}". The next step is "{STAGES[STAGES.index(v["stage"]) + 1]}"')
        if o.stage == "posted" and not (o.link or v.get("link")): die("add --link with the post's address")
        for k in ("link", "project", "note"):
            if getattr(o, k): v[k] = getattr(o, k)
        v["log"].append({"day": today(), "from": v["stage"], "to": o.stage, **({"approved": o.approved} if o.approved else {})}); v["stage"] = o.stage
        if o.stage == "posted": v["posted"] = today()
        E.save(b); print(f'{v["id"]} is at "{o.stage}": {WAITS[o.stage]}')
    elif o.do == "results":
        b = E.board(); v = E.find(b, o.id); R = {}
        if v["stage"] not in ("posted", "measured"): die("only a posted video has results")
        for k, x in pairs(o.numbers, "a number").items():
            if k not in NUMBERS: die(f'unknown number "{k}". Use: {", ".join(NUMBERS)}')
            try: R[k] = float(x.replace(",", ""))
            except ValueError: die(f"{k} must be a number. Leave it out if it isn't available")
        v["results"] = {**(v.get("results") or {}), **R, "taken": today()}; v["stage"] = "measured"; E.save(b); print("saved")
    elif o.do == "build":
        for l in E.build(o.project, o.format, pairs(o.text, "text"), o.again): print("Note: " + l)
        print("Built. Open the project in the editor, or render it with render.py")
    elif o.do == "status":
        b = E.board(); n = 0
        for s in STAGES[:-2]:
            for v in [v for v in b["videos"] if v["stage"] == s]: n += 1; late = f'  (post by {v["post_by"]})' if v.get("post_by") else ""; print(f'{v["id"]}  {s:7} {v["title"]}  [{v["format"]}]  waits on: {WAITS[s]}{late}')
        print(f"{n} in progress")
    elif o.do == "check":
        bad = E.check(); print("\n".join(bad) or "All good"); sys.exit(1 if bad else 0)


if __name__ == "__main__": main()
