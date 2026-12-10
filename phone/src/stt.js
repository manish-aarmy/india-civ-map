// WhatsApp voice notes -> text with Workers AI Whisper (free allocation: 10,000 neurons/day on the Workers Free plan;
// past that the call fails and we ask the person to type, so it can never bill). Audio is fetched, transcribed in
// memory and dropped; it is never stored.
export const WHISPER = '@cf/openai/whisper-large-v3-turbo';
export const MAX_AUDIO_BYTES = 3 * 1024 * 1024; // ~3 min of WhatsApp opus

function b64(buf) { let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); }

/** @returns {Promise<{text: string, lang: string|null} | null>} null when it can't be done (no AI binding, too big, error) */
export async function transcribe(env, mediaUrl, { fetchImpl = (...a) => fetch(...a), hintLang } = {}) {
  if (!env.AI || !/^https:\/\/([a-z0-9-]+\.)*(twilio\.com|twiliocdn\.com)\//i.test(mediaUrl || '')) return null;
  try {
    const headers = {};
    // Twilio media URLs need Basic auth when "Enforce HTTP Auth on Media URLs" is on in the console.
    if (env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN) headers.authorization = 'Basic ' + btoa(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`);
    const r = await fetchImpl(mediaUrl, { headers, redirect: 'follow' });
    if (!r.ok) return null;
    const buf = await r.arrayBuffer();
    if (!buf.byteLength || buf.byteLength > MAX_AUDIO_BYTES) return null;
    const input = { audio: b64(buf), task: 'transcribe', vad_filter: true };
    if (hintLang) input.language = hintLang;
    const out = await env.AI.run(WHISPER, input);
    const text = String(out?.text || '').trim();
    return text ? { text: text.slice(0, 600), lang: out?.transcription_info?.language || null } : null;
  } catch { return null; }
}
