# My District: India map from government data (v3)

Find your district and see water, electricity, jobs, farming and income in plain words, with the year and Government of India source of every number. Live at https://map.voiceless.in/

**AI-built and AI-developed: mistakes are possible.** Data has been checked against government sources. **Not an official Government of India product.**

## What's on the map

- **District map (default):** real district outlines from Survey of India boundaries for all 790 LGD districts in 36 States/UTs. Pick a district (tap, click or search) to see a plain summary and cards with value, year, source and rank in the State and in India. Older or State-level figures are hatched on the map and flagged on the cards.
- **Civ view:** the original Civilization-style map of equal-area tiles (1,770 km² each).
- **Streets (optional):** a background street map (OpenFreeMap / © OpenStreetMap contributors) under the districts, picture only. Its own boundary lines and country/State labels are off, place labels in J&K and Ladakh are hidden, and the Survey of India outline is drawn on top.
- Share a district with `https://map.voiceless.in/#district=<LGD code>` or the short `/d/<LGD code>/` link from "Copy link".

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

## Run locally

```bash
python3 -m http.server 8765   # then open http://127.0.0.1:8765/
```

Static files only. Map drawing uses MapLibre GL JS (BSD-3-Clause, `vendor/`).
