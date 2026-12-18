// The chat agent's tools: read-only lookups over My District's own published data.
// Every fact returned carries the dataset it came from and its year/date, so the answer can cite it.
// Safety rules live HERE (and in guards.js), not only in a prompt:
//   - only the repo's own JSON (api/v1, data/act.json, data/schemes.json, data/contact for office pages)
//   - no caste, religion, crime or affidavit data (sanitize() drops such keys; such topics are refused upstream)
//   - office-level contacts only: no officer or MP names, no personal phone numbers or emails
// The base lookups are shared with the Twilio helpline (helpline-tools.js, vendored unchanged).

import { HelplineTools, sanitize, spokenDate } from './helpline-tools.js';

// Like the helpline's sanitize(), but leaves https:// URLs from the repo's own data intact
// (some official file URLs contain long digit runs that are not phone numbers).
function clean(v) {
  if (Array.isArray(v)) return v.map(clean);
  if (v && typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) { const s = sanitize({ [k]: 0 }); if (k in s) o[k] = clean(x); } return o; }
  if (typeof v === 'string' && /^https:\/\/[^\s@]+$/.test(v)) return v;
  return sanitize(v);
}

/** Dataset id -> short citation label and how to read its year. URLs come from api/v1/meta.json at runtime. */
export const DATASETS = {
  census_pca: { label: 'Census of India 2011 (ORGI, Primary Census Abstract)', year: () => '2011' },
  census_landuse: { label: 'Census of India 2011 land use (via SoI/GSI, NWDP)', year: () => '2011' },
  plfs2025: { label: 'Periodic Labour Force Survey 2025 district estimates (NSO, MoSPI)', year: () => '2025' },
  upag_crops: { label: 'District crop production (DES, Ministry of Agriculture, UPAg)', year: d => d?.crops?.year || '' },
  jjm_j17: { label: 'Jal Jeevan Mission dashboard (Ministry of Jal Shakti)', year: d => d?.jal_jeevan_mission?.as_on ? `as on ${spokenDate(d.jal_jeevan_mission.as_on)}` : '' },
  nfhs6_scorecard: { label: 'National Family Health Survey 6 district fact sheet (MoHFW/IIPS, provisional)', year: () => '2023-24' },
  imd_district_rain: { label: 'India Meteorological Department district rainfall', year: d => d?.rain_since_oct1?.period ? String(d.rain_since_oct1.period).split(' to ').map(spokenDate).join(' to ') : '' },
  rbi_bank_branches: { label: 'Reserve Bank of India, DBIE banking outlet data', year: d => d?.bank_branches?.as_of ? `as of ${spokenDate(d.bank_branches.as_of)}` : '' },
  niti_adp: { label: 'NITI Aayog list of 112 Aspirational Districts', year: () => 'current list' },
  asi_cpm: { label: 'Archaeological Survey of India list of centrally protected monuments', year: () => 'current list' },
  cpcb_caaqms: { label: 'CPCB continuous air quality monitoring station list', year: () => 'current list' },
  ddp_states: { label: 'District Domestic Product, State Directorates of Economics & Statistics', year: d => d?.gddp ? `${d.gddp.year}, ${d.gddp.est}` : '' },
};

const NF = {
  elec: ['Population in households with electricity', 'electricity|power|bijli|बिजली'],
  water: ['Population in households with an improved drinking-water source', 'drinking water|improved water|पेयजल'],
  ins: ['Households with a member covered by health insurance', 'insurance|bima|बीमा'],
  hhbank: ['Households with a member having a bank or post office account', 'household bank|post office account'],
  fsch: ['Females 6+ who ever attended school', 'girls school|female school|attended school'],
  w10: ['Women 15-49 with 10+ years of schooling', 'women school|women education|10 years'],
  wnet: ['Women 15-49 who have ever used the internet', 'internet|online'],
  inst: ['Institutional births (in a hospital or health facility)', 'institutional birth|hospital birth|delivery|प्रसव'],
  vacc: ['Children 12-23 months fully vaccinated', 'vaccin|immuni|टीका'],
  stunt: ['Children under 5 who are stunted', 'stunt|malnutrition|nutrition|कुपोषण'],
  wbank: ['Women 15-49 with a bank account they use', 'women bank'],
};

/** Every number the chat can quote. get(d) -> value or undefined. */
export const METRICS = [
  { id: 'population', label: 'Population', unit: 'people', src: 'census_pca', get: d => d.census_2011?.population, kw: 'population|people|aabadi|जनसंख्या|आबादी|लोकसंख्या|மக்கள்தொகை|జనాభా|জনসংখ্যা' },
  { id: 'households', label: 'Households', unit: 'households', src: 'census_pca', get: d => d.census_2011?.households, kw: 'households|ghar|परिवार' },
  { id: 'literacy', label: 'Literacy rate (age 7+)', unit: '%', src: 'census_pca', get: d => d.census_2011?.literacy_rate_7plus_pct, kw: 'litera|saksharta|साक्षरता|எழுத்தறிவு|అక్షరాస్యత|সাক্ষরতা' },
  { id: 'urban_population', label: 'Urban population', unit: 'people', src: 'census_pca', get: d => d.census_2011?.urban_population, kw: 'urban|शहरी' },
  { id: 'area', label: 'Area', unit: 'km²', src: 'census_pca', get: d => d.census_2011?.area_km2, kw: 'area|size|क्षेत्रफल' },
  { id: 'density', label: 'Population density', unit: 'people per km²', src: 'census_pca', get: d => d.census_2011?.density_per_km2, kw: 'density|घनत्व' },
  { id: 'non_farm', label: 'Workers outside farming (share of all workers)', unit: '%', src: 'census_pca', get: d => d.census_2011?.non_farm_worker_share_pct, kw: 'non.?farm|workers' },
  { id: 'tap', label: 'Rural households with a tap water connection (Jal Jeevan Mission)', unit: '%', src: 'jjm_j17', get: d => d.jal_jeevan_mission?.tap_pct, kw: 'tap|nal|jal jeevan|water|paani|pani|पानी|नल|पाणी|குடிநீர்|నీరు|জল|ನಲ್ಲಿ ನೀರು|ನಳ್ಳಿ ನೀರು|ನೀರಿನ ಸಂಪರ್ಕ' },
  { id: 'unemployment', label: 'Unemployment rate (PLFS estimate)', unit: '%', src: 'plfs2025', get: d => d.plfs_2025?.ur, caution: d => (d.plfs_2025?.ur_rse40 ? 'estimate with a high error margin' : 'survey estimate'), kw: 'unemploy|jobless|berozgar|बेरोज़गार|बेरोजगार|job|rozgar|रोजगार|employment|வேலையின்மை|నిరుద్యోగ|বেকার' },
  { id: 'lfpr', label: 'Labour force participation rate (PLFS estimate)', unit: '%', src: 'plfs2025', get: d => d.plfs_2025?.lfpr, kw: 'labour force|lfpr|participation' },
  { id: 'neet', label: 'Youth 15-29 not in education, employment or training (PLFS estimate)', unit: '%', src: 'plfs2025', get: d => d.plfs_2025?.neet1529, kw: 'neet|youth|युवा' },
  ...Object.entries(NF).map(([k, [label, kw]]) => ({ id: 'nfhs_' + k, label: label + ' (NFHS-6)', unit: '%', src: 'nfhs6_scorecard', get: d => d.nfhs?.values?.[k]?.nfhs6_2023_24, prev: d => d.nfhs?.values?.[k]?.nfhs5_2019_21, caution: d => (d.nfhs?.values?.[k]?.low_sample ? 'small sample (25-49 cases)' : undefined), kw })),
  { id: 'rain', label: 'Rainfall since 1 October vs normal (+ above, - below)', unit: '%', src: 'imd_district_rain', get: d => d.rain_since_oct1?.departure_pct, extra: d => d.rain_since_oct1 ? `${d.rain_since_oct1.actual_mm} mm actual vs ${d.rain_since_oct1.normal_mm} mm normal` : undefined, kw: 'rain|barish|baarish|बारिश|वर्षा|पाऊस|மழை|వర్షం|বৃষ্টি' },
  { id: 'bank', label: 'Bank branches per lakh people', unit: 'branches', src: 'rbi_bank_branches', get: d => d.bank_branches?.per_lakh_people, extra: d => d.bank_branches ? `${d.bank_branches.count} branches; rank ${d.bank_branches.rank_in_state} of ${d.bank_branches.of} in the State` : undefined, kw: 'bank|बैंक|வங்கி|బ్యాంక్|ব্যাংক' },
  { id: 'rice', label: 'Rice production', unit: 'lakh tonnes', src: 'upag_crops', get: d => d.crops?.rice, kw: 'rice|paddy|chawal|धान|चावल' },
  { id: 'wheat', label: 'Wheat production', unit: 'lakh tonnes', src: 'upag_crops', get: d => d.crops?.wheat, kw: 'wheat|gehu|गेहूं' },
  { id: 'sugarcane', label: 'Sugarcane production', unit: 'lakh tonnes', src: 'upag_crops', get: d => d.crops?.sugarcane, kw: 'sugarcane|ganna|गन्ना' },
  { id: 'cotton', label: 'Cotton production', unit: 'lakh tonnes', src: 'upag_crops', get: d => d.crops?.cotton, kw: 'cotton|kapas|कपास' },
  { id: 'irrigated', label: 'Net sown area that is irrigated', unit: '%', src: 'census_landuse', get: d => d.land_use?.irrigated_share_pct, kw: 'irrigat|sinchai|सिंचाई' },
  { id: 'gddp_pc', label: 'Per-person district domestic product (current prices)', unit: '₹ per person', src: 'ddp_states', get: d => d.gddp?.pc, kw: 'income|gdp|gddp|per capita|आय' },
  { id: 'monuments', label: 'Centrally protected monuments', unit: 'monuments', src: 'asi_cpm', get: d => d.asi_protected_monuments?.count, kw: 'monument|heritage|smarak|स्मारक' },
  { id: 'aq_stations', label: 'Air quality monitoring stations in the district', unit: 'stations', src: 'cpcb_caaqms', get: d => d.air_quality_station?.stations_in_district, extra: d => d.air_quality_station?.stations_in_district === 0 ? `nearest: ${d.air_quality_station.nearest}, ${d.air_quality_station.km} km` : undefined, kw: 'air|pollution|aqi|प्रदूषण|हवा' },
  { id: 'aspirational', label: 'NITI Aayog Aspirational District', unit: '', src: 'niti_adp', get: d => (d.niti_aspirational_district ? 'yes' : 'no'), kw: 'aspirational|niti' },
];
export const METRIC_BY_ID = Object.fromEntries(METRICS.map(m => [m.id, m]));

/** Summary fields in api/v1/districts.json, usable for ranking across all districts without 790 fetches. */
export const RANKABLE = {
  population: { field: 'population_2011', label: 'Population', unit: 'people', src: 'census_pca', year: '2011' },
  literacy: { field: 'literacy_rate_pct', label: 'Literacy rate (age 7+)', unit: '%', src: 'census_pca', year: '2011' },
  tap: { field: 'tap_water_pct', label: 'Rural households with a tap water connection', unit: '%', src: 'jjm_j17', year: 'latest JJM dashboard reading in the data' },
  nfhs_elec: { field: 'nfhs6_electricity_pct', label: 'Population in households with electricity (NFHS-6)', unit: '%', src: 'nfhs6_scorecard', year: '2023-24' },
  bank: { field: 'bank_branches_per_lakh', label: 'Bank branches per lakh people', unit: 'branches', src: 'rbi_bank_branches', year: 'latest RBI DBIE reading in the data' },
  rain: { field: 'rain_departure_pct', label: 'Rainfall since 1 October vs normal', unit: '%', src: 'imd_district_rain', year: 'current season in the data' },
};

const OFFICE_KINDS = {
  collectorate: 'Office of the District Collector / Deputy Commissioner (Collectorate)',
  block: 'Block Development Office',
  tehsil: 'Tehsil / Taluka office',
  municipal: 'Municipal corporation / council office',
  panchayat: 'Gram Panchayat office',
  other: 'the office that holds the information',
};

export class ChatTools extends HelplineTools {
  async sourceInfo(id) {
    const meta = await this.data.meta();
    const s = meta.sources?.[id] || (id === 'ddp_states' ? meta.sources?.ddp_states : null);
    return { dataset: DATASETS[id]?.label || s?.publisher || id, publisher: s?.publisher, url: s?.url ? String(s.url).split(' ; ')[0] : undefined };
  }

  async fact(d, m) {
    const v = m.get(d);
    if (v === undefined || v === null || v === '') return null;
    const si = await this.sourceInfo(m.src);
    const f = { id: m.id, label: m.label, value: v, unit: m.unit, source: si.dataset, year: DATASETS[m.src]?.year(d) || '', source_url: si.url };
    const c = m.caution?.(d); if (c) f.caution = c;
    const e = m.extra?.(d); if (e) f.detail = e;
    const p = m.prev?.(d); if (p != null) f.previous = `NFHS-5 (2019-21): ${p}`;
    return f;
  }

  /** Tool: get_district - facts for one district, optionally only some metrics. */
  async getDistrict({ code, metrics } = {}) {
    const d = await this.data.district(code);
    const want = Array.isArray(metrics) && metrics.length ? metrics.filter(id => METRIC_BY_ID[id]) : ['population', 'literacy', 'tap', 'unemployment', 'nfhs_elec', 'nfhs_inst', 'nfhs_stunt', 'rain', 'bank', 'aspirational'];
    const facts = [], missing = [];
    for (const id of want) { const f = await this.fact(d, METRIC_BY_ID[id]); if (f) facts.push(f); else missing.push(METRIC_BY_ID[id].label); }
    const unknown = Array.isArray(metrics) ? metrics.filter(id => !METRIC_BY_ID[id]) : [];
    return clean({ district: d.name, state: d.state, code: d.code, page: d.url, facts, not_in_data: [...missing, ...unknown], notice: d.notice });
  }

  /** Tool: compare_districts - same metrics side by side for 2-5 districts. */
  async compareDistricts({ codes = [], metrics } = {}) {
    const list = [...new Set(codes.map(Number))].slice(0, 5);
    if (list.length < 2) return { error: 'need at least two district codes' };
    const want = Array.isArray(metrics) && metrics.length ? metrics.filter(id => METRIC_BY_ID[id]) : ['population', 'literacy', 'tap', 'unemployment', 'nfhs_elec', 'bank'];
    const ds = await Promise.all(list.map(c => this.data.district(c)));
    const rows = [];
    for (const id of want) {
      const m = METRIC_BY_ID[id];
      const vals = []; let src = null;
      for (const d of ds) { const f = await this.fact(d, m); vals.push({ district: d.name, value: f ? f.value : null, year: f?.year || '' }); src = src || f?.source; }
      rows.push({ id, label: m.label, unit: m.unit, source: src || DATASETS[m.src]?.label, values: vals });
    }
    return clean({ districts: ds.map(d => ({ code: d.code, name: d.name, state: d.state, page: d.url })), rows });
  }

  /** Tool: rank_districts - top or bottom districts on a summary metric, India-wide or in one State. */
  async rankDistricts({ metric, state, order = 'bottom', n = 5 } = {}) {
    const r = RANKABLE[metric];
    if (!r) return { error: `metric must be one of ${Object.keys(RANKABLE).join(', ')}`, not_in_data: true };
    let idx = await this.data.districtIndex();
    let stName = null;
    if (state) {
      await this.ready();
      const l = this.resolver.listDistricts(state);
      if (!l) return { error: 'state not found' };
      stName = l.state; idx = idx.filter(d => d.state === stName);
    }
    const vals = idx.filter(d => typeof d[r.field] === 'number');
    vals.sort((a, b) => (order === 'top' ? b[r.field] - a[r.field] : a[r.field] - b[r.field]));
    const si = await this.sourceInfo(r.src);
    return clean({ metric: r.label, unit: r.unit, scope: stName || 'All India', order, of: vals.length, source: si.dataset, year: r.year, source_url: si.url,
      districts: vals.slice(0, Math.min(10, Math.max(1, n))).map((d, i) => ({ rank: i + 1, code: d.code, name: d.name, state: d.state, value: d[r.field] })) });
  }

  /** Tool: rti_draft - an RTI application in the standard format (English or Hindi). No personal data is asked for. */
  async rtiDraft({ code, office = 'collectorate', subject = '', questions = [], lang = 'en' } = {}) {
    const d = code ? await this.data.district(code) : null;
    const qs = (Array.isArray(questions) ? questions : String(questions).split(/\n+/)).map(s => String(s).trim()).filter(Boolean).slice(0, 10);
    const off = OFFICE_KINDS[office] || OFFICE_KINDS.other;
    const place = d ? `${d.name}, ${d.state}` : '[District, State]';
    const today = new Date().toISOString().slice(0, 10);
    const letter = lang === 'hi' ? [
      'सेवा में,', 'लोक सूचना अधिकारी (PIO),', `${off}, ${place}`, '',
      `विषय: सूचना का अधिकार अधिनियम, 2005 की धारा 6(1) के अंतर्गत सूचना हेतु आवेदन${subject ? ' — ' + subject : ''}`, '', 'महोदय / महोदया,', '',
      'सूचना का अधिकार अधिनियम, 2005 की धारा 6(1) के अंतर्गत कृपया निम्नलिखित सूचना प्रदान करें:', '',
      ...(qs.length ? qs.map((q, i) => `${i + 1}. ${q}`) : ['1. [आपका प्रश्न]']), '',
      'मैं भारत का नागरिक हूँ। आवेदन शुल्क ₹10 संलग्न है (BPL कार्ड धारकों के लिए शुल्क नहीं, धारा 7(5))।', 'यदि यह सूचना किसी अन्य लोक प्राधिकरण से संबंधित है, तो कृपया आवेदन धारा 6(3) के अंतर्गत स्थानांतरित करें।', '',
      'नाम: [आपका नाम]', 'पता: [उत्तर के लिए पता]', `दिनांक: ${today}`, 'हस्ताक्षर:',
    ] : [
      'To,', 'The Public Information Officer (PIO),', `${off}, ${place}`, '',
      `Subject: Application for information under Section 6(1) of the Right to Information Act, 2005${subject ? ' — ' + subject : ''}`, '', 'Sir / Madam,', '',
      'Under Section 6(1) of the Right to Information Act, 2005, please provide the following information:', '',
      ...(qs.length ? qs.map((q, i) => `${i + 1}. ${q}`) : ['1. [Your question]']), '',
      'I am a citizen of India. The application fee of ₹10 is enclosed (no fee for BPL card holders, Section 7(5)).', 'If this information is held by another public authority, please transfer this application under Section 6(3).', '',
      'Name: [your name]', 'Address for reply: [your address]', `Date: ${today}`, 'Signature:',
    ];
    const steps = d ? await this.getRtiSteps({ code }) : null;
    return clean({ letter: letter.join('\n'), how_to_send: steps?.steps, state_rti_portal: steps?.online?.state_portal || null, writer: d ? `${d.url}#rti` : null,
      source: 'Right to Information Act, 2005 (Sections 6, 7, 19) and RTI Rules, 2012 (DoPT), via My District. Not legal advice.', note: 'Fill in your name and address yourself. Nothing you type here is sent anywhere by this page.' });
  }

  /** Tool: list_sources - what datasets the chat can answer from. */
  async listSources() {
    const meta = await this.data.meta();
    return { datasets: Object.keys(DATASETS).map(id => ({ id, dataset: DATASETS[id].label, url: meta.sources?.[id]?.url ? String(meta.sources[id].url).split(' ; ')[0] : undefined })), excluded: meta.excluded, notice: meta.notice, more: 'https://map.voiceless.in/api/' };
  }
}

const M_IDS = METRICS.map(m => m.id);
/** OpenAI-style function definitions for the LLM brain. */
export const TOOL_DEFS = [
  { name: 'find_district', description: 'Find an Indian district by name (any spelling; Latin, Devanagari or Kannada script). Returns its code, or options to ask about, or the districts of a State if only a State was named. Call this before any other tool that needs a code.', parameters: { type: 'object', properties: { query: { type: 'string' }, state: { type: 'string', description: 'State, if the user named one' } }, required: ['query'] } },
  { name: 'get_district', description: 'Government statistics for one district. Each fact has its source dataset and year. Use metrics to pick specific ones.', parameters: { type: 'object', properties: { code: { type: 'integer' }, metrics: { type: 'array', items: { type: 'string', enum: M_IDS } } }, required: ['code'] } },
  { name: 'compare_districts', description: 'Compare 2 to 5 districts on the same metrics, each with source and year.', parameters: { type: 'object', properties: { codes: { type: 'array', items: { type: 'integer' }, minItems: 2, maxItems: 5 }, metrics: { type: 'array', items: { type: 'string', enum: M_IDS } } }, required: ['codes'] } },
  { name: 'rank_districts', description: 'Top or bottom districts on a metric, India-wide or within one State.', parameters: { type: 'object', properties: { metric: { type: 'string', enum: Object.keys(RANKABLE) }, state: { type: 'string' }, order: { type: 'string', enum: ['top', 'bottom'] }, n: { type: 'integer', minimum: 1, maximum: 10 } }, required: ['metric'] } },
  { name: 'find_schemes', description: 'Government schemes that may apply, from the curated list. Optional: occupation (farmer, worker, student, vendor, artisan, business, homemaker, jobseeker, retired), age, gender (f/m), area (rural/urban). Never ask caste or religion.', parameters: { type: 'object', properties: { code: { type: 'integer' }, occupation: { type: 'string' }, gender: { type: 'string' }, age: { type: 'integer' }, area: { type: 'string', enum: ['rural', 'urban', 'any'] } } } },
  { name: 'grievance_route', description: 'Where and how to file a complaint about a government service: CPGRAMS and the State grievance portal.', parameters: { type: 'object', properties: { code: { type: 'integer' } }, required: ['code'] } },
  { name: 'get_offices', description: 'Which district offices to contact: office names and official web pages only (never officer names or personal numbers).', parameters: { type: 'object', properties: { code: { type: 'integer' } }, required: ['code'] } },
  { name: 'rti_steps', description: 'How to file a Right to Information (RTI) application for offices in a district.', parameters: { type: 'object', properties: { code: { type: 'integer' } }, required: ['code'] } },
  { name: 'rti_draft', description: 'Write an RTI application letter (English or Hindi) with placeholders for name and address.', parameters: { type: 'object', properties: { code: { type: 'integer' }, office: { type: 'string', enum: Object.keys(OFFICE_KINDS) }, subject: { type: 'string' }, questions: { type: 'array', items: { type: 'string' } }, lang: { type: 'string', enum: ['en', 'hi'] } }, required: ['questions'] } },
  { name: 'list_sources', description: 'List the government datasets this assistant can answer from, and what is excluded.', parameters: { type: 'object', properties: {} } },
];

const MAP = { find_district: 'findDistrict', get_district: 'getDistrict', compare_districts: 'compareDistricts', rank_districts: 'rankDistricts', find_schemes: 'findSchemes', grievance_route: 'getGrievanceRoutes', get_offices: 'getOffices', rti_steps: 'getRtiSteps', rti_draft: 'rtiDraft', list_sources: 'listSources' };
export async function runTool(tools, name, args) {
  if (!MAP[name]) return { error: `unknown tool ${name}` };
  try { return await tools[MAP[name]](args || {}); } catch (e) { return { error: `lookup failed: ${e.message}` }; }
}
