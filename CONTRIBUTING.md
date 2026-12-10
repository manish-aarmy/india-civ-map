# Contributing

Thank you for helping. This is a small, unofficial, AI-built project that shows Government of India data about every district. It is not an official Government of India product.

## Ground rules
1. **Government sources only.** Every number needs a named official source, its year and a link. New sources are listed in `SOURCES.md`.
2. **No sensitive data.** No caste, religion or crime data, no candidate affidavits, and no personal phone numbers, addresses, dates of birth or family details. Office-level contacts only.
3. **No trackers, cookies or ads.**
4. **Keep the notices.** "AI-built and developed, may have mistakes" and "Not an official Government of India product" must stay visible on every page.

## Easy ways to help
- **Report a wrong number or a broken link:** use "Report a mistake" on the map, or open an issue with the district, the figure, and the official page that shows the right value.
- **Review a translation (native speakers wanted):** the interface strings are in `i18n/<code>.json` (Hindi `hi`, Bengali `bn`, Marathi `mr`, Tamil `ta`, Telugu `te`). They were machine-assisted and need review. Edit `i18n/<code>.json` in this repository and open a pull request. Keep `{placeholders}` and HTML tags as they are.
- **Add a language:** copy `i18n/en.json` to `i18n/<code>.json`, translate the values, and add the language to `LANGS` in `i18n.js`.
- **Add a scheme:** open an issue with the official page (or edit `data/schemes.json`). Only schemes with an official page; no caste- or religion-based eligibility questions.
- **Add a State grievance or RTI portal:** open an issue (or edit `data/act.json`) with the official URL you checked.

## Running locally
```
python3 -m http.server 8000     # in the repository root; open http://localhost:8000
```
Checks (the same ones GitHub Actions runs on every push and pull request):
```
pip install -r tests/requirements.txt && python -m playwright install chromium
npm install --prefix /tmp/axe axe-core@4.14.1
python tests/static_check.py
python -m http.server 8000 &   # then:
python tests/smoke_check.py http://127.0.0.1:8000
AXE_PATH=/tmp/axe/node_modules/axe-core/axe.min.js python tests/a11y_check.py http://127.0.0.1:8000
```
Questions to the owner (Manish; legal name Manish Kumar): [manish@assistarmy.in](mailto:manish@assistarmy.in).

Please also follow our [Code of Conduct](CODE_OF_CONDUCT.md). How decisions are made: [GOVERNANCE.md](GOVERNANCE.md) (draft). What's planned: [ROADMAP.md](ROADMAP.md).

This repository holds the published site. The data pipeline (Python scripts that read the cached government files, and the Playwright tests) is kept by the maintainer and not yet published here; publishing it is on the to-do list. Sources and cached-file checksums are listed in `SOURCES.md`.

## Code of conduct
Be kind and specific. Disagree about data with sources, not opinions. Political, caste or religious arguments will be closed.

By contributing you agree that code is released under MIT and your data changes follow the source's terms (see `DATA-LICENSE.md`).
