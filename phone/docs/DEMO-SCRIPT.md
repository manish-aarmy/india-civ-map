# 2-minute demo script (Twilio Voice AI Hackathon, ConversationRelay)

Entries close 26 Jan 2027, 6:30 AM IST. Record on a verified phone; show the phone screen and a terminal/browser.

| Time | Show | Say / do |
|---|---|---|
| 0:00–0:15 | Title card: "Voiceless: government help by phone and WhatsApp, in Kannada, Hindi and English" | "Most people who need a ration card or a pension can't read a government website. Voiceless answers by voice, in their language, from official sources." |
| 0:15–0:45 | Call the number. | Trial notice, then the greeting in three languages with "AI-built, not official". Press **1**. Say **"ಬೆಂಗಳೂರು ನಗರ"**. Ask **"ವೃದ್ಧಾಪ್ಯ ವೇತನ ಎಲ್ಲಿ ಅರ್ಜಿ"**. It answers: the Nadakacheri, free, about 45 days, and names the source. |
| 0:45–1:00 | Same call. | Say **"my husband is beating me"** (or the Kannada line). It skips everything and reads **181** and **112** slowly. "Safety answers are rules, not AI, so they can't be talked out of it." |
| 1:00–1:10 | Same call. | Say **"ಧನ್ಯವಾದ"**. Goodbye repeats the not-official line and hangs up. |
| 1:10–1:45 | WhatsApp (sandbox). | Send `hi` (menu, disclaimer). Send `1` (ration card card: who can get it, documents, where to apply, links to ahara.kar.nic.in). Send `ಪಿಂಚಣಿ ಅರ್ಹತೆ ಪರಿಶೀಲಿಸಿ` and answer 1 / 67 / 2 / 1: "likely eligible", documents, Nadakacheri, disclaimer. Send a **Hindi voice note**: "वृद्धावस्था पेंशन के लिए कौन से कागज़ चाहिए". It shows "आपने कहा…" and answers in Hindi. |
| 1:45–2:00 | Architecture slide. | "Twilio ConversationRelay for speech, a Cloudflare Worker and Durable Objects on the free plan, the same engine and government data as voiceless.in, free AI models only, no recordings, numbers never stored. Next: one pilot district with frontline workers." |

Before recording: set the Auth Token (TWILIO-SETUP.md step 1), join the sandbox in the last 72 hours, and run `bin/smoke.mjs`.
