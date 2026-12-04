#!/usr/bin/env python3
"""Make a signed tomten update (K-078): the file an owner's Claude pins on their System sheet so their engine
updates itself, with no browser step.

Usage (on PK's Mac, with the signing key in a temporary file that is deleted afterwards):
  python3 tools/make_update.py <kit engine/Code.gs> --key /path/to/k3.pem --kid k3 [--out dist/]

Writes tomten-update-<kit>.json and prints its fingerprint (SHA-256). Publish the file where owners' engines can
fetch it, then put its address and fingerprint in site/latest.json (update_url, update_sha256). The engine checks
the fingerprint, then the signature against the tomten keys it already trusts, and refuses anything older than itself.

What is signed: format, kit, app_build, loader_min and engine, one per line (the engine's signedText_). The engine
text is the whole kit Code.gs with its five owner settings taken from the engine that loads it (__CONFIG__).
"""
import argparse, hashlib, json, pathlib, re, subprocess, sys

ap = argparse.ArgumentParser()
ap.add_argument('code')
ap.add_argument('--key', required=True, help='PEM private key (PKCS#1 or PKCS#8)')
ap.add_argument('--kid', required=True, help="key ID the engine trusts, e.g. k3")
ap.add_argument('--out', default='dist')
ap.add_argument('--loader-min', type=int, default=1)
a = ap.parse_args()

src = pathlib.Path(a.code).read_text(encoding='utf-8')
kit = re.search(r"const KIT_VERSION = '([0-9.]+)'", src).group(1)
build = int(re.search(r"const KIT_APP_BUILD = '?(\d+)'?", src).group(1))
names = ['SYSTEM_SHEET_ID', 'HOUSEHOLD_SHEET_ID', 'PRIVATE_SHEET_ID', 'FIRST_KEY_SHA', 'LICENSE']
for n in names:
    src, k = re.subn(r"^const " + n + r" = .*$", "const " + n + " = __CONFIG__." + n + ";", src, count=1, flags=re.M)
    if k != 1: sys.exit(f'{n} line not found: is this a kit engine/Code.gs?')
if re.search(r"const LICENSE = __CONFIG__\.LICENSE;", src) is None: sys.exit('settings rewrite failed')
if 'LOADER_VERSION' not in src: sys.exit('this engine predates updates by chat (kit 1.4.0)')

bundle = {'format': 'tomten-update-1', 'kit': kit, 'app_build': build, 'loader_min': a.loader_min, 'kid': a.kid, 'engine': src}
signed = '\n'.join([bundle['format'], kit, str(build), str(a.loader_min), src]).encode('utf-8')
sig = subprocess.run(['openssl', 'dgst', '-sha256', '-sign', a.key], input=signed, capture_output=True, check=True).stdout
bundle['sig'] = sig.hex()
text = json.dumps(bundle, ensure_ascii=True)  # ASCII only, so the fingerprint is the same on every system
out = pathlib.Path(a.out); out.mkdir(parents=True, exist_ok=True)
f = out / f'tomten-update-{kit}.json'
f.write_text(text, encoding='ascii')
print(f'Wrote {f} ({len(text):,} characters): kit {kit}, app build {build}, signed by {a.kid}')
print('Fingerprint (Update fingerprint / update_sha256):', hashlib.sha256(text.encode('ascii')).hexdigest())
