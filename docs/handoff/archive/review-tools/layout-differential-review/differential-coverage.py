"""Verify complete human-review attestations after all LAYOUT sheets are viewed."""
from pathlib import Path
from datetime import datetime, timezone
import argparse
import json
from differential_common import load_prior, require_full_image_segments, revalidate_fresh_evidence
from review_evidence import read_json, require, digest, safe_path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('catalog', type=Path)
    parser.add_argument('--reviews', required=True, type=Path)
    args = parser.parse_args()
    catalog, reviews = read_json(args.catalog), read_json(args.reviews)
    require('priorReview' in catalog, 'Expected differential review catalog')
    prior_groups, prior_record = load_prior(Path(catalog['priorReview']['root']))
    require(prior_record == catalog['priorReview'], 'Prior review provenance changed after comparison')
    require(reviews.get('runId') == catalog['runId'], 'Reviewer receipts belong to another run')
    evidence_path = Path(catalog['sourceEvidence'])
    evidence = read_json(evidence_path)
    require(evidence['runId'] == catalog['runId'], 'Catalog/evidence run IDs differ')
    revalidate_fresh_evidence(evidence)
    root = Path(evidence['root'])
    entries = {entry['file']: entry for entry in evidence['entries']}
    require(len(entries) == catalog['allImages'] == 4438, 'Expected4438 source images')
    expected_segments, actual_segments, copies, segment_details = set(), [], [], {}
    inherited_images, fresh_images, image_reviews = 0, 0, []
    for group in catalog['unique']:
        require(group['entry']['file'] in group['copies'], 'Group representative is not among its copies')
        require(all(name in entries and entries[name]['sha256'] == group['sha256'] for name in group['copies']), 'A deduplicated group contains different image hashes')
        copies.extend(group['copies'])
        if 'inheritedFrom' in group:
            require(group['sha256'] in prior_groups and group['inheritedFrom'] == prior_groups[group['sha256']], 'Image does not match the named prior completed review')
            require(group['segments'] == [], 'Inherited image must not claim new segments')
            inherited_images += len(group['copies'])
        else:
            require(bool(group['segments']), 'New image has no fresh inspection segments')
            require_full_image_segments(group)
            fresh_images += len(group['copies'])
        for segment in group['segments']:
            expected_segments.add((group['id'], segment['segment']))
            segment_details[(group['id'], segment['segment'])] = segment
    require(len(catalog['unique']) == catalog['uniqueImages'] and len(copies) == len(set(copies)) == 4438 and set(copies) == set(entries), 'Deduplicated catalog does not cover each source exactly once')
    require(inherited_images == catalog['inheritedImages'] and fresh_images == catalog['freshImages'] and inherited_images + fresh_images == 4438, 'Fresh/inherited source count mismatch')
    for sheet in catalog['sheets']:
        require(digest(sheet['file']) == sheet['sha256'], f'Review sheet changed: {sheet["file"]}')
        size = sheet['size']
        require(size['width'] <= 1800 and size['height'] <= 1900, 'Sheet exceeds native review bounds')
        for item in sheet['items']:
            require(segment_details.get((item['id'], item['segment'])) == item, 'Review card differs from its image segment')
            source, target = item['rect'], item['sheetImageRect']
            require(item['scale'] == 1 and target['right'] - target['left'] == source['right'] - source['left'] and target['bottom'] - target['top'] == source['bottom'] - source['top'], 'A segment was resampled or cropped in its card')
            require(0 <= target['left'] < target['right'] <= size['width'] and 0 <= target['top'] < target['bottom'] <= size['height'], 'Segment extends beyond its sheet')
        actual_segments.extend((item['id'], item['segment']) for item in sheet['items'])
    require(len(actual_segments) == len(set(actual_segments)) == catalog['segments'] and set(actual_segments) == expected_segments, 'Missing/duplicate catalog segment')
    covered, inspected_originals, reviewers_by_sheet = set(), set(), {}
    for review in reviews.get('reviews', []):
        require(review.get('completed') is True and isinstance(review.get('reviewer'), str) and review['reviewer'].strip(), 'Reviewer attestation must name a reviewer and be complete')
        require(isinstance(review.get('notes'), str) and review['notes'].strip(), 'Reviewer findings/no-finding notes required')
        require(bool(review.get('sheetRanges')), 'Reviewer has no sheet ranges')
        for first, last in review['sheetRanges']:
            require(isinstance(first, int) and isinstance(last, int) and 1 <= first <= last <= len(catalog['sheets']), 'Invalid1-based inclusive review range')
            covered.update(range(first, last + 1))
            for number in range(first, last + 1):
                reviewers_by_sheet.setdefault(number, []).append(review['reviewer'])
        for original in review.get('originalFiles', []):
            require(original in entries, f'Reviewer original not in inventory: {original}')
            inspected_originals.add(original)
    missing = sorted(set(range(1, len(catalog['sheets']) + 1)) - covered)
    require(not missing, f'Unreviewed sheet indices: {missing}')
    # A catalog made before inspection must not certify images modified later.
    for name, entry in entries.items():
        require(digest(safe_path(root, name)) == entry['sha256'], f'Original image changed during review: {name}')
    for group in catalog['unique']:
        if 'inheritedFrom' in group:
            review = {'kind': 'inherited-exact-image-bytes', **group['inheritedFrom'], 'coveragePath': prior_record['files']['coverage']['path'], 'coverageSHA256': prior_record['files']['coverage']['sha256']}
        else:
            sheet_numbers = sorted({segment['sheet'] for segment in group['segments']})
            require(set(sheet_numbers) <= covered, 'Fresh image has unreviewed segments')
            review = {'kind': 'fresh-native-scale-inspection', 'runId': catalog['runId'], 'sheetNumbers': sheet_numbers, 'reviewers': sorted({name for number in sheet_numbers for name in reviewers_by_sheet[number]})}
        image_reviews.extend({'file': name, 'sha256': group['sha256'], 'review': review} for name in group['copies'])
    result = {'runId': catalog['runId'], 'verifiedAt': datetime.now(timezone.utc).isoformat(), 'counts': evidence['counts'], 'uniqueImages': len(catalog['unique']), 'segmentsInspected': len(expected_segments), 'sheetsInspected': len(covered), 'additionalOriginalsInspected': sorted(inspected_originals), 'catalogSHA256': digest(args.catalog), 'validatedEvidenceSHA256': digest(evidence_path), 'reviewAttestationsSHA256': digest(args.reviews), 'reviewers': reviews['reviews'], 'basis': 'Complete named human/agent review attestations for all native-scale segments; every original and sheet SHA reverified. The checker validates coverage and integrity, not the truth of a reviewer attestation or physical-phone behavior.'}
    result.update({'priorReview': prior_record, 'freshImages': fresh_images, 'inheritedImages': inherited_images, 'imageReviews': image_reviews})
    result['basis'] = 'All4438 freshly captured files rehashed. New exact hashes have complete named fresh native-scale review; byte-identical images inherit the explicitly named prior completed review, reverified against preserved originals and sheets. No decoded-pixel/perceptual tolerance, state exclusions, or claim that inherited images were freshly viewed. Integrity checks do not prove visual judgment or physical-phone behavior.'
    output = args.catalog.parent / 'review-coverage.json'
    require(not output.exists(), 'Refusing to overwrite prior final review coverage')
    output.write_text(json.dumps(result, indent=2) + '\n', encoding='utf-8')
    print(json.dumps({'runId': catalog['runId'], 'imagesCovered': 4438, 'freshImages': fresh_images, 'inheritedImages': inherited_images, 'freshSheetsInspected': len(covered), 'output': str(output)}))


if __name__ == '__main__':
    main()
