import csv
import re
from collections import Counter
from pathlib import Path


ROOT = Path(__file__).resolve().parent


def read_rows(name, delimiter=","):
    with (ROOT / name).open(encoding="utf-8-sig", newline="") as file:
        return list(csv.DictReader(file, delimiter=delimiter))


def coverage_index():
    coverage = {}
    for row in read_rows("smart-poly-coverage.csv"):
        coverage[(row["Repository"], row["Path"])] = (
            f'{row["Acquisition"]} / {row["Review"]}'
        )
    for row in read_rows("calls-events-coverage.csv"):
        repo = {
            "Live Voice Translator": "mkdmit/live-voice-translator",
            "EveryTongue": "Leapfreak/EveryTongue",
        }[row["repo"]]
        coverage[(repo, row["path"])] = row["coverage"]
    for name, repo, path, status in [
        ("my-translator-coverage.tsv", "phuc-nt/my-translator", "Path", "Status"),
        ("rtranslator-coverage.tsv", "niedev/RTranslator", "Path", "Status"),
        ("sokuji-inventory.tsv", "kizuna-ai-lab/sokuji", "path", "coverage"),
        ("simulstreaming-inventory.tsv", "ufal/SimulStreaming", "path", "status"),
        ("whisperlivekit-inventory.tsv", "QuentinFuxa/WhisperLiveKit", "path", "status"),
        ("cookbook-coverage.tsv", "openai/openai-cookbook", "path", "status"),
    ]:
        for row in read_rows(name, "\t"):
            coverage[(repo, row[path])] = row[status]
    coverage[("kizuna-ai-lab/sokuji", "screenshots/main-interface.png")] = (
        "Historical screenshot visually inspected"
    )
    return coverage


def build_inventory():
    rows = read_rows("ALO-Repository-Inventory.csv")
    coverage = coverage_index()
    used = set()
    for row in rows:
        key = (row["repository"], row["path"])
        if row["scope"] == "review-scope":
            row["coverage"] = coverage[key]
            used.add(key)
        else:
            row["coverage"] = "Outside the translation example scope"
    assert len(rows) == 9406
    assert len(used) == 5700
    assert used == coverage.keys(), sorted(coverage.keys() - used)[:20]
    assert len({(r["repository"], r["path"]) for r in rows}) == len(rows)
    deliverable = ROOT / "ALO-Repository-File-Inventory.csv"
    with deliverable.open("w", encoding="utf-8-sig", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
    return Counter(r["repository"] for r in rows)


def build_report():
    names = [
        "overview.md",
        "smart-poly.md",
        "desktop-mobile.md",
        "sokuji.md",
        "cookbook.md",
        "streaming.md",
        "calls-events.md",
    ]
    parts = []
    for index, name in enumerate(names):
        content = (ROOT / name).read_text(encoding="utf-8-sig").strip()
        assert "\ufffd" not in content, name
        if index:
            if name == "calls-events.md":
                content = "# Live Voice Translator and EveryTongue source audit\n\n" + content
            content = re.sub(r"^(#{1,5})(?= )", r"#\1", content, flags=re.MULTILINE)
        parts.append(content)
    report = "\n\n---\n\n".join(parts) + "\n"
    assert report.count("\n# ") == 0
    assert len(set(re.findall(r"https://github\.com/[^)/ ]+/[^)/ ]+", report))) >= 10
    deliverable = ROOT / "ALO-Speech-Translation-Repository-Audit.md"
    deliverable.write_text(report, encoding="utf-8", newline="\n")
    return len(report.splitlines()), len(report.split())


if __name__ == "__main__":
    print(build_inventory())
    print(build_report())
