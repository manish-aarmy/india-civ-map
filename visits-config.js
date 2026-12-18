// Visit counter settings. Everything is OFF until Manish approves turning it on.
// enabled: send one anonymous page key per page load to the voiceless-visits Worker.
// endpoint: the deployed Worker URL, e.g. "https://voiceless-visits.<account>.workers.dev" (fill in after deploy).
// publicCounter: show "N visits this month" in an element with data-visits-counter (none on the pages yet).
// cloudflareAnalytics + cloudflareToken: optional Cloudflare Web Analytics (cookie-free). Token comes from the dashboard.
window.VOICELESS_VISITS = { enabled: false, endpoint: "", publicCounter: false, cloudflareAnalytics: false, cloudflareToken: "" };
