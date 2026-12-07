#!/usr/bin/env python3
"""Render a branded 1080x1350 image for every Facebook post that has card fields.

Front-matter fields read from social/posts/*.md:
  card_style: tip | question | list | titi
  card_title: short headline (max ~7 words)
  card_sub:   one short line under the headline (optional)
  card_items: list items separated by " | " (list style only)
  card_photo: path to a real photo (e.g. social/photos/titi-beach.jpg); makes a photo card
  card_photo_pos: CSS position of the photo in its frame, e.g. center top (photo cards only)

The PNG is written to social/images/<post name>.png and the post gets an
`image:` line pointing to it. Needs Google Chrome (headless) on PATH.
Usage: python3 scripts/render-facebook-images.py [--force]
"""
import html, os, re, shutil, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
POSTS = os.path.join(ROOT, "social", "posts")
IMAGES = os.path.join(ROOT, "social", "images")
CHROME = shutil.which("google-chrome") or shutil.which("chromium") or shutil.which("chromium-browser")

NAVY, ACCENT, CREAM, TAN, BLUE = "#14263D", "#336A96", "#F6F8FB", "#E2B47A", "#5B9BD5"

# Original Titi mascot illustration (boy Shih Tzu, blue topknot band).
TITI = f"""
<svg viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg">
  <ellipse cx="200" cy="372" rx="120" ry="14" fill="rgba(0,0,0,.12)"/>
  <path d="M90 170 C40 190 45 300 95 320 C125 330 140 290 135 250 Z" fill="{TAN}"/>
  <path d="M310 170 C360 190 355 300 305 320 C275 330 260 290 265 250 Z" fill="{TAN}"/>
  <ellipse cx="200" cy="225" rx="125" ry="120" fill="#FFFDF8"/>
  <path d="M172 122 C168 90 160 70 146 52 C176 62 192 80 200 100 C208 80 224 62 254 52 C240 70 232 90 228 122Z" fill="#FFFDF8"/>
  <rect x="178" y="100" width="44" height="18" rx="9" fill="{BLUE}"/>
  <ellipse cx="148" cy="205" rx="42" ry="38" fill="{TAN}" opacity=".85"/>
  <ellipse cx="252" cy="205" rx="42" ry="38" fill="{TAN}" opacity=".85"/>
  <circle cx="150" cy="210" r="25" fill="#2B1B12"/><circle cx="250" cy="210" r="25" fill="#2B1B12"/>
  <circle cx="160" cy="200" r="8" fill="#fff"/><circle cx="260" cy="200" r="8" fill="#fff"/>
  <circle cx="145" cy="220" r="4" fill="#fff" opacity=".7"/><circle cx="245" cy="220" r="4" fill="#fff" opacity=".7"/>
  <ellipse cx="200" cy="258" rx="20" ry="14" fill="#2B1B12"/>
  <ellipse cx="194" cy="253" rx="6" ry="3" fill="#fff" opacity=".5"/>
  <path d="M175 282 Q200 305 225 282" stroke="#2B1B12" stroke-width="6" fill="none" stroke-linecap="round"/>
  <path d="M190 290 Q200 318 210 290Z" fill="#F08AA0"/>
  <circle cx="120" cy="265" r="14" fill="#F6B8C4" opacity=".45"/><circle cx="280" cy="265" r="14" fill="#F6B8C4" opacity=".45"/>
  <path d="M130 330 Q200 360 270 330 L262 348 Q200 374 138 348Z" fill="{BLUE}"/>
  <path d="M200 352 l10 10 l-10 10 l-10 -10Z" fill="#E8C15A"/>
</svg>"""

PAW = """<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><g fill="currentColor">
<ellipse cx="50" cy="66" rx="22" ry="18"/><ellipse cx="24" cy="40" rx="9" ry="12"/><ellipse cx="42" cy="26" rx="9" ry="12"/>
<ellipse cx="60" cy="26" rx="9" ry="12"/><ellipse cx="77" cy="40" rx="9" ry="12"/></g></svg>"""

STYLES = {
    "tip":      dict(bg=NAVY,   fg="#FFFFFF", sub="#C9D7E6", chip="Titi's tip"),
    "list":     dict(bg=CREAM,  fg=NAVY,      sub="#596C80", chip="Checklist"),
    "question": dict(bg=ACCENT, fg="#FFFFFF", sub="#DCE8F3", chip="Your turn"),
    "titi":     dict(bg="#FCEFD9", fg=NAVY,   sub="#6B5A45", chip="Meet Titi"),
}


def logo_svg(color):
    with open(os.path.join(ROOT, "logo.svg"), encoding="utf-8") as f:
        svg = f.read()
    return re.sub(r'fill="#000"', f'fill="{color}"', svg, count=1)


def parse(raw):
    m = re.match(r"^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$", raw)
    if not m:
        return None, None, raw
    meta = {}
    for line in m.group(1).splitlines():
        mm = re.match(r"^([a-z_]+):\s*(.*)$", line)
        if mm:
            meta[mm.group(1)] = mm.group(2).strip().strip("\"'")
    return meta, m.group(1), m.group(2)


GOLD = "#D9AE5F"
CHIPS = {"tip": "Travel tip", "list": "Checklist", "question": "Your turn", "titi": "Meet Titi"}
BASE_CSS = f"""*{{box-sizing:border-box;margin:0;padding:0}}
body{{width:1080px;height:1350px;font-family:Montserrat,'DM Sans',sans-serif;color:#fff;background:{NAVY};position:relative;overflow:hidden}}
.pill{{display:inline-block;background:{GOLD};color:{NAVY};font-weight:800;font-size:28px;padding:12px 26px;border-radius:999px;letter-spacing:.04em;text-transform:uppercase}}
h1{{font-weight:800;line-height:1.05;letter-spacing:-.02em}}
.sub{{font-weight:500;font-size:38px;line-height:1.4;color:#C9D7E6;margin-top:26px}}
.brand{{position:absolute;left:84px;right:84px;bottom:44px;display:flex;justify-content:space-between;align-items:center;font-weight:700;font-size:30px;color:{GOLD}}}
.brand .mark{{display:flex;align-items:center;gap:16px;font-weight:800;font-size:40px}}
.brand svg{{height:78px;width:auto}}"""


def brand_html():
    return f'<div class="brand"><span class="mark">{logo_svg(GOLD)}PawVago</span><span>pawvago.com</span></div>'


def card_html(meta):
    """Design B, no photo: full navy card, gold pill, big headline, gold bar, sub or checklist."""
    chip = CHIPS.get(meta.get("card_style", "tip"), "Travel tip")
    title = html.escape(meta.get("card_title", ""))
    sub = html.escape(meta.get("card_sub", ""))
    items = [html.escape(i.strip()) for i in meta.get("card_items", "").split("|") if i.strip()]
    items_html = "".join(f'<li><span class="tick">✓</span>{i}</li>' for i in items)
    return f"""<!doctype html><html><head><meta charset="utf-8"><style>{BASE_CSS}
.wrap{{position:absolute;left:84px;right:84px;top:130px}}
h1{{font-size:{'92' if items else '108'}px;margin-top:56px}}
.bar{{width:120px;height:12px;background:{GOLD};border-radius:6px;margin-top:56px}}
ul{{list-style:none;margin-top:44px}}
li{{font-size:40px;font-weight:600;margin:0 0 26px;display:flex;gap:22px;align-items:center}}
.tick{{flex:none;width:54px;height:54px;border-radius:50%;background:{GOLD};color:{NAVY};display:grid;place-items:center;font-size:30px;font-weight:800}}
</style></head><body><div class="wrap"><span class="pill">{chip}</span><h1>{title}</h1><div class="bar"></div>
{f'<p class="sub">{sub}</p>' if sub else ''}{f'<ul>{items_html}</ul>' if items else ''}</div>{brand_html()}</body></html>"""


def photo_html(meta):
    """Design B, photo: photo on top, navy panel with gold pill and headline, real logo. No text over the photo."""
    chip = CHIPS.get(meta.get("card_style", "tip"), "Travel tip")
    title = html.escape(meta.get("card_title", ""))
    photo = "file://" + os.path.join(ROOT, meta["card_photo"])
    pos = html.escape(meta.get("card_photo_pos", "center"))  # e.g. "center top" when the face is high in the photo
    return f"""<!doctype html><html><head><meta charset="utf-8"><style>{BASE_CSS}
.ph{{position:absolute;left:0;right:0;top:0;height:800px;background:url('{photo}') {pos}/cover no-repeat}}
.panel{{position:absolute;left:0;right:0;bottom:0;height:550px;padding:56px 84px}}
h1{{font-size:84px;margin-top:30px}}
</style></head><body><div class="ph"></div><div class="panel"><span class="pill">{chip}</span><h1>{title}</h1></div>{brand_html()}</body></html>"""


def render(meta, out_png):
    with tempfile.TemporaryDirectory() as tmp:
        page = os.path.join(tmp, "card.html")
        with open(page, "w", encoding="utf-8") as f:
            f.write(photo_html(meta) if meta.get('card_photo') else card_html(meta))
        subprocess.run([CHROME, "--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars",
                        "--force-device-scale-factor=1", "--allow-file-access-from-files", "--window-size=1080,1350",
                        f"--screenshot={out_png}", f"file://{page}"],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=60)


def main():
    if not CHROME:
        sys.exit("Google Chrome / Chromium not found.")
    force = "--force" in sys.argv
    os.makedirs(IMAGES, exist_ok=True)
    count = 0
    for name in sorted(os.listdir(POSTS)):
        if not name.endswith(".md"):
            continue
        path = os.path.join(POSTS, name)
        raw = open(path, encoding="utf-8").read()
        meta, front, body = parse(raw)
        if not meta or not meta.get("card_title"):
            continue
        rel = f"social/images/{name[:-3]}.png"
        png = os.path.join(ROOT, rel)
        if os.path.exists(png) and not force:
            continue
        render(meta, png)
        if meta.get("image") != rel:
            front = re.sub(r"^image:.*\n?", "", front, flags=re.M).rstrip("\n") + f"\nimage: {rel}"
            with open(path, "w", encoding="utf-8") as f:
                f.write(f"---\n{front}\n---\n{body}")
        count += 1
        print(f"✓ {rel}")
    print(f"Rendered {count} image(s).")


if __name__ == "__main__":
    main()
