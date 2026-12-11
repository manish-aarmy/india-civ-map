// Tile answers for the Voiceless home. Each one is built ONLY from My District's own government data
// (the same read-only tools the chat and the Twilio helpline use) plus a short list of national
// helpline numbers and official portals, each cited. No officer or MP names, no personal numbers.
// Returns { kind:'tile', tile, title, paras[], list[], links[], citations[], say, actions[], englishDetail }.

const NATIONAL_HELPLINES = [
  { source: 'Emergency Response Support System, 112 (Ministry of Home Affairs)', year: 'national helpline', url: 'https://112.gov.in/' },
  { source: 'National Cyber Crime Reporting Portal, helpline 1930 (I4C, Ministry of Home Affairs)', year: 'national helpline', url: 'https://cybercrime.gov.in/' },
  { source: 'Ministry of Women and Child Development: Child Helpline 1098, Women Helpline 181', year: 'national helplines', url: 'https://wcd.gov.in/' },
];
export const ALLOWED_NUMBERS = ['112', '1930', '1098', '181'];
const URLS = {
  sansad: 'https://sansad.in/ls/members',
  eci: 'https://electoralsearch.eci.gov.in/',
  nhfr: 'https://facility.abdm.gov.in/',
};

const cleanMapBase = b => String(b || '..').replace(/\/$/, '');
export const mapLinks = (mapBase, code) => ({ district: code ? `${cleanMapBase(mapBase)}/d/${Number(code)}/` : null, india: `${cleanMapBase(mapBase)}/` });

/**
 * @param {string} id tile id: mp, office, police, hospital, ration, pension, complaint, map
 * @param {{tools: any, data: any, S: any, district: {code:number,name:string,state:string,state_code?:number}|null, mapBase?: string}} ctx
 */
export async function tileAnswer(id, { tools, data, S, district, mapBase = '..' }) {
  const d = district;
  const name = d ? d.name : '';
  const a = { kind: 'tile', tile: id, title: S.f('tile_' + id), paras: [], list: [], links: [], citations: [], say: '', actions: [] };
  const needD = !['police', 'map'].includes(id);
  if (needD && !d) return { ...a, kind: 'need_district', paras: [S.f('needDistrict')], say: S.f('needDistrict') };
  const detailOwn = k => S.has ? S.has(k) : true; // false = English fallback for this language

  if (id === 'mp') {
    const res = await tools.getOffices({ code: d.code });
    const pcs = (res.lok_sabha_constituencies || []).filter(Boolean);
    let fetched = '';
    try { const c = await data.contacts(d.state_code || (await data.district(d.code)).state_code); fetched = c?.meta?.sansad_fetched || ''; } catch { }
    if (pcs.length) { a.paras = S.f('ans_mp', name, pcs.join(', ')).split('\n\n'); a.say = S.f('ans_mp_say', name, pcs.join(', ')); }
    else { a.paras = [S.f('ans_mp_none', name)]; a.say = a.paras[0]; }
    a.links = [{ label: S.f('link_sansad'), url: URLS.sansad }, { label: S.f('link_eci'), url: URLS.eci }];
    a.citations = [{ source: 'Lok Sabha constituencies by district: Digital Sansad (sansad.in), via My District', year: fetched ? `fetched ${fetched}` : '', url: URLS.sansad }];
    a.englishDetail = !detailOwn('ans_mp');
  } else if (id === 'office') {
    const res = await tools.getOffices({ code: d.code });
    const titles = S.f('office_titles') || {};
    a.paras = [S.f('ans_office', name)];
    a.list = (res.offices || []).map(o => titles[o.office] || o.office);
    a.paras2 = [S.f('ans_office_who')];
    if (res.whos_who_page) a.links.push({ label: S.f('link_whoswho'), url: res.whos_who_page });
    if (res.district_website) a.links.push({ label: S.f('link_district_site'), url: res.district_website });
    a.citations = [{ source: res.source, year: '', url: res.whos_who_page || res.district_website || '' }];
    a.say = S.f('ans_office_say', name);
    a.englishDetail = !detailOwn('ans_office');
  } else if (id === 'police') {
    const [intro, ...rest] = S.f('ans_police').split('\n\n');
    a.paras = [intro]; a.list = rest.join('\n').split('\n').filter(Boolean);
    a.actions = [{ label: '📞 112', url: 'tel:112', primary: true }, { label: '📞 1930', url: 'tel:1930' }, { label: '📞 1098', url: 'tel:1098' }, { label: '📞 181', url: 'tel:181' }];
    if (d) {
      a.paras2 = [S.f('ans_police_dist', name)];
      try { const res = await tools.getOffices({ code: d.code }); if (res.district_website) a.links.push({ label: S.f('link_district_site'), url: res.district_website }); } catch { }
    }
    a.citations = NATIONAL_HELPLINES;
    a.say = S.f('ans_police_say');
    a.englishDetail = !detailOwn('ans_police');
  } else if (id === 'hospital') {
    a.paras = S.f('ans_hospital').split('\n\n');
    a.actions = [{ label: '📞 112', url: 'tel:112', primary: true }];
    const sch = await data.schemes();
    const pmjay = (sch.s || []).find(x => /pm-?jay/i.test(x.n)) || null;
    a.links = [{ label: S.f('link_nhfr'), url: URLS.nhfr }];
    if (pmjay?.url) a.links.push({ label: S.f('link_pmjay'), url: pmjay.url });
    const r = await tools.getDistrict({ code: d.code, metrics: ['nfhs_ins', 'nfhs_inst'] });
    a.facts = (r.facts || []).filter(f => f.value != null).map(f => ({ label: f.label, value: `${f.value}${f.unit === '%' ? '%' : ' ' + f.unit}`, source: f.source, year: f.year }));
    if (a.facts.length) a.factsTitle = S.f('ans_hospital_facts', name);
    a.citations = [
      ...dedupe((r.facts || []).map(f => ({ source: f.source, year: f.year, url: f.source_url }))),
      { source: 'National Health Facility Registry (Ayushman Bharat Digital Mission, NHA)', year: 'official registry', url: URLS.nhfr },
      ...(pmjay ? [{ source: `${pmjay.n}: ${sch.meta?.src || 'official scheme website'}`, year: sch.meta?.checked ? `checked ${sch.meta.checked}` : '', url: pmjay.url }] : []),
    ];
    a.say = S.f('ans_hospital_say');
    a.englishDetail = !detailOwn('ans_hospital');
  } else if (id === 'ration') {
    const sch = await data.schemes();
    const nfsa = (sch.s || []).find(x => x.id === 'nfsa');
    const g = await tools.getGrievanceRoutes({ code: d.code });
    a.paras = S.f('ans_ration').split('\n\n');
    a.paras2 = [S.f('ans_ration_complain', g.state_portal?.name || '', name)];
    if (nfsa?.url) a.links.push({ label: S.f('link_nfsa'), url: nfsa.url });
    if (g.state_portal?.url) a.links.push({ label: g.state_portal.name, url: g.state_portal.url });
    if (g.central?.url) a.links.push({ label: 'CPGRAMS', url: g.central.url });
    a.citations = [
      { source: `NFSA (${nfsa?.by || 'Department of Food & Public Distribution'}): ${sch.meta?.src || ''}`.trim(), year: sch.meta?.checked ? `checked ${sch.meta.checked}` : '', url: nfsa?.url || 'https://nfsa.gov.in/' },
      { source: g.source, year: g.checked ? `checked ${g.checked}` : '', url: g.central?.url },
    ];
    a.say = S.f('ans_ration_say');
    a.englishDetail = !detailOwn('ans_ration');
  } else if (id === 'pension') {
    const sch = await data.schemes();
    const byId = Object.fromEntries((sch.s || []).map(x => [x.id, x]));
    a.paras = [S.f('ans_pension')];
    for (const [sid, line] of S.f('ans_pension_items')) {
      const x = byId[sid]; if (!x) continue;
      a.list.push(line); a.links.push({ label: S._lang === 'hi' && x.hi ? x.hi : x.n, url: x.ms || x.url });
    }
    a.paras2 = [S.f('ans_pension_check')];
    a.citations = [{ source: sch.meta?.src || 'Official scheme websites', year: sch.meta?.checked ? `checked ${sch.meta.checked}` : '', url: sch.meta?.more || 'https://www.myscheme.gov.in/' }];
    a.say = S.f('ans_pension_say');
    a.englishDetail = !detailOwn('ans_pension');
  } else if (id === 'complaint') {
    const g = await tools.getGrievanceRoutes({ code: d.code });
    const st = g.state_portal?.name || '';
    a.paras = [S.f('ans_complaint', st, name)];
    a.list = S.f('ans_complaint_steps');
    if (g.state_portal?.url) a.links.push({ label: g.state_portal.name, url: g.state_portal.url });
    if (g.central?.url) a.links.push({ label: 'CPGRAMS (pgportal.gov.in)', url: g.central.url });
    a.citations = [{ source: g.source, year: g.checked ? `checked ${g.checked}` : '', url: g.central?.url }];
    a.say = S.f('ans_complaint_say', st);
    a.englishDetail = !detailOwn('ans_complaint');
  } else if (id === 'map') {
    const m = mapLinks(mapBase, d?.code);
    a.paras = [S.f('ans_map', name)];
    if (m.district) a.actions.push({ label: '🗺️ ' + S.f('openMapDistrict'), url: m.district, primary: true });
    a.actions.push({ label: '🇮🇳 ' + S.f('openMapIndia'), url: m.india, primary: !m.district });
    a.citations = [{ source: 'My District map: Census 2011, NFHS-6, PLFS 2025, Jal Jeevan Mission, IMD, RBI and other government data (each figure shows its own source and year)', year: '', url: m.india }];
    a.say = S.f('ans_map_say', name);
    a.englishDetail = !detailOwn('ans_map');
  } else {
    throw new Error('unknown tile ' + id);
  }
  return a;
}

function dedupe(c) { const seen = new Set(); return c.filter(x => { const k = x.source + '|' + x.year; if (seen.has(k)) return false; seen.add(k); return true; }); }

/** Plain text of an answer for checks (and for the copy shown to screen readers). */
export function tilePlain(a) {
  return [a.title, ...(a.paras || []), ...(a.list || []), ...(a.paras2 || []), ...((a.facts || []).map(f => `${f.label}: ${f.value}`)), ...(a.links || []).map(l => `${l.label} ${l.url}`), ...(a.citations || []).map(c => `${c.source} ${c.year}`)].join('\n');
}
