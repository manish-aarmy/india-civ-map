// Answer-engine selection for the Voiceless home.
//   auto    -> hosted proxy (Cloudflare Worker: OpenRouter free models, then Groq) if one is configured,
//              otherwise the offline engine
//   offline -> offline rule engine only (no AI, no network beyond the site's own JSON)
//   own     -> the person's own free key (OpenRouter :free models, Groq or Gemini), kept in sessionStorage
// Whatever is picked, a 429 (free quota used up), a network error, a bad key or an ungrounded number ends in
// the offline engine's answer (ChatAgent does that), so the page always answers from government data.

export const FREE_OPENROUTER_MODELS = ['google/gemma-4-31b-it:free', 'google/gemma-4-26b-a4b-it:free', 'nvidia/nemotron-3.5-super-vl:free'];

/**
 * Tries several OpenAI-compatible LLMs in order; moves on when one is rate-limited (429), unreachable
 * or erroring. If all fail it throws the last error, and ChatAgent falls back to the offline engine.
 */
export class ChainLLM {
  constructor(llms) { this.llms = llms.filter(Boolean); this.provider = this.llms[0]?.provider || 'none'; this.tried = []; }
  async run(args) {
    let last = new Error('no engine');
    this.tried = [];
    for (const llm of this.llms) {
      this.tried.push(llm.provider + ':' + llm.model);
      try { const r = await llm.run(args); this.provider = llm.provider; return r; }
      catch (e) { last = e; if (e && e.code && e.code !== 429 && !(e.code >= 500)) break; }
    }
    this.provider = 'offline-fallback';
    throw last;
  }
}

/**
 * Build the LLM for a setting. Returns null for the offline engine.
 * @param {{mode:'auto'|'offline'|'own', proxyUrl?:string, own?:{provider:string,key:string,model?:string}}} cfg
 * @param {{OpenAICompatibleLLM: any}} lib
 */
export function buildEngine(cfg, { OpenAICompatibleLLM }) {
  const mk = o => { try { return new OpenAICompatibleLLM(o); } catch { return null; } };
  if (cfg.mode === 'offline') return null;
  if (cfg.mode === 'own') {
    const { provider = 'openrouter', key = '', model = '' } = cfg.own || {};
    if (!key) return null;
    if (provider === 'openrouter') {
      const models = model ? [model] : FREE_OPENROUTER_MODELS;
      // Only ":free" models, so a BYO OpenRouter key is never charged by this page.
      return new ChainLLM(models.filter(m => /:free$/.test(m)).map(m => mk({ provider: 'openrouter', apiKey: key, model: m })));
    }
    return new ChainLLM([mk({ provider, apiKey: key, model: model || undefined })]);
  }
  // auto
  if (cfg.proxyUrl) return new ChainLLM([mk({ provider: 'proxy', baseUrl: cfg.proxyUrl, model: 'auto' })]);
  return null;
}
