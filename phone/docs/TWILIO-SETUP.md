# Twilio setup for voiceless-phone (WhatsApp first, then voice)

> Voiceless is AI-built and may make mistakes. It is not an official government service.

The code is already live on the Cloudflare Workers **Free** plan:

| What | URL |
|---|---|
| Health check | https://voiceless-phone.voiceless-in.workers.dev/health |
| Messaging webhook (WhatsApp Sandbox, SMS) | `https://voiceless-phone.voiceless-in.workers.dev/msg/incoming` (HTTP POST) |
| Voice webhook ("A call comes in") | `https://voiceless-phone.voiceless-in.workers.dev/voice/incoming` (HTTP POST) |
| ConversationRelay WebSocket (set automatically by the TwiML) | `wss://voiceless-phone.voiceless-in.workers.dev/voice/ws` |

Every Twilio route checks the `X-Twilio-Signature` header with the account's Auth Token. **Until the token is set,
the routes answer 503 on purpose**: verification is never skipped. `/health` shows `"auth_token_set": false` until then.

Everything below stays inside the **free trial**. Don't click Upgrade, Buy (beyond the free trial number), or
"Register a WhatsApp sender": those cost money (see "Production costs" at the end).

## 1. Put the Auth Token on the Worker (2 minutes)

1. Sign in to https://console.twilio.com (login in the vault). Check the Account SID ends in `…399a0` (the trial account in the vault).
2. On the account dashboard, under **Account Info**, click **Show** next to **Auth Token** and copy it.
3. On the box, in `india-civ-map/phone`, run and paste the token when asked (it is not echoed):
   ```bash
   npx wrangler@latest secret put TWILIO_AUTH_TOKEN
   ```
   Never paste the token into chat, a file or a commit. If it ever leaks, use **Rotate** on the same page and repeat.
4. Optional, for WhatsApp voice notes when "Enforce HTTP Auth on Media URLs" is on (Console → Settings → General):
   `npx wrangler@latest secret put TWILIO_ACCOUNT_SID` and paste the Account SID.
5. Open https://voiceless-phone.voiceless-in.workers.dev/health: it should say `"auth_token_set": true`.

## 2. WhatsApp Sandbox (free; the main channel)

1. Console → **Messaging** → **Try it out** → **Send a WhatsApp message**.
2. The page shows the sandbox number (**+1 415 523 8886**) and a join phrase like `join <two-words>`.
   From Manish's WhatsApp, send that exact phrase to +1 415 523 8886. Do the same from any tester's phone.
   Sandbox membership lasts 72 hours; after that, send the join phrase again.
3. Open the **Sandbox settings** tab. In **When a message comes in**, paste
   `https://voiceless-phone.voiceless-in.workers.dev/msg/incoming`, method **HTTP POST**. Leave the status callback empty. **Save**.
4. Test from WhatsApp: send `hi` (menu), `1` (ration card, with the "applications suspended" warning), `ದಾಖಲೆಗಳು`
   (documents, in Kannada), `वृद्धावस्था पेंशन`, `pm kisan check` (eligibility questions; answer with numbers), or a voice note. Replies come back in the language you wrote or spoke in.

Notes: the sandbox shows "Twilio Sandbox" as the sender name and only works for numbers that joined. Messages use the
trial's free allowance. Voice notes are transcribed with Workers AI Whisper (free daily allowance, then it asks the
person to type; it never bills).

## 3. Voice line (trial)

1. Console → **Voice** → **Settings** → **General**: turn on **Predictive and Generative AI/ML Features Addendum** and Save.
   ConversationRelay does not work without it.
2. Verify Manish's mobile as a caller: Console → **Phone Numbers** → **Manage** → **Verified Caller IDs** → **Add a new Caller ID**,
   enter `+91…`, choose call or SMS, type the code. A trial can only receive calls from verified numbers (up to 5).
3. Get the **trial phone number**: on the console home page, click **Get a trial phone number** (it is paid from trial
   credit, not your card). Don't buy a second number.
4. Console → **Phone Numbers** → **Manage** → **Active numbers** → click the number → **Voice Configuration**:
   **A call comes in** → **Webhook** → `https://voiceless-phone.voiceless-in.workers.dev/voice/incoming`, **HTTP POST**. **Save configuration**.
5. Call the number from the verified mobile. The trial first plays Twilio's trial notice ("press any key"), then
   Voiceless greets in Kannada, Hindi and English. Press **1** Kannada, **2** Hindi, **3** English (or say the language),
   say the district, then ask. Say "goodbye" / "ಧನ್ಯವಾದ" / "धन्यवाद", or press **0**, to end. `*` or `9` repeats.

Caveats:
- The trial number is a US number, so calling it from an Indian mobile is an **international call billed by the mobile
  operator**, not by Twilio. Keep test calls short, or wait for the upgrade and an Indian-reachable setup.
- Twilio's older docs (and the earlier helpline README) say ConversationRelay needs an upgraded account. If the call
  drops right after the trial notice, check Console → Monitor → Logs → Errors; if it says the feature needs an upgrade,
  wait for the Devpost $25 credit and upgrade then (the purchases step, with Manish's approval).
- No call recording is ever turned on. Twilio keeps its own call logs (with the caller's number) in the console.

## 4. Check it end to end without Twilio

`SMOKE_TOKEN=<the token you set> node bin/smoke.mjs` sends correctly signed fake Twilio requests (WhatsApp messages, the
voice webhook and a full ConversationRelay WebSocket call) and prints PASS/FAIL. It needs `npm i --no-save ws`.

## Production costs (money; not done, needs Manish's approval)

| Item | Cost (checked 10 Dec 2026) |
|---|---|
| WhatsApp **production sender** (own number with the Voiceless name, instead of the shared sandbox) | Meta Business verification + registering the sender in Twilio (WhatsApp Self Sign-up). Needs a phone number: a Twilio number (US local about $1.15/month) or an existing number. Display name needs Meta approval. |
| Twilio WhatsApp fee | **$0.005 per message, inbound and outbound** (plus $0.001 per failed message) |
| Meta's fee for replies (service messages) | Since 1 Oct 2026: **first 1,000 service messages a month per business number are free**, then **₹0.115 per delivered message** in India. Utility templates (e.g. reminders) ₹0.115 each, marketing ₹0.8631. |
| Voice | ConversationRelay about $0.07/min plus the number and per-minute call rates; Indian numbers need regulatory paperwork. |
| SMS to Indian numbers | Needs TRAI DLT registration (entity, sender ID, templates) before it can be used. |

Sources: https://www.twilio.com/en-us/whatsapp/pricing · https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing · https://help.twilio.com/articles/53100480177819
