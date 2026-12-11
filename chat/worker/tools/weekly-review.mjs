#!/usr/bin/env node
// Weekly review of what voiceless.in could not answer (P1-1). Reads only the anonymous D1 counters: topic labels and
// counts, never question text (none is stored). Needs wrangler logged in to the Cloudflare account.
//   node chat/worker/tools/weekly-review.mjs [--days 7]
// Prints a short Markdown report: totals, top unanswered topics, thumbs-down topics, questions by language.
import { execFileSync } from 'node:child_process';
const i = process.argv.indexOf('--days'); const days = Math.max(1, Math.min(90, Number(i > 0 ? process.argv[i + 1] : 7) || 7));
const since = new Date(Date.now() - (days - 1) * 864e5).toISOString().slice(0, 10);
const q = sql => {
  const out = execFileSync('npx', ['wrangler', 'd1', 'execute', 'voiceless-stats', '--remote', '--json', '--command', sql], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
  return JSON.parse(out.slice(out.indexOf('[')))[0].results;
};
const by = metric => q(`SELECT label, SUM(n) AS n FROM counts WHERE metric = '${metric}' AND day >= '${since}' GROUP BY label ORDER BY n DESC LIMIT 15`);
const tot = Object.fromEntries(q(`SELECT metric, SUM(n) AS n FROM counts WHERE label = '' AND day >= '${since}' GROUP BY metric`).map(r => [r.metric, r.n]));
const list = rows => rows.length ? rows.map(r => `- ${r.label || '(none)'}: ${r.n}`).join('\n') : '- none yet';
const pct = (a, b) => (b ? Math.round((100 * a) / b) + '%' : 'n/a');
console.log(`# voiceless.in weekly review (${since} to today, UTC days)

Visits: ${tot.visit || 0} · Questions: ${tot.question || 0} · Not answered: ${tot.unanswered || 0} (${pct(tot.unanswered || 0, tot.question || 0)}) · 👍 ${tot.thumb_up || 0} · 👎 ${tot.thumb_down || 0}

## Top topics we could not answer
${list(by('unanswered_topic'))}

## Topics with thumbs down
${list(by('thumb_down_topic'))}

## Questions by language
${list(by('question_lang'))}

## Questions by topic
${list(by('question_topic'))}

Topic labels come from home/topics.js (keyword classifier); "other" means no rule matched. No question text is stored anywhere.`);
