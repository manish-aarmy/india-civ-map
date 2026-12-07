# Changelog

## v2.3 (7 Dec 2026)
- **Food lens now uses 2024-25 rice + wheat production** (lakh tonnes, seasons summed) from DES / UPAg (MoA&FW), for every district that could be matched to a 2024-25 file. District totals are spread to equal-area tiles by where that district's farmland is (the same village-weighted sown-area weights as before). The panel shows rice, wheat and their sum, each attributed to "DES / UPAg, MoA&FW, agricultural year 2024-25".
- **Fallback, labelled "older data (Census 2011)":** States with no 2024-25 rice or wheat file (Telangana; Delhi, Chandigarh, Ladakh, Lakshadweep, DNH&DD; Manipur and Meghalaya, whose rice exports stop at 2023-24), and a few unmatched districts in otherwise covered States, keep 2011 net sown area for the Food lens. Their 1–5 bands are fifths of sown area among those tiles only, and are not comparable to the production scale. The legend and the district panel say so.
- States with a rice file but no 2024-25 wheat file (including Kerala, Tamil Nadu, Andhra Pradesh and the North-Eastern States that have rice) are treated as having **negligible wheat**, and this is stated in SOURCES and on the panel. Uttarakhand has wheat but no rice file; rice is not included there.
- **Not used in the Food lens:** maize, sugarcane and cotton (coverage is only a few States). They appear in the district panel only where a file exists, clearly labelled as not used in the lens.
- **Tamil Nadu district GDP:** could not retrieve (State Income page timed out). Gold stays at State level there.

## v2.2 (7 Dec 2026)
- **Uttar Pradesh district GDP (Gold):** UP DES Gross District Domestic Product 2021-22 (current prices, tentative, base 2011-12), all 75 LGD districts. The official figure is GDDP in ₹ crore (shown in the panel). UP DES did not publish a per-capita column, so the per-person figure used on the Gold lens is computed from that official GDDP and Census 2011 population, and is labelled as computed. These 2021-22 figures are **not comparable** to the 2024-25 per-capita GDDP of Maharashtra, Rajasthan, Karnataka and Kerala, nor to MoSPI State GSDP per capita (2023-24).
- **Gujarat:** no district product is published (only State SDP), so Gold stays at State level. **Tamil Nadu:** the DES site timed out; no file in this build.
- **Crop parser (not on the map yet):** UPAg / DES MoA&FW district APY exports in the cache are parsed (2024-25 production summed across seasons, matched to LGD). The Food lens is unchanged (still Census 2011 net sown area) until coverage is broader. Planned later: Food from 2024-25 production of rice + wheat + maize, plus sugarcane/cotton where present.

## v2.1 (7 Dec 2026)
- **Amenities lens (new):** NFHS-6 (2023-24) district fact sheets, MoHFW / IIPS, *provisional*: share of people living in households with electricity, and with an improved drinking-water source. The lens colours tiles by the average of the two (fixed bands). The district panel shows both figures with source and year.
- Districts created after the survey show their **parent district's value**, labelled as such (50 districts, chosen only where at least 85% of the district's people come from one older district). Districts built from several older ones show "not covered". Manipur (not released by NFHS-6) and Delhi (districts re-drawn after the survey) show "not covered by NFHS-6".
- **Not available:** improved sanitation and clean cooking fuel are not in the NFHS-6 district compendium, so they are not shown. Only total (not urban/rural) figures are used, and no other NFHS field is read.

## v2 (6 Dec 2026)
- **Tiles placed by villages:** each sub-district's people and farmland are now spread over tiles by where its Census 2011 villages are (Survey of India village boundaries, 6.5 lakh villages), instead of evenly by area. 98.6% of the population is placed this way; the rest falls back to area. Nothing village-level is published in the app.
- **Ladakh's new districts:** Sham, Changthang and Drass are built from the revenue villages listed in Ladakh's notification S.O. 180 (27 Apr 2026). Their Census 2011 population matches the official village-level Census file exactly. No official area boundary exists for them yet, so they get the tiles where their villages are.
- **Work lens (new):** PLFS 2025 district estimates from MoSPI: worker population ratio, unemployment rate, labour force participation and youth NEET (age 15-29). MoSPI's caution marks are kept: # fewer than 250 households surveyed, * high sampling error (RSE 40% or more).
- **Gold uses district GDP where a State publishes it:** per-capita GDDP 2024-25 (current prices, base 2011-12) for Maharashtra, Rajasthan, Karnataka and Kerala, from each State's Directorate of Economics & Statistics. Everywhere else Gold is still State GSDP per capita (MoSPI) and is labelled as such.
- **Source and year shown next to every figure** in the district panel.
- **Not added yet:** NFHS-6 household amenities (the official download needs personal details; awaiting approval), district crop data (UPAg needs a login), and district GDP for Tamil Nadu, Uttar Pradesh and Gujarat (sites unreachable from the build machine). Food still uses Census 2011 net sown area.

## v1 (30 Nov 2026)
- First release: 1,954 equal-area tiles, 36 States/UTs, 790 LGD districts, Census 2011, MoSPI State GSDP, ASI monuments and World Heritage sites.
