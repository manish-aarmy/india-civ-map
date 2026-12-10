// Voice for the Voiceless home, free only, in this order:
//   speech-to-text: 1. the browser's SpeechRecognition (Chrome/Edge/Samsung Internet on Android; audio goes to
//                      the browser maker's speech service), 2. Bhashini via our Worker, if <meta name="voice-proxy"> is set,
//                   3. none: the mic explains that and the page works by tiles and typing.
//   text-to-speech: 1. the phone's own voice (speechSynthesis) for that language, 2. Bhashini via the Worker,
//                   3. none: the answer stays on screen with a note on how to add a voice.
// Nothing is recorded or stored by this page.

export const hasRecognition = () => !!(globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition);
export const hasSynthesis = () => typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined';

/** Wait (briefly) for the browser's voice list, which loads asynchronously on Chrome. */
export function voicesReady(timeout = 1500) {
  if (!hasSynthesis()) return Promise.resolve([]);
  const now = speechSynthesis.getVoices();
  if (now.length) return Promise.resolve(now);
  return new Promise(res => {
    const done = () => res(speechSynthesis.getVoices());
    try { speechSynthesis.addEventListener('voiceschanged', done, { once: true }); } catch { }
    setTimeout(done, timeout);
  });
}
export function pickVoice(voices, locale) {
  const want = locale.toLowerCase(), base = want.split('-')[0];
  const norm = v => String(v.lang || '').toLowerCase().replace('_', '-');
  return voices.find(v => norm(v) === want) || voices.find(v => norm(v).split('-')[0] === base) || null;
}

/** Split long text into sentence chunks: Android Chrome stops long utterances part way. */
export function chunks(text, max = 180) {
  const parts = String(text).replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim().split(/(?<=[.!?।॥])\s+/);
  const out = []; let cur = '';
  for (const p of parts) {
    if ((cur + ' ' + p).trim().length > max && cur) { out.push(cur.trim()); cur = ''; }
    if (p.length > max) { for (let i = 0; i < p.length; i += max) out.push(p.slice(i, i + max)); continue; }
    cur += ' ' + p;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

export class Voice {
  constructor({ proxy = '', onState = () => {} } = {}) { this.proxy = proxy.replace(/\/$/, ''); this.onState = onState; this.audio = null; this.rec = null; this.last = null; }

  /** Can this device speak the language? 'local' | 'remote' | 'none' */
  async ttsMode(locale) {
    if (hasSynthesis() && pickVoice(await voicesReady(), locale)) return 'local';
    return this.proxy ? 'remote' : 'none';
  }

  async speak(text, locale, { rate = 0.9 } = {}) {
    this.stop();
    this.last = { text, locale };
    const mode = await this.ttsMode(locale);
    if (mode === 'local') {
      const v = pickVoice(speechSynthesis.getVoices(), locale);
      const parts = chunks(text);
      parts.forEach((p, i) => {
        const u = new SpeechSynthesisUtterance(p); u.lang = locale; u.rate = rate; try { if (v) u.voice = v; } catch { }
        if (i === 0) u.onstart = () => this.onState('speaking');
        if (i === parts.length - 1) { u.onend = () => this.onState('idle'); u.onerror = () => this.onState('idle'); }
        speechSynthesis.speak(u);
      });
      if (!parts.length) this.onState('idle');
      return 'local';
    }
    if (mode === 'remote') {
      try {
        const r = await fetch(this.proxy + '/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: chunks(text, 600)[0] || '', lang: locale.split('-')[0] }) });
        if (!r.ok) throw new Error(r.status);
        const j = await r.json();
        this.audio = new Audio('data:audio/wav;base64,' + j.audio);
        this.audio.onended = () => this.onState('idle'); this.onState('speaking');
        await this.audio.play();
        return 'remote';
      } catch { this.onState('idle'); return 'none'; }
    }
    return 'none';
  }
  replay() { return this.last ? this.speak(this.last.text, this.last.locale) : Promise.resolve('none'); }
  stop() {
    try { if (hasSynthesis()) speechSynthesis.cancel(); } catch { }
    try { if (this.audio) { this.audio.pause(); this.audio = null; } } catch { }
    this.onState('idle');
  }

  /** 'browser' | 'remote' | 'none' */
  sttMode() { return hasRecognition() ? 'browser' : (this.proxy && globalThis.MediaRecorder && navigator.mediaDevices ? 'remote' : 'none'); }

  /**
   * Listen once. Calls onPartial(text) while hearing, resolves with the final text ('' if nothing heard).
   * Rejects with Error('denied') if the mic is blocked, Error('unsupported') if there is no way to listen.
   */
  listen(locale, { onPartial = () => {} } = {}) {
    const mode = this.sttMode();
    if (mode === 'browser') {
      return new Promise((resolve, reject) => {
        const SR = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
        const rec = new SR(); this.rec = rec; let final = '', settled = false;
        rec.lang = locale; rec.interimResults = true; rec.maxAlternatives = 1; rec.continuous = false;
        rec.onresult = e => { let t = ''; for (const r of e.results) t += r[0].transcript; onPartial(t); if (e.results[e.results.length - 1].isFinal) final = t; };
        rec.onerror = e => { if (settled) return; settled = true; this.rec = null; (e.error === 'not-allowed' || e.error === 'service-not-allowed') ? reject(new Error('denied')) : resolve(final); };
        rec.onend = () => { if (settled) return; settled = true; this.rec = null; resolve(final); };
        rec.start();
      });
    }
    if (mode === 'remote') return this._listenRemote(locale);
    return Promise.reject(new Error('unsupported'));
  }
  stopListening() { try { this.rec?.stop(); } catch { } try { this.recorder?.state === 'recording' && this.recorder.stop(); } catch { } }

  async _listenRemote(locale) {
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { throw new Error('denied'); }
    const rec = new MediaRecorder(stream); this.recorder = rec; const parts = [];
    rec.ondataavailable = e => parts.push(e.data);
    const stopped = new Promise(r => { rec.onstop = r; });
    rec.start(); setTimeout(() => rec.state === 'recording' && rec.stop(), 7000); // up to 7 s per question
    await stopped; stream.getTracks().forEach(t => t.stop());
    const wav = await toWav16k(new Blob(parts, { type: rec.mimeType }));
    const r = await fetch(this.proxy + '/stt', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ audio: wav, lang: locale.split('-')[0] }) });
    if (!r.ok) return '';
    return (await r.json()).text || '';
  }
}

/** Decode recorded audio and re-encode as 16 kHz mono 16-bit WAV (base64), the format Bhashini ASR takes. */
async function toWav16k(blob) {
  const buf = await blob.arrayBuffer();
  const ctx = new (globalThis.AudioContext || globalThis.webkitAudioContext)();
  const decoded = await ctx.decodeAudioData(buf); ctx.close?.();
  const off = new OfflineAudioContext(1, Math.ceil(decoded.duration * 16000), 16000);
  const src = off.createBufferSource(); src.buffer = decoded; src.connect(off.destination); src.start();
  const pcm = (await off.startRendering()).getChannelData(0);
  const out = new DataView(new ArrayBuffer(44 + pcm.length * 2));
  const w = (o, s) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); out.setUint32(4, 36 + pcm.length * 2, true); w(8, 'WAVE'); w(12, 'fmt '); out.setUint32(16, 16, true);
  out.setUint16(20, 1, true); out.setUint16(22, 1, true); out.setUint32(24, 16000, true); out.setUint32(28, 32000, true);
  out.setUint16(32, 2, true); out.setUint16(34, 16, true); w(36, 'data'); out.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i])) * 0x7fff, true);
  let bin = ''; const bytes = new Uint8Array(out.buffer);
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
