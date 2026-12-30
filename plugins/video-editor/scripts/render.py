#!/usr/bin/env python3
"""Opens a project in the editor without a window and exports it, exactly as the Export button would.

  render.py VIDEOS PROJECT                 a draft into 03_drafts
  render.py VIDEOS PROJECT --final         a finished video into 04_exports
  render.py VIDEOS PROJECT --stills DIR    pictures from the draft to look at, one a second

Needs Node 20, Google Chrome, FFmpeg, and Playwright for Python (pip install playwright). If the network blocks
cdn.jsdelivr.net, set MEDIABUNNY to a local copy of mediabunny.min.mjs.
"""
import argparse, os, re, socket, subprocess, sys, tempfile, time

HERE = os.path.dirname(os.path.abspath(__file__))
EDITOR = next((p for p in (os.path.join(HERE, "editor.mjs"), os.path.join(HERE, "../../../engine/editor.mjs")) if os.path.exists(p)), None)  # in the plugin, or in the repo


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("videos"); p.add_argument("project"); p.add_argument("--final", action="store_true"); p.add_argument("--quality", default="1080", choices=["720", "1080"]); p.add_argument("--stills"); p.add_argument("--minutes", type=int, default=20)
    o = p.parse_args(); V = os.path.realpath(os.path.expanduser(o.videos)); P = os.path.join(V, "projects", o.project); name = "project.json"
    if not os.path.exists(os.path.join(P, "03_drafts", name)): sys.exit(f"Stopped: {o.project} has no timeline yet")
    if not EDITOR: sys.exit("Stopped: editor.mjs is missing. Get https://github.com/njauyeung/video-effects")
    try: from playwright.sync_api import sync_playwright
    except ImportError: sys.exit("Stopped: run  pip install playwright  first")
    with socket.socket() as s: s.bind(("127.0.0.1", 0)); port = s.getsockname()[1]
    out = os.path.join(P, "04_exports" if o.final else "03_drafts"); os.makedirs(out, exist_ok=True); before = set(os.listdir(out))
    log = tempfile.TemporaryFile("w+"); server = subprocess.Popen(["node", EDITOR, V], env={**os.environ, "PORT": str(port), "NO_OPEN": "1"}, stdout=log, stderr=subprocess.STDOUT)
    try:
        url = None
        for _ in range(60):
            time.sleep(.25); log.seek(0); m = re.search(r"http://127\.0\.0\.1:\d+/\?k=\S+", log.read())
            if m: url = m.group(0); break
            if server.poll() is not None: log.seek(0); sys.exit("Stopped: the editor didn't start.\n" + log.read())
        if not url: sys.exit("Stopped: the editor didn't start in time")
        with sync_playwright() as w:
            b = w.chromium.launch(channel="chrome", args=["--autoplay-policy=no-user-gesture-required"]); c = b.new_context(viewport={"width": 1440, "height": 900}); g = c.new_page(); g.set_default_timeout(60000)
            if os.environ.get("MEDIABUNNY"): c.route("**/mediabunny*/**", lambda r: r.fulfill(path=os.environ["MEDIABUNNY"], content_type="text/javascript", headers={"access-control-allow-origin": "*"}))
            g.add_init_script("try{localStorage.setItem('ved-lib',%r);localStorage.setItem('ved-folder',%r)}catch{}" % (V, P)); g.goto(url)
            g.wait_for_function("n => document.querySelector('#pname')?.value === n && document.querySelectorAll('.clip').length > 0", arg=o.project, timeout=120000); g.wait_for_timeout(4000)
            lost = g.locator(".gone").all_inner_texts()
            if lost: sys.exit("Stopped: " + " ".join(lost))
            g.click("#export"); g.select_option("#x-q", o.quality); g.select_option("#x-to", "" if o.final else "d"); g.click("#pe .pri")
            g.wait_for_function("document.querySelector('#x-show') || /stopped|went wrong|couldn.t/i.test(document.querySelector('#dlg').textContent)", timeout=o.minutes * 60000)
            if not g.locator("#x-show").count(): sys.exit("Stopped: " + g.inner_text("#dlg"))
            b.close()
    finally: server.terminate()
    new = [f for f in os.listdir(out) if f not in before and f.endswith(".mp4")]
    if not new: sys.exit("Stopped: the export finished but no video was found")
    f = os.path.join(out, new[0])
    # Chrome can write Opus sound, which some phones and Instagram refuse. Make it AAC.
    a = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a:0", "-show_entries", "stream=codec_name", "-of", "csv=p=0", f], capture_output=True, text=True).stdout.strip()
    if a and a != "aac":
        t = f[:-4] + ".tmp.mp4"; subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f, "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-movflags", "+faststart", t], check=True); os.replace(t, f)
    if o.stills: os.makedirs(o.stills, exist_ok=True); subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f, "-vf", "fps=1,scale=640:-2", os.path.join(o.stills, "%03d.jpg")], check=True)
    print(f)


if __name__ == "__main__": main()
