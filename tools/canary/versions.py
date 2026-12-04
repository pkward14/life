"""tomten canary, part 3 (K-019, C16): the app build is the same everywhere it is written.

Usage: python3 versions.py <repo root> <path to the kit's engine/Code.gs>
Checks version.txt, BUILD in app.js, the ?v tags and cache name, site/latest.json app_build and the kit's KIT_APP_BUILD
and KIT_VERSION (and the kit version shown inside the embedded app). Exit code 1 on any mismatch."""
import json, re, sys, pathlib
root, gs = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]).read_text()
v = (root / 'version.txt').read_text().strip()
app = (root / 'app.js').read_text()
latest = json.loads((root / 'site' / 'latest.json').read_text())
sw = (root / 'sw.js').read_text()
idx = (root / 'index.html').read_text()
got = {
  'app.js BUILD': re.search(r"const BUILD = '(\d+)'", app).group(1),
  'sw.js CACHE': re.search(r"tomten-shell-v(\d+)", sw).group(1),
  'latest.json app_build': str(latest['app_build']),
  'kit KIT_APP_BUILD': re.search(r"const KIT_APP_BUILD = '?(\d+)'?", gs).group(1),
}
bad = [f'{k} is {x}, version.txt is {v}' for k, x in got.items() if x != v]
for tag in ('style.css', 'app.js'):
  a = re.search(tag.replace('.', r'\.') + r'\?v=(\d+)', idx); b = re.search(tag.replace('.', r'\.') + r'\?v=(\d+)', sw)
  if not a or not b or a.group(1) != b.group(1): bad.append(f'{tag} ?v tag differs between index.html and sw.js')
kv = re.search(r"const KIT_VERSION = '([\d.]+)'", gs).group(1)
if latest['version'] != kv: bad.append(f"latest.json version is {latest['version']}, kit is {kv}")
print('\n'.join(bad) if bad else '')
print(('CANARY FAIL: ' if bad else 'CANARY OK: ') + f'app build {v}, kit {kv}')
sys.exit(1 if bad else 0)
