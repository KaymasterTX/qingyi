"""Package only runtime files; no build dependencies or network requests."""
import json
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parent.parent
manifest = json.loads((root / 'manifest.json').read_text('utf-8'))
entries = {
    'manifest.json', 'background.js', 'shared.js', 'pdf-source.js', 'audio-output.js', 'card.js', 'content.js',
    'collocations.js', 'translator.js', 'popup.html', 'popup.js', 'popup.css',
    'lookup.html', 'lookup.js', 'reader.html', 'reader.js', 'reader.css',
    'README.md', 'LICENSE', 'THIRD_PARTY.md', 'PRIVACY.md',
}
entries.update(manifest['icons'].values())
entries.add('vendor/liberation-source/fonts-liberation_1.07.4.orig.tar.gz')
for item in (root / 'vendor/pdfjs').rglob('*'):
    if not item.is_file() or item.is_symlink():
        continue
    if item.suffix in {'.js', '.mjs', '.bcmap', '.wasm', '.css', '.icc', '.ttf', '.pfb'} or (
        item.name in {'BUNDLED.md', 'package.json', 'LICENSE'} or item.name.startswith('LICENSE_')
    ):
        entries.add(item.relative_to(root).as_posix())
required = [manifest['background']['service_worker'], manifest['action']['default_popup']]
required.extend(manifest['icons'].values())
required.extend(script for group in manifest['content_scripts'] for script in group['js'])
for filename in entries | set(required):
    assert (root / filename).is_file(), f'Missing: {filename}'
output = root / 'release' / f"轻译-{manifest['version']}.zip"
output.parent.mkdir(exist_ok=True)
with ZipFile(output, 'w', ZIP_DEFLATED, compresslevel=9) as archive:
    for filename in sorted(entries):
        archive.write(root / filename, '轻译/' + filename)
with ZipFile(output) as archive:
    assert archive.testzip() is None
    assert '轻译/manifest.json' in archive.namelist()
print(output)
print(f'{len(entries)} runtime files, {output.stat().st_size / 1024**2:.2f} MB; archive integrity verified.')
