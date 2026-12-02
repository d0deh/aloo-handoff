"""Credential-free integrity regressions for review inheritance."""
from pathlib import Path
import tempfile
import json
import unittest
from unittest.mock import patch
from differential_common import load_prior, inherited_review, digest, require_full_image_segments, revalidate_fresh_evidence


class ReviewInheritanceTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.provenance = self.root / 'provenance'
        self.provenance.mkdir()
        self.names = [f'original-{i}.png' for i in range(4438)]
        for name in self.names:
            (self.root / name).write_bytes(b'exact encoded fixture bytes')
        self.sha = digest(self.root / self.names[0])
        self.sheet = self.root / 'sheet.png'
        self.sheet.write_bytes(b'native sheet fixture')
        self.catalog = {'runId': 'prior', 'allImages': 4438, 'uniqueImages': 1, 'nativeScale': True,
            'sheets': [{'file': str(self.sheet), 'sha256': digest(self.sheet), 'items': [{'id': 1, 'segment': 1}]}],
            'unique': [{'id': 1, 'sha256': self.sha, 'entry': {'file': self.names[0]}, 'copies': self.names,
                'imageSize': {'width': 2, 'height': 1}, 'segments': [{'segment': 1, 'sheet': 1}]}]}
        self.evidence = {'runId': 'prior', 'entries': [{'file': name, 'sha256': self.sha} for name in self.names]}
        self.reviews = {'runId': 'prior', 'reviews': [{'reviewer': 'fixture-reviewer', 'completed': True, 'notes': 'Synthetic integrity fixture, not a real visual attestation.', 'sheetRanges': [[1, 1]]}]}
        self.write_prior()

    def tearDown(self):
        self.temp.cleanup()

    def write_prior(self):
        def write(name, value):
            path = self.provenance / name
            path.write_text(json.dumps(value), encoding='utf-8')
            return digest(path)
        coverage = {'runId': 'prior', 'catalogSHA256': write('catalog.json', self.catalog),
            'validatedEvidenceSHA256': write('validated-evidence.json', self.evidence),
            'reviewAttestationsSHA256': write('attestations.json', self.reviews),
            'reviewers': self.reviews['reviews'], 'sheetsInspected': 1, 'segmentsInspected': 1, 'uniqueImages': 1}
        write('review-coverage.json', coverage)

    def test_only_exact_hash_inherits_even_if_filename_changes(self):
        groups, record = load_prior(self.root)
        inherited = inherited_review({'sha256': self.sha, 'entry': {'file': 'renamed.png'}}, groups)
        self.assertEqual(inherited['reviewers'], ['fixture-reviewer'])
        self.assertEqual(record['runId'], 'prior')
        changed = self.root / 'changed.png'
        changed.write_bytes(b'exact encoded fixture bytes!')
        self.assertIsNone(inherited_review({'sha256': digest(changed), 'entry': {'file': self.names[0]}}, groups))

    def test_same_state_or_decoded_appearance_cannot_substitute_for_exact_bytes(self):
        groups, _ = load_prior(self.root)
        self.assertIsNone(inherited_review({'sha256': '0' * 64, 'state': 'same', 'imageSize': {'width': 2, 'height': 1}}, groups))

    def test_changed_prior_original_is_rejected(self):
        (self.root / self.names[-1]).write_bytes(b'changed')
        with self.assertRaisesRegex(ValueError, 'Preserved prior original changed'):
            load_prior(self.root)

    def test_unreviewed_prior_sheet_is_rejected_even_with_matching_record_hashes(self):
        self.reviews['reviews'][0]['sheetRanges'] = []
        self.write_prior()
        with self.assertRaisesRegex(ValueError, 'unreviewed sheets'):
            load_prior(self.root)

    def test_changed_prior_attestation_is_rejected(self):
        (self.provenance / 'attestations.json').write_text(json.dumps({'runId': 'prior', 'reviews': []}), encoding='utf-8')
        with self.assertRaisesRegex(ValueError, 'attestations differs'):
            load_prior(self.root)


class FreshSegmentTests(unittest.TestCase):
    def test_overlapping_native_segments_cover_the_entire_image(self):
        require_full_image_segments({'imageSize': {'width': 100, 'height': 160}, 'segments': [
            {'rect': {'left': 0, 'right': 100, 'top': 0, 'bottom': 90}},
            {'rect': {'left': 0, 'right': 100, 'top': 70, 'bottom': 160}},
        ]})

    def test_one_pixel_gap_cannot_be_excluded_from_review(self):
        with self.assertRaisesRegex(ValueError, 'Unreviewed pixels'):
            require_full_image_segments({'imageSize': {'width': 100, 'height': 160}, 'segments': [
                {'rect': {'left': 0, 'right': 100, 'top': 0, 'bottom': 90}},
                {'rect': {'left': 0, 'right': 100, 'top': 91, 'bottom': 160}},
            ]})


class FinalFreshnessTests(unittest.TestCase):
    def record(self):
        return {'root': 'new-capture', 'runId': 'final-run', 'capturedBetween': ['start', 'end'],
            'sourceFreeze': {'before': 'before.json', 'after': 'after.json'},
            'matrices': [{'sha256': 'original-manifest'}], 'entries': [{'sha256': 'same-image-bytes'}]}

    def test_final_checker_reruns_full_validator_with_original_run_window_and_sources(self):
        record = self.record()
        with patch('differential_common.validate_evidence', return_value=record) as validate:
            revalidate_fresh_evidence(record)
            validate.assert_called_once_with(Path('new-capture'), 'final-run', 'start', 'end', Path('before.json'), Path('after.json'))

    def test_changed_manifest_is_rejected_even_when_all_image_hashes_are_unchanged(self):
        record = self.record()
        changed = {**record, 'matrices': [{'sha256': 'replaced-manifest'}]}
        with patch('differential_common.validate_evidence', return_value=changed):
            with self.assertRaisesRegex(ValueError, 'metadata or source provenance changed'):
                revalidate_fresh_evidence(record)

    def test_stale_capture_failure_propagates_from_full_validator(self):
        with patch('differential_common.validate_evidence', side_effect=ValueError('wrong/stale runId')):
            with self.assertRaisesRegex(ValueError, 'wrong/stale runId'):
                revalidate_fresh_evidence(self.record())


if __name__ == '__main__':
    unittest.main()
