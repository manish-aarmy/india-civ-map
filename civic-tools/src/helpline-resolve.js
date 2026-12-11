// Vendored unchanged from /workspace/civi/my-district-helpline/src/resolve.js (Twilio helpline, same author), copied 2026-12-10 (uncommitted).
// Keep in sync: the phone line and the chat use the same lookups and the same safety rules.
// Turn what a caller said ("Mysore", "बंगलौर", "ಮೈಸೂರು", "Bilaspur in Chhattisgarh")
// into a My District district record. Pure functions, no I/O.

const DEV = { base: 0x0900 }, KAN = { base: 0x0c80 };
// Offsets shared by Devanagari and Kannada (same ISCII-derived layout).
const VOWELS = { 0x05: 'a', 0x06: 'aa', 0x07: 'i', 0x08: 'ii', 0x09: 'u', 0x0a: 'uu', 0x0b: 'ri', 0x0e: 'e', 0x0f: 'e', 0x10: 'ai', 0x12: 'o', 0x13: 'o', 0x14: 'au' };
const SIGNS = { 0x3e: 'aa', 0x3f: 'i', 0x40: 'ii', 0x41: 'u', 0x42: 'uu', 0x43: 'ri', 0x46: 'e', 0x47: 'e', 0x48: 'ai', 0x4a: 'o', 0x4b: 'o', 0x4c: 'au' };
const CONS = {
  0x15: 'k', 0x16: 'kh', 0x17: 'g', 0x18: 'gh', 0x19: 'n', 0x1a: 'ch', 0x1b: 'chh', 0x1c: 'j', 0x1d: 'jh', 0x1e: 'n',
  0x1f: 't', 0x20: 'th', 0x21: 'd', 0x22: 'dh', 0x23: 'n', 0x24: 't', 0x25: 'th', 0x26: 'd', 0x27: 'dh', 0x28: 'n',
  0x2a: 'p', 0x2b: 'ph', 0x2c: 'b', 0x2d: 'bh', 0x2e: 'm', 0x2f: 'y', 0x30: 'r', 0x32: 'l', 0x33: 'l', 0x35: 'v',
  0x36: 'sh', 0x37: 'sh', 0x38: 's', 0x39: 'h', 0x58: 'q', 0x59: 'kh', 0x5a: 'gh', 0x5b: 'z', 0x5c: 'r', 0x5d: 'rh', 0x5e: 'f',
};
const VIRAMA = 0x4d, ANUSVARA = 0x02, NUKTA = 0x3c, VISARGA = 0x03, CANDRA = 0x01;

/** Rough Devanagari/Kannada -> Latin transliteration, good enough for name matching.
 *  Devanagari gets Hindi schwa deletion (पटना -> patnaa, कानपुर -> kaanpur, लखनऊ -> lakhnauu). */
export function transliterate(text) {
  let out = '';
  let segs = null; // Devanagari word being built: [{c, v, inh}] (consonant, vowel, inherent?)
  const flush = () => {
    if (!segs) return;
    // medial: V C [a] C V -> drop the a   ; final: ...C [a] -> drop (if the word has 2+ syllables)
    for (let i = 1; i < segs.length; i++) {
      const s = segs[i];
      if (!s.inh || !s.c) continue;
      const prevHasV = !!segs[i - 1].v, next = segs[i + 1];
      if (!next) { if (segs.length > 1) s.v = ''; continue; }
      if (prevHasV && next.c && next.v && i + 1 < segs.length) s.v = '';
    }
    out += segs.map(x => x.c + x.v + (x.tail || '')).join('');
    segs = null;
  };
  const chars = [...String(text)];
  for (let i = 0; i < chars.length; i++) {
    const cp = chars[i].codePointAt(0);
    const script = cp >= 0x0900 && cp <= 0x097f ? DEV : cp >= 0x0c80 && cp <= 0x0cff ? KAN : null;
    if (!script) { flush(); out += chars[i]; continue; }
    const off = cp - script.base;
    const dev = script === DEV;
    const push = seg => { if (dev) (segs ||= []).push(seg); else out += seg.c + seg.v + (seg.tail || ''); };
    const last = () => (dev ? segs?.at(-1) : null);
    if (CONS[off]) {
      const nuk = chars[i + 1] && chars[i + 1].codePointAt(0) - script.base === NUKTA;
      const c = nuk && (off === 0x21 || off === 0x22) ? 'r' : nuk && off === 0x1c ? 'z' : nuk && off === 0x2b ? 'f' : CONS[off]; // ड़ ढ़ ज़ फ़
      if (nuk) i++;
      const nxt = chars[i + 1] ? chars[i + 1].codePointAt(0) - script.base : -1;
      if (SIGNS[nxt]) { push({ c, v: SIGNS[nxt] }); i++; }
      else if (nxt === VIRAMA) { push({ c, v: '' }); i++; }
      else push({ c, v: 'a', inh: true });
    } else if (VOWELS[off]) push({ c: '', v: VOWELS[off] });
    else if (off === ANUSVARA || off === CANDRA || off === VISARGA) {
      const t = off === VISARGA ? 'h' : 'n';
      if (dev && last()) { const l = last(); l.tail = (l.tail || '') + t; l.inh = false; } else out += t;
    } else if (SIGNS[off]) out += SIGNS[off];
    else if (off === VIRAMA || off === NUKTA) { /* nothing */ }
    else if (off >= 0x66 && off <= 0x6f) { flush(); out += String(off - 0x66); }
    else { flush(); out += ' '; }
  }
  flush();
  return out;
}

/** Phonetic key: collapses spelling variants (Bengaluru/Bangaluru, Mysore/Maisuru, Shivamogga/Sivamoga). */
export function phoneticKey(s) {
  let k = transliterate(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
  k = k.replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
  k = k
    .replace(/ph/g, 'f').replace(/c(?!h)/g, 'k').replace(/([kgcjtdpbr])h/g, '$1').replace(/sh/g, 's').replace(/z/g, 'j')
    .replace(/w/g, 'v').replace(/q/g, 'k').replace(/x/g, 'ks').replace(/ck/g, 'k').replace(/c/g, 'k')
    .replace(/ee|ii|ie/g, 'i').replace(/oo|uu|ou/g, 'u').replace(/aa/g, 'a').replace(/y/g, 'i').replace(/ai/g, 'i').replace(/au/g, 'o')
    .replace(/(.)\1+/g, '$1');
  // Kannada/Tamil names often end in -u (Mysuru, Raichuru): drop it so ಮೈಸೂರು = मैसूर = Mysuru
  k = k.split(' ').map(w => (w.length > 4 ? w.replace(/([^aeiou])u$/, '$1') : w)).join(' ');
  return k.replace(/ /g, '');
}

/** Consonant skeleton: drops vowels after each word's first letter (survives ASR vowel drift). */
export function skeletonKey(s) {
  const k = phoneticKey(s);
  return k ? k[0] + k.slice(1).replace(/[aeiou]/g, '') : '';
}

/** Name similarity on two keys; the vowel-insensitive key counts a little less. */
export function nameScore(q, d) {
  const full = similarity(q.key, d.key);
  // consonant skeletons of short words collide too easily (shikayat ~ Sakti), so only use them for longer names
  if (q.key.length < 5 || d.key.length < 5 || q.skel.length < 4 || full < 0.55) return full;
  return Math.max(full, 0.92 * similarity(q.skel, d.skel));
}

export function levenshtein(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
export const similarity = (a, b) => (a || b ? 1 - levenshtein(a, b) / Math.max(a.length, b.length) : 0);

// Old/common names -> current district name (only applied if the target exists in the index).
export const ALIASES = {
  bangalore: 'Bengaluru Urban', bengaluru: 'Bengaluru Urban', bangaluru: 'Bengaluru Urban', mysore: 'Mysuru', gurgaon: 'Gurugram',
  bombay: 'Mumbai', calcutta: 'Kolkata', allahabad: 'Prayagraj', belgaum: 'Belagavi', gulbarga: 'Kalaburagi', tumkur: 'Tumakuru',
  shimoga: 'Shivamogga', mangalore: 'Dakshina Kannada', mangaluru: 'Dakshina Kannada', madras: 'Chennai', banaras: 'Varanasi',
  benares: 'Varanasi', kashi: 'Varanasi', trivandrum: 'Thiruvananthapuram', cochin: 'Ernakulam', kochi: 'Ernakulam', vizag: 'Visakhapatnam',
  poona: 'Pune', baroda: 'Vadodara', hubli: 'Dharwad', hubballi: 'Dharwad', gurugram: 'Gurugram', 'bijapur karnataka': 'Vijayapura',
  'bengaluru grameena': 'Bengaluru Rural', 'bengaluru gramantara': 'Bengaluru Rural', 'bengaluru gramin': 'Bengaluru Rural', 'bangalore rural': 'Bengaluru Rural',
  'bengaluru rural': 'Bengaluru Rural', lakhnau: 'Lucknow', lakhanau: 'Lucknow', ahmednagar: 'Ahilyanagar', coorg: 'Kodagu', leh: 'Leh Ladakh',
  aurangabad: 'Chhatrapati Sambhajinagar', osmanabad: 'Dharashiv', gurgaon: 'Gurugram', mewat: 'Nuh', 'gautam budh nagar': 'Gautam Buddha Nagar',
  calicut: 'Kozhikode', pondicherry: 'Puducherry', simla: 'Shimla', 'navi mumbai': 'Thane', noida: 'Gautam Buddha Nagar',
};

const STOP = new Set(['nagara', 'district', 'zila', 'jila', 'jilla', 'in', 'from', 'of', 'the', 'my', 'i', 'am', 'live', 'is', 'mera', 'meri', 'mein', 'me', 'hai', 'hoon', 'hun', 'se', 'ka', 'ki', 'ke', 'nanna', 'nanu', 'alli', 'jille', 'ide', 'please', 'tell', 'about', 'what', 'state']);

export class DistrictResolver {
  /** @param {Array<{code:number,name:string,state:string,state_code:number}>} index */
  constructor(index) {
    this.index = index;
    this.byName = new Map();
    for (const d of index) {
      const key = phoneticKey(d.name);
      d._key = key; d._k = { key, skel: skeletonKey(d.name) };
      const first = d.name.split(/\s+/)[0];
      d._first = d.name.includes(' ') && first.length >= 4 ? { key: phoneticKey(first), skel: skeletonKey(first) } : null;
      if (!this.byName.has(key)) this.byName.set(key, []);
      this.byName.get(key).push(d);
    }
    this.states = [...new Map(index.map(d => [d.state_code, d.state])).entries()].map(([code, name]) => ({ code, name, key: phoneticKey(name.replace(/^The /, '')), k: { key: phoneticKey(name.replace(/^The /, '')), skel: skeletonKey(name.replace(/^The /, '')) } }));
    // "Himachal", "Chhattisgarh", "Tamil" ... : a distinctive first word is enough to name a state
    for (const st of this.states) {
      const w = st.name.replace(/^The /, '').split(' ')[0];
      const clash = this.states.filter(o => o.name.replace(/^The /, '').split(' ')[0] === w).length > 1;
      st.k1 = !clash && w.length >= 5 && w !== st.name ? { key: phoneticKey(w), skel: skeletonKey(w) } : null;
    }
    this.aliases = Object.entries(ALIASES).filter(([, t]) => index.some(d => d.name === t)).map(([a, t]) => ({ k: { key: phoneticKey(a), skel: skeletonKey(a) }, target: t }));
  }

  detectState(text) {
    const words = tokens(text).filter(w => !STOP.has(w.toLowerCase()));
    let best = null;
    for (const s of this.states) for (const g of ngrams(words, 4)) {
      const q = { key: phoneticKey(g), skel: skeletonKey(g) };
      if (q.key.length < 3) continue;
      const sc = Math.max(nameScore(q, s.k), s.k1 ? nameScore(q, s.k1) - 0.02 : 0);
      if (sc >= 0.8 && (!best || sc > best.score || (sc === best.score && g.length > best.gram.length))) best = { ...s, score: sc, gram: g };
    }
    return best;
  }

  /**
   * @returns {{status:'found'|'ambiguous'|'not_found', district?, options?, score?}}
   */
  resolve(text, stateHint) {
    const raw = String(text || '');
    const words = tokens(raw).filter(w => !STOP.has(w.toLowerCase()));
    if (!words.length) return { status: 'not_found' };
    const st = stateHint
      ? (this.states.map(s => ({ ...s, score: nameScore({ key: phoneticKey(stateHint), skel: skeletonKey(stateHint) }, s.k) })).filter(s => s.score >= 0.8).sort((a, b) => b.score - a.score)[0] || null)
      : this.detectState(raw);
    // Words left once the state's own words are removed ("Ladakh", "Puducherry" must not match a district)
    let dwords = null;
    if (st?.gram) {
      const sw = st.gram.split(' ');
      for (let i = 0; i + sw.length <= words.length; i++) if (words.slice(i, i + sw.length).join(' ') === st.gram) {
        dwords = [...words.slice(0, i), ...words.slice(i + sw.length)];
        break;
      }
    }
    const all = this.match(words);
    let list = all;
    if (st) {
      const merged = new Map();
      for (const x of [...(dwords?.length ? this.match(dwords) : []), ...all]) {
        if (x.d.state_code !== st.code) continue;
        const p = merged.get(x.d.code);
        if (!p || x.score > p.score) merged.set(x.d.code, x);
      }
      const inState = [...merged.values()].sort((a, b) => b.score - a.score || b.len - a.len);
      const saidOnlyState = (dwords && dwords.length === 0 && st.score >= 0.98) || (stateHint && false);
      if (saidOnlyState && !(inState[0]?.score >= 0.99)) return { status: 'not_found', state: st.name }; // "Goa", "Delhi": ask which district
      if (inState.length && (!all.length || inState[0].score >= all[0].score - 0.08 || stateHint)) list = inState;
    }
    if (!list.length) return { status: 'not_found', state: st?.name };
    // Prefer the match that explains more of what was said ("Bengaluru nagara" beats "Nagaur").
    const longest = list.filter(x => x.score >= 0.86 && x.score >= list[0].score - 0.1).sort((a, b) => b.len - a.len || b.score - a.score)[0];
    if (longest && longest.len >= list[0].len + 3) list = [longest, ...list.filter(x => x !== longest)];
    const top = list[0].score;
    const near = list.filter(x => x.score >= top - 0.02 && x.len >= list[0].len - 2);
    // Same spoken name in different states (Bilaspur, Hamirpur, Pratapgarh) or near-ties -> ask.
    if (near.length > 1) {
      const exact = near.filter(x => x.d._key === near[0].d._key);
      const aliasClash = near.some(x => x.alias) && near.some(x => !x.alias && x.score >= 0.98);
      if (exact.length > 1 || top < 0.9 || aliasClash) return { status: 'ambiguous', options: near.slice(0, 4).map(x => pick(x.d)), score: top };
    }
    if (top < 0.8) return { status: 'ambiguous', options: list.slice(0, 3).map(x => pick(x.d)), score: top }; // weak match: confirm with caller
    return { status: 'found', district: pick(list[0].d), score: top };
  }

  /** Score every district against all 1..5-word spans of what was said. */
  match(words) {
    const scored = new Map(); // code -> {d, score, len, alias}
    const consider = (d, score, len, alias = false) => {
      const p = scored.get(d.code);
      if (!p || score > p.score + 1e-9 || (Math.abs(score - p.score) < 1e-9 && len > p.len)) scored.set(d.code, { d, score, len, alias });
    };
    for (const g of ngrams(words, 5)) {
      const q = { key: phoneticKey(g), skel: skeletonKey(g) };
      if (q.key.length < 2) continue;
      const short = q.key.length < 3; // Mau, Nuh, Diu, Mon: exact matches only
      for (const a of this.aliases) {
        const s = nameScore(q, a.k);
        if (s >= (short ? 1 : 0.86)) for (const d of this.index) if (d.name === a.target) consider(d, s - 0.01, q.key.length, true);
      }
      for (const d of this.index) {
        let s = nameScore(q, d._k);
        if (d._first && nameScore(q, d._first) >= 0.9) s = Math.max(s, 0.87); // "Kanpur" -> Kanpur Nagar / Kanpur Dehat
        if (s >= (short ? 1 : 0.74)) consider(d, s, q.key.length);
      }
    }
    return [...scored.values()].sort((a, b) => b.score - a.score || b.len - a.len);
  }

  /** District names of one state (for "which district in Goa?"). */
  listDistricts(stateName) {
    const st = this.states.map(s => ({ s, sc: nameScore({ key: phoneticKey(stateName), skel: skeletonKey(stateName) }, s.k) })).sort((a, b) => b.sc - a.sc)[0];
    if (!st || st.sc < 0.8) return null;
    return { state: st.s.name, districts: this.index.filter(d => d.state_code === st.s.code).map(pick) };
  }
}

function pick(d) { return { code: d.code, name: d.name, state: d.state, state_code: d.state_code }; }
function tokens(s) { return transliterate(s).replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter(Boolean); }
function ngrams(words, max) {
  const out = [];
  for (let n = Math.min(max, words.length); n >= 1; n--) for (let i = 0; i + n <= words.length; i++) out.push(words.slice(i, i + n).join(' '));
  return out;
}
