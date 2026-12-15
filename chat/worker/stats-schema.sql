-- voiceless-stats (Cloudflare D1): anonymous daily counters. No IPs, no cookies, no question text: only fixed labels.
-- metric: visit, visit_lang, question, question_lang, question_topic, unanswered, unanswered_topic, unanswered_lang,
--         thumb_up, thumb_up_topic, thumb_down, thumb_down_topic, thumb_down_lang, tile
-- label: '' for totals, else a language code (home/langs.js) or a topic label (home/topics.js).
CREATE TABLE IF NOT EXISTS counts (day TEXT NOT NULL, metric TEXT NOT NULL, label TEXT NOT NULL DEFAULT '', n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, metric, label));
