# Roadmap

Public roadmap for My District (https://map.voiceless.in). Also at https://map.voiceless.in/roadmap/. The same milestones are in `funding.json` (amounts to be set by the owner).

AI-built and AI-developed: mistakes are possible. Not an official Government of India product.

## 1. Native-speaker review of the interface languages
- **Status:** planned
- **What:** Paid review of the Hindi, Bengali, Marathi, Tamil and Telugu interface by native speakers (RTI fee and appeal wording first), then add Gujarati, Kannada and Malayalam.
- **Done when:** Each language file is signed off by at least one native-speaker reviewer, named in the changelog with their consent.
- **Needs:** Reviewers; budget to be set by the owner.

## 2. One year of data refresh and link checks
- **Status:** ongoing
- **What:** Keep sources current: weekly officer-page and transfer-order checks (running since v3.2), link checks, and updates when NFHS, PLFS, Jal Jeevan Mission, IMD and RBI publish new figures. Fix reported mistakes.
- **Done when:** Every source in SOURCES.md has been re-checked within its publication cycle; reported data errors are answered within 14 days.
- **Needs:** Maintainer time; budget to be set by the owner.

## 3. Accessibility and offline mode
- **Status:** in progress (first pass shipped in v4.1)
- **What:** v4.1: keyboard access, skip links, a district list as an alternative to the map, screen-reader announcements, reduced motion, automated axe checks, and an offline mode (installable app). Next: an independent WCAG 2.1 AA audit with screen-reader users, and fixes.
- **Done when:** An external audit finds no WCAG 2.1 AA failures on the main flows.
- **Needs:** An accessibility auditor; budget to be set by the owner.

## 4. Legal and data-licence review
- **Status:** planned
- **What:** A lawyer's review of the RTI guide and letter templates, the officer-name feature, the data-licence note (GODL-India and sources without a stated licence) and the privacy statement.
- **Done when:** Written advice received and any changes shipped.
- **Needs:** A lawyer (pro bono or paid); owner decision.

## 5. Privacy-friendly visitor counter
- **Status:** planned (owner decision)
- **What:** A cookieless, aggregate visitor count shown publicly on /impact/ (options: GoatCounter, Cloudflare Web Analytics, Plausible). The privacy page is updated first. No cookies, no personal data.
- **Done when:** Counter live and listed on /privacy/ before it starts.
- **Needs:** Owner sign-up with the chosen service.

## 6. Citable releases (Zenodo DOI)
- **Status:** planned (owner decision)
- **What:** Archive each tagged release of the code and data on Zenodo so researchers and journalists can cite a fixed version with a DOI.
- **Done when:** A DOI badge in the README and a CITATION.cff file.
- **Needs:** Owner links a Zenodo account to the GitHub repository.

## 7. Indian-language voice (Bhashini)
- **Status:** planned (needs account)
- **What:** Better read-aloud and translation in Indian languages using Bhashini (MeitY), for devices without a voice for the chosen language. Today the browser's own voices are used and fall back to English.
- **Done when:** Read-aloud works in all interface languages on a basic Android phone.
- **Needs:** Owner signs up for Bhashini and gets an API key; check its terms.

## 8. WhatsApp access
- **Status:** planned (needs account)
- **What:** Ask for a district card or scheme list on WhatsApp, for people who don't use websites. Only public data; no personal data stored.
- **Done when:** A WhatsApp number answers district and scheme questions with links to the official pages.
- **Needs:** Owner sets up a Meta Business account and a WhatsApp Business API provider; per-message costs.

## Not planned
Caste, religion or crime data, candidate affidavits, personal contact details, "best district" scores, ads, cookies and trackers.

Suggest something: open a [feature idea](https://github.com/manish-aarmy/india-civ-map/issues/new?template=feature-idea.yml).
