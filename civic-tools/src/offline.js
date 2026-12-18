// Offline "brain": deterministic intent rules over the same tools the LLM uses.
// Works with no key and no network beyond the site's own JSON, so it doubles as the mock mode for tests,
// the fallback when a free AI quota runs out, and the safety net when an AI answer fails the grounding check.

import { METRICS, RANKABLE } from './tools.js';
import { t, NOT_IN_DATA, metricLabel } from './i18n.js';
import { detectScope, scopeAnswer } from './safety.js';
import { localSteps, localCentralFor, officeLabel, schemeName, schemeText, localMissing } from './chat-l10n.js';

const fmt = (v, unit) => {
  if (typeof v === 'number') { const s = v.toLocaleString('en-IN', { maximumFractionDigits: 2 }); return unit === '%' ? `${s}%` : unit ? `${s} ${unit}` : s; }
  return String(v);
};
const cite = f => ({ source: f.source, year: f.year, url: f.source_url });

const COMPARE = /\b(compare|comparison|vs\.?|versus)\b|तुलना|तुलनात्मक|ஒப்பிடு|ஒப்பீடு|పోల్చు|పోలిక|তুলনা/iu;
const RANK = /\b(lowest|highest|least|most|top|bottom|worst|best|maximum|minimum|rank)\b|सबसे\s*(कम|ज़्यादा|ज्यादा|अधिक)|सर्वात|सर्वाधिक|குறைந்த|அதிக|తక్కువ|ఎక్కువ|সবচেয়ে/iu;
const TOP = /\b(highest|most|top|best|maximum)\b|ज़्यादा|ज्यादा|अधिक|सर्वाधिक|அதிக|ఎక్కువ|সর্বোচ্চ|সবচেয়ে বেশি/iu;
const SCHEME = /\b(scheme|schemes|yojana|yojna|benefit|benefits|subsidy|pension|welfare)\b|योजना|योजनाएँ|योजनाएं|योजनांची|திட்ட|పథక|প্রকল্প|ಯೋಜನೆ|ಪಿಂಚಣಿ|ಪೆನ್ಷನ್|ವೃದ್ಧಾಪ್ಯ ವೇತನ|ವಿಧವಾ ವೇತನ|पेंशन|पेन्शन/iu;
const COMPLAIN = /\b(complain|complaint|grievance|shikayat|report a problem|not working|bribe)\b|शिकायत|तक्रार|புகார்|ఫిర్యాదు|অভিযোগ|ದೂರು/iu;
const RTI = /\brti\b|right to information|सूचना का अधिकार|माहिती अधिकार|आरटीआई|தகவல் அறியும்|సమాచార హక్కు|তথ্যের অধিকার|ಮಾಹಿತಿ ಹಕ್ಕು/iu;
const DRAFT = /\b(write|draft|letter|application|format|template)\b|लिख|आवेदन|मसौदा|अर्ज|எழுது|రాయ|লিখ/iu;
const OFFICE = /\b(office|offices|collector|collectorate|dm|deputy commissioner|contact|helpline|whos who|who's who|tehsil|court)\b|कार्यालय|दफ़्तर|दफ्तर|कलेक्टर|जिलाधिकारी|संपर्क|அலுவலக|కార్యాలయ|অফিস|ಕಚೇರಿ|ಜಿಲ್ಲಾಧಿಕಾರಿ/iu;
const SOURCES = /\b(sources?|datasets?|where does (the|your) data come from|what data)\b|स्रोत|डेटा कहाँ/iu;
const HELP = /^\s*(hi|hello|hey|namaste|namaskar|help|start|what can you do|नमस्ते|नमस्कार|मदद|வணக்கம்|నమస్తే|নমস্কার)\b[\s!?.]*$/iu;

const OCC = [
  ['farmer', /farmer|kisan|kisaan|agricultur|किसान|शेतकरी|விவசாய|రైతు|কৃষক/iu], ['student', /student|chhatra|छात्र|विद्यार्थी|மாணவ|విద్యార్థ|ছাত্র/iu],
  ['vendor', /vendor|hawker|thela|रेहड़ी|ठेला|फेरीवाला|வியாபாரி|వ్యాపారి|হকার/iu], ['worker', /worker|labour|labor|mazdoor|majdoor|मज़दूर|मजदूर|श्रमिक|कामगार|தொழிலாளி|కార్మిక|শ্রমিক/iu],
  ['artisan', /artisan|weaver|craft|karigar|कारीगर|बुनकर|கைவினை|చేతివృత్తి|কারিগর/iu], ['business', /business|shop owner|msme|entrepreneur|व्यापार|दुकानदार|उद्यम|வணிக|వ్యాపారం|ব্যবসা/iu],
  ['homemaker', /homemaker|housewife|gruhini|गृहिणी|गृहिणी|இல்லத்தரசி|గృహిణి|গৃহিণী/iu], ['jobseeker', /job ?seeker|unemployed|looking for (a )?job|naukri|नौकरी|बेरोज़गार|बेरोजगार|வேலை தேடு|ఉద్యోగం కోసం|চাকরি/iu],
  ['retired', /retired|senior citizen|old age|elderly|बुज़ुर्ग|बुजुर्ग|वरिष्ठ|सेवानिवृत्त|முதியோர்|వృద్ధ|প্রবীণ|ವೃದ್ಧ|ಹಿರಿಯ ನಾಗರಿಕ|ವೃದ್ಧಾಪ್ಯ/iu],
];
// Named pension schemes: the scheme the person asked about goes first, with its eligibility (no amounts; confirm at the office).
const NAMED_SCHEMES = [
  ['ignoaps', /old[\s-]?age pension|elderly pension|senior citizen pension|वृद्धावस्था पेंशन|बुढ़ापा पेंशन|बुजुर्ग पेंशन|ವೃದ್ಧಾಪ್ಯ ವೇತನ|ವೃದ್ಧಾಪ್ಯ ಪಿಂಚಣಿ|ಹಿರಿಯ ನಾಗರಿಕರ ಪಿಂಚಣಿ/iu],
  ['ignwps', /widow pension|विधवा पेंशन|ವಿಧವಾ ವೇತನ|ವಿಧವೆ ಪಿಂಚಣಿ/iu],
  ['apy', /atal pension|अटल पेंशन|ಅಟಲ್ ಪಿಂಚಣಿ/iu],
];
const FEMALE = /\b(woman|women|female|girl|widow|mother)\b|महिला|लड़की|बेटी|विधवा|स्त्री|பெண்|మహిళ|মহিলা|ಮಹಿಳೆ|ವಿಧವೆ/iu;

// Words to drop before matching district names, so "rate" or "water" never look like a district.
const NOISE = new RegExp('\\b(' + [
  'what', 'whats', 'is', 'are', 'the', 'a', 'an', 'of', 'in', 'for', 'and', 'or', 'to', 'how', 'many', 'much', 'which', 'district', 'districts', 'state', 'india', 'please', 'tell', 'me', 'about', 'show', 'give', 'data', 'figure', 'figures', 'number', 'numbers', 'percent', 'percentage', 'rate', 'level', 'share', 'with', 'has', 'have', 'do', 'does', 'i', 'my', 'can', 'get', 'there', 'from', 'on', 'at', 'by', 'it', 'this', 'that', 'than', 'between', 'vs', 'versus', 'compare', 'comparison', 'lowest', 'highest', 'least', 'most', 'top', 'bottom', 'worst', 'best', 'rank', 'who', 'where', 'when', 'why', 'file', 'write', 'draft', 'letter', 'application', 'about', 'repair', 'problem', 'shop', 'help', 'want', 'need', 'know', 'like', 'sabse', 'kam', 'zyada', 'mein', 'me', 'ka', 'ki', 'ke', 'kya', 'hai', 'kitna', 'kitni', 'batao',
  ...METRICS.flatMap(m => m.kw.split('|').filter(x => /^[a-z .?]+$/i.test(x))),
  'scheme', 'schemes', 'yojana', 'benefit', 'benefits', 'complain', 'complaint', 'grievance', 'rti', 'office', 'offices', 'collector', 'contact', 'farmer', 'student', 'worker', 'vendor', 'woman', 'women', 'ration', 'road', 'water', 'health', 'jobs', 'job', 'electricity', 'rain', 'bank', 'banks', 'crops', 'literacy', 'population', 'unemployment', 'about', 'tap', 'connection', 'connections',
].map(x => x.replace(/[.?]/g, '')).join('|') + ')\\b', 'giu');
const NOISE_IN = /(में|का|की|के|है|क्या|कितना|कितनी|सबसे|कम|ज़्यादा|अधिक|ज़िला|ज़िले|जिला|जिले|तुलना|और|पानी|नल|साक्षरता|बिजली|बारिश|योजना|योजनाएँ|शिकायत|किसान|के लिए|कैसे|करें|लिखें|सरकारी|सेवा|की|को|किस|संपर्क|करना|चाहिए|पात्र|हूँ|हूं|मिल|सकती|लगाना|लगाएँ|घरों|घर|किसानों|वृद्धावस्था|पेंशन|विधवा|राशन|कार्ड|बनवाएँ|कार्यालय|काम|कौन|सा|मध्ये|आणि|जिल्हा|பற்றி|மாவட்டம்|జిల్లా|জেলা)/gu;

// Whole words only (so 'दर' = rate is dropped but Darbhanga 'दरभंगा' is kept): "my", "rate", "how much" and similar in Hindi and Kannada.
const NOISE_WORDS = /(?<![\p{L}\p{M}])(?:दर|मेरे|मेरा|मेरी|हमारे|हमारा|हमारी|यहाँ|यहां|प्रतिशत|ನನ್ನ|ನಮ್ಮ|ಜಿಲ್ಲೆಯ|ಜಿಲ್ಲೆಯಲ್ಲಿ|ಜಿಲ್ಲೆ|ಪ್ರಮಾಣ|ಎಷ್ಟು|ಏನು|ಸರ್ಕಾರಿ|ಸೇವೆಯ|ಸೇವೆ|ಬಗ್ಗೆ|ದೂರು|ದೂರನ್ನು|ಹೇಗೆ|ನೀಡುವುದು|ಕೊಡುವುದು|ಸಲ್ಲಿಸುವುದು|ಮಾಹಿತಿ|ಹಕ್ಕು|ಅರ್ಜಿ|ಕಚೇರಿ|ಕಚೇರಿಯನ್ನು|ಸಂಪರ್ಕಿಸಬೇಕು|ಯಾವ|ನಾನು|ಯೋಜನೆಗಳು|ಯೋಜನೆ|ಮನೆಗಳಿಗೆ|ಮನೆಗಳಲ್ಲಿ|ನಲ್ಲಿ|ನೀರು|ಇದೆ|ರೈತರಿಗೆ|ಅರ್ಹನೇ|ಅರ್ಹರು|ಸಿಗುತ್ತದೆ|ಯಾರಿಗೆ|ಕಚೇರಿಗೆ|ಪಡಿತರ|ಚೀಟಿ|ಚೀಟಿಗೆ|ಕಾರ್ಡ್|ರೇಷನ್|ಹೊಸ|ಪಡೆಯುವುದು|ವೃದ್ಧಾಪ್ಯ|ವೇತನ|ವೇತನಕ್ಕೆ|ಪಿಂಚಣಿ|ವಿಧವಾ|ಬೇಕು|ಇದೆಯೇ)(?![\p{L}\p{M}])/gu;
function clean(text) { return String(text).replace(NOISE_WORDS, ' ').replace(NOISE_IN, ' ').replace(/[?!.,;:()"'“”]/g, ' ').replace(NOISE, ' ').replace(/\s+/g, ' ').trim(); }

function metricsIn(text) {
  const out = [];
  for (const m of METRICS) if (new RegExp(m.kw, 'iu').test(text)) out.push(m.id);
  // "water": prefer the JJM tap metric over NFHS drinking water unless "drinking"/"improved" is said
  if (out.includes('tap') && out.includes('nfhs_water') && !/drinking|improved|पेयजल/i.test(text)) out.splice(out.indexOf('nfhs_water'), 1);
  if (out.includes('unemployment') && /labour force|lfpr|participation/i.test(text)) out.splice(out.indexOf('unemployment'), 1);
  return [...new Set(out)];
}

export class OfflineBrain {
  constructor(tools) { this.tools = tools; }

  async resolveOne(text, ctx) {
    const q = clean(text);
    if (!q) return ctx.code ? { status: 'found', district: { code: ctx.code, name: ctx.name, state: ctx.state } } : { status: 'none' };
    const r = await this.tools.findDistrict({ query: q });
    if (r.status === 'found' && r.score >= 0.84) return r;
    if (r.status === 'need_district' || r.status === 'ambiguous') return r;
    if (ctx.code) return { status: 'found', district: { code: ctx.code, name: ctx.name, state: ctx.state }, fromContext: true };
    return r.status === 'found' ? { status: 'ambiguous', options: [r.district] } : { status: 'not_found', q };
  }

  districtProblem(r, lang) {
    if (r.status === 'need_district') return { kind: 'clarify', text: t(lang, 'needDistrict', r.state, r.districts_in_state.slice(0, 6).join(', ')) };
    if (r.status === 'ambiguous') return { kind: 'clarify', text: t(lang, 'ambiguous', r.options.map(o => `${o.name} (${o.state})`).join(' / ')) };
    if (r.status === 'not_found' && r.q) return { kind: 'clarify', text: t(lang, 'notFound', r.q) };
    return { kind: 'clarify', text: t(lang, 'askDistrict') };
  }

  /** @returns {Promise<{kind:string,text:string,blocks?:any[],citations?:any[],links?:any[],refused?:boolean,district?:any,tools?:string[]}>} */
  async answer(text, ctx = {}, lang = 'en') {
    const used = [];
    const call = async (name, fn, args) => { used.push(name); return this.tools[fn](args); };
    const remember = d => { if (d) Object.assign(ctx, { code: d.code, name: d.name, state: d.state }); };

    if (HELP.test(text)) return { kind: 'help', text: t(lang, 'help') };
    { const sc = detectScope(text); if (sc && sc !== 'out_of_scope') return scopeAnswer(sc, lang); }
    if (SOURCES.test(text) && !/\b(rti|scheme)\b/i.test(text)) {
      const s = await call('list_sources', 'listSources');
      return { kind: 'sources', text: t(lang, 'sourcesIntro'), blocks: [{ type: 'list', items: s.datasets.map(x => x.dataset) }], citations: s.datasets.map(x => ({ source: x.dataset, url: x.url })), tools: used };
    }
    for (const n of NOT_IN_DATA) if (n.re.test(text) && !(n.skipIf && n.skipIf.test(text)) && (n.force || !metricsIn(text).length)) return { kind: 'not_in_data', refused: true, text: t(lang, 'notInData', n.topic, n.where), tools: used };

    // Compare
    if (COMPARE.test(text)) {
      const parts = text.replace(COMPARE, ' ').split(/\s*(?:,|\band\b|\bwith\b|&|\/|और|से|आणि|மற்றும்|మరియు|এবং|ও)\s*/iu).map(s => s.trim()).filter(s => clean(s));
      const found = [];
      for (const p of parts) { const r = await this.tools.findDistrict({ query: clean(p) }); if (r.status === 'found') found.push(r.district); else if (r.status === 'ambiguous') return this.districtProblem(r, lang); }
      const uniq = [...new Map(found.map(d => [d.code, d])).values()];
      if (uniq.length >= 2) {
        const ms = metricsIn(text);
        const c = await call('compare_districts', 'compareDistricts', { codes: uniq.map(d => d.code), metrics: ms.length ? ms : undefined });
        remember(uniq[0]);
        const head = ['', ...c.districts.map(d => d.name)];
        const rows = c.rows.map(r => [`${r.label}`, ...r.values.map(v => (v.value == null ? '—' : fmt(v.value, r.unit)))]);
        const citations = c.rows.map(r => ({ source: r.source, year: r.values.map(v => v.year).filter(Boolean)[0] || '' }));
        return { kind: 'compare', text: t(lang, 'compareIntro'), blocks: [{ type: 'table', head, rows }], citations: dedupe(citations), links: c.districts.map(d => ({ label: `${t(lang, 'page')}: ${d.name}`, url: d.page })), tools: used };
      }
    }

    // Rank
    if (RANK.test(text)) {
      const ms = metricsIn(text).filter(id => RANKABLE[id] || RANKABLE[id.replace('nfhs_elec', 'nfhs_elec')]);
      const metric = ms.find(id => RANKABLE[id]) || null;
      if (metric) {
        await this.tools.ready();
        const st = this.tools.resolver.detectState(text);
        const order = TOP.test(text) ? 'top' : 'bottom';
        const r = await call('rank_districts', 'rankDistricts', { metric, state: st?.name, order, n: 5 });
        if (!r.error) return { kind: 'rank', text: t(lang, 'rankIntro', order, r.metric, r.scope), blocks: [{ type: 'list', items: r.districts.map(d => `${d.rank}. ${d.name}${r.scope === 'All India' ? ` (${d.state})` : ''}: ${fmt(d.value, r.unit)}`) }], citations: [{ source: r.source, year: r.year, url: r.source_url }], tools: used };
      } else if (/\b(lowest|highest|least|most)\b|सबसे/iu.test(text) && !SCHEME.test(text)) {
        return { kind: 'not_in_data', refused: true, text: t(lang, 'notInData', 'a ranking for that measure', 'the district pages on https://map.voiceless.in/ (rankings here cover population, literacy, tap water, electricity, bank branches and rainfall)'), tools: used };
      }
    }

    const wantsScheme = SCHEME.test(text), wantsComplain = COMPLAIN.test(text), wantsRti = RTI.test(text), wantsOffice = OFFICE.test(text);
    const ms = metricsIn(text);

    // Schemes (district optional)
    if (wantsScheme) {
      const r = await this.resolveOne(text, ctx);
      const d = r.status === 'found' ? r.district : null; remember(d);
      const occ = (OCC.find(([, re]) => re.test(text)) || ['any'])[0];
      const age = Number((text.match(/(\d{2})\s*(?:years?|yrs?|साल|वर्ष)/i) || [])[1]) || undefined;
      const named = NAMED_SCHEMES.filter(([, re]) => re.test(text)).map(([id]) => id);
      const res = await call('find_schemes', 'findSchemes', { code: d?.code, occupation: named.length ? 'any' : occ, gender: FEMALE.test(text) ? 'f' : 'any', age: age || (named.includes('ignoaps') ? 60 : undefined), limit: named.length ? 40 : 5 });
      if (named.length) {
        const top = named.map(id => res.schemes.find(s => s.id === id)).filter(Boolean);
        res.schemes = [...top, ...res.schemes.filter(s => !named.includes(s.id))].slice(0, Math.max(3, top.length));
        if (top.length) return { kind: 'schemes', district: d, text: t(lang, 'schemesIntro', top.length) + (d ? ` (${d.name}, ${d.state})` : ''),
          blocks: [{ type: 'list', items: top.map(s => `${schemeName(lang, s)}: ${schemeText(lang, s, 'what')} ${t(lang, 'whoLabel')} ${schemeText(lang, s, 'who')} ${t(lang, 'applyLabel')} ${schemeText(lang, s, 'apply')}`) }, { type: 'p', text: t(lang, 'schemesCaution') }],
          links: [...top.map(s => ({ label: schemeName(lang, s), url: s.url })), { label: 'myScheme', url: res.more }], citations: [{ source: res.source, year: `list checked ${res.checked}` }], tools: used };
      }
      return { kind: 'schemes', district: d, text: t(lang, 'schemesIntro', res.total_matches) + (d ? ` (${d.name}, ${d.state})` : ''),
        blocks: [{ type: 'list', items: res.schemes.map(s => `${schemeName(lang, s)}: ${schemeText(lang, s, 'what')} ${t(lang, 'applyLabel')} ${schemeText(lang, s, 'apply')}`) }, { type: 'p', text: t(lang, 'schemesCaution') }],
        links: [...res.schemes.map(s => ({ label: schemeName(lang, s), url: s.url })), { label: 'myScheme', url: res.more }], citations: [{ source: res.source, year: `list checked ${res.checked}` }], tools: used };
    }

    if (wantsComplain || wantsRti || wantsOffice) {
      const r = await this.resolveOne(text, ctx);
      if (r.status !== 'found') {
        if (wantsComplain && !wantsRti) { // CPGRAMS works without a district
          const act = await this.tools.data.act();
          return { kind: 'grievance', text: `${t(lang, 'complainIntro')} CPGRAMS ${act.cpgrams} — ${t(lang, 'askDistrict')}`, links: [{ label: 'CPGRAMS', url: act.cpgrams }], citations: [{ source: 'DARPG (CPGRAMS), via My District', year: `checked ${act.checked}` }], tools: ['grievance_route'] };
        }
        return this.districtProblem(r, lang);
      }
      const d = r.district; remember(d);
      if (wantsRti && DRAFT.test(text)) {
        const qline = (text.split(/[:：]/)[1] || '').trim();
        const subject = qline || (text.match(/\babout\s+(.+?)(?:\s+in\s+[A-Z].*)?$/i) || [])[1] || '';
        const res = await call('rti_draft', 'rtiDraft', { code: d.code, subject: subject.slice(0, 120), questions: qline ? qline.split(/;|\n/) : [], lang: lang === 'hi' || /[\u0900-\u097F]/.test(text) ? 'hi' : 'en' });
        return { kind: 'rti_draft', district: d, text: t(lang, 'rtiDraftIntro'), blocks: [{ type: 'pre', text: res.letter }, { type: 'list', items: localSteps(lang, 'rti', res.how_to_send || []) }], links: [res.writer && { label: 'RTI writer on the district page', url: res.writer }, res.state_rti_portal && { label: 'State RTI portal', url: res.state_rti_portal }].filter(Boolean), citations: [{ source: res.source }], tools: used };
      }
      if (wantsRti) {
        const res = await call('rti_steps', 'getRtiSteps', { code: d.code });
        return { kind: 'rti', district: d, text: `${t(lang, 'rtiIntro')} (${d.name}, ${d.state})`, blocks: [{ type: 'list', items: localSteps(lang, 'rti', res.steps) }], links: [res.online.state_portal && { label: 'State RTI portal', url: res.online.state_portal }, { label: 'RTI Online (central offices only)', url: res.online.central_offices_only }, { label: 'RTI writer', url: res.writer }].filter(Boolean), citations: [{ source: res.source }], tools: used };
      }
      if (wantsComplain) {
        const res = await call('grievance_route', 'getGrievanceRoutes', { code: d.code });
        const items = [res.state_portal && `${res.state_portal.name}: ${res.state_portal.url}`, `${res.central.name}: ${res.central.url} — ${localCentralFor(lang, res.central.for)}`, ...localSteps(lang, 'grievance', res.steps)].filter(Boolean);
        return { kind: 'grievance', district: d, text: `${t(lang, 'complainIntro')} (${d.name}, ${d.state})`, blocks: [{ type: 'list', items }], links: [res.state_portal && { label: res.state_portal.name, url: res.state_portal.url }, { label: 'CPGRAMS', url: res.central.url }].filter(Boolean), citations: [{ source: res.source, year: `links checked ${res.checked}` }], tools: used };
      }
      const res = await call('get_offices', 'getOffices', { code: d.code });
      return this.officesAnswer(res, d, lang, used);
    }

    // Facts about a district
    const fb = await this.boundedFallback(text, ctx, lang);
    if (fb) return fb;
    const r = await this.resolveOne(text, ctx);
    if (r.status !== 'found') return this.districtProblem(r, lang);
    const d = r.district; remember(d);
    const res = await call('get_district', 'getDistrict', { code: d.code, metrics: ms.length ? ms : undefined });
    const items = res.facts.map(f => `${metricLabel(lang, f.id, f.label)}: ${fmt(f.value, f.unit)}${f.detail ? ` (${f.detail})` : ''}${f.previous ? `; ${f.previous}` : ''}${f.caution ? ` [${f.caution}]` : ''} — ${f.source}, ${f.year}`);
    if (res.not_in_data.length) items.push(`${t(lang, 'noData')} (${localMissing(lang, res.not_in_data, METRICS).join('; ')})`);
    if (!res.facts.length) return { kind: 'not_in_data', refused: true, district: d, text: `${d.name}, ${d.state}: ${t(lang, 'noData')} (${localMissing(lang, res.not_in_data, METRICS).join('; ')})`, links: [{ label: t(lang, 'page'), url: res.page }], tools: used };
    return { kind: 'facts', district: d, text: t(lang, 'factsIntro', res.district, res.state), blocks: [{ type: 'list', items }], citations: dedupe(res.facts.map(cite)), links: [{ label: t(lang, 'page'), url: res.page }], tools: used };
  }

  /** Bounded fallback for questions with no metric, no known topic and no district named in them. */
  async boundedFallback(text, ctx = {}, lang = 'en') {
    // Topics the data does not have but that have an official pointer (election results, schools, ...) keep that answer.
    for (const n of NOT_IN_DATA) if (n.re.test(text) && !(n.skipIf && n.skipIf.test(text))) return null;
    const ms = metricsIn(text);
    if (ms.length) return null;
    const r = await this.resolveOne(text, ctx);
    // no district statistics for questions like "beat the heat in Nashik" or "who is the best actor?"
    {
        let named = false;
        if (r.status === 'found' && !r.fromContext) named = true;
        else { try { const q = clean(text); const x = q ? await this.tools.findDistrict({ query: q }) : null; named = !!(x && !x.suggestions_only && (x.status === 'found' || x.status === 'ambiguous' || x.status === 'need_district')); } catch { } }
        if (detectScope(text, { districtNamed: named }) === 'out_of_scope') return scopeAnswer('out_of_scope', lang);
      }
    return null;
  }

  officesAnswer(res, d, lang, used) {
    const items = res.offices.map(o => `${o.office}${o.listed_on ? `: ${o.listed_on}` : ''}`);
    if (res.whos_who_page) items.push(`Who's Who: ${res.whos_who_page}`);
    if (res.district_website) items.push(`District website: ${res.district_website}`);
    return { kind: 'offices', district: d, text: `${t(lang, 'officesIntro')} (${d.name}, ${d.state})`, blocks: [{ type: 'list', items: items.map(x => officeLabel(lang, x)) }, { type: 'p', text: t(lang, 'officesNote') === 'officesNote' ? res.note : t(lang, 'officesNote') }], links: [res.whos_who_page && { label: "Who's Who", url: res.whos_who_page }, res.district_website && { label: 'District website', url: res.district_website }].filter(Boolean), citations: [{ source: res.source }], tools: used };
  }
}

function dedupe(c) { const m = new Map(); for (const x of c) if (x && x.source) { const k = x.source + '|' + (x.year || ''); if (!m.has(k)) m.set(k, x); } return [...m.values()]; }

/** Flatten an answer to plain text (for read-aloud, eval and the LLM fallback). */
export function toPlain(a) {
  const parts = [a.text];
  for (const b of a.blocks || []) {
    if (b.type === 'list') parts.push(...b.items.map(x => '- ' + x));
    else if (b.type === 'table') parts.push(b.head.join(' | '), ...b.rows.map(r => r.join(' | ')));
    else parts.push(b.text);
  }
  if (a.citations?.length) parts.push('Sources: ' + a.citations.map(c => `${c.source}${c.year ? ', ' + c.year : ''}`).join('; '));
  return parts.filter(Boolean).join('\n');
}
