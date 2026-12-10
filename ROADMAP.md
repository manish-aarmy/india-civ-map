# Roadmap

Public roadmap for My District (https://map.voiceless.in). Also at https://map.voiceless.in/roadmap/. The same proposed ₹1 crore total is in `funding.json`, as one inactive plan "Full roadmap (₹1 crore)"; the line-item breakdown is below.

The owner (Manish) is seeking an **initial ₹1 crore (₹1,00,00,000)** for about 12-18 months to work on social causes in this space. Contact: [manish@assistarmy.in](mailto:manish@assistarmy.in).

AI-built and AI-developed: mistakes are possible. Not an official Government of India product.

## Budget (proposed)

| Plan | Proposed amount |
|---|---|
| Core: engineering time (one or two engineers) | ₹40 lakh (₹40,00,000) |
| Core: outreach and partnerships with NGOs and Common Service Centres | ₹12 lakh (₹12,00,000) |
| Core: hosting and infrastructure | ₹3 lakh (₹3,00,000) |
| Milestone 1: native-speaker review of the interface languages | ₹6 lakh (₹6,00,000) |
| Milestone 2: data operations, refresh and link checks | ₹15 lakh (₹15,00,000) |
| Milestone 3: accessibility and offline mode (external audit and fixes) | ₹6 lakh (₹6,00,000) |
| Milestone 4: legal and data-licence review | ₹4 lakh (₹4,00,000) |
| Milestone 5: privacy-friendly visitor counter | ₹1 lakh (₹1,00,000) |
| Milestone 6: citable releases (Zenodo DOI) | ₹50 thousand (₹50,000) |
| Milestone 7: Indian-language voice (Bhashini) | ₹5 lakh (₹5,00,000) |
| Milestone 8: WhatsApp access | ₹7.5 lakh (₹7,50,000) |
| **Total initial ask (about 12-18 months)** | **₹1 crore (₹1,00,00,000)** |

## How to pay

By bank transfer to the owner's current account, or through a non-profit fiscal sponsor or partner entity that can accept the money. Bank details are shared privately on request and are never published; ask [manish@assistarmy.in](mailto:manish@assistarmy.in). If a non-profit receives contributions from abroad, it must be registered under the Foreign Contribution (Regulation) Act, 2010 (FCRA).

## Spending reports

Spending will be reported publicly here, per milestone, quarterly (proposed). No funds have been received yet.

## Core work

- **Core: engineering time (one or two engineers):** ₹40 lakh (proposed). One or two engineers for about 12-18 months to build and maintain the site, its data pipeline and the open data API.
- **Core: outreach and partnerships with NGOs and Common Service Centres:** ₹12 lakh (proposed). Working with NGOs, community organisations and Common Service Centres (CSCs) so people learn about the tool and use it for complaints, RTI and schemes.
- **Core: hosting and infrastructure:** ₹3 lakh (proposed). Hosting and infrastructure, including account-based services such as API keys if the owner decides to add them.

## Milestones

### 1. Native-speaker review of the interface languages
- **Proposed amount:** ₹6 lakh
- **Status:** planned
- **What:** Paid review of the Hindi, Bengali, Marathi, Tamil and Telugu interface by native speakers (RTI fee and appeal wording first), then add Gujarati, Kannada and Malayalam.
- **Done when:** Each language file is signed off by at least one native-speaker reviewer, named in the changelog with their consent.
- **Needs:** Reviewers; see the proposed budget below.

### 2. One year of data refresh and link checks
- **Proposed amount:** ₹15 lakh
- **Status:** ongoing
- **What:** Keep sources current: weekly officer-page and transfer-order checks (running since v3.2), link checks, and updates when NFHS, PLFS, Jal Jeevan Mission, IMD and RBI publish new figures. Fix reported mistakes.
- **Done when:** Every source in SOURCES.md has been re-checked within its publication cycle; reported data errors are answered within 14 days.
- **Needs:** Maintainer time; see the proposed budget below.

### 3. Accessibility and offline mode
- **Proposed amount:** ₹6 lakh
- **Status:** in progress (first pass shipped in v4.1)
- **What:** v4.1: keyboard access, skip links, a district list as an alternative to the map, screen-reader announcements, reduced motion, automated axe checks, and an offline mode (installable app). Next: an independent WCAG 2.1 AA audit with screen-reader users, and fixes.
- **Done when:** An external audit finds no WCAG 2.1 AA failures on the main flows.
- **Needs:** An accessibility auditor; see the proposed budget below.

### 4. Legal and data-licence review
- **Proposed amount:** ₹4 lakh
- **Status:** planned
- **What:** A lawyer's review of the RTI guide and letter templates, the officer-name feature, the data-licence note (GODL-India and sources without a stated licence) and the privacy statement.
- **Done when:** Written advice received and any changes shipped.
- **Needs:** A lawyer (pro bono or paid); owner decision.

### 5. Privacy-friendly visitor counter
- **Proposed amount:** ₹1 lakh
- **Status:** planned (owner decision)
- **What:** A cookieless, aggregate visitor count shown publicly on /impact/ (options: GoatCounter, Cloudflare Web Analytics, Plausible). The privacy page is updated first. No cookies, no personal data.
- **Done when:** Counter live and listed on /privacy/ before it starts.
- **Needs:** Owner sign-up with the chosen service.

### 6. Citable releases (Zenodo DOI)
- **Proposed amount:** ₹50 thousand
- **Status:** planned (owner decision)
- **What:** Archive each tagged release of the code and data on Zenodo so researchers and journalists can cite a fixed version with a DOI.
- **Done when:** A DOI badge in the README and a CITATION.cff file.
- **Needs:** Owner links a Zenodo account to the GitHub repository.

### 7. Indian-language voice (Bhashini)
- **Proposed amount:** ₹5 lakh
- **Status:** planned (needs account)
- **What:** Better read-aloud and translation in Indian languages using Bhashini (MeitY), for devices without a voice for the chosen language. Today the browser's own voices are used and fall back to English.
- **Done when:** Read-aloud works in all interface languages on a basic Android phone.
- **Needs:** Owner signs up for Bhashini and gets an API key; check its terms.

### 8. WhatsApp access
- **Proposed amount:** ₹7.5 lakh
- **Status:** planned (needs account)
- **What:** Ask for a district card or scheme list on WhatsApp, for people who don't use websites. Only public data; no personal data stored.
- **Done when:** A WhatsApp number answers district and scheme questions with links to the official pages.
- **Needs:** Owner sets up a Meta Business account and a WhatsApp Business API provider; per-message costs.

## FOSS United grant: ₹7 lakh milestone ask

The owner is applying to the FOSS United grants with a first ask of **₹7 lakh**, split into six milestones below. These are **part of** the ₹1 crore roadmap above, not additional. They are listed as active plans in `funding.json`; the ₹1 crore roadmap is listed there as one inactive (proposed) plan.

| FOSS United milestone | Amount |
|---|---|
| FU 1: native-speaker review of 5 interface languages (₹1.5 lakh) | ₹1.5 lakh (₹1,50,000) |
| FU 2: six months of data refresh and link checks (₹2 lakh) | ₹2 lakh (₹2,00,000) |
| FU 3: independent accessibility audit with screen-reader users (₹1 lakh) | ₹1 lakh (₹1,00,000) |
| FU 4: legal review of the RTI guide, officer names and data licences (₹1 lakh) | ₹1 lakh (₹1,00,000) |
| FU 5: usage counter, Zenodo DOI releases, published data pipeline (₹50,000) | ₹50 thousand (₹50,000) |
| FU 6: outreach pilots and quarterly community updates (₹1 lakh) | ₹1 lakh (₹1,00,000) |
| **Total FOSS United ask** | **₹7 lakh (₹7,00,000)** |

## Not planned
Caste, religion or crime data, candidate affidavits, personal contact details, "best district" scores, ads, cookies and trackers.

Suggest something: open a [feature idea](https://github.com/manish-aarmy/india-civ-map/issues/new?template=feature-idea.yml).
