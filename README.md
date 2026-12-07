# India Civ Map v2.3

A Civilization-style map of India built from official Government of India data.

**AI-built and AI-developed.** Data has been checked against government sources, but mistakes are possible.

Live map (once GitHub Pages is on): open `index.html` in this repository, or the Pages URL for this repo.

## What’s on the map

Eleven views (Civ, Food, Production, Science, Culture, Gold, Work, Unemployment, Amenities, Population, States), 36 States and Union Territories, 790 LGD districts, and 41 UNESCO World Heritage sites (from ASI’s list) shown as Wonders. Click a tile for the district, yields and the source of each number.

## Sources (summary)

Full citations are in [SOURCES.md](SOURCES.md). What changed: [CHANGELOG.md](CHANGELOG.md). In short:

- **Boundaries:** Survey of India, published by the Geological Survey of India on the National Water Data Portal (NWIC)
- **District list:** Local Government Directory (LGD), Ministry of Panchayati Raj
- **Population, literacy and workers:** Census of India 2011 (ORGI)
- **Food:** 2024-25 rice + wheat production (DES / UPAg, MoA&FW); Census 2011 net sown area as a labelled fallback where that file is missing
- **Gold (GDP per person):** district per-capita GDDP 2024-25 from the State DES of Maharashtra, Rajasthan, Karnataka and Kerala; Uttar Pradesh official GDDP 2021-22 (per-person figure computed from Census 2011 population, labelled as such; not comparable to 2024-25); elsewhere State GSDP per capita from MoSPI National Accounts
- **Work:** PLFS 2025 district estimates (MoSPI), with MoSPI's caution marks
- **Where people live inside each sub-district:** Survey of India village boundaries with Census 2011 village figures (used in the build only)
- **Culture and Wonders:** Archaeological Survey of India (centrally protected monuments, World Heritage list)

No OpenStreetMap, GADM, Natural Earth or UN boundary data is used.

## Run locally

```bash
python3 -m http.server 8765
# open http://127.0.0.1:8765/
```

Static files only: `index.html`, `app.js`, `style.css`, and `data/`. No build step and no external scripts.
