# My District: India map from government data (v4.3)

[![Site checks](https://github.com/manish-aarmy/india-civ-map/actions/workflows/ci.yml/badge.svg)](https://github.com/manish-aarmy/india-civ-map/actions/workflows/ci.yml)


Find your district and see water, electricity, jobs, farming and income in plain words, with the year and Government of India source of every number. Live at https://map.voiceless.in/

**AI-built and AI-developed: mistakes are possible.** Data has been checked against government sources. **Not an official Government of India product.**

## What's on the map

- **District map (default):** real district outlines from Survey of India boundaries for all 790 LGD districts in 36 States/UTs. Pick a district (tap, click or search) to see a plain summary and cards with value, year, source and rank in the State and in India. Older or State-level figures are hatched on the map and flagged on the cards.
- **Civ view:** the original Civilization-style map of equal-area tiles (1,770 km² each).
- **Streets (optional):** a background street map (OpenFreeMap / © OpenStreetMap contributors) under the districts, picture only. Its own boundary lines and country/State labels are off, place labels in J&K and Ladakh are hidden, and the Survey of India outline is drawn on top.
- Share a district with `https://map.voiceless.in/#district=<LGD code>` or the short `/d/<LGD code>/` link from "Copy link".

## New in v4.1

- **Accessibility:** skip links, a list of all districts (☰) as an alternative to the map, focus moves to the opened district, reduced motion, axe-checked (WCAG 2.1 A/AA).
- **Offline mode (installable):** the map, the RTI writer, the scheme finder and districts you opened work without a connection; a notice says when you are offline. Data is fetched fresh first when online.
- **Report a mistake** on every card and scheme: opens a prefilled public GitHub issue (needs a GitHub account). See the [roadmap](ROADMAP.md), [code of conduct](CODE_OF_CONDUCT.md) and [draft governance](GOVERNANCE.md).
- **Automated checks** on every push and pull request (`tests/`, GitHub Actions).

## New in v4.0

- **Get help:** CPGRAMS and verified State grievance portals, State RTI portals, and an **RTI application writer** (English or Hindi; print or copy; runs only in your browser).
- **Scheme finder:** 38 central and State schemes with official links. No caste or religion questions. Check official eligibility; may be outdated.
- **Languages:** English, Hindi, Bengali, Marathi, Tamil, Telugu (static files in `i18n/`; native-speaker review welcome) and **read aloud** with the browser's own voices.
- **Compare** up to 3 districts (NFHS-6 with NFHS-5, NITI Aspirational Districts, bank branches, rain this season). Not a ranking.
- **Open data API:** [`/api/`](https://map.voiceless.in/api/) with `/api/v1/districts.json` and `/api/v1/district/<code>.json`.
- [Impact](https://map.voiceless.in/impact/) and [Privacy](https://map.voiceless.in/privacy/) pages. No analytics, cookies or trackers.

## Sources (summary)

Full citations in [SOURCES.md](SOURCES.md); what changed in [CHANGELOG.md](CHANGELOG.md).

- **Boundaries:** Survey of India (via GSI / NWIC, National Water Data Portal). **District list:** LGD, Ministry of Panchayati Raj
- **Population, literacy, workers, farmland:** Census of India 2011 (ORGI)
- **Tap water at home:** Jal Jeevan Mission, Ministry of Jal Shakti (as reported, rural households)
- **Electricity and drinking water:** NFHS-6 2023-24 (MoHFW / IIPS, provisional)
- **Work and unemployment:** PLFS 2025 (MoSPI)
- **Rice + wheat:** DES / UPAg, MoA&FW, 2024-25
- **GDP per person:** State DES district GDP where published; otherwise MoSPI State GSDP per capita
- **Air-quality stations:** CPCB station list (readings link to CPCB's live page)
- **Monuments and World Heritage:** Archaeological Survey of India
- **Health, schooling and women's access (Compare):** NFHS-6 2023-24 and NFHS-5 2019-21 (MoHFW / IIPS). **Aspirational Districts:** NITI Aayog
- **Bank branches:** RBI DBIE. **Rain:** IMD. **MPs:** sansad.in. **Schemes:** official scheme sites and myScheme (MeitY). **Grievance and RTI:** DARPG (CPGRAMS), DoPT (RTI Online), State portals

## Run locally

```bash
python3 -m http.server 8765   # then open http://127.0.0.1:8765/
```

Static files only. Map drawing uses MapLibre GL JS (BSD-3-Clause, `vendor/`).

## Licence and contributing

Code: [MIT](LICENSE). Data: each government source's own terms, plus the note on the code and vendored libraries; see [DATA-LICENSE.md](DATA-LICENSE.md). How to help (corrections, translations): [CONTRIBUTING.md](CONTRIBUTING.md). Privacy: [PRIVACY.md](PRIVACY.md).

## Owner and contact

Owned personally by **Manish** (legal name: **Manish Kumar**; unofficial project; not an official Government of India product). Contact: [manish@assistarmy.in](mailto:manish@assistarmy.in). For corrections, translation fixes and ideas, use ["Report a mistake"](https://github.com/manish-aarmy/india-civ-map/issues/new/choose) on the map or a GitHub issue. Proposed budget and plans: [ROADMAP.md](ROADMAP.md) and [funding.json](funding.json).
