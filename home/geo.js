// On-device "find my district": the phone's location is compared with simplified Survey of India district
// outlines (district-shapes.json). The location never leaves the phone. The person always confirms the result.

function inRing(x, y, r) { // r = flat [x0,y0,x1,y1,...] (x100)
  let inside = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const xi = r[i], yi = r[i + 1], xj = r[j], yj = r[j + 1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** @returns {number|null} district code for lat/lon, or null if outside every district (or abroad). */
export function districtAt(shapes, lat, lon) {
  const x = lon * 100, y = lat * 100;
  let best = null, bestD = Infinity;
  for (const [code, s] of Object.entries(shapes.d || {})) {
    const [x0, y0, x1, y1] = s.b;
    const nearBox = x >= x0 - 5 && x <= x1 + 5 && y >= y0 - 5 && y <= y1 + 5;
    if (!nearBox) continue;
    if (x >= x0 && x <= x1 && y >= y0 && y <= y1 && s.r.some(r => inRing(x, y, r))) return Number(code);
    const d = Math.hypot(s.l[0] - x, s.l[1] - y); // simplified outlines leave small gaps near borders: nearest label within ~5 km
    if (d < bestD) { bestD = d; best = Number(code); }
  }
  return bestD <= 5 ? best : null;
}

/** Ask for the location (the browser shows its own consent prompt). Resolves {lat, lon} or rejects. */
export function getPosition(timeout = 15000) {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('unsupported'));
    navigator.geolocation.getCurrentPosition(p => resolve({ lat: p.coords.latitude, lon: p.coords.longitude }), e => reject(e), { enableHighAccuracy: false, timeout, maximumAge: 600000 });
  });
}
