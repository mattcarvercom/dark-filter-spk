#!/usr/bin/env python3
"""Run on the NAS, read-only:  ssh NAS 'sudo python3 -' < tools/audit-dark-surfaces.py

Lists the places DSM draws a dark background on purpose (those come out light under Dark Filter's invert()
unless they sit inside a part dark.css already restores). Sources: the stylesheets the desktop loads (from its start page), every
app's own stylesheet, and style strings inside the JavaScript bundles."""
import os, re, sys, glob, subprocess, collections, json
ROOT = "/usr/syno/synoman"
def lum(c):
    c = c.strip().lower()
    if c == "black": return 0.0
    if c.startswith("#"):
        h = c[1:]
        if len(h) in (3, 4): h = "".join(ch * 2 for ch in h)
        if len(h) not in (6, 8): return None
        r, g, b = (int(h[i:i+2], 16) for i in (0, 2, 4)); a = int(h[6:8], 16) / 255 if len(h) == 8 else 1
    else:
        v = [float(x) for x in re.findall(r"[\d.]+", c)]
        if len(v) < 3: return None
        r, g, b = v[:3]; a = v[3] if len(v) > 3 else 1
    return None if a < .5 else (.2126 * r + .7152 * g + .0722 * b) / 255
COLOR = r"(#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|\bblack\b)"
BG = re.compile(r"background(?:-color)?\s*:\s*" + COLOR + r"(?![^;}]*url\()", re.I)
RULE = re.compile(r"([^{}]+)\{([^{}]*)\}")
# parts dark.css already restores as a whole (their insides are drawn dark on purpose and come out right)
RESTORED = re.compile(r"taskbar|tray|sds-wallpaper|sds-desktop-layout|syno-sds-appview|v-widget|launcher|login|sds-login|\.syno-login", re.I)
def dark_rules(text):
    text = re.sub(r"/\*.*?\*/", "", text, flags=re.S)
    for sel, body in RULE.findall(text):
        if sel.lstrip().startswith("@"): continue
        for m in BG.finditer(body):
            L = lum(m.group(1))
            if L is not None and L < .28:
                yield " ".join(sel.split())[:110], m.group(1), round(L, 2)
def rel(p): return p.replace(ROOT + "/", "").replace("/var/packages/", "pkg:")
hits = collections.OrderedDict()
def scan_css(p, kind):
    try: t = open(p, encoding="utf-8", errors="ignore").read()
    except OSError: return
    if len(t) > 4_000_000: return
    for sel, col, L in dark_rules(t):
        if RESTORED.search(sel): continue
        hits.setdefault((rel(p), kind), []).append((sel, col))
# 2. every app's own stylesheet (loaded when the app opens)
seen = set()
core = glob.glob(ROOT + "/webman/resources/css/*.css") + glob.glob(ROOT + "/webman/**/dist/*.css", recursive=True) + glob.glob(ROOT + "/synoSDSjslib/*.css") + glob.glob(ROOT + "/scripts/**/*.css", recursive=True) + glob.glob(ROOT + "/webman/sds/*.css")
for p in core:
    scan_css(p, "core")
for p in glob.glob(ROOT + "/webman/modules/*/*.css") + glob.glob(ROOT + "/webman/modules/*/*/*.css") + glob.glob("/var/packages/*/target/ui/**/*.css", recursive=True) + glob.glob(ROOT + "/webman/3rdparty/*/*.css"):
    if "dark-filter" in p or "tinymce/js/tinymce/plugins" in p: continue
    if os.path.realpath(p) in seen: continue
    scan_css(p, "app")
# 3. style strings inside JavaScript (term.js and the like build their CSS at run time)
JSBG = re.compile(r"(?:background(?:-color)?\s*:\s*|backgroundColor\s*=\s*[\"'])" + COLOR, re.I)
js_files = glob.glob(ROOT + "/webman/**/dist/*.js", recursive=True) + glob.glob("/var/packages/*/target/ui/*.js") + glob.glob(ROOT + "/synoSDSjslib/dist/*.js") + glob.glob(ROOT + "/webman/modules/*/*.js")
for p in js_files:
    if "dark-filter" in p or p.endswith(".min.js") and "tinymce" in p: continue
    try: t = open(p, encoding="utf-8", errors="ignore").read()
    except OSError: continue
    if len(t) > 12_000_000: continue
    for m in JSBG.finditer(t):
        L = lum(m.group(1))
        if L is None or L >= .28: continue
        ctx = t[max(0, m.start() - 70):m.end() + 20].replace("\n", " ")
        if RESTORED.search(ctx): continue
        hits.setdefault((rel(p), "js"), []).append((re.sub(r"\s+", " ", ctx)[-95:], m.group(1)))
tot = 0
for (p, kind), h in sorted(hits.items(), key=lambda kv: -len(kv[1])):
    print(f"\n## [{kind}] {p}  ({len(h)})")
    seen_s = set()
    for sel, col in h:
        if (sel, col) in seen_s: continue
        seen_s.add((sel, col)); tot += 1
        if len(seen_s) <= 14: print(f"  {col:<20} {sel}")
print("\nTOTAL distinct dark rules outside restored parts:", tot)
