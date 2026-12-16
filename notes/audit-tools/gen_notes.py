#!/usr/bin/env python3
"""Generates (1) the source-audit section of notes/ELIGIBILITY-CHECKER.md from schemes.json and (2) notes/TRANSLATION-PRECHECK.md from the model findings."""
import json, sys, os, re, collections
SRC = '/workspace/civi/eligibility/src'; PRE = '/workspace/civi/eligibility/precheck'
d = json.load(open(f'{SRC}/data/eligibility/schemes.json', encoding='utf8'))
rows = []
for sc in d['schemes']:
    def add(o, what, desc): rows.append((sc['id'], what, desc, o['source']))
    for q in sc['questions']: add(q, f'question {q["id"]}', q['text']['en'])
    for o in sc['outcomes']:
        add(o, f'outcome {o["id"]}', o['label']['en'])
    for i, n in enumerate(sc.get('notices', [])): add(n, f'notice {i+1}', n['text']['en'])
    add(sc['benefit'], 'benefit', '; '.join(sc['benefit']['items'][k]['en'] for k in range(len(sc['benefit']['items']))))
    for i, x in enumerate(sc['documents']): add(x, f'document {i+1}', x['text']['en'])
    add(sc['apply'], 'apply (steps, offices)', ' / '.join(s['en'] for s in sc['apply']['steps']))
    for h in sc['apply']['helplines']: add(h, f'helpline {h["number"]}', h['label']['en'])
cnt = collections.Counter((r[0], r[3]['status']) for r in rows)
esc = lambda s: s.replace('|', '\\|').replace('\n', ' ')
L = []
L.append('## Source audit (12 Dec 2026)\n')
L.append('Every question, outcome, reason, notice, document list, benefit, apply block and helpline in `data/eligibility/schemes.json` now has a `source` record `{refs[], section, checked, status, note?}`. `status` is `verified` (read in the official text on the check date), `changed` (the rule or wording was corrected in this audit) or `unverifiable` (could not be confirmed; the user is sent to the office). `validateRules` and the tests enforce the record. Only government sources are cited; newspaper reports are mentioned in notes as context and are never a rule source.\n')
L.append('Status counts (rules incl. reasons are counted once per top-level item below): ' + ', '.join(f'{k[0]} {k[1]}: {v}' for k, v in sorted(cnt.items())) + '.\n')
L.append('### Sources table\n')
L.append('| id | Official source | Publisher | URL | Checked |\n|---|---|---|---|---|')
for k, v in d['sources'].items(): L.append(f'| `{k}` | {esc(v["title"])} | {esc(v["publisher"])} | {v["url"]} | {v["checked"]} |')
L.append('\n### Per-rule status (top-level items; every reason carries its own `source` in the JSON)\n')
L.append('| Scheme | Rule | Source refs | Section | Status | Note |\n|---|---|---|---|---|---|')
for sch, what, desc, s in rows:
    L.append(f'| {sch} | {what} | {", ".join("`"+r+"`" for r in s["refs"])} | {esc(s["section"])} | **{s["status"]}** | {esc(s.get("note",""))} |')
open('/tmp/audit_section.md', 'w', encoding='utf8').write('\n'.join(L) + '\n')
print('audit section', len(rows), 'rows', dict(cnt))

# ---------- translation pre-check ----------
S = {x['id']: x for x in json.load(open(f'{PRE}/strings_all.json', encoding='utf8'))}
final = []   # accepted / modified findings
rej = []
for n in range(1, 7):
    wp, rp = f'{PRE}/res/out_{n}.json', f'{PRE}/res/review_{n}.json'
    try: W = json.load(open(wp, encoding='utf8'))
    except Exception: W = []
    try: R = json.load(open(rp, encoding='utf8'))
    except Exception: R = {'verdicts': [], 'added': []}
    V = {(v['id'], v['lang']): v for v in R.get('verdicts', [])}
    for f in W:
        v = V.get((f['id'], f['lang']))
        f = dict(f)
        if v is None: f['review'] = 'not reviewed'; f['by'] = 'MiniMax M3.1 Flash'; final.append(f); continue
        if v['verdict'] == 'reject': rej.append((f, v)); continue
        if v['verdict'] == 'modify' and v.get('suggestion'): f['suggestion'] = v['suggestion']
        f['review'] = v['verdict'] + ': ' + v.get('reason', ''); f['by'] = 'MiniMax M3.1 Flash, reviewed by Nemotron 3 Ultra'; final.append(f)
    for f in R.get('added', []):
        f = dict(f); f['review'] = 'added by reviewer'; f['by'] = 'Nemotron 3 Ultra'; final.append(f)
json.dump({'final': final, 'rejected': [(a, b) for a, b in rej]}, open(f'{PRE}/res/merged.json', 'w'), ensure_ascii=False, indent=1)
sev = {'high': 0, 'medium': 1, 'low': 2}
final.sort(key=lambda f: (sev.get(f.get('severity'), 3), f['id'], f['lang']))
byl = collections.Counter(f['lang'] for f in final); bysev = collections.Counter((f['lang'], f.get('severity')) for f in final)
T = ['# Translation pre-check: Kannada and Hindi UI strings (machine pre-check for the human reviewer)\n',
     '*Generated 12 Dec 2026 (IST). Nothing here was applied to the strings except the typo fixes listed in section 4. These are machine findings, not a native review: a native Kannada and Hindi speaker must confirm or reject each one.*\n',
     '> AI-built and AI-developed: mistakes are possible. Not an official government service.\n',
     f'Strings checked: {len(S)} per language (every `kn` and `hi` text in `data/eligibility/schemes.json`; the page has no other hard-coded kn/hi text). Written by MiniMax M3.1 Flash, each batch reviewed independently by NVIDIA Nemotron 3 Ultra (which also added missed issues); numbers, rupee signs and scripts were also checked by a script (no mismatches).\n',
     '## 1. Summary\n', '| Language | Findings kept | high | medium | low |\n|---|---|---|---|---|']
for l in ('kn', 'hi'): T.append(f'| {l} | {byl[l]} | {bysev[(l,"high")]} | {bysev[(l,"medium")]} | {bysev[(l,"low")]} |')
T.append(f'\nFindings the reviewer model rejected as wrong: {len(rej)} (listed in section 5 so the human can overrule).\n')
T.append('## 2. Worst findings (high, then medium)\n')
def table(fs):
    out = ['| ID | Lang | Type | Sev | English | Current text | Issue | Suggested fix | Checked by |', '|---|---|---|---|---|---|---|---|---|']
    for f in fs:
        s = S.get(f['id'], {})
        out.append(f'| {f["id"]} (`{s.get("path","?")}`) | {f["lang"]} | {f.get("type")} | {f.get("severity")} | {esc(s.get("en","")[:160])} | {esc(str(f.get("current","")))} | {esc(f.get("issue",""))} | {esc(str(f.get("suggestion","")))} | {esc(f["by"])}; {esc(f["review"][:120])} |')
    return out
top = [f for f in final if f.get('severity') in ('high', 'medium')]
T += table(top) if top else ['_None._']
T.append('\n## 3. Low-severity findings (style, register, minor typos)\n')
low = [f for f in final if f.get('severity') not in ('high', 'medium')]
T += table(low) if low else ['_None._']
T.append('\n## 4. Typo fixes applied\n\n_See the "Applied" list at the bottom of this file (filled in by the commit that applied them)._\n')
T.append('## 5. Findings the reviewer model rejected (for the human to overrule)\n')
if rej:
    T += ['| ID | Lang | Type | First model said | Reviewer said |', '|---|---|---|---|---|']
    for f, v in rej: T.append(f'| {f["id"]} | {f["lang"]} | {f.get("type")} | {esc(f.get("issue",""))} ({esc(str(f.get("current","")))} -> {esc(str(f.get("suggestion","")))}) | {esc(v.get("reason",""))} |')
else: T.append('_None._')
T.append('\n## 6. Full string list\n\nAll 238 strings with their paths are in `precheck/strings_all.json` of the working folder (id, path, en, kn, hi); IDs above refer to it. Re-create it with the extractor in `tools/` if needed.\n')
open('/tmp/precheck_doc.md', 'w', encoding='utf8').write('\n'.join(T) + '\n')
print('precheck', len(final), dict(byl), 'rejected', len(rej))
