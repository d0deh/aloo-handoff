"""Validate a finished LAYOUT run, then build native-scale review sheets.

Does not contact a browser/provider or modify repository evidence. Invoke only
after capture GO with the recorded full invocation window and source snapshots.
"""
from pathlib import Path
import argparse
import json
import math
from PIL import Image, ImageDraw, ImageFont
from differential_common import load_prior, inherited_review
from review_evidence import validate_evidence, require, digest


def positions(length, limit, overlap=24):
    if length <= limit:
        return [0]
    count = math.ceil((length - overlap) / (limit - overlap))
    return [round(index * (length - limit) / (count - 1)) for index in range(count)]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('phase', choices=['before', 'after'])
    parser.add_argument('--run-id', required=True)
    parser.add_argument('--capture-start', required=True, help='Full invocation UTC/offset ISO timestamp')
    parser.add_argument('--capture-end', required=True)
    parser.add_argument('--source-before', required=True, type=Path)
    parser.add_argument('--source-after', required=True, type=Path)
    parser.add_argument('--prior-root', required=True, type=Path, help='Preserved prior originals with completed provenance/ review records')
    parser.add_argument('--repo', type=Path, default=Path('C:/Users/Admin/Desktop/tarjimak'))
    parser.add_argument('--out', type=Path, help='Must be outside the repository and not contain an old catalog')
    args = parser.parse_args()
    root = args.repo / 'docs/qa' / f'layout-review-{args.phase}'
    # Validation happens before output creation or deduplication. An absent Auto
    # manifest, stale smoke manifest or one corrupt image fails the whole run.
    verified = validate_evidence(root, args.run_id, args.capture_start, args.capture_end, args.source_before, args.source_after)
    require(args.prior_root.resolve() != root.resolve(), 'Prior originals must be a separate preserved archive')
    prior_groups, prior_record = load_prior(args.prior_root)
    require(prior_record['runId'] != args.run_id, 'A new full capture run ID is required')
    out = args.out or Path('C:/Users/Admin/Documents/ChatGPT/ALO OPS/work') / f'layout-review-{args.phase}' / args.run_id
    require(not out.resolve().is_relative_to(args.repo.resolve()), 'Review output must stay outside repository evidence')
    require(not out.exists() or not any(out.iterdir()), 'Refusing to overwrite existing review output; use a new scratch directory')
    out.mkdir(parents=True, exist_ok=True)
    (out / 'validated-evidence.json').write_text(json.dumps(verified, indent=2) + '\n', encoding='utf-8')
    unique = {}
    for entry in verified['entries']:
        unique.setdefault(entry['sha256'], {'sha256': entry['sha256'], 'entry': entry, 'copies': []})['copies'].append(entry['file'])
    groups = sorted(unique.values(), key=lambda item: (item['entry']['file'].split('/')[0], item['entry']['state'], item['entry'].get('theme', ''), item['entry'].get('locale', ''), item['entry']['file']))
    font = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 14)
    sheet_width, sheet_height = 1800, 1900
    image_width, image_height = 1280, 840
    sheets, pending = [], []
    canvas = Image.new('RGB', (sheet_width, sheet_height), 'white')
    x = y = row_height = used_width = used_height = 0

    def flush():
        nonlocal canvas, x, y, row_height, used_width, used_height
        if not pending:
            return
        path = out / f'sheet-{len(sheets) + 1:03}.png'
        canvas.crop((0, 0, used_width, used_height)).save(path)
        sheets.append({'file': str(path), 'sha256': digest(path), 'size': {'width': used_width, 'height': used_height}, 'items': list(pending)})
        pending.clear()
        canvas = Image.new('RGB', (sheet_width, sheet_height), 'white')
        x = y = row_height = used_width = used_height = 0

    def place(segment, tile):
        nonlocal x, y, row_height, used_width, used_height
        if x + tile.width > sheet_width:
            x = 0
            y += row_height
            row_height = 0
        if y + tile.height > sheet_height:
            flush()
        require(tile.width <= sheet_width and tile.height <= sheet_height, 'Card exceeds native-scale sheet bounds')
        segment['sheet'] = len(sheets) + 1
        segment['sheetImageRect'] = {'left': x + 8, 'top': y + 54, 'right': x + tile.width - 8, 'bottom': y + tile.height - 8}
        canvas.paste(tile, (x, y))
        pending.append(segment)
        x += tile.width
        row_height = max(row_height, tile.height)
        used_width = max(used_width, x)
        used_height = max(used_height, y + tile.height)

    for ident, group in enumerate(groups, 1):
        group['id'] = ident
        entry = group['entry']
        path = root / entry['file']
        # Detect concurrent edits between validation and rendering as well.
        require(digest(path) == group['sha256'], f'Image changed during sheet creation: {entry["file"]}')
        prior = inherited_review(group, prior_groups)
        group['segments'] = []
        if prior is not None:
            group['reviewStatus'] = 'inherited exact bytes; not freshly inspected'
            group['inheritedFrom'] = prior
            group['imageSize'] = prior['imageSize']
            continue
        group['reviewStatus'] = 'pending fresh native-scale inspection'
        with Image.open(path) as source:
            source.load()
            im = source.convert('RGB')
        group['imageSize'] = {'width': im.width, 'height': im.height}
        for top in positions(im.height, image_height):
            for left in positions(im.width, image_width):
                right, bottom = min(im.width, left + image_width), min(im.height, top + image_height)
                segment = {'id': ident, 'segment': len(group['segments']) + 1, 'rect': {'left': left, 'top': top, 'right': right, 'bottom': bottom}, 'scale': 1, 'original': entry['file']}
                group['segments'].append(segment)
                part = im.crop((left, top, right, bottom))
                tile = Image.new('RGB', (part.width + 16, part.height + 62), '#eeeeee')
                draw = ImageDraw.Draw(tile)
                draw.text((8, 2), f'{ident}: {entry["state"]}', font=font, fill='black')
                draw.text((8, 19), f'{entry.get("layout", "")} | {entry.get("locale", "")}/{entry.get("theme", "")} | {entry["path"]}', font=font, fill='black')
                draw.text((8, 36), f'1:1 part{segment["segment"]} x{left}..{right}, y{top}..{bottom}', font=font, fill='black')
                tile.paste(part, (8, 54))
                place(segment, tile)
    flush()
    copy_count = sum(len(group['copies']) for group in groups)
    segment_count = sum(len(group['segments']) for group in groups)
    require(copy_count == 4438 and sum(len(sheet['items']) for sheet in sheets) == segment_count, 'Catalog coverage mismatch')
    catalog = {'runId': args.run_id, 'sourceEvidence': str(out / 'validated-evidence.json'), 'allImages': copy_count, 'uniqueImages': len(groups), 'segments': segment_count, 'nativeScale': True, 'segmentOverlapMinimumPx': 24, 'unique': groups, 'sheets': sheets, 'reviewStatus': 'pending; creation is not inspection', 'reviewInstructions': 'Assign every sheet range. Record reviewer/range/findings separately and inspect original files where segment boundaries, clipping or interactions need context. Each unique ID maps all original copies; do not call the catalog reviewed until every segment is inspected.'}
    catalog['priorReview'] = prior_record
    catalog['inheritedUniqueImages'] = sum('inheritedFrom' in group for group in groups)
    catalog['inheritedImages'] = sum(len(group['copies']) for group in groups if 'inheritedFrom' in group)
    catalog['freshUniqueImages'] = len(groups) - catalog['inheritedUniqueImages']
    catalog['freshImages'] = copy_count - catalog['inheritedImages']
    catalog['reviewInstructions'] += ' Only exact encoded-image SHA256 matches inherit the named prior completed review. Inherited images were recaptured and rehashed, not freshly visually inspected. All new hashes require fresh inspection of every segment; no state exclusions or pixel tolerance.'
    (out / 'catalog.json').write_text(json.dumps(catalog, indent=2) + '\n', encoding='utf-8')
    print(json.dumps({'runId': args.run_id, 'images': copy_count, 'unique': len(groups), 'segments': segment_count, 'sheets': len(sheets), 'output': str(out)}))


if __name__ == '__main__':
    main()
