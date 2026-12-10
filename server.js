const http = require('node:http');

const PORT = Number(process.env.PORT || 10000);
const ALLOWED_ORIGIN = 'https://nairobi-roleplay.onrender.com';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 12;
const cache = new Map();
const inFlight = new Map();

const OVERPASS = [
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass-api.de/api/interpreter'
];

function send(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
    'Vary': 'Origin'
  });
  res.end(JSON.stringify(body));
}

function validBbox(value) {
  const p = String(value || '').split(',').map(Number);
  if (p.length !== 4 || p.some(n => !Number.isFinite(n))) return null;
  const [south, west, north, east] = p;
  if (south < -1.40 || north > -1.15 || west < 36.65 || east > 37.05) return null;
  if (south >= north || west >= east || north - south > 0.06 || east - west > 0.06) return null;
  return p;
}

async function fetchMap(bbox) {
  const query = '[out:json][timeout:50];(way["building"](' + bbox.join(',') + ');way["highway"](' + bbox.join(',') + '););out tags geom;';
  let lastError;
  for (const endpoint of OVERPASS) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 55000);
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8', 'User-Agent': 'NairobiRoleplayMap/1.0' },
        body: 'data=' + encodeURIComponent(query),
        signal: controller.signal
      });
      if (!response.ok) throw new Error('Map provider HTTP ' + response.status);
      const data = await response.json();
      if (!Array.isArray(data.elements) || data.elements.length === 0) throw new Error('Map provider returned no map features');
      return data;
    } catch (error) {
      lastError = error.name === 'AbortError' ? new Error('Map provider timed out') : error;
    } finally {
      clearTimeout(timeout);
    }
  }
  throw lastError || new Error('All map providers failed');
}

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin;
  if (origin && origin !== ALLOWED_ORIGIN) return send(res, 403, { error: 'Origin not allowed' });

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400'
    });
    return res.end();
  }

  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/health') return send(res, 200, { ok: true, service: 'nairobi-map-proxy' });
  if (url.pathname !== '/api/map' || req.method !== 'GET') return send(res, 404, { error: 'Not found' });

  const bbox = validBbox(url.searchParams.get('bbox'));
  if (!bbox) return send(res, 400, { error: 'Invalid or oversized Nairobi map area' });

  const key = bbox.join(',');
  const cached = cache.get(key);
  if (cached && Date.now() - cached.time < CACHE_TTL_MS) {
    return send(res, 200, { ...cached.data, cached: true });
  }

  try {
    let pending = inFlight.get(key);
    if (!pending) {
      pending = fetchMap(bbox);
      inFlight.set(key, pending);
    }
    const data = await pending;
    cache.set(key, { time: Date.now(), data });
    while (cache.size > MAX_CACHE_ENTRIES) cache.delete(cache.keys().next().value);
    return send(res, 200, { ...data, cached: false });
  } catch (error) {
    return send(res, 502, { error: 'Real OpenStreetMap data is temporarily unavailable', detail: error.message });
  } finally {
    inFlight.delete(key);
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('Nairobi map proxy listening on port ' + PORT);
});
