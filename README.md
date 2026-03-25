# Korean Base (MVP)

A lemma-based Korean 4,500-core-word list with a lightweight UI.

## Quick start
Open `index.html` in a browser. The app loads `data/words.json` and provides:
- Search by Hangul / romanization / English
- POS filters
- Level filters

## Build
```bash
python scripts/build_korean_list.py --target 4500 --candidates 20000 --no-translate
```

## Docs
- `docs/resource_audit.md`
- `docs/methodology.md`
- `docs/build_notes.md`
