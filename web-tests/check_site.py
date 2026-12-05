"""Fail if any local href/src/srcset/poster/url() in the static site points at a file that does not exist."""
import re
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else "../site").resolve()
attr = re.compile(r'''(?:href|src|poster)=["']([^"'#?]+)''')
srcset = re.compile(r'''srcset=["']([^"']+)''')
cssurl = re.compile(r'''url\(\s*["']?([^"')#?]+)''')
bad = []
checked = 0

def resolve(page: Path, ref: str) -> Path | None:
    if re.match(r"^(https?:|mailto:|data:|tel:|//|javascript:)", ref) or not ref.strip():
        return None
    p = (root / ref.lstrip("/")) if ref.startswith("/") else (page.parent / ref)
    p = p.resolve()
    if p.is_dir():
        p = p / "index.html"
    elif not p.suffix and not p.exists():
        p = p.with_suffix(".html") if p.with_suffix(".html").exists() else p / "index.html"
    return p

for page in sorted(list(root.rglob("*.html")) + list(root.rglob("*.css"))):
    if "node_modules" in page.parts:
        continue
    text = page.read_text(encoding="utf-8", errors="replace")
    refs = attr.findall(text) + cssurl.findall(text)
    for s in srcset.findall(text):
        refs += [part.strip().split(" ")[0] for part in s.split(",") if part.strip()]
    for ref in refs:
        if ref.startswith("/") or not re.match(r"^[a-z]+:", ref):
            target = resolve(page, ref)
            if target is None:
                continue
            checked += 1
            if not target.exists():
                bad.append(f"{page.relative_to(root)} -> {ref}")

for b in bad:
    print("MISSING", b)
print(f"check_site: {checked} local references, {len(bad)} missing")
sys.exit(1 if bad else 0)
