"""Exact-byte review inheritance. Never accepts a visual/perceptual tolerance."""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'layout'))
from review_evidence import read_json, require, digest, safe_path, validate_evidence


def revalidate_fresh_evidence(record):
    """Bind final review to the same full fresh run, not just its image bytes."""
    start, end = record['capturedBetween']
    freeze = record['sourceFreeze']
    current = validate_evidence(Path(record['root']), record['runId'], start, end,
        Path(freeze['before']), Path(freeze['after']))
    require(current == record, 'Fresh capture metadata or source provenance changed during review')


def load_prior(root):
    """Reverify the completed review against its preserved original images."""
    root = Path(root).resolve()
    paths = {name: root / 'provenance' / filename for name, filename in {
        'catalog': 'catalog.json', 'coverage': 'review-coverage.json',
        'evidence': 'validated-evidence.json', 'attestations': 'attestations.json',
    }.items()}
    catalog, coverage, evidence, attestations = (read_json(paths[name]) for name in paths)
    require(all(item['runId'] == catalog['runId'] for item in (coverage, evidence, attestations)), 'Prior review run IDs differ')
    for field, name in [('catalogSHA256', 'catalog'), ('validatedEvidenceSHA256', 'evidence'), ('reviewAttestationsSHA256', 'attestations')]:
        require(coverage[field] == digest(paths[name]), f'Prior {name} differs from completed coverage')
    require(coverage['reviewers'] == attestations['reviews'], 'Prior reviewer records differ')
    require(catalog.get('nativeScale') is True, 'Prior review is not native scale')
    entries = {entry['file']: entry for entry in evidence['entries']}
    require(len(entries) == len(evidence['entries']) == catalog['allImages'] == 4438, 'Prior inventory must contain exactly4438 distinct paths')
    reviewed_sheets = set()
    reviewers_by_sheet = {}
    for review in attestations['reviews']:
        require(review.get('completed') is True and review.get('reviewer') and review.get('notes'), 'Incomplete prior reviewer attestation')
        for first, last in review['sheetRanges']:
            require(1 <= first <= last <= len(catalog['sheets']), 'Invalid prior review range')
            for number in range(first, last + 1):
                reviewed_sheets.add(number)
                reviewers_by_sheet.setdefault(number, []).append(review['reviewer'])
    require(reviewed_sheets == set(range(1, len(catalog['sheets']) + 1)), 'Prior review has unreviewed sheets')
    require(coverage['sheetsInspected'] == len(reviewed_sheets), 'Prior inspected sheet count mismatch')
    actual_segments = []
    for number, sheet in enumerate(catalog['sheets'], 1):
        require(digest(sheet['file']) == sheet['sha256'], f'Prior sheet changed: {number}')
        actual_segments.extend((item['id'], item['segment']) for item in sheet['items'])
    groups, copies, expected_segments = {}, [], []
    for group in catalog['unique']:
        require(group['sha256'] not in groups, 'Duplicate prior unique hash')
        require(group['entry']['file'] in group['copies'], 'Prior representative not a copy')
        require(all(name in entries and entries[name]['sha256'] == group['sha256'] for name in group['copies']), 'Prior deduplication hash mismatch')
        copies.extend(group['copies'])
        expected_segments.extend((group['id'], segment['segment']) for segment in group['segments'])
        sheet_numbers = sorted({segment['sheet'] for segment in group['segments']})
        require(sheet_numbers and set(sheet_numbers) <= reviewed_sheets, 'Prior image lacks a reviewed segment')
        groups[group['sha256']] = {
            'runId': catalog['runId'], 'uniqueId': group['id'],
            'representative': group['entry']['file'], 'sha256': group['sha256'],
            'sheetNumbers': sheet_numbers,
            'reviewers': sorted({name for number in sheet_numbers for name in reviewers_by_sheet[number]}),
            'imageSize': group['imageSize'],
        }
    require(len(groups) == catalog['uniqueImages'] == coverage['uniqueImages'], 'Prior unique count mismatch')
    require(len(copies) == len(set(copies)) == 4438 and set(copies) == set(entries), 'Prior catalog does not cover every original exactly once')
    require(len(expected_segments) == len(set(expected_segments)) == len(actual_segments) == len(set(actual_segments)) == coverage['segmentsInspected'], 'Prior segment counts differ')
    require(set(expected_segments) == set(actual_segments), 'Missing prior segment')
    for name, entry in entries.items():
        require(digest(safe_path(root, name)) == entry['sha256'], f'Preserved prior original changed: {name}')
    record = {'root': str(root), 'runId': catalog['runId'], 'files': {
        name: {'path': str(path), 'sha256': digest(path)} for name, path in paths.items()
    }, 'basis': 'Completed named review of exact SHA256-identical original image bytes; every preserved original and prior sheet rehashed.'}
    return groups, record


def inherited_review(group, prior_groups):
    # The key is the SHA of the encoded file, not decoded pixels, dimensions,
    # filename, state, viewport, or a perceptual similarity score.
    return prior_groups.get(group['sha256'])


def require_full_image_segments(group):
    """Ensure fresh review cards contain the entire image, including boundaries."""
    width, height = group['imageSize']['width'], group['imageSize']['height']
    rects = [segment['rect'] for segment in group['segments']]
    require(width > 0 and height > 0 and rects, 'Fresh image has no valid extent')
    require(all(0 <= r['left'] < r['right'] <= width and 0 <= r['top'] < r['bottom'] <= height for r in rects), 'Fresh segment leaves image bounds')
    edges = sorted({0, height, *(r[key] for r in rects for key in ('top', 'bottom'))})
    for top, bottom in zip(edges, edges[1:]):
        intervals = sorted((r['left'], r['right']) for r in rects if r['top'] <= top and r['bottom'] >= bottom)
        covered = 0
        for left, right in intervals:
            require(left <= covered, 'Unreviewed pixels between fresh segments')
            covered = max(covered, right)
        require(covered == width, 'Unreviewed pixels at fresh image boundary')
