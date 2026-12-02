import csv
import re
from collections import Counter
from pathlib import Path
from urllib.parse import unquote


root = Path(__file__).resolve().parent
with (root / "ALO-Repository-File-Inventory.csv").open(encoding="utf-8-sig", newline="") as file:
    rows = list(csv.DictReader(file))
assert len(rows) == 9406
assert len({(r["repository"], r["commit"], r["path"]) for r in rows}) == 9406
assert all(row["coverage"] for row in rows)
files = {(r["repository"].lower(), r["commit"], r["path"]) for r in rows}
report = (root / "ALO-Speech-Translation-Repository-Audit.md").read_text(encoding="utf-8")
links = re.findall(r"https://github\.com/([^/\s]+/[^/\s]+)/blob/([0-9a-f]{40})/([^#\s)]+)", report)
missing = [(repo, sha, path) for repo, sha, p in links if (repo.lower(), sha, (path := unquote(p))) not in files]
assert not missing, missing
print("Verified pinned source links:", len(links))
print("Verified reviewed scope:", Counter(r["scope"] for r in rows))
print("Markdown headings:", len(re.findall(r"^#+ ", report, flags=re.MULTILINE)))
