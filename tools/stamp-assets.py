"""Add a version code to every link to a file in assets/.

Browsers keep files for about 10 minutes. Without this, someone who visited
recently can get a new page with old styling. The code comes from the file's
contents, so it only changes when the file does.

Run before committing any change to assets/:   python tools/stamp-assets.py
Check only, without changing anything:         python tools/stamp-assets.py --check
"""
import hashlib, json, pathlib, re, sys

root = pathlib.Path(__file__).resolve().parent.parent
# Line endings differ between computers, so leave them out of the code
version = {f.name: hashlib.sha256(f.read_bytes().replace(b'\r\n', b'\n')).hexdigest()[:8]
           for f in sorted((root / 'assets').iterdir()) if f.suffix in ('.css', '.js')}
modules = [n for n in version if n.endswith('.js') and n != 'site.js']
stale = []

for page in sorted(root.glob('*.html')):
    raw = page.read_bytes().decode('utf-8')
    eol = '\r\n' if '\r\n' in raw else '\n'
    old = raw.replace('\r\n', '\n')

    def link(m):
        if m[3] not in version:
            sys.exit(f'{page.name} links to assets/{m[3]}, which does not exist')
        return f'{m[1]}{m[2]}{m[3]}?v={version[m[3]]}"'
    new = re.sub(r'((?:src|href)=")(/?assets/)([\w.-]+)(?:\?v=\w+)?"', link, old)

    # Modules import each other by name; the import map sends those to the versioned files
    def imports(m):
        data = json.loads(m[2])
        keep = {k: v for k, v in data['imports'].items() if not k.startswith('./assets/')}
        data['imports'] = keep | {f'./assets/{n}': f'./assets/{n}?v={version[n]}' for n in modules}
        return m[1] + '\n' + json.dumps(data, indent=2) + '\n    ' + m[3]
    new = re.sub(r'(<script type="importmap">)(.*?)(</script>)', imports, new, flags=re.S)

    if new != old:
        stale.append(page.name)
        if '--check' not in sys.argv:
            page.write_bytes(new.replace('\n', eol).encode('utf-8'))

if '--check' in sys.argv:
    sys.exit('Run tools/stamp-assets.py, these pages are out of date: ' + ', '.join(stale) if stale else 0)
print('Updated: ' + ', '.join(stale) if stale else 'Everything is already up to date')
