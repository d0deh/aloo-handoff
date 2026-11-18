"""Rebuild the tracked-file inventory from local pinned clones and reconcile it
with Codex's CSV. Writes coverage-manifest.csv next to the harness folder.
Run: python -I harness/inventory.py  (from claude-independent/)"""
import csv, subprocess, collections, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REPOS = os.path.join(ROOT, 'repos')
PRIOR = os.path.join(os.path.dirname(ROOT), 'ALO-Repository-File-Inventory.csv')
MAP = {'pipecat-ai/smart-turn': 'smart-turn', 'phuc-nt/my-translator': 'my-translator',
       'PolyTalkIO/polytalk': 'polytalk', 'niedev/RTranslator': 'RTranslator',
       'kizuna-ai-lab/sokuji': 'sokuji', 'openai/openai-cookbook': 'openai-cookbook',
       'ufal/SimulStreaming': 'SimulStreaming', 'QuentinFuxa/WhisperLiveKit': 'WhisperLiveKit',
       'mkdmit/live-voice-translator': 'live-voice-translator', 'Leapfreak/EveryTongue': 'EveryTongue'}
COOKBOOK_SCOPE = 'examples/voice_solutions/realtime_translation_guide/'
BINARY = {'.png', '.jpg', '.jpeg', '.gif', '.ico', '.icns', '.webp', '.wav', '.mp3', '.ogg', '.flac', '.woff', '.woff2',
          '.ttf', '.otf', '.onnx', '.bin', '.npz', '.zip', '.gz', '.tar', '.jar', '.so', '.dll', '.exe', '.pdf', '.db',
          '.sqlite', '.pb', '.tflite', '.model', '.tiktoken', '.webm', '.mp4', '.keystore', '.dylib', '.a', '.pt'}
GENERATED = ('package-lock.json', 'pnpm-lock.yaml', 'yarn.lock', 'uv.lock', 'poetry.lock', 'Cargo.lock', '.min.js', '.map')


def classify(path, mode, typ):
    low = path.lower()
    if typ == 'commit':
        return 'dependency-pointer'
    ext = os.path.splitext(low)[1]
    if ext in BINARY:
        return 'binary'
    if low.endswith(GENERATED) or '/generated/' in low or low.endswith('_pb2.py'):
        return 'generated'
    if '/locales/' in low or '/values-' in low or '/i18n/' in low or '/_locales/' in low:
        return 'locale'
    if low.startswith('.opencode/') or low.startswith('.claude/') or low.startswith('.github/') or low.startswith('.agents/'):
        return 'tooling'
    if 'test' in low or 'fixture' in low or 'spec.' in low or low.startswith('benchmark'):
        return 'test-or-benchmark'
    if ext in {'.md', '.mdx', '.txt', '.rst'}:
        return 'docs'
    return 'authored-source'


def tree(d):
    out = subprocess.run(['git', '-c', 'core.quotepath=off', '-C', os.path.join(REPOS, d), 'ls-tree', '-r', '--full-tree', 'HEAD'],
                         capture_output=True, text=True, encoding='utf-8', check=True).stdout
    t = {}
    for line in out.splitlines():
        meta, path = line.split('\t', 1)
        mode, typ, sha = meta.split()
        t[path] = (mode, typ, sha)
    return t


def main(depth_file):
    depth = {}
    if os.path.exists(depth_file):
        for r in csv.DictReader(open(depth_file, encoding='utf-8')):
            depth[(r['repository'], r['path'])] = r['depth']
    prior = collections.defaultdict(dict)
    for r in csv.DictReader(open(PRIOR, encoding='utf-8-sig')):
        prior[r['repository']][r['path']] = r
    out = csv.writer(open(os.path.join(ROOT, 'coverage-manifest.csv'), 'w', newline='', encoding='utf-8'))
    out.writerow(['repository', 'commit', 'path', 'git_type', 'git_sha', 'class', 'scope', 'claude_depth', 'prior_sha_match', 'prior_coverage'])
    summary = []
    for repo, d in MAP.items():
        commit = subprocess.run(['git', '-C', os.path.join(REPOS, d), 'rev-parse', 'HEAD'], capture_output=True, text=True).stdout.strip()
        t = tree(d)
        counts = collections.Counter()
        mism = missing = 0
        for path, (mode, typ, sha) in sorted(t.items()):
            scope = 'out-of-scope' if repo == 'openai/openai-cookbook' and not (path.startswith(COOKBOOK_SCOPE) or path in ('LICENSE', 'examples/voice_solutions/realtime_translation_guide.mdx') or path.startswith('images/realtime_translation_guide/')) else 'in-scope'
            cls = classify(path, mode, typ)
            p = prior[repo].get(path)
            match = 'absent' if p is None else ('yes' if p['git_object_sha'] == sha else 'NO')
            mism += match == 'NO'; missing += match == 'absent'
            dep = depth.get((repo, path)) or ('inventory-only' if scope == 'out-of-scope' or cls in ('binary', 'dependency-pointer') else 'indexed')
            counts[(scope, cls)] += 1; counts[('depth', dep)] += 1
            out.writerow([repo, commit, path, typ, sha, cls, scope, dep, match, p['coverage'] if p else ''])
        extra = [x for x in prior[repo] if x not in t]
        summary.append((repo, commit[:12], len(t), len(prior[repo]), mism, missing, len(extra), counts))
    for s in summary:
        repo, c, n, pn, mism, missing, extra, counts = s
        print(f'{repo} {c} tree={n} prior={pn} sha_mismatch={mism} missing_from_prior={missing} prior_not_in_tree={extra}')
        print('   ', dict(sorted(counts.items())))


if __name__ == '__main__':
    main(os.path.join(ROOT, 'review-depth.csv'))
