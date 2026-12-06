# Changelog

## v2 (6 Dec 2026)
- **Tiles placed by villages:** each sub-district's people and farmland are now spread over tiles by where its Census 2011 villages are (Survey of India village boundaries, 6.5 lakh villages), instead of evenly by area. 98.6% of the population is placed this way; the rest falls back to area. Nothing village-level is published in the app.
- **Ladakh's new districts:** Sham, Changthang and Drass are built from the revenue villages listed in Ladakh's notification S.O. 180 (27 Apr 2026). Their Census 2011 population matches the official village-level Census file exactly. No official area boundary exists for them yet, so they get the tiles where their villages are.
- **Work lens (new):** PLFS 2025 district estimates from MoSPI: worker population ratio, unemployment rate, labour force participation and youth NEET (age 15-29). MoSPI's caution marks are kept: # fewer than 250 households surveyed, * high sampling error (RSE 40% or more).
- **Gold uses district GDP where a State publishes it:** per-capita GDDP 2024-25 (current prices, base 2011-12) for Maharashtra, Rajasthan, Karnataka and Kerala, from each State's Directorate of Economics & Statistics. Everywhere else Gold is still State GSDP per capita (MoSPI) and is labelled as such.
- **Source and year shown next to every figure** in the district panel.
- **Not added yet:** NFHS-6 household amenities (the official download needs personal details; awaiting approval), district crop data (UPAg needs a login), and district GDP for Tamil Nadu, Uttar Pradesh and Gujarat (sites unreachable from the build machine). Food still uses Census 2011 net sown area.

## v1 (30 Nov 2026)
- First release: 1,954 equal-area tiles, 36 States/UTs, 790 LGD districts, Census 2011, MoSPI State GSDP, ASI monuments and World Heritage sites.
