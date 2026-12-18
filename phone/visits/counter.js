// voiceless-visits: privacy-first visit counter for voiceless.in and map.voiceless.in.
// Stores ONLY aggregate counts: one row per (day, page key). No IP, no user agent, no referrer, no cookies, no IDs.
//   POST /hit    body {"p":"<page key>"} (text/plain or JSON)  -> 204 always (silent), counted only if allowed
//   GET  /stats  -> public totals: all time, this month, last 30 days, per page
// AI-built; may have mistakes.

export const PAGES = ['voiceless-home', 'map-home', 'map-voice-home', 'map-chat', 'map-other'];
export const ALLOWED_ORIGINS = ['https://voiceless.in', 'https://www.voiceless.in', 'https://map.voiceless.in'];
export const KEEP_DAYS = 400; // daily rows older than this are deleted (about 13 months)
const BOT = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|curl|wget|python-requests|monitor|uptime/i;

export const istDay = (ms = Date.now()) => new Date(ms + 5.5 * 3600 * 1000).toISOString().slice(0, 10);

/** Decide whether a hit may be counted, from headers and body only. Nothing from the request is kept. */
export function checkHit({ method, origin, dnt, gpc, ua, secPurpose, body }) {
  if (method !== 'POST') return { ok: false, status: 405 };
  if (!ALLOWED_ORIGINS.includes(origin || '')) return { ok: false, status: 403 };
  if (dnt === '1' || gpc === '1') return { ok: false, status: 204, skip: 'privacy-signal' };
  if (BOT.test(ua || '') || /prefetch|prerender/i.test(secPurpose || '')) return { ok: false, status: 204, skip: 'bot' };
  let p = null;
  try { const j = JSON.parse(String(body || '')); if (j && typeof j === 'object' && !Array.isArray(j)) p = j.p; } catch { }
  if (typeof p !== 'string' || !PAGES.includes(p)) return { ok: false, status: 204, skip: 'page' };
  return { ok: true, status: 204, page: p };
}

export function summarize(rows, today = istDay()) {
  const month = today.slice(0, 7);
  const from30 = istDay(Date.parse(today + 'T00:00:00Z') - 29 * 864e5);
  const out = { about: 'Anonymous page-view counts for voiceless.in and map.voiceless.in: daily totals per page only. No cookies, no IPs, no IDs.', today, visits_total: 0, visits_this_month: 0, visits_last_30_days: 0, by_page: {}, this_month_by_page: {} };
  for (const r of rows) {
    const n = Number(r.n) || 0;
    out.visits_total += n;
    out.by_page[r.page] = (out.by_page[r.page] || 0) + n;
    if (String(r.day).slice(0, 7) === month) { out.visits_this_month += n; out.this_month_by_page[r.page] = (out.this_month_by_page[r.page] || 0) + n; }
    if (r.day >= from30 && r.day <= today) out.visits_last_30_days += n;
  }
  return out;
}

const cors = origin => ({
  'access-control-allow-origin': ALLOWED_ORIGINS.includes(origin || '') ? origin : ALLOWED_ORIGINS[0],
  'vary': 'Origin',
  'access-control-allow-methods': 'POST, GET, OPTIONS',
  'access-control-allow-headers': 'content-type',
  'cache-control': 'no-store',
});

export class VisitCounter {
  constructor(state) {
    this.sql = state.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS hits (day TEXT NOT NULL, page TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, page))');
  }
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/inc') {
      const page = url.searchParams.get('p'), day = istDay();
      if (!PAGES.includes(page)) return new Response(null, { status: 400 });
      this.sql.exec('INSERT INTO hits (day, page, n) VALUES (?1, ?2, 1) ON CONFLICT(day, page) DO UPDATE SET n = n + 1', day, page);
      const cutoff = istDay(Date.now() - KEEP_DAYS * 864e5);
      this.sql.exec('DELETE FROM hits WHERE day < ?1', cutoff);
      return new Response(null, { status: 204 });
    }
    if (url.pathname === '/rows') {
      const rows = this.sql.exec('SELECT day, page, n FROM hits').toArray();
      return Response.json(rows);
    }
    return new Response(null, { status: 404 });
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    const origin = request.headers.get('origin') || '';
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });
    const stub = () => env.VISITS.get(env.VISITS.idFromName('visits'));
    if (path === '/hit') {
      const body = (await request.text()).slice(0, 200);
      const c = checkHit({ method: request.method, origin, dnt: request.headers.get('dnt'), gpc: request.headers.get('sec-gpc'), ua: request.headers.get('user-agent'), secPurpose: request.headers.get('sec-purpose') || request.headers.get('purpose'), body });
      if (c.ok) {
        const p = stub().fetch('https://do/inc?p=' + encodeURIComponent(c.page)).catch(() => { });
        if (ctx && ctx.waitUntil) ctx.waitUntil(p); else await p;
      }
      return new Response(null, { status: c.status, headers: cors(origin) });
    }
    if (path === '/stats' && request.method === 'GET') {
      try {
        const rows = await (await stub().fetch('https://do/rows')).json();
        return Response.json(summarize(rows), { headers: { ...cors(origin), 'access-control-allow-origin': '*' } });
      } catch { return Response.json({ error: 'stats unavailable' }, { status: 503, headers: cors(origin) }); }
    }
    if (path === '/' || path === '/health') return Response.json({ service: 'voiceless-visits', routes: ['POST /hit', 'GET /stats'], stores: 'daily counts per page only' }, { headers: { 'cache-control': 'no-store' } });
    return new Response('not found', { status: 404, headers: cors(origin) });
  },
};
