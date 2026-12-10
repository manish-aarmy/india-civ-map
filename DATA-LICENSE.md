# Data licence note

**Short version:** the code is MIT (see `LICENSE`). The numbers are not ours: they come from Government of India and State Government publications, and each source's own terms apply. Always credit the original source. This is an unofficial, AI-built project and may have mistakes; it is not an official Government of India product.

## Government Open Data License - India (GODL-India)

GODL-India was notified by the Ministry of Electronics and IT (Gazette, February 2017) for data shared under the National Data Sharing and Accessibility Policy (NDSAP), mainly through data.gov.in and its State and sector portals. It allows anyone to use, adapt and redistribute the data, for free, for any lawful purpose, **with attribution** to the data provider (provider, dataset, year, link, licence). It does not cover personal information, logos or emblems, or third-party rights, and it does not imply endorsement. Text: https://www.data.gov.in/Godl

Not every source used here is published on data.gov.in under GODL-India. Many come from ministry or State websites, whose website policies (under the Guidelines for Indian Government Websites) usually say that material may be reproduced free of charge with acknowledgement, and not in a misleading or derogatory way. That is what we do: every figure names its source and year, in the app, in `SOURCES.md` and in each API field (`source` id, resolved in `/api/v1/meta.json`).

## Source by source

| Source | Terms we found | Status |
|---|---|---|
| MoSPI National Accounts (GSDP) | NDSAP / GODL-India | Clear, with attribution |
| Census 2011 (ORGI) | Government publication, attribution | Generally fine |
| PLFS 2025 (MoSPI) | MoSPI publication, attribution | Generally fine |
| Jal Jeevan Mission (Ministry of Jal Shakti) | Website content policy, acknowledgement | Generally fine |
| UPAg crop statistics (MoA&FW) | Website content policy | Generally fine |
| CPCB station list | Website content policy | Generally fine |
| IMD district rainfall | Website content policy | Generally fine |
| RBI DBIE branch locator | RBI website terms: reproduce with acknowledgement | Generally fine; aggregate counts only |
| District GDP (State DES reports) | State website / publication terms | Generally fine |
| ⚠ NFHS-6 / NFHS-5 (MoHFW / IIPS) | No licence text on the fact-sheet page; NFHS-6 is provisional | **Doubt: confirm reuse terms with IIPS/MoHFW** |
| ⚠ NITI Aayog Aspirational Districts list | NITI website policy; the list is from 2018 (PDF dated 2022) | Generally fine; list age is a caution |
| ⚠ Survey of India layers via NWDP | Listed as "Other (Open)", no named terms | **Doubt: confirm terms; the national outline must follow the official map** |
| ⚠ LGD district list | No licence text on the download | **Doubt: confirm** |
| ⚠ ASI monument list | Website content policy | Generally fine |
| Scheme pages (ministries, myScheme) | Links and short plain-language summaries only; no text copied in bulk | Links only |
| OpenFreeMap / OpenStreetMap (optional street background) | ODbL (data) and OpenFreeMap terms; credited on the map | Clear, with attribution |

Doubts marked ⚠ are flagged for review; please do not treat this table as legal advice.

## Our own work

Where we add anything of our own (matching districts across sources, re-aggregating Census 2011 to today's boundaries, the JSON structure of the API), we waive our rights under CC0 1.0 where we hold any. The government sources' terms still apply to the underlying figures.

## What we leave out on purpose

No personal data, no officer names in the API, no caste, religion or crime data, and no candidate affidavits. See `SOURCES.md` (Skipped) for the full list.

## Code and libraries

The MIT licence in `LICENSE` covers the code (HTML, CSS, JavaScript and the build scripts). The vendored MapLibre GL JS library keeps its own BSD-3-Clause licence (`vendor/LICENSE.txt`).
