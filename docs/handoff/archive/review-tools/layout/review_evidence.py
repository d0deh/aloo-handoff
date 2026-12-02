"""Read-only LAYOUT evidence validation; import/call only after capture GO."""
from pathlib import Path, PurePosixPath
from datetime import datetime, timezone
import hashlib
import itertools
import json
import re

LAYOUTS = ('upright', 'face-to-face')
VIEWPORTS = ((320, 568), (375, 812), (844, 390), (1280, 800))
SHELL = 'home language-picker-a language-picker-b theme-picker passcode passcode-invalid access-limit consent install provider-unavailable debug-empty debug-populated privacy terms not-found offline-app offline-static in-app-browser page-error'.split()
HOLD = ['conversation-' + name for name in 'idle listening-a waiting playing-b paused listening-b long-captions empty-turn speaking-limit idle-pause no-signal connection-error mic-denied rate-limit daily-limit provider-error'.split()]
COMMON = ['layout-' + name for name in 'held switched-held waiting switched-waiting playing switched-playing paused switched-paused long-translation-en long-translation-ar'.split()]
UPRIGHT = ['layout-' + name for name in 'listener-dismissed thread-history-top thread-history-bottom listener-oversized-top listener-oversized-scrolled'.split()]
AUTO = ['auto-' + name for name in 'idle unknown-listening listening-a waiting-a playing-b paused listening-b waiting-b playing-a long-captions muted-replay speaker-not-identified empty-turn speaking-limit idle-pause no-signal connection-error mic-denied rate-limit daily-limit provider-error'.split()]
ACTION_NAMES = [f'{index:02}-{name}' for index, name in enumerate('double-start competing-talk rotate-mid-turn outside-release locale-mid-conversation system-light-mid-conversation offline-mid-turn online-awaits-resume background-mid-turn microphone-denied microphone-allowed ten-fast-taps hold-limit muted-replay before-end-during-playback ended-playback same-language-swaps'.split(), 1)]
ACTION_NAMES += ['18-reload-' + name for name in 'home debug privacy terms offline not-found'.split()]
ACTION_NAMES += ['19-before-reload-' + name for name in 'language theme install consent access conversation'.split()]
INTERRUPTION_NAMES = [f'interrupt-{index}-{state}' for index in range(1, 7) for state in ('capturing', 'translated')] + ['replay-before-interrupt', 'replay-interrupted']


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def read_json(path):
    return json.loads(Path(path).read_text(encoding='utf-8-sig'))


def timestamp(value):
    date = datetime.fromisoformat(value.replace('Z', '+00:00'))
    require(date.tzinfo is not None, 'Capture timestamps must include a UTC offset')
    return date.timestamp()


def hash_map(value):
    """Accept common source snapshot wrappers, never discard unknown records."""
    if isinstance(value, dict):
        for key in ('sourceHashes', 'sha256', 'hashes', 'files'):
            if key in value and isinstance(value[key], (list, dict)):
                return hash_map(value[key])
        records = value
    else:
        require(isinstance(value, list), 'Source hashes must be an array or path-to-hash map')
        records = {}
        for item in value:
            require(isinstance(item, dict), 'Malformed source hash record')
            path = item.get('path', item.get('file'))
            require(isinstance(path, str), 'Malformed source hash path')
            require(path not in records, 'Duplicate source hash path')
            records[path] = item.get('sha256')
    require(bool(records), 'Source hash snapshot is empty')
    require(all(isinstance(key, str) and isinstance(val, str) and re.fullmatch(r'[a-fA-F0-9]{64}', val) for key, val in records.items()), 'Invalid source hash snapshot')
    return {key.replace('\\', '/'): val.lower() for key, val in records.items()}


def safe_path(root, name):
    require(isinstance(name, str), 'Image path is not a string')
    relative = PurePosixPath(name)
    require(not relative.is_absolute() and '..' not in relative.parts and '\\' not in name, f'Unsafe evidence path: {name}')
    path = (root / relative).resolve()
    require(path.is_relative_to(root.resolve()), f'Evidence path escaped root: {name}')
    require(path.is_file(), f'Missing evidence file: {name}')
    return path


def case_options():
    result = {}
    for locale, (width, height), theme, layout in itertools.product(('ar', 'en'), VIEWPORTS, ('dark', 'light'), LAYOUTS):
        key = f'{layout}-{locale}-ar-en-{width}x{height}-{theme}'
        result[key] = {'layout': layout, 'locale': locale, 'pair': {'a': 'ar', 'b': 'en'}, 'viewport': {'width': width, 'height': height}, 'theme': theme, 'key': key}
    return result


def unique_entries(entries, description):
    require(isinstance(entries, list), f'{description}: entries missing')
    files = [entry.get('file') for entry in entries]
    require(all(isinstance(file, str) for file in files), f'{description}: invalid file')
    require(len(set(files)) == len(files), f'{description}: duplicate image paths')
    return {entry['file']: entry for entry in entries}


def validate_matrix(root, folder, run_id, expected_count, global_sources, start, end):
    manifest_path = root / folder / 'manifest.json'
    manifest = read_json(manifest_path)
    options = case_options()
    require(manifest.get('runId') == run_id, f'{folder}: wrong/stale runId')
    require(manifest.get('deployedPreview') == 'alo-next' and manifest.get('providerTraffic') is False and manifest.get('physicalPhoneVerified') is False, f'{folder}: unexpected target/evidence kind')
    require(manifest.get('combinationsPlanned') == 32, f'{folder}: expected32 planned cases')
    completed = manifest.get('combinationsCompleted', [])
    require(len(completed) == 32 and set(completed) == set(options), f'{folder}: missing/duplicate/extra case')
    require(manifest.get('screenshotsPlanned') == expected_count, f'{folder}: wrong planned screenshot count')
    sources = hash_map(manifest.get('sourceHashes'))
    runtime_sources = {path: value for path, value in sources.items() if path.startswith(('src/', 'public/'))}
    require(runtime_sources and all(global_sources.get(path) == value for path, value in runtime_sources.items()), f'{folder}: matrix runtime source set differs from global source freeze')
    require(all(sources[path] == global_sources[path] for path in sources.keys() & global_sources.keys()), f'{folder}: overlapping global/harness hashes differ')
    entries = unique_entries(manifest.get('entries'), folder)
    require(len(entries) == expected_count, f'{folder}: wrong actual screenshot count')
    receipt_entries = {}
    receipts = []
    for key, expected_options in options.items():
        receipt_path = root / folder / key / 'receipt.json'
        receipt = read_json(receipt_path)
        require(receipt.get('runId') == run_id and receipt.get('status') == 'complete', f'{key}: receipt not complete for this run')
        require(receipt.get('options') == expected_options, f'{key}: case options differ')
        require(hash_map(receipt.get('sourceHashes')) == sources, f'{key}: source set differs')
        states = AUTO if folder == 'matrix-auto' else SHELL + HOLD + COMMON + (UPRIGHT if expected_options['layout'] == 'upright' else [])
        require(sorted(receipt.get('plannedStates', [])) == sorted(states), f'{key}: planned state coverage differs')
        local = unique_entries(receipt.get('entries'), key)
        expected_paths = {}
        for state in states:
            for route in ('fresh',) if state == 'offline-static' else ('fresh', 'switched'):
                locale = expected_options['locale'] if route == 'fresh' else ('en' if expected_options['locale'] == 'ar' else 'ar')
                name = f'{folder}/{key}/{state}-{route}-{locale}.jpg'
                expected_paths[name] = (state, route, locale)
        require(set(local) == set(expected_paths), f'{key}: missing/extra/duplicate state-path capture')
        for name, entry in local.items():
            state, route, locale = expected_paths[name]
            require((entry.get('state'), entry.get('path'), entry.get('locale')) == (state, route, locale), f'{name}: state/path/locale metadata differs')
            require(entry.get('theme') == expected_options['theme'] and entry.get('pair') == expected_options['pair'] and entry.get('viewport') == expected_options['viewport'], f'{name}: dimensions/theme/pair differ')
            require(entry.get('layoutDimension') == ('not-applicable' if state in SHELL else 'conversation'), f'{name}: layout applicability differs')
            require(entry.get('layout') in LAYOUTS, f'{name}: missing actual layout')
            require(start <= timestamp(entry['capturedAt']) <= end, f'{name}: capture time outside invocation')
            require(name not in receipt_entries, f'{name}: duplicate across receipts')
            receipt_entries[name] = entry
        receipts.append({'file': receipt_path.relative_to(root).as_posix(), 'sha256': digest(receipt_path), 'entries': len(local)})
    require(receipt_entries == entries, f'{folder}: manifest does not exactly match its32 receipts')
    actual = {path.relative_to(root).as_posix() for path in (root / folder).rglob('*') if path.suffix.lower() in ('.png', '.jpg', '.jpeg')}
    require(actual == set(entries), f'{folder}: unlisted/missing image files')
    for name, entry in entries.items():
        path = safe_path(root, name)
        require(start <= path.stat().st_mtime <= end, f'{name}: file time outside invocation')
        actual_hash = digest(path)
        require(entry.get('sha256') == actual_hash, f'{name}: actual SHA256 differs from capture metadata')
    return list(entries.values()), {'file': f'{folder}/manifest.json', 'sha256': digest(manifest_path), 'revision': manifest.get('revision'), 'sourceHashes': sources, 'cases': 32, 'entries': len(entries), 'receipts': receipts}


def inventory_journeys(root, folder, names, start, end):
    expected = {f'{folder}/{layout}/{name}.png' for layout in LAYOUTS for name in names}
    actual = {path.relative_to(root).as_posix() for path in (root / folder).rglob('*') if path.suffix.lower() in ('.png', '.jpg', '.jpeg')}
    require(actual == expected, f'{folder}: expected exact{len(expected)} fresh named captures')
    entries = []
    for name in sorted(expected):
        path = safe_path(root, name)
        modified = path.stat().st_mtime
        require(start <= modified <= end, f'{name}: file time outside invocation')
        entries.append({'file': name, 'sha256': digest(path), 'state': path.stem, 'layout': path.parent.name, 'category': folder, 'path': 'journey', 'locale': 'not-recorded', 'theme': 'not-recorded', 'modifiedAtUtc': datetime.fromtimestamp(modified, timezone.utc).isoformat(), 'hashProvenance': 'post-capture inventory; global invocation binding, no per-image capture receipt'})
    if folder == 'interruptions':
        for layout in LAYOUTS:
            receipt = read_json(root / folder / layout / 'receipt.json')
            require(receipt.get('layout') == layout and receipt.get('providerTraffic') is False and receipt.get('physicalPhoneVerified') is False and receipt.get('blockedNetwork') == [], f'{layout}: interruption receipt scope differs')
            require(len(receipt.get('checks', [])) == 6, f'{layout}: missing interruption checks')
            expected_shots = {f'docs/qa/{root.name}/{folder}/{layout}/{name}.png' for name in names}
            shots = receipt.get('shots', [])
            require(len(shots) == len(names) and set(shots) == expected_shots, f'{layout}: interruption receipt shot list differs')
    return entries


def validate_evidence(root, run_id, capture_start, capture_end, source_before, source_after):
    root = Path(root)
    require(root.name in ('layout-review-before', 'layout-review-after'), 'Refusing a legacy/non-LAYOUT evidence root')
    require(bool(re.fullmatch(r'[A-Za-z0-9_-]+', run_id)), 'Explicit safe full runId is required')
    start, end = timestamp(capture_start), timestamp(capture_end)
    require(end > start, 'Capture end must follow start')
    before, after = hash_map(read_json(source_before)), hash_map(read_json(source_after))
    require(before == after, 'Global source freeze changed during capture')
    base, base_receipt = validate_matrix(root, 'matrix', run_id, 3008, before, start, end)
    auto, auto_receipt = validate_matrix(root, 'matrix-auto', run_id, 1344, before, start, end)
    require(base_receipt['sourceHashes'] == auto_receipt['sourceHashes'], 'Matrix source sets differ')
    require(base_receipt['revision'] and base_receipt['revision'] == auto_receipt['revision'], 'Matrix revisions differ')
    actions = inventory_journeys(root, 'actions', ACTION_NAMES, start, end)
    interruptions = inventory_journeys(root, 'interruptions', INTERRUPTION_NAMES, start, end)
    entries = base + auto + actions + interruptions
    require(len(unique_entries(entries, 'combined')) == 4438, 'Combined image count must be4438')
    return {'runId': run_id, 'root': str(root), 'capturedBetween': [capture_start, capture_end], 'sourceFreeze': {'before': str(source_before), 'beforeSHA256': digest(source_before), 'after': str(source_after), 'afterSHA256': digest(source_after), 'unchanged': True, 'files': len(before)}, 'matrices': [base_receipt, auto_receipt], 'counts': {'base': 3008, 'auto': 1344, 'actions': 58, 'interruptions': 28, 'all': 4438}, 'entries': entries, 'limitations': ['Matrix hashes were checked against actual files and exact completed receipts. Journey hashes are post-capture inventory under the globally recorded invocation, not invented per-image capture receipts.', 'Timestamp/source-freeze checks do not replace command logs, passed tests or the recorded deployed Worker version.', 'Integrity and complete inventory do not constitute visual review or physical-phone evidence.']}
