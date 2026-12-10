# SOURCES: India Civ Map v4.0

AI-built and AI-developed. Data has been checked against government sources, but mistakes are possible.

Only Government of India sources are used for data and boundaries. Cached copies of every downloaded file are in `pipeline/cache/` (see `pipeline/cache/MANIFEST.json` for download date, size and sha256).

## Official India outline, State/UT boundaries, district and sub-district polygons (map base, tiles)
- **Dataset:** State Boundary; District Boundary; Sub District Boundary (src_agency: Survey of India)
- **Publisher:** Survey of India (SoI) data, published by Geological Survey of India on the National Water Data Portal (NWIC, Ministry of Jal Shakti)
- **URL:** https://nwdp.nwic.gov.in/dataset/state-boundary ; https://nwdp.nwic.gov.in/dataset/district-boundary ; https://nwdp.nwic.gov.in/dataset/sub-district-boundary
- **Year:** District/sub-district layers updated May 2025; State layer updated Oct 2026
- **Licence / attribution:** Listed on the portal as 'Other (Open)'. Attribution: Survey of India / GSI / NWIC.
- **Cached files:**
  - `pipeline/cache/nwdp/state_nwic_shp.zip` from https://nwdp.nwic.gov.in/dataset/state-boundary ; https://nwdp.nwic.gov.in/dataset/district-boundary ; https://nwdp.nwic.gov.in/dataset/sub-district-boundary (downloaded 2026-12-04 15:44 IST, sha256 `908a41f84a1561b0…`)
  - `pipeline/cache/nwdp/district_nwic_shp.zip` from https://nwdp.nwic.gov.in/dataset/state-boundary ; https://nwdp.nwic.gov.in/dataset/district-boundary ; https://nwdp.nwic.gov.in/dataset/sub-district-boundary (downloaded 2026-12-04 15:44 IST, sha256 `0c8253fed246a282…`)
  - `pipeline/cache/nwdp/subdistrict_nwic_shp.zip` from https://nwdp.nwic.gov.in/dataset/state-boundary ; https://nwdp.nwic.gov.in/dataset/district-boundary ; https://nwdp.nwic.gov.in/dataset/sub-district-boundary (downloaded 2026-12-04 15:46 IST, sha256 `c06b3446a119c941…`)
  - `pipeline/cache/nwdp/state-boundary.package.json` from https://nwdp.nwic.gov.in/dataset/state-boundary ; https://nwdp.nwic.gov.in/dataset/district-boundary ; https://nwdp.nwic.gov.in/dataset/sub-district-boundary (downloaded 2026-12-04 15:44 IST, sha256 `1c9fd4c63016df01…`)
  - `pipeline/cache/nwdp/district-boundary.package.json` from https://nwdp.nwic.gov.in/dataset/state-boundary ; https://nwdp.nwic.gov.in/dataset/district-boundary ; https://nwdp.nwic.gov.in/dataset/sub-district-boundary (downloaded 2026-12-04 15:44 IST, sha256 `83980aa1745bd5aa…`)
  - `pipeline/cache/nwdp/sub-district-boundary.package.json` from https://nwdp.nwic.gov.in/dataset/state-boundary ; https://nwdp.nwic.gov.in/dataset/district-boundary ; https://nwdp.nwic.gov.in/dataset/sub-district-boundary (downloaded 2026-12-04 15:44 IST, sha256 `c7c444707c241a3f…`)

## Live district and sub-district list (790 districts, 36 States/UTs), used as the coverage checklist and for names and codes
- **Dataset:** Download Directory: All Districts of India; All Sub-Districts of India
- **Publisher:** Local Government Directory (LGD), Ministry of Panchayati Raj, Government of India (NIC)
- **URL:** https://lgdirectory.gov.in/
- **Year:** Downloaded 30 Nov 2026
- **Licence / attribution:** Public Government of India directory; no separate licence stated on the download. Attribution: LGD, MoPR.
- **Cached files:**
  - `pipeline/cache/lgd/All_Districtof_India_2026-11-30.xlsx` from https://lgdirectory.gov.in/ (downloaded 2026-12-04 15:44 IST, sha256 `f3a2e03069f53818…`)
  - `pipeline/cache/lgd/All_Sub_Districtof_India_2026-11-30.xlsx` from https://lgdirectory.gov.in/ (downloaded 2026-12-04 15:44 IST, sha256 `b5edf134f0a9c80e…`)

## Population, households, literates (Science), workers by type (Production)
- **Dataset:** PC11_PCA-SD: Primary Census Abstract, India & States/UTs, State and district level, 2011 (DDW_PCA0000_2011_Indiastatedist.xlsx)
- **Publisher:** Office of the Registrar General & Census Commissioner, India (ORGI), Ministry of Home Affairs
- **URL:** https://censusindia.mha.gov.in/nada/index.php/catalog/6191
- **Year:** 2011
- **Licence / attribution:** Government of India data; attribute 'Census of India 2011, ORGI'.
- **Cached files:**
  - `pipeline/cache/census/DDW_PCA0000_2011_Indiastatedist.xlsx` from https://censusindia.mha.gov.in/nada/index.php/catalog/6191 (downloaded 2026-12-04 15:44 IST, sha256 `7a8f70d46c43b5dd…`)

## Net sown area and irrigated area (Food, as a labelled fallback where 2024-25 rice/wheat is missing); Census 2011 sub-district population and farmland used as weights to spread district totals
- **Dataset:** Census 2011 sub-district attributes (total population, households, land use) carried in the Sub District Boundary layer
- **Publisher:** Census of India 2011 (ORGI) figures as published with the SoI/GSI sub-district layer on NWDP
- **URL:** https://nwdp.nwic.gov.in/dataset/sub-district-boundary
- **Year:** 2011 figures
- **Licence / attribution:** As for the SoI/NWDP layer ('Other (Open)'); attribute Census of India 2011.
- **Cached files:**
  - `pipeline/cache/nwdp/subdistrict_nwic_shp.zip` from https://nwdp.nwic.gov.in/dataset/sub-district-boundary (downloaded 2026-12-04 15:46 IST, sha256 `c06b3446a119c941…`)

## Gold where no State district-GDP file is used: per-capita GSDP and GSDP by State/UT (MoSPI publishes no national district GDP file)
- **Dataset:** National Accounts Statistics, State Domestic Product (indicators: GSDP, Per Capita GSDP, Per Capita NSDP), base year 2011-12, current prices
- **Publisher:** Ministry of Statistics and Programme Implementation (MoSPI), via the official eSankhyiki MCP server; estimates prepared by State DES with NSO
- **URL:** https://esankhyiki.mospi.gov.in/macroindicators?product=nas (data via https://mcp.mospi.gov.in/)
- **Year:** 2023-24 where available, else latest
- **Licence / attribution:** Released under MoSPI GSDD in accordance with NDSAP 2012 (GODL-India). Attribute MoSPI.
- **Cached files:**
  - `pipeline/cache/mospi/nas_state_gsdp_2026-11-30.json` from https://esankhyiki.mospi.gov.in/macroindicators?product=nas (data via https://mcp.mospi.gov.in/) (downloaded 2026-12-04 15:44 IST, sha256 `52f951c257d1aac6…`)

## Culture: ASI centrally protected monuments/sites, counted by district
- **Dataset:** List of Centrally Protected Monuments/Sites, State-wise (abstract dated January 2024)
- **Publisher:** Archaeological Survey of India (ASI), Ministry of Culture
- **URL:** https://asi.nic.in/admin/whatsnew/download/585
- **Year:** 2024
- **Licence / attribution:** Government of India website content; reproduce with acknowledgement to ASI.
- **Cached files:**
  - `pipeline/cache/asi/asi_cpm_list_585.pdf` from https://asi.nic.in/admin/whatsnew/download/585 (downloaded 2026-12-04 15:44 IST, sha256 `93c6d6bd34e8cbb2…`)

## Wonders: World Heritage properties in India
- **Dataset:** World Heritage (Cultural, Natural, Mixed World Heritage in India)
- **Publisher:** Archaeological Survey of India (ASI), Ministry of Culture
- **URL:** https://asi.nic.in/pages/World-Heritage/HQ
- **Year:** Fetched 30 Nov 2026
- **Licence / attribution:** Government of India website content; reproduce with acknowledgement to ASI.
- **Cached files:**
  - `pipeline/cache/asi/asi_world_heritage_HQ_2026-11-30.html` from https://asi.nic.in/pages/World-Heritage/HQ (downloaded 2026-12-04 15:44 IST, sha256 `0164774b71bd48dc…`)

## Tile values: where people and farmland are inside each sub-district (village weights, pipeline only); Ladakh's new districts built from their villages
- **Dataset:** Village Boundary (vb_soi_XX_shp, all 36 States/UTs), with the Census 2011 village population, households and land use it carries (src_agency: Survey of India)
- **Publisher:** Survey of India (SoI) data, published by Geological Survey of India on the National Water Data Portal (NWIC, Ministry of Jal Shakti); village figures Census of India 2011 (ORGI)
- **URL:** https://nwdp.nwic.gov.in/dataset/9bad17f2-9d88-428d-98ad-831ef01ae2e4
- **Year:** Layer updated 2 May 2025; village figures 2011. Fetched 6 Dec 2026
- **Licence / attribution:** Listed on the portal as 'Other (Open)'. Attribution: Survey of India / GSI / NWIC; Census of India 2011.
- **Cached files:**
  - 37 files under `pipeline/cache/nwdp/village/` (downloaded 2026-12-06 12:08 IST; per-file URL and sha256 in MANIFEST.json)

## Check only: Census 2011 village-level PCA used to verify the Ladakh village populations
- **Dataset:** PCA TV: Primary Census Abstract at town, village and ward level, Jammu & Kashmir, District Leh (Ladakh) and District Kargil, 2011
- **Publisher:** Office of the Registrar General & Census Commissioner, India (ORGI), Ministry of Home Affairs
- **URL:** https://censusindia.gov.in/nada/index.php/catalog/6194 ; https://censusindia.gov.in/nada/index.php/catalog/6195
- **Year:** 2011. Fetched 6 Dec 2026
- **Licence / attribution:** Government of India data; attribute 'Census of India 2011, ORGI'.
- **Cached files:**
  - `pipeline/cache/census/DDW_PCA0103_2011_Leh_PCA_TV.xlsx` from https://censusindia.gov.in/nada/index.php/catalog/6194/download/9271 (downloaded 2026-12-06 12:26 IST, sha256 `a278f9ea22cfdc1c…`)
  - `pipeline/cache/census/DDW_PCA0104_2011_Kargil_PCA_TV.xlsx` from https://censusindia.gov.in/nada/index.php/catalog/6195/download/9272 (downloaded 2026-12-06 12:26 IST, sha256 `ef56998fd63ca6e7…`)

## Which villages make up Sham, Changthang and Drass (Ladakh)
- **Dataset:** Ladakh Gazette Extraordinary, Revenue Department Notification S.O. 180 (creation of new districts and their revenue villages)
- **Publisher:** Administration of Union Territory of Ladakh, Revenue Department
- **URL:** https://cdnbbsr.s3waas.gov.in/s395192c98732387165bf8e396c0f2dad2/uploads/2026/04/202604271425803221.pdf
- **Year:** 27 Apr 2026. Fetched 6 Dec 2026
- **Licence / attribution:** Official Gazette notification (public document). Attribution: UT Ladakh Administration.
- **Cached files:**
  - `pipeline/cache/ladakh/ladakh_gazette_SO180_2026-04-27.pdf` from https://cdnbbsr.s3waas.gov.in/s395192c98732387165bf8e396c0f2dad2/uploads/2026/04/202604271425803221.pdf (downloaded 2026-12-06 12:18 IST, sha256 `e39c97ffdd759bb4…`)

## Work: worker population ratio, unemployment rate, labour force participation and youth NEET by district (Work lens, district panel)
- **Dataset:** Periodic Labour Force Survey (PLFS) 2025: Labour Market Snapshot of Selected Districts, Appendix A annexure (all districts / basic strata), Rural+Urban, persons, age 15+, usual status (ps+ss); NEET age 15-29
- **Publisher:** National Statistics Office (NSO), Ministry of Statistics and Programme Implementation (MoSPI)
- **URL:** https://www.mospi.gov.in/uploads/documents/documents/1789722874113-All_Districts_Annexure.xlsx ; https://www.mospi.gov.in/uploads/publications_reports/publications_reports1789723407069_3196eda8-6346-42ca-a271-bc24d443dcb6_Labour_Market_Snapshot_of_Selected_Districts-PLFS_2025.pdf
- **Year:** Calendar year 2025 (released Sep 2026; sample frame Nov 2024). Fetched 6 Dec 2026
- **Licence / attribution:** MoSPI publication; Government Open Data License - India (GODL) / NDSAP. Attribute NSO, MoSPI. Caution flags kept: '#' fewer than 250 households surveyed, '*' RSE 40% or more.
- **Cached files:**
  - `pipeline/cache/plfs/PLFS2025_All_Districts_Annexure.xlsx` from https://www.mospi.gov.in/uploads/documents/documents/1789722874113-All_Districts_Annexure.xlsx (downloaded 2026-12-06 12:19 IST, sha256 `2fd981c13f5bfaf9…`)
  - `pipeline/cache/plfs/PLFS2025_Labour_Market_Snapshot_of_Selected_Districts.pdf` from https://www.mospi.gov.in/uploads/publications_reports/publications_reports1789723407069_3196eda8-6346-42ca-a271-bc24d443dcb6_Labour_Market_Snapshot_of_Selected_Districts-PLFS_2025.pdf (downloaded 2026-12-06 12:19 IST, sha256 `2d7e0e303d7f25df…`)

## Gold (district level where published): per-capita Gross District Domestic Product, 2024-25, current prices, base 2011-12 (Maharashtra, Rajasthan, Karnataka, Kerala)
- **Dataset:** District Domestic Product publications of the State Directorates of Economics & Statistics: Maharashtra DDP 2011-12 to 2024-25 (first revised for 2024-25); Rajasthan DDP 2011-12 to 2024-25 (Table 27.1, provisional); Karnataka DDP 2024-25; Kerala GDDP 2011-12 to 2024-25 (quick estimate)
- **Publisher:** Directorate of Economics & Statistics: Govt of Maharashtra; Govt of Rajasthan; Govt of Karnataka; Govt of Kerala
- **URL:** https://mahaces.maharashtra.gov.in/files/report/DDP_Pub_Final.pdf ; https://desddp.rajasthan.gov.in/PDF/Publication_8142026%2013139%20PM.pdf ; https://des.karnataka.gov.in/uploads/DDP%202024%2025%20ENG_1781942638.pdf ; https://www.ecostat.kerala.gov.in/storage/publications/1843.pdf
- **Year:** 2024-25 (each State's own estimate stage; see panel). Fetched 6 Dec 2026
- **Licence / attribution:** State Government publications (public). Attribute the State DES. Figures are State estimates and are not strictly comparable across States.
- **Cached files:**
  - `pipeline/cache/ddp/maharashtra_ddp_2011-12_to_2024-25.pdf` from https://mahaces.maharashtra.gov.in/files/report/DDP_Pub_Final.pdf (downloaded 2026-12-06 12:19 IST, sha256 `14fd3b31e03fa7bf…`)
  - `pipeline/cache/ddp/maharashtra_des_district_reports_list.json` from https://mahaces.maharashtra.gov.in/surveyReportsData.do?repCatId=DISTRICT (downloaded 2026-12-06 12:19 IST, sha256 `41d9f370898ea8ba…`)
  - `pipeline/cache/ddp/rajasthan_ddp_2011-12_to_2024-25.pdf` from https://desddp.rajasthan.gov.in/PDF/Publication_8142026%2013139%20PM.pdf (downloaded 2026-12-06 12:19 IST, sha256 `dd22b2e5d9f946a7…`)
  - `pipeline/cache/ddp/karnataka_ddp_2024-25.pdf` from https://des.karnataka.gov.in/uploads/DDP%202024%2025%20ENG_1781942638.pdf (downloaded 2026-12-06 12:19 IST, sha256 `c063ac8dacb0e036…`)
  - `pipeline/cache/ddp/kerala_gddp_2011-12_to_2024-25Q.pdf` from https://www.ecostat.kerala.gov.in/storage/publications/1843.pdf (downloaded 2026-12-06 12:19 IST, sha256 `917f956ff18318c7…`)

## Gold (Uttar Pradesh districts): Gross District Domestic Product 2021-22, current prices, tentative, base 2011-12. Per-person figures used on the Gold lens are computed from this official GDDP and Census 2011 population (UP DES did not publish a per-capita column). Not comparable to the 2024-25 State DES figures.
- **Dataset:** Gross District Domestic Product by Economic Activity 2021-22 (Tentative), at current prices, base year 2011-12, Rs crore. Row E: GDDP at market prices. Latest year published on the UP DES annual DDP page.
- **Publisher:** Directorate of Economics & Statistics, Government of Uttar Pradesh
- **URL:** https://updes.up.nic.in/updes/ddp_annual.html
- **Year:** 2021-22 (Tentative). Fetched 7 Dec 2026
- **Licence / attribution:** State Government publication (public). Attribute Directorate of Economics & Statistics, Government of Uttar Pradesh. No separate licence stated on the page.
- **Cached files:**
  - `pipeline/cache/gddp/up/GDDP_Current_2021_22.xlsx` from https://updes.up.nic.in/updes/data/annual_stats/ddp/2021_22/GDDP_Current_2021_22.xlsx (downloaded 2026-12-07 19:51 IST, sha256 `45508c8148fae69a…`)

## Food: 2024-25 rice + wheat production by district (lakh tonnes, seasons summed). Maize, sugarcane and cotton are shown in the district panel only, where a file exists, and are not used in the Food lens.
- **Dataset:** District-wise Area, Production & Yield (APY) exports from the UPAg DES dashboard. Food uses the 2024-25 production column only, summed across seasons. Rice coverage: 29 State/UT files were fetched; Manipur and Meghalaya have no 2024-25 column (latest 2023-24) and are not used. No rice file for Telangana, Uttarakhand, Delhi, Chandigarh, Ladakh, Lakshadweep or DNH&DD (Chandigarh and Ladakh have no rice data on the dashboard). Wheat: 18 State files; Odisha's wheat export has no 2024-25 column (series ends 2022-23) and is not used. States with a rice file but no wheat file (Andhra Pradesh, Goa, Kerala, Tamil Nadu, Puducherry, Sikkim, Tripura, Mizoram, Nagaland, Andaman & Nicobar, and Odisha for 2024-25) are treated as having negligible wheat. Uttarakhand has wheat but no rice file; rice is not included there. Yanam appears in the Puducherry rice file but is not a current LGD district, so it is not assigned.
- **Publisher:** Directorate of Economics & Statistics, Ministry of Agriculture & Farmers Welfare (via UPAg)
- **URL:** https://upag.gov.in/dash-reports/desdistrictwisereport
- **Year:** Agricultural year 2024-25. Added 7 Dec 2026.
- **Licence / attribution:** Government of India / MoA&FW publication; attribute DES / UPAg, MoA&FW, agricultural year 2024-25.
- **Cached files:**
  - 52 files under `pipeline/cache/crops/` (downloaded 2026-12-07 20:04 IST; per-file URL and sha256 in MANIFEST.json)

## Amenities: population living in households with electricity, and with an improved drinking-water source, by district (Amenities lens, district panel)
- **Dataset:** National Family Health Survey (NFHS-6), 2023-24: State and District Fact Sheet Compendium (Provisional), 35 State/UT compendia (Manipur not released). Total column only; only the two household-amenity indicators above are read.
- **Publisher:** Ministry of Health and Family Welfare (MoHFW) / International Institute for Population Sciences (IIPS), Government of India
- **URL:** https://www.nfhsiips.in/nfhsuser/publication.php
- **Year:** NFHS-6 2023-24; compendia dated August 2026; results provisional. Added 7 Dec 2026
- **Licence / attribution:** Government of India survey publication; attribute 'MoHFW / IIPS, NFHS-6 (2023-24), provisional'. No licence text stated on the page.
- **Cached files:**
  - 35 files under `pipeline/cache/nfhs/` (downloaded 2026-12-07 19:43 IST; per-file URL and sha256 in MANIFEST.json)

## Tap water at home (My District card, Tap water lens): share of rural households with a functional household tap connection (FHTC), by district
- **Dataset:** Jal Jeevan Mission, Format J17: Analysis of tap water connections in Districts (district list per State and band: households, house connections), as on the date shown
- **Publisher:** Department of Drinking Water and Sanitation, Ministry of Jal Shakti, Government of India (JJM reports, NIC)
- **URL:** https://ejalshakti.gov.in/JJM/JJMReports/Physical/JJMRep_DistrictWiseFHTCCoverage.aspx
- **Year:** As on 07 Dec 2026 (fetched 7 Dec 2026). Rural households only; figures as reported by the ministry, not independently verified.
- **Licence / attribution:** Government of India public report; attribute 'Jal Jeevan Mission, DDWS, Ministry of Jal Shakti'. No separate licence stated on the page.
- **Cached files:**
  - `pipeline/cache/jjm/jjm_j17_districts.json` from https://ejalshakti.gov.in/JJM/JJMReports/Physical/JJMRep_DistrictWiseFHTCCoverage.aspx (all State/band district lists, parsed) (downloaded 2026-12-07 23:00 IST, sha256 `d9acbd9fffa4dee1…`)
  - `pipeline/cache/jjm/J17_states.html` from https://ejalshakti.gov.in/JJM/JJMReports/Physical/JJMRep_DistrictWiseFHTCCoverage.aspx (downloaded 2026-12-07 22:56 IST, sha256 `ce8b5612adea2c09…`)

## Air quality (My District card, Air stations lens): nearest continuous ambient air-quality monitoring station to each district, and stations inside each district
- **Dataset:** CAAQMS station feed with coordinates (station name, city, State, latitude, longitude). Only station locations are used; no air-quality reading is stored, the card links to CPCB's live page instead.
- **Publisher:** Central Pollution Control Board (CPCB), Ministry of Environment, Forest and Climate Change
- **URL:** https://airquality.cpcb.gov.in/caaqms/iit_rss_feed_with_coordinates ; live readings: https://airquality.cpcb.gov.in/AQI_India/
- **Year:** Station list as fetched 7 Dec 2026 (581 stations with coordinates)
- **Licence / attribution:** Government of India public feed; attribute CPCB. No separate licence stated.
- **Cached files:**
  - `pipeline/cache/cpcb/caaqms_stations_2026-12-07.json` from https://airquality.cpcb.gov.in/caaqms/iit_rss_feed_with_coordinates ; live readings: https://airquality.cpcb.gov.in/AQI_India/ (downloaded 2026-12-07 22:57 IST, sha256 `50d0c97b639a2c8e…`)

## Who to contact (v3.1): link to each district's official website and its Who's Who page, with the page's own 'last updated' date
- **Dataset:** State-wise district website directories on S3WaaS (the NIC platform for district sites), plus a reachability check of each district site and its Who's Who page. Rajasthan, Assam, Odisha and Manipur have no S3WaaS directory page reachable from the build machine; their sites were found on official State domains (rajasthan.gov.in, assam.gov.in, odisha.gov.in, nic.in). Only URLs and the page's own update date are stored: no officer names, phone numbers or emails are copied.
- **Publisher:** District administrations / State governments, hosted by National Informatics Centre (NIC), MeitY
- **URL:** https://s3waas.gov.in/ ; https://igod.gov.in/
- **Year:** Checked 07-08 Dec 2026 (IST). Each Who's Who page's own 'last updated' date is shown on the card.
- **Licence / attribution:** Government of India websites; linked, not copied.
- **Cached files:**
  - 32 files under `pipeline/cache/v31/s3waas/` (downloaded 2026-12-08 01:15 IST; per-file URL and sha256 in MANIFEST.json)

## Who to contact (v3.1): sitting Lok Sabha MP for each seat (name, party, constituency, official @sansad.in email)
- **Dataset:** Lok Sabha members list (open JSON used by sansad.in), filtered to 'Sitting' members. Only name, party, State, constituency and @sansad.in addresses were kept; personal phone, home and Delhi addresses, date of birth, family and other fields were dropped at download and are not stored anywhere in this project.
- **Publisher:** Lok Sabha Secretariat, Parliament of India (Digital Sansad)
- **URL:** https://sansad.in/api_ls/member ; https://sansad.in/ls
- **Year:** Fetched 08 Dec 2026 (539 sitting members; Basirhat, Shillong, Srinagar and Tamluk show no sitting member)
- **Licence / attribution:** Public Parliament of India data; attribute 'Lok Sabha Secretariat, sansad.in'.
- **Cached files:**
  - `pipeline/cache/v31/sansad_ls_sitting_stripped.json` from https://sansad.in/api_ls/member ; https://sansad.in/ls (downloaded 2026-12-08 01:15 IST, sha256 `02fe2fcea3aaf84b…`)

## Who to contact (v3.1): which Lok Sabha seats cover each district
- **Dataset:** LGD reports: Parliament Constituencies; Assembly Constituencies (with their Parliament Constituency); village and urban-ward mapping to constituencies. A seat is linked to a district when at least half of one of its assembly segments' villages/wards lie in that district. Copies of the LGD report downloads were taken from the public ramSeraph/opendata LGD archive (collected 07 Dec 2026) because the LGD download form needs a captcha; the data itself is LGD's. Overrides from the Delimitation of Parliamentary and Assembly Constituencies Order, 2008 (ECI): Mumbai City and Mumbai Suburban (LGD places all Greater Mumbai wards in Mumbai Suburban), and all of Ladakh = Ladakh seat. Delhi's re-drawn districts are not mapped in LGD, so Delhi cards list all 7 Delhi MPs.
- **Publisher:** Local Government Directory (LGD), Ministry of Panchayati Raj (NIC); constituencies as delimited by the Election Commission of India
- **URL:** https://lgdirectory.gov.in/ ; archive copy: https://ramseraph.github.io/opendata/lgd/
- **Year:** LGD reports as collected 07 Dec 2026
- **Licence / attribution:** Government of India directory data (LGD). Archive copy used only as a transport for the official report files.
- **Cached files:**
  - `pipeline/cache/v31/lgd_constituency/assembly_constituencies.parquet` from https://lgdirectory.gov.in/ ; archive copy: https://ramseraph.github.io/opendata/lgd/ (downloaded 2026-12-08 01:15 IST, sha256 `c7894e45ce01ff42…`)
  - `pipeline/cache/v31/lgd_constituency/parliament_constituencies.parquet` from https://lgdirectory.gov.in/ ; archive copy: https://ramseraph.github.io/opendata/lgd/ (downloaded 2026-12-08 01:15 IST, sha256 `5d3e7b281b46c608…`)
  - `pipeline/cache/v31/lgd_constituency/constituencies_mapping_pri.parquet` from https://lgdirectory.gov.in/ ; archive copy: https://ramseraph.github.io/opendata/lgd/ (downloaded 2026-12-08 01:15 IST, sha256 `bc46e2fbcac37647…`)
  - `pipeline/cache/v31/lgd_constituency/constituencies_mapping_urban.parquet` from https://lgdirectory.gov.in/ ; archive copy: https://ramseraph.github.io/opendata/lgd/ (downloaded 2026-12-08 01:15 IST, sha256 `5f606be273e19d4c…`)

## Rain this season (v3.1 district card): actual vs normal rainfall since 1 October, percent departure and IMD category
- **Dataset:** District Rainfall Distribution (cumulative columns), Hydromet Division. Matched to LGD districts by name (739 of 790). Districts not in IMD's list show 'not in IMD's table'. Delhi uses IMD's older district names.
- **Publisher:** India Meteorological Department (IMD), Ministry of Earth Sciences
- **URL:** https://mausam.imd.gov.in/Rainfall/DISTRICT_RAINFALL_DISTRIBUTION_COUNTRY_INDIA_cd.pdf ; https://mausam.imd.gov.in/imd_latest/contents/rainfall_statistics_3.php
- **Year:** Day 07-12-2026; period 01-10-2026 to 07-12-2026 (post-monsoon season to date). A snapshot: the card links to IMD's live report.
- **Licence / attribution:** Government of India public report; attribute IMD.
- **Cached files:**
  - `pipeline/cache/v31/imd/DISTRICT_RAINFALL_DISTRIBUTION_COUNTRY_INDIA_cd.pdf` from https://mausam.imd.gov.in/Rainfall/DISTRICT_RAINFALL_DISTRIBUTION_COUNTRY_INDIA_cd.pdf ; https://mausam.imd.gov.in/imd_latest/contents/rainfall_statistics_3.php (downloaded 2026-12-08 01:15 IST, sha256 `6e904a8bd7caab6f…`)

## Services (v3.1): link to each district's court website
- **Dataset:** Integrated Government Online Directory: State > District > District Courts list (court website URLs, mostly *.dcourts.gov.in). Link-out only; no judge names or case figures are copied.
- **Publisher:** Integrated Government Online Directory (igod.gov.in), NIC / MeitY; district court sites by the eCommittee, Supreme Court of India
- **URL:** https://igod.gov.in/ ; https://njdg.ecourts.gov.in/ ; https://services.ecourts.gov.in/ecourtindia_v6/
- **Year:** Fetched 08 Dec 2026
- **Licence / attribution:** Government of India directory; linked, not copied.
- **Cached files:**
  - `pipeline/cache/v31/igod_courts.json` from https://igod.gov.in/ ; https://njdg.ecourts.gov.in/ ; https://services.ecourts.gov.in/ecourtindia_v6/ (downloaded 2026-12-08 01:15 IST, sha256 `a7e13723ad50a3db…`)

## Who to contact (v3.2): names of the Collector / District Magistrate / Deputy Commissioner, the Superintendent of Police (or Commissioner of Police) and the Principal District & Sessions Judge
- **Dataset:** Read weekly from each district's official Who's Who page (the same page the card links to) and from the district court's 'List of Judges' page on dcourts.gov.in. Only the name and designation of those posts are kept; no phone numbers, emails, photos or addresses. A post is left blank when the page lists more than one person for it, or when the name or designation cannot be read with confidence. A name is shown only for 30 days after it was checked (the browser hides it after that), and never when a State transfer order dated in the last 30 days names that post or officer (scanned automatically: Puducherry DPAR; recorded by hand from the order: Karnataka DPAR e-DPAR 206 SPS 2026 of 18 Nov 2026 for Vijayapura SP).
- **Publisher:** District administrations (NIC S3WaaS district websites); district courts (eCommittee, Supreme Court of India, dcourts.gov.in); State Departments of Personnel / General Administration for transfer orders
- **URL:** https://s3waas.gov.in/ ; https://ecommitteesci.gov.in/service/district-courts-portal/ ; https://dpar.py.gov.in/Scroll.htm
- **Year:** Checked weekly; the date of the check is shown next to each name (first run 09 Dec 2026 IST).
- **Licence / attribution:** Government websites; name and designation only, with a link to the page each was read from.
- **Cached files:**
  - `pipeline/cache/v32/officers_2026-12-09.json` from https://s3waas.gov.in/ ; https://ecommitteesci.gov.in/service/district-courts-portal/ ; https://dpar.py.gov.in/Scroll.htm (downloaded 2026-12-09 22:40 IST, sha256 `1b3b9e3f49321acd…`)
  - `pipeline/cache/v32/transfer_sources.json` from https://s3waas.gov.in/ ; https://ecommitteesci.gov.in/service/district-courts-portal/ ; https://dpar.py.gov.in/Scroll.htm (downloaded 2026-12-09 22:40 IST, sha256 `3572eb854ea5999d…`)
  - `pipeline/cache/v32/manual_flags.json` from https://s3waas.gov.in/ ; https://ecommitteesci.gov.in/service/district-courts-portal/ ; https://dpar.py.gov.in/Scroll.htm (downloaded 2026-12-09 22:40 IST, sha256 `c19b45a1884ba4f7…`)

## Services (v3.2): bank branches per district, branches per lakh people and rank in the State
- **Dataset:** Banking Outlet & ATM Locator, Branch/Extension Counter channel, all-India export (170,881 rows: 170,808 branches and 73 extension counters) covering public and private sector banks, foreign banks, regional rural banks, small finance banks, payments banks and local area banks. Cooperative banks are not in this export and are not counted. Counted per RBI State + district and matched to LGD districts with name rules plus an alias table (pipeline/bank/rbi_district_aliases.json): all 788 RBI districts matched (100% of rows). Old Delhi and Sankoo (Ladakh) have no RBI district of their own. Per lakh people uses Census 2011 population re-aggregated to today's district boundary. Delhi: RBI still uses the older district list, so Delhi shows the count only, with a caution, and no per-lakh figure or rank.
- **Publisher:** Reserve Bank of India (Database on Indian Economy, DBIE)
- **URL:** https://data.rbi.org.in/#/banking-outlet
- **Year:** As of 09-Dec-2026
- **Licence / attribution:** RBI public data; attribute 'Reserve Bank of India, DBIE'.
- **Cached files:**
  - `pipeline/cache/browser/bank/rbi_banking_outlets_branches_all_banks_all_india_2026-12-09.csv` from https://data.rbi.org.in/#/banking-outlet (downloaded 2026-12-09 21:55 IST, sha256 `28e51d8da3b8e69a…`)

## Compare view (v4.0): 11 NFHS-6 district indicators with the NFHS-5 value beside them
- **Dataset:** From the same NFHS-6 State and District Fact Sheet Compendium PDFs: population in households with electricity, with an improved drinking-water source; households with health insurance, with a bank/post office account; females 6+ who ever attended school; women 15-49 with 10+ years of schooling, who ever used the internet, with a bank account they use; institutional births; children 12-23 months fully vaccinated; children under 5 who are stunted. Total column only; NFHS-5 (2019-21) as printed on the same sheet. Values in brackets on the sheet (25-49 unweighted cases) are flagged. 740 districts matched (Chandigarh, Lakshadweep and the Sikkim districts are not in the compendia used). Indicators on child marriage and family planning were deliberately not used.
- **Publisher:** Ministry of Health and Family Welfare / International Institute for Population Sciences (IIPS)
- **URL:** https://www.nfhsiips.in/nfhsuser/nfhs6.php
- **Year:** NFHS-6 2023-24 (provisional); NFHS-5 2019-21
- **Licence / attribution:** No licence text on the page; credited to MoHFW / IIPS and marked provisional (doubt flagged in DATA-LICENSE.md).
- **Cached files:**
  - 35 files under `pipeline/cache/nfhs/` (downloaded 2026-12-07 19:43 IST; per-file URL and sha256 in MANIFEST.json)

## Compare view (v4.0): NITI Aayog Aspirational District (yes/no)
- **Dataset:** List of 112 Aspirational Districts. All 112 matched to LGD districts by name with a short alias list; where a listed district was later split, only the district that keeps the name is marked.
- **Publisher:** NITI Aayog
- **URL:** https://www.niti.gov.in/aspirational-districts-programme ; https://niti.gov.in/sites/default/files/2022-09/List-of-Aspirational-Districts.pdf
- **Year:** Programme launched 2018; list PDF dated 2022
- **Licence / attribution:** NITI Aayog website content policy; reproduced with acknowledgement.
- **Cached files:**
  - `pipeline/cache/v4/niti_list_ad.pdf` from https://www.niti.gov.in/aspirational-districts-programme ; https://niti.gov.in/sites/default/files/2022-09/List-of-Aspirational-Districts.pdf (downloaded 2026-12-10 04:40 IST, sha256 `a8822089e9765f7e…`)

## Scheme finder (v4.0): 38 schemes (33 central, 5 State) with plain-language eligibility hints
- **Dataset:** Each scheme's official website (ministry or State portal) and, where a page was confirmed, its myScheme page. Short summaries written for this site; questions asked: State, age band, gender, work, family income band, rural/urban. Never caste, tribe or religion; schemes whose eligibility depends on them are not listed. Links checked 10 Dec 2026 (record cached). Every result says 'Check official eligibility; may be outdated.'
- **Publisher:** Ministries and departments of the Government of India; State Governments (Maharashtra, Madhya Pradesh, Odisha, Jharkhand, Uttar Pradesh); myScheme (NeGD, MeitY)
- **URL:** https://www.myscheme.gov.in/
- **Year:** Checked 10 Dec 2026
- **Licence / attribution:** Links and short summaries only; official pages remain the authority.
- **Cached files:**
  - `pipeline/cache/v4/link_check_2026-12-10.json` from https://www.myscheme.gov.in/ (downloaded 2026-12-10 05:06 IST, sha256 `e84f4792df9bde7f…`)

## Complain and RTI helper (v4.0): CPGRAMS, 20 State grievance portals, RTI Online and 7 State RTI portals; RTI application generator
- **Dataset:** Portal URLs opened and checked on 10 Dec 2026 (record cached). RTI letter format and guidance from the Right to Information Act, 2005 (sections 6(1), 6(2), 7(1), 7(5), 19(1), 19(3)) and the RTI Rules, 2012 (₹10 fee for central public authorities). The generator runs only in the browser; nothing is sent or stored.
- **Publisher:** DARPG (CPGRAMS); DoPT (RTI Online, RTI Rules 2012); State Governments' grievance and RTI portals
- **URL:** https://pgportal.gov.in/ ; https://rtionline.gov.in/ ; https://rti.gov.in/
- **Year:** Checked 10 Dec 2026
- **Licence / attribution:** Links only; Act text paraphrased (not legal advice).
- **Cached files:**
  - `pipeline/cache/v4/link_check_2026-12-10.json` from https://pgportal.gov.in/ ; https://rtionline.gov.in/ ; https://rti.gov.in/ (downloaded 2026-12-10 05:06 IST, sha256 `e84f4792df9bde7f…`)

## Looked at but not used in this version (and why)

- **National Rural Livelihoods Mission (DAY-NRLM) in the scheme finder** (MoRD): Its official page (aajeevika.gov.in) returned 404 when checked on 10 Dec 2026; left out rather than linked to a dead page.
- **Kalaignar Magalir Urimai Thogai (Tamil Nadu) in the scheme finder** (Government of Tamil Nadu): Its official site had an expired TLS certificate when checked on 10 Dec 2026; left out until it is fixed.
- **Schemes with caste, tribe or religion based eligibility** (Various): By design: the finder never asks about caste or religion. myScheme lists these schemes.
- **NFHS-6 child marriage and family planning indicators** (MoHFW / IIPS): Sensitive; not shown in the compare view.
- **State RTI portals for other States** (State Governments): Only 7 State online RTI portals were found and opened successfully; elsewhere the helper explains how to post an application.
- **Bhashini machine translation / speech APIs** (MeitY (Bhashini)): Needs an account and API key; not signed up. Translations are static files and read-aloud uses the browser's own voices.
- **Cooperative bank branches** (RBI / NABARD): Not in RBI's Banking Outlet Locator export used for the bank card; the card says cooperative banks are not included.
- **Block officers, tehsildars, zila parishad heads, ward councillors (names)** (District administrations / State governments): Rarely listed on district Who's Who pages and no national source has them. Not shown.
- **IAS / IPS civil lists (DoPT, MHA) as a source of current postings** (DoPT / MHA): Yearly snapshots (as on 1 Jan 2026); in a check only 2 of 7 senior police postings were still right. Used only by eye as a cross-check, never as a feed.
- **Post offices per district (India Post / data.gov.in All India Pincode Directory)** (Department of Posts): The directory is only on data.gov.in, whose API needs a personal key (the public sample key was rate-limited) and which was intermittently down; India Post's own locator has no bulk download. LGD's PIN-code mapping was checked as a stand-in but is far from complete (e.g. one PIN per Arunachal district, none for Kolkata), so no count is shown. The card links to India Post's locator.
- **Schools per district (UDISE+)** (Ministry of Education): UDISE+ reports are app-only (no static file); the card links to Know Your School instead.
- **Health facilities per district (Health Dynamics of India 2023-24, HFR/HMIS)** (MoHFW): HDI 2023-24's district tables are scanned images (no text layer), and HFR needs a login. Not added rather than read by OCR without checks.
- **District Legal Services Authority (DLSA) office per district** (NALSA / State Legal Services Authorities): No national list of DLSA office pages with stable URLs was found; the card links to NALSA, Tele-Law and the 15100 helpline.
- **IMD district rainfall API** (IMD): api.imd.gov.in needs a key (401). IMD's public district rainfall PDF is used instead.
- **openbudgetsindia.org** ((non-government)): Behaved erratically when checked (redirects to unrelated pages). Not linked.
- **NFHS-6: households using an improved sanitation facility; households using clean fuel for cooking** (MoHFW / IIPS): These two indicators are not in the NFHS-6 State and District Fact Sheet Compendium (checked in all 35 files). They may be in the full NFHS-6 reports or data files, which were not used.
- **UPAg / DES: maize, sugarcane and cotton (national), and rice/wheat still missing for some States** (Ministry of Agriculture & Farmers Welfare): Maize is only Punjab; sugarcane only Maharashtra and Uttar Pradesh; cotton only Gujarat and Maharashtra. These are shown in the panel where present but not used in the Food lens. No 2024-25 rice file for Telangana (not on the dashboard with the others); Manipur and Meghalaya rice exports stop at 2023-24, so those States use Census 2011 net sown area. No rice or wheat file for Delhi, Chandigarh, Ladakh, Lakshadweep or DNH&DD.
- **District GDP: Gujarat** (Gujarat DES (gujecostat)): Gujarat DES publishes State SDP only, not district product. No district Gold figure is available.
- **District GDP: Tamil Nadu** (Tamil Nadu DES): Could not retrieve: the State Income page timed out and no district income file was found. Gold stays at State level.
- **Jal Jeevan Mission: districts missing from the J17 lists** (DDWS, Ministry of Jal Shakti): The ministry's State summary counts 761 districts but some band lists return 'Records not found' (e.g. Lakshadweep, parts of UP, Karnataka, Uttarakhand, Tripura, Ladakh), and nine Rajasthan rows have a blank district name. Those districts show 'not in the ministry's list'; nothing is estimated. Fully urban districts (Delhi, Mumbai, Kolkata, Chennai, Hyderabad) are not in this rural scheme.
- **CPCB air-quality readings (AQI values)** (CPCB): Readings change hourly; a value frozen at build time would mislead. The card shows only the nearest station and its distance, with a link to CPCB's live page.
- **District GDP: other States/UTs** (State DES): Not checked in this pass. Gold stays at State level there.

## Background street map (optional, not data)
The District map can show an optional street basemap: OpenFreeMap vector tiles (© OpenMapTiles, data © OpenStreetMap contributors), credited on the map. It is a background picture only. Its boundary lines and country/State labels are switched off, place labels in Jammu & Kashmir and Ladakh are hidden, everything outside the Survey of India outline is dimmed, and the Survey of India outline is drawn on top. No number on the map or in any card comes from it. Map rendering uses MapLibre GL JS (BSD-3-Clause).

## Not used
No OpenStreetMap, GADM, Natural Earth, UN or other non-government boundary or data source is used for any boundary, number or card. (One transport exception in v3.1: LGD constituency report files were taken from a public archive copy of LGD downloads because LGD's own download form needs a captcha; see the LGD constituency entry above.)
