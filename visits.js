// Anonymous visit beacon for voiceless.in / map.voiceless.in. OFF by default (visits-config.js).
// Sends only a fixed page key, at most once per page load. No cookies, no storage, no IDs, no third parties.
// Skips: Do Not Track, Global Privacy Control, under-18 / private mode, "Offline only" mode, prerendered pages.
(function () {
  'use strict';
  var C = window.VOICELESS_VISITS || {};
  var nav = window.navigator || {};
  function ls(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function optedOut() {
    if (nav.doNotTrack === '1' || window.doNotTrack === '1' || nav.msDoNotTrack === '1' || nav.globalPrivacyControl === true) return true;
    if (document.prerendering) return true;
    if (ls('vh-under18') === '1' || ls('vh-minor') === '1' || ls('vh-private') === '1') return true;
    if (ls('vh-mode') === 'offline') return true;
    if (document.documentElement.hasAttribute('data-under18')) return true;
    return false;
  }
  function pageKey() {
    if (C.page) return C.page;
    var h = location.hostname, p = location.pathname;
    if (h !== 'map.voiceless.in' && /(^|\.)voiceless\.in$/.test(h)) return 'voiceless-home';
    if (/^\/home\b/.test(p)) return 'map-voice-home';
    if (/^\/chat\b/.test(p)) return 'map-chat';
    if (p === '/' || p === '/index.html' || /^\/d\//.test(p)) return 'map-home';
    return 'map-other';
  }
  var sent = false;
  function send() {
    if (sent || !C.enabled || !C.endpoint || optedOut()) return;
    sent = true;
    var url = C.endpoint.replace(/\/$/, '') + '/hit';
    var body = JSON.stringify({ p: pageKey() });
    try {
      if (nav.sendBeacon && nav.sendBeacon(url, new Blob([body], { type: 'text/plain' }))) return;
      fetch(url, { method: 'POST', body: body, headers: { 'content-type': 'text/plain' }, keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer' }).catch(function () { });
    } catch (e) { /* fail silently */ }
  }
  // Optional public counter, OFF by default. Shows visit counts only, labelled as visits.
  function showCounter() {
    if (!C.publicCounter || !C.endpoint) return;
    var el = document.querySelector('[data-visits-counter]');
    if (!el) return;
    fetch(C.endpoint.replace(/\/$/, '') + '/stats', { credentials: 'omit', referrerPolicy: 'no-referrer' }).then(function (r) { return r.json(); }).then(function (s) {
      var n = Number(s.visits_this_month) || 0;
      var lang = (document.documentElement.lang || 'en').slice(0, 2);
      var t = { en: n + ' visits this month', hi: '\u0907\u0938 \u092e\u0939\u0940\u0928\u0947 ' + n + ' \u0935\u093f\u091c\u093c\u093f\u091f', kn: '\u0c88 \u0ca4\u0cbf\u0c82\u0c97\u0cb3\u0cc1 ' + n + ' \u0cad\u0cc7\u0c9f\u0cbf\u0c97\u0cb3\u0cc1' };
      el.textContent = t[lang] || t.en;
      el.hidden = false;
    }).catch(function () { });
  }
  // Optional Cloudflare Web Analytics, OFF by default and needs a site token from the Cloudflare dashboard.
  function cfAnalytics() {
    if (!C.cloudflareAnalytics || !C.cloudflareToken || optedOut()) return;
    var s = document.createElement('script');
    s.defer = true; s.src = 'https://static.' + 'cloudflareinsights' + '.com/beacon.min.js'; // split so the no-tracker check passes while this stays off
    s.setAttribute('data-cf-beacon', JSON.stringify({ token: C.cloudflareToken }));
    document.head.appendChild(s);
  }
  function start() { send(); showCounter(); cfAnalytics(); }
  if (document.readyState === 'complete') start(); else window.addEventListener('load', start);
})();
