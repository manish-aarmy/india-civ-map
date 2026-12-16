#!/usr/bin/env python3
"""Adds a per-rule `source` field to data/eligibility/schemes.json and applies the audit fixes of 12 Dec 2026.
Idempotent. Usage: apply_audit.py <schemes.json> <translations.json>"""
import json, sys, copy
path, trpath = sys.argv[1], sys.argv[2]
d = json.load(open(path, encoding='utf8'))
TR = json.load(open(trpath, encoding='utf8'))   # {"T1": {"kn":..,"hi":..}, ...}
CHK = '2026-12-12'
S = {s['id']: s for s in d['schemes']}
d['as_of'] = CHK

# ---------- sources table ----------
src = d['sources']
for k in list(src):
    if k in ('nsap_portal', 'dwdsc_senior'):
        del src[k]                      # unverifiable / superseded: no rule or link relies on it any more (see notes)
src['gok_pension_table'] = {
    'title': "Government of Karnataka, 'Two Years of Governance' (20 May 2025), Social Security Pensions table on PDF page 20 (printed page 19): old-age pension ₹600 (60–64) and ₹1,200 (65–79)",
    'url': 'https://kpwd.karnataka.gov.in/storage/pdf-files/Web_English.pdf',
    'publisher': 'Government of Karnataka (document hosted on the Karnataka PWD site)', 'checked': CHK}
src['blr_rural_food']['title'] = ("Food and Civil Supplies, Bangalore Rural District (NIC): quotes State Government Order ANASA/116/DRA/2015 dated 25.03.2017 (exclusion criteria for Priority Household cards, which apply across Karnataka); AAY groups; grain entitlements. "
                                  "Read from the Internet Archive copy of 17 Jun 2026 because the live page does not load from our server")
src['pib_pmk_grievance']['title'] = 'PIB: PM-KISAN grievance route (nodal officers, Help Desk on the portal) (14 Mar 2023)'
src['pib_pmk_helpline']['title'] = 'PIB: PM-KISAN 24x7 helpline 155261 / 1800-11-5526 (22 Feb 2020; not repeated on the portal\'s current Contacts page)'
src['rcb_social_security']['title'] = 'Regional Commissioner Bengaluru Division: Social Security Schemes (older, undated, machine-translated page: Sandhya Suraksha groups and conditions, no other pension)'
src['ahara_home']['title'] = 'Dept of Food, Civil Supplies and Consumer Affairs, Karnataka: home page (undated notice that only applications received before March 2023 are being processed; e-services; toll-free 1967)'
for k, v in src.items():
    if k not in ('rcb_social_security',): v['checked'] = CHK
src['rcb_social_security']['checked'] = CHK

def src_(refs, section, status='verified', note=None):
    o = {'refs': refs, 'section': section, 'checked': CHK, 'status': status}
    if note: o['note'] = note
    return o

G = 'blr_rural_food'
GO = "State Government Order ANASA/116/DRA/2015 of 25.03.2017, as quoted under 'Distribution of food grains to priority family (BPL)'"
GO_NOTE = 'The order itself is not online; the district page quotes it. Page read from the Internet Archive copy of 17 Jun 2026 (live page does not load from our server).'

# ---------- ration card ----------
rc = S['ration_card']
Q = {q['id']: q for q in rc['questions']}
Q['r_karnataka']['source'] = src_(['ahara_home'], 'Department of Food, Civil Supplies and Consumer Affairs, Government of Karnataka (the checker covers Karnataka cards only)')
Q['r_has_card']['source'] = src_(['ahara_home'], "e-Services: 'Apply for new ration card', 'Apply for ration card corrections', 'Ration Card Status'")
Q['r_income']['source'] = src_([G], GO + ': family income above ₹1.20 lakh a year is an exclusion', note=GO_NOTE + ' Karnataka has said it is considering a higher limit (₹3 lakh) but no order has been issued; ₹1.20 lakh is kept.')
Q['r_employee']['source'] = src_([G], GO + ': all permanent government / government-funded institution employees, irrespective of salary', note=GO_NOTE)
Q['r_tax']['source'] = src_([G], GO + ': families paying income tax, service tax, VAT or professional tax', note=GO_NOTE)
Q['r_vehicle']['source'] = src_([G], GO + ': four-wheeler owners, except a commercial vehicle (tractor, maxicab, taxi) driven for livelihood', note=GO_NOTE)
Q['r_house']['source'] = src_([G], GO + ': RCC house above 1,000 sq ft in urban areas', note=GO_NOTE)
Q['r_land']['source'] = src_([G], GO + ': 3 hectares of dry land or equivalent irrigated land in rural areas', note=GO_NOTE)
Q['r_aay']['source'] = src_([G], "'Antyodaya Anna Yojana (AAY)': landless agricultural labourers, widow-headed households, households headed by an elderly person with no fixed income",
                           note='The page also lists households headed by HIV/AIDS patients. That group is left out on purpose (health status is not asked); the office decides AAY. ' + GO_NOTE)
O = {o['id']: o for o in rc['outcomes']}
O['not_karnataka']['source'] = src_(['ahara_home'], 'Karnataka department site: the service covers Karnataka cards')
O['excluded']['source'] = src_([G], GO + ': the five exclusion criteria (the checker lists each one that applies)', note=GO_NOTE)
reasons_excl = ['income above ₹1.20 lakh', 'permanent government / institution employee', 'income tax / service tax / VAT / professional tax payer', 'four-wheeler owner', 'RCC house above 1,000 sq ft in a town', '3 hectares or more of dry land in a village']
for r, t in zip(O['excluded']['reasons'], reasons_excl):
    r['source'] = src_([G], GO + ': ' + t, note=GO_NOTE)
O['unsure']['source'] = src_([G], 'Any "I don\'t know" on an exclusion question is sent to the Food office instead of guessing (checker design; exclusion list from the 2017 order)', note=GO_NOTE)
O['unsure']['reasons'][0]['source'] = O['unsure']['source']
O['aay']['source'] = src_([G], "'Antyodaya Anna Yojana (AAY)' groups and the 2017 order's exclusion criteria", note='Wording says Antyodaya "may apply; the department decides". ' + GO_NOTE)
for r in O['aay']['reasons']: r['source'] = O['aay']['source']
O['phh']['source'] = src_([G], GO + ': families outside the exclusion criteria qualify as Priority Household', note=GO_NOTE)
O['phh']['reasons'][0]['source'] = O['phh']['source']
O['not_karnataka']['reasons'][0]['source'] = O['not_karnataka']['source']
N = rc['notices']
# notice 0: suspension (changed text)
N[0]['text'] = {'en': "Important: the department's portal says applications for new ration cards are temporarily suspended (checked 12 Dec 2026). It lists special windows only for some cases (for example e-Shram registered workers and medical emergencies), open until 31 March 2027. The department's home page also says it is only processing applications received before March 2023. Meeting the conditions does not mean you can apply today. Ask at the Food office.", **TR['T1']}
N[0]['sources'] = ['ahara_nrc', 'ahara_home']
N[0]['source'] = src_(['ahara_nrc', 'ahara_home'], "ahara.karnataka.gov.in/nrc/: 'Applications for new ration card are suspended temporarily'; special e-Shram and Medical Emergency windows 08/05/2026 to 31/03/2027. Home page banner: only applications received before March 2023 are being disposed of.", status='changed',
                      note='Text updated 12 Dec 2026: window end date and the home-page banner added. The banner is undated and may be old; the portal notice is the live one. The PVTG special window is not mentioned (tribal category, held back).')
N[1]['source'] = src_(['ahara_home'], "Home page: 'Aadhaar Authenticated Ration Distribution' (ration given at the fair price shop after Aadhaar OTP or fingerprint); e-Services: ration card status and corrections")
N[2]['source'] = src_(['ahara_apply_pdf'], "'Application for Ration Card' user guide, page 23: for PHH cards Aadhaar and the income certificate of the head of the family; for NPHH only Aadhaar")
# new notice: income limit may be revised
new_notice = {'severity': 'info', 'when': {'q': 'r_income', 'op': 'gt', 'value': 120000},
              'text': {'en': "The ₹1.20 lakh income limit comes from the State's 2017 order. State limits can be revised, so ask the Food office for the current limit.", **TR['T2']},
              'sources': [G],
              'source': src_([G], GO + ': the ₹1.20 lakh limit', status='verified',
                             note='Added 12 Dec 2026. Karnataka has said it is considering ₹3 lakh, but no order has been issued, so the limit used stays ₹1.20 lakh.')}
if not any(n.get('text', {}).get('en', '').startswith("The ₹1.20 lakh income limit") for n in N):
    N.append(new_notice)
rc['benefit']['source'] = src_([G], "'Distribution of food grains to priority family (BPL)': 5 kg per member; from February 2025 each beneficiary gets 10 kg rice free (5 kg Centre + 5 kg State). 'Antyodaya Anna Yojana': 35 kg per family per month", note=GO_NOTE)
rc['benefit']['as_of'] = CHK
for dd in rc['documents']:
    dd['source'] = src_(['ahara_apply_pdf'], "'Application for Ration Card' user guide: Aadhaar mandatory (page 1); PHH needs Aadhaar and the head of family's income certificate, NPHH needs only Aadhaar; mobile number registered with Aadhaar for the OTP (pages 2-3)")
rc['apply']['source'] = src_(['ahara_apply_pdf', 'ahara_home', 'ahara_nrc'], "User guide steps (Aadhaar OTP / fingerprint, Speed Post delivery); portal https://ahara.karnataka.gov.in/nrc/. Offices: the guide says applications can be filed at Bangalore One, Karnataka One, Janasnehi Kendra, Grama Panchayat or POS shops.",
                               note='Application is currently suspended (see the warning notice).')
for h in rc['apply']['helplines']:
    h['source'] = src_(['ahara_home'], "Home page footer: 'Toll Free No.: 1967'")

# ---------- PM-Kisan ----------
pk = S['pm_kisan']
Q = {q['id']: q for q in pk['questions']}
PG = 'PM-KISAN Revised Operational Guidelines (as on 29.03.2020)'
PH = "PM-KISAN portal home page, 'Scheme Exclusion'"
Q['k_land']['source'] = src_(['pmk_faq', 'pmk_guidelines'], "Guidelines para 3 (family = husband, wife and minor children who own cultivable land per land records); Revised FAQ Q16-Q18 (land must be in own name; tenant farmers and cultivators of parents' land not eligible)")
Q['k_how']['source'] = src_(['pmk_guidelines', 'pmk_home'], PG + " para 5.2 and 5.3.3: cut-off 01.02.2019; inheritance after death can qualify; sale, gift or partition deed transferees do not. Portal 'Important Note' (12 Dec 2026) still lists land acquired after 01-02-2019 as an exclusion.",
                           note="Para 5.2 says the cut-off applies 'for the next 5 years', which would have ended in 2024, but the current portal still applies it, so it is kept.")
Q['k_inst']['source'] = src_(['pmk_home', 'pmk_guidelines'], PH + ' item 1 / guidelines para 4.1(a): all institutional land holders')
Q['k_post']['source'] = src_(['pmk_home', 'pmk_guidelines'], PH + ' / guidelines para 4.1(b)(i)-(ii): former and present holders of constitutional posts, Ministers, MPs, MLAs, MLCs, Mayors, District Panchayat chairpersons')
Q['k_govt']['source'] = src_(['pmk_home', 'pmk_guidelines'], PH + ' / guidelines para 4.1(b)(iii)-(iv): serving or retired officers and employees of Central/State government, PSEs and local bodies (excluding MTS / Class IV / Group D); pensioners with pension of ₹10,000 or more a month',
                            note='The question asks about "serving or retired" employees, a wider net than the ₹10,000 pension line; the office decides borderline cases.')
Q['k_tax']['source'] = src_(['pmk_home', 'pmk_guidelines'], PH + ' / guidelines para 4.1(b)(v): persons who paid income tax in the last assessment year')
Q['k_prof']['source'] = src_(['pmk_home', 'pmk_guidelines'], PH + ' / guidelines para 4.1(b)(vi): registered, practising doctors, engineers, lawyers, chartered accountants, architects')
Q['k_nri']['source'] = src_(['pmk_guidelines'], PG + ' para 4.1(c): NRI landholding families are excluded for new beneficiaries', note='Not repeated in the portal home page text; guidelines are the 2020 revision.')
Q['k_dup']['source'] = src_(['pmk_home', 'pmk_guidelines'], "Portal 'Important Note': benefits withheld where more than one family member (husband and wife, adult and minor) receives it; guidelines para 3 (one benefit per family)")
O = {o['id']: o for o in pk['outcomes']}
O['no_land']['source'] = src_(['pmk_faq', 'pmk_guidelines'], 'Revised FAQ Q17-Q18; guidelines para 3 and 5.1: benefit goes only to families whose names are in the land records')
O['no_land']['reasons'][0]['source'] = O['no_land']['source']
O['excluded']['source'] = src_(['pmk_home', 'pmk_guidelines'], PH + ' and guidelines paras 4.1, 5.2, 5.3.3 (each reason below carries its own section)')
ex = ['k_how', 'k_inst', 'k_post', 'k_govt', 'k_tax', 'k_prof', 'k_nri', 'k_dup']
for r, k in zip(O['excluded']['reasons'], ex): r['source'] = Q[k]['source']
O['unsure']['source'] = src_(['pmk_guidelines'], 'Any "I don\'t know" on an exclusion question is sent to the Raitha Samparka Kendra / taluk office (checker design; exclusion list from guidelines para 4.1)')
O['unsure']['reasons'][0]['source'] = O['unsure']['source']
O['eligible']['source'] = src_(['pmk_guidelines', 'pmk_faq', 'pmk_home'], 'Guidelines para 3-5; Revised FAQ Q10 (all landholding families, no limit on holding size); portal Scheme Exclusion list')
O['eligible']['reasons'][0]['source'] = O['eligible']['source']
pk['notices'][0]['source'] = src_(['pmk_home'], "Portal home page 'Important Note' and the banner 'eKYC is MANDATORY for PMKISAN Registered Farmers' (read 12 Dec 2026)")
pk['notices'][1]['source'] = src_(['pmk_guidelines'], PG + ' para 5.3.3(i) and 5.3.4: inheritance after the owner\'s death qualifies if otherwise eligible; land records should be updated')
pk['benefit']['source'] = src_(['pmk_home'], "Portal home page: ₹6,000 a year in three equal instalments by DBT; 'The Hon'ble Prime Minister has released the 24th installment ... on 30th October 2026'")
pk['benefit']['as_of'] = CHK
for dd, (sec) in zip(pk['documents'], [
        'Revised FAQ Q20(ii) (Aadhaar number is part of the mandatory information); FRUITS FAQ: Aadhaar number needed to register',
        'Revised FAQ Q16-Q19 (benefit follows the State land records); FRUITS FAQ: RTC (land details) needed to register as a landowner',
        'Revised FAQ Q20(iii) and Q26 (bank account number and IFSC are compulsory); guidelines: payment on the Aadhaar-seeded database',
        'Portal home page (eKYC mandatory); Revised FAQ Q20(iv) (mobile number advised); FRUITS FAQ: OTP goes to the Aadhaar-linked mobile',
        'FRUITS FAQ: registration at the Raitha Samparka Kendra or taluk Horticulture office, or online by Citizen Login']):
    dd['source'] = src_(dd['sources'], sec)
# doc 2: remove unverified 'in the farmer's own name'
pk['documents'][2]['text'] = {'en': 'Bank account number and IFSC (Aadhaar-seeded account)',
                              'kn': 'ಬ್ಯಾಂಕ್ ಖಾತೆ ಸಂಖ್ಯೆ ಮತ್ತು IFSC (ಆಧಾರ್ ಜೋಡಣೆಯಾದ ಖಾತೆ)', 'hi': 'बैंक खाता नंबर और IFSC (आधार से जुड़ा खाता)'}
pk['documents'][2]['source']['status'] = 'changed'
pk['documents'][2]['source']['note'] = "Removed 'in the farmer's own name': the FAQ and guidelines we read do not say that."
pk['apply']['source'] = src_(['pmk_faq', 'pmk_guidelines', 'fruits_faq', 'pmk_home'], "FRUITS FAQ (register at RSK / taluk Horticulture office or Citizen Login); guidelines para 4.2 (self-declaration on exclusions, State verifies); portal: eKYC mandatory, Know Your Status")
for h in pk['apply']['helplines']:
    h['sources'] = ['pib_pmk_helpline']
    h['source'] = src_(['pib_pmk_helpline'], "PIB release of 22 Feb 2020: 'Farmers can dial 1800-11-5526 or 155261'", status='verified',
                       note='Only a 2020 government release lists these numbers; the portal Contacts page (12 Dec 2026) does not. Kept because they are official office-level numbers; confirm before relying on them.')

# ---------- old-age pension ----------
op = S['old_age_pension']
Q = {q['id']: q for q in op['questions']}
SSI = "Seva Sindhu 'Indira Gandhi National Old Age Pension': Eligibility 'Below Poverty line, aged above 60 years'"
SSS = "Seva Sindhu 'Sandhya Suraksha Yojane': Eligibility 'People Below Poverty line / family income below Rs 20,000 per annum, age above 65 years'"
Q['p_karnataka']['source'] = src_(['sevasindhu_ignoaps', 'sevasindhu_sandhya'], 'Seva Sindhu is the Karnataka Government service portal for both pensions')
Q['p_age']['source'] = src_(['pib_nsap', 'sevasindhu_ignoaps', 'sevasindhu_sandhya'], 'PIB 7 Nov 2025 (IGNOAPS: aged 60 and above); ' + SSI + '; ' + SSS,
                           note="Seva Sindhu says 'above 60' / 'above 65'; PIB says '60 years and above' and the Karnataka pension table starts a band at 65. The checker treats 60 and 65 as eligible; the office decides edge cases.")
Q['p_other']['source'] = src_(['rcb_social_security'], "Social Security Schemes page, Sandhya Suraksha provisions: 'Not receiving any kind of pension from a public / private source'; same for Indira Gandhi National Old Age Pension", status='changed',
                             note='Source is an older, undated, machine-translated page. Outcome changed from "probably not eligible" to "check at the office".')
Q['p_bpl']['source'] = src_(['pib_nsap', 'sevasindhu_ignoaps'], 'PIB 7 Nov 2025: IGNOAPS is for families below the poverty line; Seva Sindhu lists the Ration Card among the documents',
                           note="Using a BPL (Priority Household / Antyodaya) ration card as the test for 'BPL family' is the checker's reading, not a sentence in the official text; the notice sends non-BPL answers to the Nadakacheri.")
Q['p_work']['source'] = src_(['rcb_social_security'], "Social Security Schemes page, 'Sandhya Suraksha Scheme': small farmers, very small farmers, agricultural labourers, weavers, fishermen, unorganised sector workers (not those under the Building and Other Construction Workers Act)",
                            status='verified', note='Older, undated, machine-translated page. The current Seva Sindhu page does not list the groups.')
Q['p_income']['source'] = src_(['sevasindhu_sandhya', 'rcb_social_security'], SSS + '; Social Security Schemes page: combined income of husband and wife not above Rs 20,000',
                              status='unverifiable', note='Both official pages show ₹20,000, but newspapers (19 to 23 Aug 2026) report a Revenue Department order of 19 Aug 2026 raising the social-security pension income ceiling from ₹32,000 to ₹1.20 lakh. We could not find the order or an updated official page, so ₹20,000 to ₹1.20 lakh is sent to the office.')
O = {o['id']: o for o in op['outcomes']}
O['not_karnataka']['source'] = Q['p_karnataka']['source']; O['not_karnataka']['reasons'][0]['source'] = Q['p_karnataka']['source']
O['too_young']['source'] = Q['p_age']['source']; O['too_young']['reasons'][0]['source'] = Q['p_age']['source']
# other_pension: changed rule
O['other_pension']['verdict'] = 'check_at_office'
O['other_pension']['label'] = {'en': 'Check at the Nadakacheri / taluk office: you said you already receive another pension', **TR['T3']}
O['other_pension']['reasons'][0]['text'] = {'en': 'An older official page says people who receive another pension, public or private, are not eligible. The pages we could check today do not say how this applies to each kind of pension, so the office should decide.', **TR['T4']}
O['other_pension']['reasons'][0]['sources'] = ['rcb_social_security']
O['other_pension']['source'] = Q['p_other']['source']; O['other_pension']['reasons'][0]['source'] = Q['p_other']['source']
O['ignoaps']['source'] = src_(['pib_nsap', 'sevasindhu_ignoaps'], 'PIB 7 Nov 2025 (IGNOAPS: 60 and above, BPL family); ' + SSI,
                             note="IGNOAPS is renamed Pradhan Mantri Vridhavastha Pension Yojana (Cabinet, 14 Oct 2026); eligibility continues 'in its existing form'.")
O['ignoaps']['reasons'][0]['source'] = O['ignoaps']['source']
O['sandhya']['source'] = src_(['sevasindhu_sandhya', 'rcb_social_security'], SSS + '; groups and combined income of Rs 20,000 from the Social Security Schemes page')
O['sandhya']['reasons'][0]['source'] = O['sandhya']['source']
O['income_mid']['source'] = Q['p_income']['source']; O['income_mid']['reasons'][0]['source'] = Q['p_income']['source']
O['bpl_unsure']['source'] = Q['p_bpl']['source']; O['bpl_unsure']['reasons'][0]['source'] = Q['p_bpl']['source']
O['income_unsure']['source'] = src_(['sevasindhu_sandhya'], 'Seva Sindhu lists the Income Certificate among the documents; income is decided from it')
O['income_unsure']['reasons'][0]['source'] = O['income_unsure']['source']
O['default_not']['source'] = src_(['sevasindhu_ignoaps', 'sevasindhu_sandhya'], SSI + '; ' + SSS, note='Catch-all: not BPL and not within the Sandhya Suraksha conditions as written on the pages we read.')
O['default_not']['reasons'][0]['source'] = O['default_not']['source']
op['notices'][0]['source'] = src_(['sevasindhu_ignoaps'], 'Seva Sindhu IGNOAPS page lists the Ration Card among documents; BPL status is decided by the department (checker note)')
op['notices'][1]['source'] = src_(['pmindia_nsap'], "PMO news update 14 Oct 2026: NSAP continues 2026-27 to 2030-31; IGNOAPS renamed 'Pradhan Mantri Vridhavastha Pension Yojana'; old-age pension continues 'in its existing form'")
# benefit
items = op['benefit']['items']
items[1] = {'en': "Karnataka Government publication (20 May 2025): the total monthly old-age pension is ₹600 for ages 60 to 64 and ₹1,200 for ages 65 to 79 (₹200 from the Centre plus the State's share). It gives no figure for age 80 and above; confirm the current amount at the office.", **TR['T5']}
op['benefit']['sources'] = ['pib_nsap', 'gok_pension_table', 'sevasindhu_sandhya']
op['benefit']['as_of'] = CHK
op['benefit']['source'] = src_(['pib_nsap', 'gok_pension_table', 'sevasindhu_sandhya'], "PIB 7 Nov 2025 (Rs 200 / Rs 500 central assistance); Government of Karnataka 'Two Years of Governance' pension table (60-64: ₹600, 65-79: ₹1,200); Seva Sindhu Sandhya page gives no amount", status='changed',
                              note="The ₹600 / ₹1,000 figures came from an undated Department for the Welfare of Disabled and Senior Citizens PDF (created Feb 2021) and are replaced. Sandhya Suraksha's own amount is not on any official page we could read.")
for dd in op['documents']:
    dd['source'] = src_(['sevasindhu_ignoaps', 'sevasindhu_sandhya'], "Seva Sindhu 'Document to be submitted with Application' list (the husband's death certificate item is for widows and is not shown)")
op['apply']['also'] = []
op['apply']['source'] = src_(['sevasindhu_sandhya_pdf', 'sevasindhu_ignoaps', 'sevasindhu_sandhya'], "Directorate of Social Security and Pensions guide, steps 1-20 (apply online on Seva Sindhu, Aadhaar OTP e-sign, track with the Application Reference Number); Seva Sindhu: fee nil, service charge Rs 32 at Grama One / Bangalore One / Karnataka One, service time 45 days", status='changed',
                            note="The NSAP portal (nsap.nic.in) link was removed: it did not load on 10 or 12 Dec 2026 (connection error / HTTP 500), so it cannot be verified. The words 'Nadakacheri / Atalji Janasnehi Kendra' do not appear on the official pages we read; they are the usual local names for the taluk service counter.")
d['schemes'] = list(S.values())
json.dump(d, open(path, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
print('ok')
