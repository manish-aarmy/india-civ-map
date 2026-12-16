// Vendored unchanged from /workspace/civi/my-district-helpline/src/tools.js (Twilio helpline, same author), copied 2026-12-10 (uncommitted).
// Keep in sync: the phone line and the chat use the same lookups and the same safety rules.
// The only things the voice agent can "know": read-only lookups into the public
// My District data. Every fact carries its source and year.
// Privacy and safety rules are enforced HERE, not just in the prompt:
//   - government data only (fields come straight from My District, which cites each source)
//   - no caste, religion or crime data (sanitize() drops such keys even if they appear upstream)
//   - office-level contacts only: no officer names, no personal phone numbers or emails

import { DistrictResolver } from './helpline-resolve.js';

export const SOURCE_LABELS = {
  census_pca: 'Census of India 2011',
  jjm_j17: 'Jal Jeevan Mission dashboard, Ministry of Jal Shakti',
  nfhs6_scorecard: 'National Family Health Survey 6, 2023-24 (provisional)',
  plfs2025: 'Periodic Labour Force Survey 2025, Ministry of Statistics (district estimate)',
  imd_district_rain: 'India Meteorological Department',
  rbi_bank_branches: 'Reserve Bank of India',
  niti_adp: 'NITI Aayog',
  upag_crops: 'Ministry of Agriculture (UPAg)',
};

const BLOCKED_KEY = /caste|religio|crime|\bsc_|\bst_|scheduled|minority|muslim|hindu|christian|sikh|jain|buddhist|police_case|fir/i;
const PHONE = /(?:\+?91[\s-]?)?(?:\d[\s-]?){10,}/g;     // 10+ digit numbers (mobiles, landlines with STD)
const EMAIL = /[\w.+-]+@[\w-]+(\.[\w-]+)+/g;

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** "07/12/2026" or "09-Dec-2026" -> "7 December 2026" (dates are day-first in Indian government data) */
export function spokenDate(s) {
  const m = String(s).match(/^(\d{1,2})[/-](\d{1,2}|[A-Za-z]{3})[/-](\d{4})$/);
  if (!m) return s;
  const mon = /\d/.test(m[2]) ? MONTHS[Number(m[2]) - 1] : MONTHS.find(x => x.startsWith(m[2][0].toUpperCase() + m[2].slice(1).toLowerCase()));
  return mon ? `${Number(m[1])} ${mon} ${m[3]}` : s;
}

/** Recursively drop blocked keys and scrub phone numbers / emails from strings. */
export function sanitize(v) {
  if (Array.isArray(v)) return v.map(sanitize);
  if (v && typeof v === 'object') {
    const out = {};
    for (const [k, x] of Object.entries(v)) if (!BLOCKED_KEY.test(k)) out[k] = sanitize(x);
    return out;
  }
  if (typeof v === 'string') return v.replace(EMAIL, '[email removed]').replace(PHONE, m => (m.replace(/\D/g, '').length >= 10 ? '[number removed]' : m));
  return v;
}

const POSTS = { collector: 'District Collector / Deputy Commissioner (Collectorate)', sp: 'Superintendent of Police (district police office)', judge: 'Principal District and Sessions Judge (District Court)' };

export class HelplineTools {
  /** @param {import('./data.js').DataSource} data */
  constructor(data) { this.data = data; this.resolver = null; }

  async ready() {
    if (!this.resolver) this.resolver = new DistrictResolver(await this.data.districtIndex());
    return this;
  }

  /** Tool: find_district */
  async findDistrict({ query, state } = {}) {
    await this.ready();
    const r = this.resolver.resolve(query, state);
    if (r.status === 'not_found' && r.state) {
      const l = this.resolver.listDistricts(r.state);
      return { status: 'need_district', state: r.state, districts_in_state: l.districts.map(d => d.name), hint: 'Ask which district in this State.' };
    }
    return r;
  }

  async listDistricts({ state }) { await this.ready(); return this.resolver.listDistricts(state) || { status: 'state_not_found' }; }

  /** Tool: get_indicators — a handful of the most useful numbers, each with source + year. */
  async getIndicators({ code }) {
    const d = await this.data.district(code);
    const items = [];
    const add = (id, label, value, unit, source, year, extra) => { if (value !== undefined && value !== null && value !== '') items.push({ id, label, value, unit, source, year, ...extra }); };
    const c = d.census_2011 || {};
    add('population', 'Population', c.population, 'people', SOURCE_LABELS.census_pca, '2011');
    add('literacy', 'Literacy rate (age 7 and above)', c.literacy_rate_7plus_pct, '%', SOURCE_LABELS.census_pca, '2011');
    const j = d.jal_jeevan_mission;
    if (j) add('tap', 'Rural households with a tap water connection', j.tap_pct, '%', SOURCE_LABELS.jjm_j17, `as on ${spokenDate(j.as_on)}`);
    const nf = d.nfhs?.values || {};
    const nfl = { elec: 'Population in households with electricity', inst: 'Births in a hospital or health facility', vacc: 'Children 12-23 months fully vaccinated', stunt: 'Children under 5 who are stunted', wnet: 'Women 15-49 who have ever used the internet' };
    for (const [k, label] of Object.entries(nfl)) if (nf[k] && nf[k].nfhs6_2023_24 != null) add(k, label, nf[k].nfhs6_2023_24, '%', SOURCE_LABELS.nfhs6_scorecard, '2023-24', nf[k].low_sample ? { caution: 'small sample' } : undefined);
    const p = d.plfs_2025;
    if (p && p.ur != null) add('unemp', 'Unemployment rate', p.ur, '%', SOURCE_LABELS.plfs2025, '2025', { caution: p.ur_rse40 ? 'estimate, high error margin' : 'estimate' });
    const r = d.rain_since_oct1;
    if (r) add('rain', 'Rainfall since 1 October, percent above (+) or below (-) normal', r.departure_pct, '%', SOURCE_LABELS.imd_district_rain, String(r.period).split(' to ').map(spokenDate).join(' to '));
    const b = d.bank_branches;
    if (b) add('bank', 'Bank branches per lakh people', b.per_lakh_people, 'branches', SOURCE_LABELS.rbi_bank_branches, `as of ${spokenDate(b.as_of)}`);
    add('niti', 'NITI Aayog Aspirational District', d.niti_aspirational_district ? 'yes' : 'no', '', SOURCE_LABELS.niti_adp, 'list of 112 districts');
    return sanitize({ district: d.name, state: d.state, page: d.url, indicators: items, notice: d.notice });
  }

  /** Tool: get_offices — office-level contacts only. */
  async getOffices({ code }) {
    const d = await this.data.district(code);
    const ct = (await this.data.contacts(d.state_code))?.d?.[String(code)] || {};
    const links = d.official_links || {};
    const offices = (ct.o || []).map(o => ({ office: POSTS[o.p] || o.t, listed_on: o.u })); // titles only, never names
    if (!(ct.o || []).some(o => o.p === 'collector')) offices.unshift({ office: POSTS.collector, listed_on: links.whos_who || links.district_website || null });
    return sanitize({
      district: d.name, state: d.state,
      offices,
      district_website: links.district_website || ct.h || null,
      whos_who_page: links.whos_who || ct.w || null,
      district_courts: (links.district_courts || []).slice(0, 2),
      lok_sabha_constituencies: (ct.mp || []).map(m => m.pc),
      note: 'Office names only. Phone numbers and officer names are on the official Who\'s Who page; check there, they change often.',
      source: 'District administration websites (NIC) and the Integrated Government Online Directory, via My District',
      page: d.url,
    });
  }

  /** Tool: get_grievance_routes */
  async getGrievanceRoutes({ code }) {
    const d = await this.data.district(code);
    const act = await this.data.act();
    const st = act.griev?.[String(d.state_code)];
    return sanitize({
      district: d.name, state: d.state,
      central: { name: 'CPGRAMS (Centralised Public Grievance Redress and Monitoring System)', url: act.cpgrams, for: 'Central ministries and departments; it can also forward complaints to State governments.' },
      state_portal: st ? { name: st[0], url: st[1] } : (d.official_links?.state_grievance_portal ? { name: 'State grievance portal', url: d.official_links.state_grievance_portal } : null),
      steps: [
        'Register on the portal with your mobile number.',
        'Pick the department your problem is about and describe it in a few lines: what, where, since when.',
        'Note down the registration number you get, and use it to track the complaint.',
        'If the reply does not solve it, CPGRAMS lets you file an appeal on the same complaint.',
      ],
      checked: act.checked,
      source: 'DARPG (CPGRAMS) and State Government portals, via My District',
      page: d.url,
    });
  }

  /** Tool: get_rti_steps — RTI Act 2005 basics + this State's portal if listed. */
  async getRtiSteps({ code }) {
    const d = await this.data.district(code);
    const act = await this.data.act();
    const stateRti = act.rti?.[String(d.state_code)] || null;
    return sanitize({
      district: d.name, state: d.state,
      steps: [
        'Write a short application to the Public Information Officer (PIO) of the office that holds the information, for example the Collectorate, the Block Development Office or the Tehsil office.',
        'List exactly what information or documents you want. You do not have to give a reason (Section 6(2)).',
        'Fee: Rs 10 for Central Government offices. For State and district offices the State\'s RTI rules set the fee; it is Rs 10 in most States, but check. BPL card holders pay no fee (Section 7(5)).',
        'Send it by Speed Post or registered post, or hand it in, and keep a copy and the receipt.',
        'The PIO must reply within 30 days, or 48 hours if it concerns someone\'s life or liberty (Section 7(1)).',
        'No reply, or not satisfied? File a first appeal with the First Appellate Authority of the same office within 30 days. A second appeal goes to the State Information Commission within 90 days (Section 19).',
      ],
      online: { central_offices_only: act.rti_central, state_portal: stateRti },
      writer: `${d.url}#rti`,
      source: 'Right to Information Act, 2005 and RTI Rules, 2012 (DoPT), via My District. Not legal advice.',
      page: d.url,
    });
  }

  /** Tool: find_schemes — filter the curated list (caste/religion-based schemes are excluded upstream). */
  async findSchemes({ code, occupation = 'any', gender = 'any', age, area = 'any', limit = 4 } = {}) {
    const d = code ? await this.data.district(code) : null;
    const { meta, s } = await this.data.schemes();
    const occ = String(occupation || 'any').toLowerCase();
    const list = s.filter(x =>
      (x.lvl === 'central' || (d && (x.st || []).includes(d.state_code))) &&
      (occ === 'any' || x.occ.includes(occ) || x.occ.includes('any')) &&
      (x.g === 'any' || gender === 'any' || x.g === String(gender)[0]) &&
      (x.area === 'any' || area === 'any' || x.area === area) &&
      (age == null || (age >= x.age[0] && age <= x.age[1])));
    // occupation-specific schemes first, then state schemes, then general ones
    list.sort((a, b) => (b.occ.includes(occ) - a.occ.includes(occ)) || ((b.lvl === 'state') - (a.lvl === 'state')));
    return sanitize({
      district: d?.name, state: d?.state, total_matches: list.length,
      schemes: list.slice(0, limit).map(x => ({ id: x.id, name: x.n, name_hi: x.hi, what: x.what, who: x.who, apply: x.apply, url: x.url, kn: x.kn, hi_text: x.hi_text })),
      caution: meta.caution, more: meta.more, checked: meta.checked,
      source: 'Official scheme websites and myScheme (NeGD, MeitY), via My District',
    });
  }
}

/** OpenAI-style tool (function) definitions. */
export const TOOL_DEFS = [
  { name: 'find_district', description: 'Find an Indian district from what the caller said (any spelling or script). Returns code, or options to ask about, or a list of districts if only a State was named.', parameters: { type: 'object', properties: { query: { type: 'string', description: 'District name as said by the caller, transliterated to English if possible' }, state: { type: 'string', description: 'State, if the caller mentioned one' } }, required: ['query'] } },
  { name: 'get_indicators', description: 'Key government statistics for a district, each with its source and year.', parameters: { type: 'object', properties: { code: { type: 'integer' } }, required: ['code'] } },
  { name: 'get_offices', description: 'Which district offices to contact (office names and official web pages only).', parameters: { type: 'object', properties: { code: { type: 'integer' } }, required: ['code'] } },
  { name: 'get_grievance_routes', description: 'How to file a complaint: CPGRAMS and the State grievance portal, with steps.', parameters: { type: 'object', properties: { code: { type: 'integer' } }, required: ['code'] } },
  { name: 'get_rti_steps', description: 'How to file a Right to Information (RTI) application for offices in this district.', parameters: { type: 'object', properties: { code: { type: 'integer' } }, required: ['code'] } },
  { name: 'find_schemes', description: 'Government schemes that may apply. Ask the caller occupation (farmer, worker, student, vendor, artisan, business, homemaker, jobseeker, retired), and optionally age, gender (f/m), area (rural/urban). Never ask caste or religion.', parameters: { type: 'object', properties: { code: { type: 'integer' }, occupation: { type: 'string' }, gender: { type: 'string' }, age: { type: 'integer' }, area: { type: 'string', enum: ['rural', 'urban', 'any'] } }, required: ['code'] } },
];

export async function runTool(tools, name, args) {
  const map = { find_district: 'findDistrict', get_indicators: 'getIndicators', get_offices: 'getOffices', get_grievance_routes: 'getGrievanceRoutes', get_rti_steps: 'getRtiSteps', find_schemes: 'findSchemes' };
  if (!map[name]) return { error: `unknown tool ${name}` };
  try { return await tools[map[name]](args || {}); } catch (e) { return { error: `lookup failed: ${e.message}` }; }
}
