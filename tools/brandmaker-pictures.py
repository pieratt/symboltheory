#!/usr/bin/env python3
"""
A first draft of a picture for every brand of the brandmaker that has none.

For each brand it asks the site's own workshop (app/api/brandmaker/picture,
which runs only beside `npm run dev`) to write a prompt from the brand's
brief (brandmaker/pictures/briefs.ts) and then to draw it. The drafts are
saved in public/brandmaker/pictures and listed in index.json there.

    python3 -I tools/brandmaker-pictures.py            every brand with no draft
    python3 -I tools/brandmaker-pictures.py zora dai   these, another draft each

Each draft costs about two cents at fal. The dev server has to be running.
"""
import json
import re
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
URL = "http://localhost:3010/api/brandmaker/picture"
INDEX = ROOT / "public" / "brandmaker" / "pictures" / "index.json"


def newest_brands() -> Path:
    drafts = sorted((ROOT / "brandmaker").glob("v*/brands.ts"), key=lambda p: int(p.parent.name[1:]))
    return drafts[-1]


def brands():
    """Each brand's id, name, what it says, and its colours, read off brands.ts."""
    src = newest_brands().read_text()
    found = []
    for block in re.split(r"\n  (?:brand|sold)\(\{", src)[1:]:
        block = block.split("\n  }),")[0]
        get = lambda key: (re.search(rf'\n    {key}: "([^"]*)"', block) or [None, ""])[1]
        pal = re.search(r"\n    palette: \[(.*?)\n?\s*\],\n", block, re.S)
        colours = []
        for token in re.findall(r"\{[^}]*\}|White|Black", pal[1] if pal else ""):
            if token in ("White", "Black"):
                colours.append(f"{token} {'#ffffff' if token == 'White' else '#000000'}")
                continue
            name = re.search(r'name: "([^"]*)"', token)
            hexa = re.search(r'hex: ("#[0-9a-fA-F]{6}"|WHITE|BLACK)', token)
            code = {"WHITE": "#ffffff", "BLACK": "#000000"}.get(hexa[1], hexa[1].strip('"')) if hexa else ""
            colours.append(f"{name[1]} {code}".strip() if name else code)
        found.append({"id": get("id"), "name": get("name"), "says": get("says"), "colours": colours})
    return found


def briefs():
    src = (ROOT / "brandmaker" / "pictures" / "briefs.ts").read_text()
    out = {}
    for key, body in re.findall(r'\n  "?([a-z0-9-]+)"?: \{(.*?)\n  \},', src, re.S):
        out[key] = {k: v for k, v in re.findall(r'(about|picture|feel): "([^"]*)"', body)}
    return out


def ask(body):
    req = urllib.request.Request(URL, data=json.dumps(body).encode(), headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=240) as res:
            return json.load(res)
    except urllib.error.HTTPError as err:
        return {"error": err.read().decode()[:300]}


def one(brand, brief):
    wrote = ask({"do": "write", "brand": brand["id"], "name": brand["name"], "says": brand["says"], "colours": brand["colours"], "brief": brief})
    if "error" in wrote:
        return f"{brand['id']}: {wrote['error']}"
    drew = ask({"do": "draft", "brand": brand["id"], "prompt": wrote["entry"]["prompt"]})
    if "error" in drew:
        return f"{brand['id']}: {drew['error']}"
    return f"{brand['id']}: {drew['entry']['drafts'][-1]['file']}"


def main():
    asked = sys.argv[1:]
    have = json.loads(INDEX.read_text())["brands"] if INDEX.exists() else {}
    forms = briefs()
    todo = [b for b in brands() if (b["id"] in asked if asked else not have.get(b["id"], {}).get("drafts"))]
    missing = [b["id"] for b in todo if b["id"] not in forms]
    todo = [b for b in todo if b["id"] in forms]
    if missing:
        print("no brief:", ", ".join(missing))
    with ThreadPoolExecutor(4) as pool:
        for line in pool.map(lambda b: one(b, forms[b["id"]]), todo):
            print(line, flush=True)


if __name__ == "__main__":
    main()
