/* Voiceless · Civi: Bengaluru Urban pilot waitlist on map.voiceless.in/home/.
   Sends the form to the persistent intake service (POST /api/v1/voiceless/leads). Nothing is sent until the visitor presses the button. */
(function () {
  'use strict';
  const LEADS_URL = 'https://intake.assistarmy.in/api/v1/voiceless/leads';
  const MSG = {
    en: {
      saving: 'Saving…',
      needName: 'Please enter your name.',
      needEmail: 'Please enter a valid email address.',
      ok: 'Thank you. You are on the Bengaluru Urban pilot waitlist.',
      okRef: ' Reference: ',
      rejected: 'Please check your name and email address, then try again.',
      offline: 'You seem to be offline, so your entry was not saved. Your answers are still here: reconnect and press the button again.',
      failed: 'Sorry, your entry could not be saved right now. Your answers are still here: please try again in a few minutes.',
    },
    kn: {
      saving: 'ಉಳಿಸಲಾಗುತ್ತಿದೆ…',
      needName: 'ದಯವಿಟ್ಟು ನಿಮ್ಮ ಹೆಸರನ್ನು ನಮೂದಿಸಿ.',
      needEmail: 'ದಯವಿಟ್ಟು ಸರಿಯಾದ ಇಮೇಲ್ ವಿಳಾಸವನ್ನು ನಮೂದಿಸಿ.',
      ok: 'ಧನ್ಯವಾದಗಳು. ನೀವು ಬೆಂಗಳೂರು ನಗರ ಪೈಲಟ್ ಕಾಯುವ ಪಟ್ಟಿಯಲ್ಲಿದ್ದೀರಿ.',
      okRef: ' ಉಲ್ಲೇಖ: ',
      rejected: 'ದಯವಿಟ್ಟು ನಿಮ್ಮ ಹೆಸರು ಮತ್ತು ಇಮೇಲ್ ವಿಳಾಸವನ್ನು ಪರಿಶೀಲಿಸಿ, ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
      offline: 'ನೀವು ಆಫ್‌ಲೈನ್‌ನಲ್ಲಿರುವಂತಿದೆ, ಆದ್ದರಿಂದ ನಿಮ್ಮ ನಮೂದು ಉಳಿದಿಲ್ಲ. ನಿಮ್ಮ ಉತ್ತರಗಳು ಇಲ್ಲೇ ಇವೆ: ಮತ್ತೆ ಸಂಪರ್ಕ ಪಡೆದು ಗುಂಡಿಯನ್ನು ಮತ್ತೊಮ್ಮೆ ಒತ್ತಿ.',
      failed: 'ಕ್ಷಮಿಸಿ, ನಿಮ್ಮ ನಮೂದನ್ನು ಈಗ ಉಳಿಸಲಾಗಲಿಲ್ಲ. ನಿಮ್ಮ ಉತ್ತರಗಳು ಇಲ್ಲೇ ಇವೆ: ದಯವಿಟ್ಟು ಕೆಲವು ನಿಮಿಷಗಳ ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
    },
    hi: {
      saving: 'सहेजा जा रहा है…',
      needName: 'कृपया अपना नाम लिखें।',
      needEmail: 'कृपया सही ईमेल पता लिखें।',
      ok: 'धन्यवाद। आप बेंगलुरु शहरी पायलट की प्रतीक्षा सूची में हैं।',
      okRef: ' संदर्भ: ',
      rejected: 'कृपया अपना नाम और ईमेल पता जाँचें, फिर दोबारा कोशिश करें।',
      offline: 'लगता है आप ऑफ़लाइन हैं, इसलिए आपकी प्रविष्टि सहेजी नहीं गई। आपके उत्तर यहीं हैं: दोबारा कनेक्ट करके बटन फिर दबाएँ।',
      failed: 'क्षमा करें, आपकी प्रविष्टि अभी सहेजी नहीं जा सकी। आपके उत्तर यहीं हैं: कृपया कुछ मिनट बाद फिर कोशिश करें।',
    },
  };
  const langOf = (form) => {
    const l = ((form.closest('[lang]') || {}).lang || document.documentElement.lang || 'en').toLowerCase();
    return MSG[l] ? l : 'en';
  };
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  async function submitLead(form, msgEl, formType) {
    const M = MSG[langOf(form)];
    const show = (text, cls) => { msgEl.textContent = text; msgEl.className = 'vl-msg' + (cls ? ' ' + cls : ''); };
    const v = (n) => (form.elements[n] ? String(form.elements[n].value || '').trim() : '');
    const name = v('name');
    const email = v('email');
    if (!name) { show(M.needName, 'err'); if (form.elements.name) form.elements.name.focus(); return; }
    if (!EMAIL_RE.test(email) || email.length > 160) { show(M.needEmail, 'err'); if (form.elements.email) form.elements.email.focus(); return; }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) { show(M.offline, 'err'); return; }
    show(M.saving);
    const btn = form.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;
    const headers = { 'Content-Type': 'application/json' };
    const payload = {
      form_type: formType || 'pilot_waitlist',
      name,
      email,
      organization: v('organization'),
      phone_or_ward: v('area') || v('phone_or_ward'),
      language: v('lang') || v('language') || 'English',
      plan: v('role') || formType || 'pilot_waitlist',
      message: v('message'),
    };
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 15000) : null;
    try {
      const res = await fetch(LEADS_URL, { method: 'POST', headers, body: JSON.stringify(payload), signal: ctrl ? ctrl.signal : undefined });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { show(res.status === 400 || res.status === 422 ? M.rejected : M.failed, 'err'); return; }
      show(M.ok + (data.lead_id ? M.okRef + data.lead_id : ''), 'ok');
      form.reset();
    } catch {
      show(typeof navigator !== 'undefined' && navigator.onLine === false ? M.offline : M.failed, 'err');
    } finally {
      if (timer) clearTimeout(timer);
      if (btn) btn.disabled = false;
    }
  }
  document.querySelectorAll('form.wform').forEach((wf) => {
    let msg = wf.querySelector('.vl-msg');
    if (!msg) {
      msg = document.createElement('div');
      msg.className = 'vl-msg';
      msg.setAttribute('role', 'status');
      msg.setAttribute('aria-live', 'polite');
      wf.appendChild(msg);
    }
    wf.addEventListener('submit', (e) => {
      e.preventDefault();
      submitLead(wf, msg, 'pilot_waitlist');
    });
  });
})();
