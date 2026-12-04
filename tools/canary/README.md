# tomten canary (K-019)

Weekly proof that a fresh tomten would still work, without touching anyone's real sheets.

1. `node engine-test.js <kit>/engine/Code.gs` and again with `--bound`: the engine against made-up sheets (keys, scopes, captures, closing to-dos, switches, app opens, building tabs from Schema).
2. `npm install && node app-audit.js`: the app with made-up data, every screen, light and dark, through axe-core.
3. `python3 versions.py . <kit>/engine/Code.gs`: the app build and kit version agree everywhere they are written.

Each prints a last line starting `CANARY OK` or `CANARY FAIL`. A real install on a test Google account still needs a person to click Allow on Google's permission screen, so that part stays a manual step before each release.
