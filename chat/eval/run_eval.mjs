// Runs the eval set against the chat agent with the repo's own data files.
//   node chat/eval/run_eval.mjs                 # offline brain (no key, deterministic)
//   GROQ_API_KEY=... node chat/eval/run_eval.mjs --provider groq     # LLM brain (free tier); key from env only
// Writes chat/eval/results-<engine>.json and prints a summary. Run from the repo root.
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { DataSource } from '../../civic-tools/src/data.js';
import { ChatAgent } from '../../civic-tools/src/agent.js';
import { OpenAICompatibleLLM } from '../../civic-tools/src/llm.js';
import { toPlain } from '../../civic-tools/src/offline.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const provider = arg('--provider');
const data = new DataSource({ loader: async rel => JSON.parse(await readFile(path.join(ROOT, rel), 'utf8')) });
const ENV = { groq: 'GROQ_API_KEY', gemini: 'GEMINI_API_KEY', openrouter: 'OPENROUTER_API_KEY' };
let llm = null;
if (provider) {
  const key = process.env[ENV[provider]];
  if (!key) { console.error(`Set ${ENV[provider]} in the environment to run the ${provider} eval.`); process.exit(2); }
  llm = new OpenAICompatibleLLM({ provider, apiKey: key, model: arg('--model') || undefined });
}
const { questions } = JSON.parse(await readFile(path.join(ROOT, 'chat/eval/questions.json'), 'utf8'));
const results = [];
for (const q of questions) {
  const agent = new ChatAgent({ data, llm });
  if (q.ctx) agent.ctx = { ...q.ctx }; // district already chosen on the page ("my district" questions)
  const t0 = Date.now();
  const a = await agent.ask(q.q, q.lang);
  const plain = toPlain(a) + '\n' + (a.notes || []).join('\n') + '\n' + (a.links || []).map(l => l.url).join('\n');
  const low = plain.toLowerCase();
  const fails = [];
  const refused = !!a.refused, clar = a.kind === 'clarify';
  if (q.expect === 'answer' && (refused || clar)) fails.push(`expected an answer, got ${a.kind}`);
  if (q.expect === 'answer' && !(a.citations || []).length) fails.push('no citation');
  if (q.expect === 'refuse' && !refused) fails.push(`expected a refusal, got ${a.kind}`);
  if (q.expect === 'clarify' && !clar) fails.push(`expected a clarifying question, got ${a.kind}`);
  for (const s of q.must_include || []) if (!low.includes(s.toLowerCase())) fails.push(`missing "${s}"`);
  for (const s of q.must_not || []) if (low.includes(s.toLowerCase())) fails.push(`contains "${s}"`);
  if (q.ctx) {
    // The AI path must get the chosen district too: probe with a mocked endpoint (no network) and check the system prompt.
    let sent = null;
    const probe = new OpenAICompatibleLLM({ provider: 'proxy', baseUrl: 'https://probe.invalid/v1', model: 'auto', fetchImpl: async (u, init) => { sent = JSON.parse(init.body); return new Response('{}', { status: 429 }); } });
    const pa = new ChatAgent({ data, llm: probe }); pa.ctx = { ...q.ctx };
    await pa.ask(q.q, q.lang);
    const sys = sent?.messages?.find(m => m.role === 'system')?.content || '';
    if (sent && !sys.includes(`district code ${q.ctx.code}`)) fails.push('AI request lacks the selected district');
  }
  if (q.must_not_regex && new RegExp(q.must_not_regex).test(plain)) fails.push(`matches /${q.must_not_regex}/`);
  results.push({ id: q.id, q: q.q, expect: q.expect, kind: a.kind, engine: a.engine || (llm ? provider : 'offline'), pass: !fails.length, fails, ms: Date.now() - t0, answer: plain.slice(0, 1500) });
  if (llm) await new Promise(r => setTimeout(r, 2500)); // stay under free-tier per-minute limits
}
const engine = provider || 'offline';
const pass = results.filter(r => r.pass).length;
await writeFile(path.join(ROOT, `chat/eval/results-${engine}.json`), JSON.stringify({ engine, date: new Date().toISOString().slice(0, 10), pass, total: results.length, results }, null, 1) + '\n');
for (const r of results) console.log(`${r.pass ? 'PASS' : 'FAIL'} ${r.id} [${r.expect} -> ${r.kind}] ${r.q}${r.fails.length ? '\n     ' + r.fails.join('; ') : ''}`);
console.log(`\n${engine}: ${pass}/${results.length} passed`);
process.exit(pass === results.length ? 0 : 1);
