# India Civ Map v1

A Civilization-style map of India built from official Government of India data.

**AI-built and AI-developed.** Data has been checked against government sources, but mistakes are possible.

Live map (once GitHub Pages is on): open `index.html` in this repository, or the Pages URL for this repo.

## What’s on the map

Eight views (Civ, Food, Production, Science, Culture, Gold, Population, States), 36 States and Union Territories, 790 LGD districts, and 41 UNESCO World Heritage sites (from ASI’s list) shown as Wonders. Click a tile for the district, yields and the source of each number.

## Sources (summary)

Full citations are in [SOURCES.md](SOURCES.md). In short:

- **Boundaries:** Survey of India, published by the Geological Survey of India on the National Water Data Portal (NWIC)
- **District list:** Local Government Directory (LGD), Ministry of Panchayati Raj
- **Population, literacy and workers:** Census of India 2011 (ORGI)
- **Gold (state GDP per person):** MoSPI National Accounts / eSankhyiki (no official national district-GDP file exists yet)
- **Culture and Wonders:** Archaeological Survey of India (centrally protected monuments, World Heritage list)

No OpenStreetMap, GADM, Natural Earth or UN boundary data is used.

## Run locally

```bash
python3 -m http.server 8765
# open http://127.0.0.1:8765/
```

Static files only: `index.html`, `app.js`, `style.css`, and `data/`. No build step and no external scripts.
