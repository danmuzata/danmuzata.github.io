#!/usr/bin/env python3
"""Validate the hand-written pages: root, projects/ and tools/.

scripts/hpc/check.py validates the generated HPC guide and is scoped to
hpc/ alone, so nothing had ever checked the rest of the site. This covers
the same ground for the pages people actually land on: that every local
link and asset resolves, that anchors point at ids that exist, that ids
are unique, and that the document landmarks are present.

No network: a link to another site is recorded and skipped, not fetched.
"""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote
import sys

ROOT = Path(__file__).resolve().parents[1]
SKIP_DIRS = {"hpc", "admin", "node_modules", ".git", "scripts", "data"}

errors = []
warnings = []


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__(convert_charrefs=True)
        self.path = path
        self.ids = set()
        self.links = []
        self.h1 = 0
        self.main = 0
        self.nav = 0
        self.lang = False
        self.title = 0
        self.canonical = None
        self.imgs_without_alt = 0

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "html":
            self.lang = a.get("lang") == "en"
        if tag == "h1":
            self.h1 += 1
        if tag == "main":
            self.main += 1
        if tag == "nav":
            self.nav += 1
        if tag == "title":
            self.title += 1
        if tag == "link" and a.get("rel") == "canonical":
            self.canonical = a.get("href")
        if "id" in a:
            if a["id"] in self.ids:
                errors.append(f"{rel(self.path)}: duplicate id #{a['id']}")
            self.ids.add(a["id"])
        # alt="" is the correct markup for a decorative image: it tells a
        # screen reader to skip it. Only a MISSING alt attribute is a fault.
        if tag == "img" and "alt" not in a:
            self.imgs_without_alt += 1
        for key in ("href", "src"):
            if key in a:
                self.links.append(a[key])


def rel(p):
    return str(p.relative_to(ROOT))


def collect():
    out = []
    for p in sorted(ROOT.glob("*.html")):
        out.append(p)
    for sub in ("projects", "tools"):
        d = ROOT / sub
        if d.is_dir():
            out.extend(sorted(d.glob("*.html")))
    return out


pages = {}
for path in collect():
    page = Page(path)
    page.feed(path.read_text())
    pages[path.resolve()] = page
    name = rel(path)
    if page.h1 != 1:
        errors.append(f"{name}: expected exactly one h1, found {page.h1}")
    if page.main > 1:
        errors.append(f"{name}: expected at most one main landmark, found {page.main}")
    elif page.main == 0:
        # a real accessibility gap, but pre-existing on some pages, so it is
        # reported without failing the build
        warnings.append(f"{name}: no main landmark")
    if not page.lang:
        errors.append(f"{name}: missing lang=\"en\" on <html>")
    if page.title != 1:
        errors.append(f"{name}: expected exactly one <title>")
    if page.imgs_without_alt:
        errors.append(f"{name}: {page.imgs_without_alt} image(s) without alt text")
    if page.nav < 1:
        warnings.append(f"{name}: no nav landmark")

# Resolve every local link and asset.
external = 0
checked = 0
for path, page in pages.items():
    base = path.parent
    for raw in page.links:
        href = raw.strip()
        if not href or href.startswith(("#",)):
            # same-page anchor
            frag = href[1:]
            if frag and frag not in page.ids:
                errors.append(f"{rel(path)}: anchor #{frag} has no matching id")
            continue
        parts = urlsplit(href)
        if parts.scheme in ("http", "https", "mailto", "tel", "data"):
            external += 1
            continue
        if parts.scheme:
            errors.append(f"{rel(path)}: unexpected URL scheme {parts.scheme}:")
            continue
        target_path = unquote(parts.path)
        if not target_path:
            continue
        # strip any ?v= cache-busting stamp, which is not part of the file name
        target = (base / target_path).resolve()
        checked += 1
        if not target.exists():
            errors.append(f"{rel(path)}: link target missing -> {raw}")
            continue
        if parts.fragment and target.suffix == ".html":
            other = pages.get(target)
            if other is None and target.is_file():
                other = Page(target)
                other.feed(target.read_text())
                pages[target] = other
            if other and parts.fragment not in other.ids:
                errors.append(
                    f"{rel(path)}: anchor {raw} points at an id that does not exist")

# Canonical URLs must match the file's own served path.
for path, page in pages.items():
    if page.canonical is None:
        warnings.append(f"{rel(path)}: no canonical link")
        continue
    served = rel(path).replace("\\", "/")
    expect = "https://danmuzata.github.io/" + served
    # the homepage is served at the bare origin, so both spellings are right
    allowed = {expect}
    if served == "index.html":
        allowed.add("https://danmuzata.github.io/")
    if page.canonical not in allowed:
        errors.append(f"{rel(path)}: canonical is {page.canonical}, expected {expect}")

for w in warnings:
    print("WARN:", w)
for e in errors:
    print("FAIL:", e)
if errors:
    print(f"FAIL: {len(errors)} problem(s) across {len(pages)} pages.")
    sys.exit(1)
print(f"PASS: {len(pages)} hand-written HTML pages; {checked} local links/assets resolved, "
      f"{external} external links recorded and not fetched; anchors, ids, landmarks, alt text "
      f"and canonical URLs checked.")
