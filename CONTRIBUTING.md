# Contributing

Thank you for helping. This is a small, unofficial, AI-built project that shows Government of India data about every district. It is not an official Government of India product.

## Ground rules
1. **Government sources only.** Every number needs a named official source, its year and a link. Add new sources to `pipeline/sources.py` (which writes `SOURCES.md`).
2. **No sensitive data.** No caste, religion or crime data, no candidate affidavits, and no personal phone numbers, addresses, dates of birth or family details. Office-level contacts only.
3. **No trackers, cookies or ads.**
4. **Keep the notices.** "AI-built and developed, may have mistakes" and "Not an official Government of India product" must stay visible on every page.

## Easy ways to help
- **Report a wrong number or a broken link:** open an issue with the district, the figure, and the official page that shows the right value.
- **Review a translation (native speakers wanted):** the interface strings are in `app/i18n/<code>.json` (Hindi `hi`, Bengali `bn`, Marathi `mr`, Tamil `ta`, Telugu `te`). They were machine-assisted and need review. Edit `pipeline/v4/i18n_src/<code>.json`, run `python3 pipeline/v4/build_i18n.py`, and open a pull request. Keep `{placeholders}` and HTML tags as they are.
- **Add a language:** copy `app/i18n/en.json` to `pipeline/v4/i18n_src/<code>.json`, translate the values, add the language to `LANGS` in `app/i18n.js` and to the list in `build_i18n.py`.
- **Add a scheme:** edit `pipeline/v4/build_schemes.py`. Only schemes with an official page; no caste- or religion-based eligibility questions.
- **Add a State grievance or RTI portal:** edit `pipeline/v4/build_act.py` with the official URL you checked.

## Running locally
```
cd app && python3 -m http.server 8000     # open http://localhost:8000
```
Build steps (Python 3, Node for one helper):
```
python3 pipeline/v4/build_i18n.py   # translations
python3 pipeline/v4/build_api.py    # /api/v1/*.json
python3 pipeline/v4/build_pages.py  # /api/, /impact/, /privacy/
cd pipeline && python3 sources.py   # SOURCES.md
```
Tests: `pipeline/.venv/bin/python pipeline/v4/v4_check.py` (Playwright, Chromium).

## Code of conduct
Be kind and specific. Disagree about data with sources, not opinions. Political, caste or religious arguments will be closed.

By contributing you agree that code is released under MIT and your data changes follow the source's terms (see `DATA-LICENSE.md`).
