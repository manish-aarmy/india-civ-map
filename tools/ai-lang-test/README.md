# AI language tester (Kannada, Hindi, English)

There are no native-speaker testers yet, so this tool checks the Bengaluru Urban pilot answers with AI. **It is AI-built and the AI judges can be wrong: a native speaker should confirm every failure before a fix ships.**

What it runs, offline, with the repo's own code and data:
- the topic tile answers (ration, pension, complaint, office, police, hospital, MP) for Bengaluru Urban,
- 9 chat questions (`questions.json`, same meaning in en / hi / kn) through the offline chat engine,
- the scheme finder ("checker") for three profiles (senior, farmer, widow). Scheme details are English-only data today, so they are checked for pension figures only.

Checks:
1. Deterministic: any rupee amount or income limit in a pension line (not allowed until the official order is checked), Latin-script share in kn / hi answers (outside URLs, names, acronyms and source lines), empty answers, in-scope questions refused.
2. AI (needs `NVIDIA_API_KEY`, NVIDIA NIM free API): a writer model (`nvidia/nemotron-3-ultra-550b-a55b`) back-translates each kn / hi answer; a **different** judge model (`minimaxai/minimax-m3.1-flash`) compares it with the English answer and flags `wrong_meaning`, `untranslated`, `missing` and `pension_figure`.

Run (repo root):

    node tools/ai-lang-test/run.mjs              # AI checks if NVIDIA_API_KEY is set, else deterministic only
    node tools/ai-lang-test/run.mjs --no-ai      # deterministic only
    node tools/ai-lang-test/run.mjs --langs kn   # one language; --writer / --judge pick other NIM models; --strict exits 1 on failures

Reports go to `tools/ai-lang-test/reports/<date>.md` and `.json` (git-ignored). In GitHub: Actions → "AI language test" → Run workflow (manual only; add the repository secret `NVIDIA_API_KEY` for the AI step). It is not a CI gate.
NVIDIA's free API is for testing: prompts contain only the site's public answers, never user data.
