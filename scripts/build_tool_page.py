"""Assemble tools/dna-sequence-analyzer.html from the chrome resources.html
already uses, so the nav, quotes rail and search behave identically."""
import re, pathlib

ROOT = pathlib.Path("/home/danny/PROJECTS/GITHUB_WEBSITE/DMMuzata")
src = (ROOT / "resources.html").read_text()


def grab(start_marker, end_marker):
    i = src.index(start_marker)
    j = src.index(end_marker, i) + len(end_marker)
    return src[i:j]


nav = grab('<nav aria-label="Primary navigation">', "</nav>")
rail = grab('<aside class="quotes-rail"', "</aside>")
search_script = grab('<script>\n(function () {\n  var LOCAL_SELECTOR', "</script>")
chrome_script = grab("<script>\nconst mobileMenuToggle", "</script>")
fonts = grab('<link href="https://fonts.googleapis.com/css2?family=Newsreader', 'rel="stylesheet">')


def up(block):
    """Rewrite root-relative links for a page one directory down."""
    block = re.sub(r'(href|src)="(?!https?:|mailto:|#|\.\./)([^"]+)"', r'\1="../\2"', block)
    block = block.replace('"data/search-index.json"', '"../data/search-index.json"')
    return block


nav = up(nav).replace('<a href="../resources.html" aria-current="page">',
                      '<a href="../resources.html">')
rail = up(rail)
search_script = up(search_script)
fonts = up(fonts)

CSS_V = "PLACEHOLDER_CSS"
import sys
TOOL = sys.argv[1] if len(sys.argv) > 1 else "seqbench"

CONF = __import__("json").loads(
    (pathlib.Path(__file__).parent / "tools.json").read_text())[TOOL]

URL = CONF["url"]
TITLE = CONF["title"]
DESC = CONF["desc"]

head = f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">

<title>{TITLE}</title>
<meta name="description" content="{DESC}">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta name="author" content="Danny Muzata">

<link rel="canonical" href="{URL}">
<link rel="author" href="https://danmuzata.github.io/">

<meta property="og:type" content="website">
<meta property="og:title" content="{TITLE}">
<meta property="og:description" content="{DESC}">
<meta property="og:url" content="{URL}">
<meta property="og:site_name" content="Danny Muzata">
<meta property="og:image" content="https://danmuzata.github.io/assets/images/headshot-share.jpg">
<meta property="og:image:type" content="image/jpeg">

<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{TITLE}">
<meta name="twitter:description" content="{DESC}">
<meta name="twitter:image" content="https://danmuzata.github.io/assets/images/headshot-share.jpg">

<script type="application/ld+json">
{{
  "@context": "https://schema.org",
  "@graph": [
    {{
      "@type": "Person",
      "@id": "https://danmuzata.github.io/#person",
      "name": CONF["name"],
      "url": "https://danmuzata.github.io/"
    }},
    {{
      "@type": "SoftwareApplication",
      "@id": "{URL}#app",
      "name": "SeqBench",
      "url": "{URL}",
      "applicationCategory": "Bioinformatics",
      "operatingSystem": "Any browser",
      "author": {{ "@id": "https://danmuzata.github.io/#person" }},
      "offers": {{ "@type": "Offer", "price": "0", "priceCurrency": "USD" }},
      "featureList": CONF["features"]
    }},
    {{
      "@type": "BreadcrumbList",
      "@id": "{URL}#breadcrumb",
      "itemListElement": [
        {{ "@type": "ListItem", "position": 1, "name": "Danny Muzata", "item": "https://danmuzata.github.io/" }},
        {{ "@type": "ListItem", "position": 2, "name": "Resources", "item": "https://danmuzata.github.io/resources.html" }},
        {{ "@type": "ListItem", "position": 3, "name": CONF["name"], "item": "{URL}" }}
      ]
    }}
  ]
}}
</script>

<link rel="icon" type="image/png" sizes="32x32" href="../assets/images/favicon-32.png">
<link rel="icon" type="image/png" sizes="16x16" href="../assets/images/favicon-16.png">
<link rel="apple-touch-icon" sizes="180x180" href="../assets/images/apple-touch-icon.png">

{fonts}
<link rel="stylesheet" href="../assets/css/style.css">
</head>

<body>
'''

import importlib.util as _u
_s = _u.spec_from_file_location('mb', str(pathlib.Path(__file__).parent / CONF["body"]))
_m = _u.module_from_spec(_s); _s.loader.exec_module(_m)
main = _m.MAIN
SCRIPTS = "\n".join(
    f'<script src="../assets/js/{s}"></script>' for s in CONF["scripts"])

scripts = f'''
{SCRIPTS}

{search_script}

{chrome_script}

</body>
</html>
'''

out = head + "\n" + nav + "\n\n" + rail + "\n\n" + main + "\n" + scripts
dest = ROOT / "tools" / CONF["file"]
dest.parent.mkdir(exist_ok=True)
dest.write_text(out)
print("wrote", dest, len(out), "bytes,", out.count("\n"), "lines")
