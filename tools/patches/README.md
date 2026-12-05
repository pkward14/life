# Held kit patches

Engine changes built and tested while the newest kit existed only as a file sent to PK (K-076: no shared kit copy).
Apply each to the newest saved kit's engine/Code.gs, then re-embed the app (tools/build_owner_app.py), bump
KIT_VERSION and CHANGELOG.md, and run tools/canary.

- `apply_k082.py` (K-082; the engine code itself, k082-block.gs, is kept out of this public repo like every .gs: it lives in the LIFE project doc claude/tomten-kit-pending-k082.md; save it next to apply_k082.py before running): move, snooze or skip a block in today's plan and re-flow the rest of
  today. App side is on branch `k082-block-reflow` (shown only when the engine offers `block`). Tested on kit 1.4.0:
  engine-test K-082 9/9 in both modes; axe-core 0 violations; Playwright posts later/move/skip. Ships as kit 1.4.5 on
  top of 1.4.4 once PK saves 1.4.4.
