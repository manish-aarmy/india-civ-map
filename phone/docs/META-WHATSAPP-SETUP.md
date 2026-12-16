# WhatsApp through Meta's free Cloud API (test number)

Why this exists: Twilio's WhatsApp Sandbox webhook settings are behind a paid upgrade. Meta's own WhatsApp Cloud API has a
**free test phone number** and a free webhook, and the same bot logic answers (`/wa/webhook` in `src/worker.js`, same
`brain.js`, safety layer, helplines, Kannada/Hindi/English, AI-built notice). The Twilio routes stay as they were.

Everything below is free. Do not add a payment method, upgrade, or "verify your business" for the pilot.
Menu names on developers.facebook.com change now and then; if a label differs slightly, look for the nearest match.

## What you need from Meta (4 values)

| Value | Where | Becomes the Worker secret |
|---|---|---|
| Temporary access token (valid 24 hours) | WhatsApp > API Setup | `WA_TOKEN` |
| Phone number ID of the **test** number (a long number; not the phone number itself) | WhatsApp > API Setup | `WA_PHONE_NUMBER_ID` |
| App secret | App settings > Basic > App secret > Show | `WA_APP_SECRET` |
| Verify token (already generated and set on the Worker) | file `/workspace/civi/phone-wt/.wa_verify_token` on the box | `WA_VERIFY_TOKEN` (already set) |

## Steps on developers.facebook.com

1. Sign in with the Facebook account that will own the app, accept the developer terms if asked (free).
2. **My Apps > Create App.** Pick the use case **"Connect with customers through WhatsApp"** (if you see the older list,
   choose app type **Business**; if you only see "Other", choose **Other > Business**). App name: `Voiceless pilot`.
   Contact email: `manish@assistarmy.in`. If it asks for a Business portfolio, pick "I don't want to connect a business portfolio yet",
   or create a free one. No verification is needed.
3. On the app dashboard, add the **WhatsApp** product (**Set up**) if it is not already there.
4. Open **WhatsApp > API Setup**. Under **Step 1, Select phone numbers**, the **From** box shows a free **test number**
   (Meta creates one automatically). Copy its **Phone number ID** and click **Generate access token** for the temporary token (24 hours).
   Never paste either value anywhere except the secret prompts below.
5. In **Step 1 > To**, choose **Manage phone number list** and add the recipient **+91 99007 52200** (Manish's phone).
   Meta sends a code to that WhatsApp; enter it. Only numbers added here can chat with the test number (up to 5).
6. Open **WhatsApp > Configuration** (Webhook). Click **Edit** and enter:
   - **Callback URL:** `https://voiceless-phone.voiceless-in.workers.dev/wa/webhook`
   - **Verify token:** the contents of `/workspace/civi/phone-wt/.wa_verify_token`
   Click **Verify and save**. Meta calls the Worker's GET handshake; success means the token matches.
7. Under **Webhook fields** (same page), find **messages** and click **Subscribe**. Other fields are not needed.
8. **App settings > Basic**: click **Show** next to **App secret** (Meta asks for the Facebook password) and copy it.
9. Put the three values on the Worker (on the box, from `phone/`; the value is typed or piped, never put in a command line or a file in git).
   **Set `WA_APP_SECRET` first**, so signatures are enforced before replies can be sent:
   ```bash
   npx wrangler@latest secret put WA_APP_SECRET
   npx wrangler@latest secret put WA_PHONE_NUMBER_ID
   npx wrangler@latest secret put WA_TOKEN
   ```
10. Check `https://voiceless-phone.voiceless-in.workers.dev/health`: `wa_token_set`, `wa_verify_token_set`, `wa_app_secret_set`,
    `wa_phone_number_id_set` must all be `true` and `wa_signature_check` must be `"enforced"`.
11. From +91 99007 52200, open WhatsApp and message the test number (Meta shows its number in API Setup). Send `menu`, or a question in Kannada, Hindi or English.
    The bot should reply within a few seconds.

If **Verify and save** fails: the callback URL has a typo, or the token differs (paste it from the file with no spaces or newline).
If messages arrive but no reply: check `/health` flags, that the access token has not expired, and that the sender is on the recipient list.

## The bot's behaviour on this channel

- Replies in the language the user writes in; Kannada until the script says otherwise (a Latin-script message is read as English). The AI-built / not-official notice is on the first reply and in every footer.
- Text messages (also button and list replies) are answered. Images, audio, stickers and the rest get a polite "please type your question" reply. Voice notes are a later item (they need a media download with the token).
- Each reply is at most 4,000 characters (WhatsApp's limit is 4,096); longer ones go out as up to 3 messages.
- The incoming message is marked read; the webhook returns 200 at once and the reply is sent afterwards (`ctx.waitUntil`).
- A repeated message id from Meta is answered once (dedupe map in the sender's Durable Object, so it holds across Worker instances).
- `X-Hub-Signature-256` (HMAC-SHA256 of the raw body with the app secret) is enforced. If `WA_APP_SECRET` is not set, the webhook returns 500 "WhatsApp signature secret not configured" before reading the body, and `/health` says `wa_signature_check: "not_configured"`. Nothing can be sent without `WA_TOKEN`.
- What is stored: only the recent **message ids** (up to 200, for 24 hours) and the **rate-limit timestamps** in the
  sender's Durable Object, so a duplicate is answered once and the 15-per-10-minute / 80-per-day limits survive a restart.
  No message text, no phone number (the sender is named by a keyed hash), no answer cache. Workers Logs stay off.

## Token lifetime

- The temporary token from API Setup **expires after 24 hours**. Re-generate it and run `npx wrangler@latest secret put WA_TOKEN` again. The Worker version needs no redeploy.
- For a token that does not expire: in **Meta Business Settings (business.facebook.com/settings) > Users > System users**, create a system user (Admin),
  **Assign assets** (the app, full control), then **Generate token** for the app with the `whatsapp_business_messaging` and
  `whatsapp_business_management` permissions and expiry **Never**. This may ask for a Business portfolio. Put it in `WA_TOKEN`.
- The free test number can only message the 5 numbers on the recipient list. To message the public, the app needs Meta business verification, a real
  number and an app review; that is a later step, and Meta's rates then apply (service conversations started by the user: first 1,000 a month free).

## Free-tier limits

Cloud API test number: free, 5 recipients, 24-hour test token. Cloudflare Workers Free: 100,000 requests/day. AI answers: about 50 a day on OpenRouter's free
tier (shared with the website), then the offline engine answers.

## Secrets recap (Worker secrets; none of them is ever committed or printed)

`WA_VERIFY_TOKEN`, `WA_APP_SECRET`, `WA_TOKEN`, `WA_PHONE_NUMBER_ID` (all four; the last one could also be a plain var, since it is not secret).
