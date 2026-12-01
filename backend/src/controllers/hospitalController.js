const Hospital = require('../models/Hospital');
const User = require('../models/User');
const { logSystemEvent } = require('../utils/systemLogger');
const { deviceOf, actorOf } = require('../utils/requestDevice');

const SEARCH_RADIUS = 5000;
const CACHE_MS = 30 * 60 * 1000;
const SERVER_TIMEOUT_MS = 25000;
const OVERPASS_SERVERS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.openstreetmap.fr/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];

// Saved nearby results, keyed by rounded coordinates (about 100 m).
const nearbyCache = new Map();
// Searches still running, so repeated taps share one request.
const nearbyInFlight = new Map();

// Only these fields can be saved from the app. Anything else in the request is ignored.
const HOSPITAL_FIELDS = [
  'name', 'city', 'address', 'phone', 'email', 'type',
  'emergencyRoom', 'latitude', 'longitude', 'isActive',
];

const pickHospitalFields = (body = {}) => {
  const out = {};
  HOSPITAL_FIELDS.forEach((f) => {
    if (body[f] !== undefined) out[f] = body[f];
  });
  return out;
};

// Escapes characters that have special meaning in a regular expression.
const escapeRegex = (text = '') => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Who did the action, shown in System Logs.
const safeLog = async (req, entry) => {
  try {
    await logSystemEvent(req, {
      ...entry,
      actor: await actorOf(req),
      device: { deviceName: await deviceOf(req) },
    });
  } catch (e) {
    console.error('System log failed:', e.message);
  }
};

function buildAddress(tags) {
  const parts = [tags['addr:housenumber'], tags['addr:street'], tags['addr:city'] || tags['addr:suburb']].filter(Boolean);
  return parts.length > 0 ? parts.join(', ') : 'Address not available';
}

function parseElements(elements) {
  return elements
    .map((el) => {
      const lat = el.lat ?? el.center?.lat;
      const lon = el.lon ?? el.center?.lon;
      const tags = el.tags || {};
      return {
        id: String(el.id),
        name: tags.name || tags['name:en'] || null,
        address: buildAddress(tags),
        phone: tags.phone || tags['contact:phone'] || tags['contact:mobile'] || tags['phone:emergency'] || null,
        website: tags.website || tags['contact:website'] || tags.url || null,
        operator: tags.operator || null,
        openingHours: tags.opening_hours || null,
        emergency: tags.emergency || null,
        wheelchair: tags.wheelchair || null,
        healthcare: tags.healthcare || null,
        lat,
        lng: lon,
      };
    })
    .filter((h) => h.lat && h.lng && h.name);
}

// Asks one Overpass server. Throws with a clear reason if it fails.
async function askServer(server, query) {
  const res = await fetch(server, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
      'User-Agent': 'MediFirst/1.0 (emergency hospital locator)',
    },
    body: `data=${encodeURIComponent(query)}`,
    signal: AbortSignal.timeout(SERVER_TIMEOUT_MS),
  });

  if (!res.ok) throw new Error(`HTTP ${res.status}`);

  const text = await res.text();
  if (!text.trim().startsWith('{')) throw new Error('returned a non-JSON page (busy or blocked)');

  const data = JSON.parse(text);
  if (!Array.isArray(data.elements)) throw new Error('no elements in response');
  return data.elements;
}

// Asks all servers at once. The first valid answer wins. Failures are logged with the reason.
async function queryOverpass(lat, lng) {
  const query = `[out:json][timeout:25];nwr["amenity"="hospital"](around:${SEARCH_RADIUS},${lat},${lng});out center 40;`;

  const attempts = OVERPASS_SERVERS.map((server) =>
    askServer(server, query).catch((err) => {
      console.error(`[nearby] ${server} failed: ${err.message}`);
      throw err;
    })
  );

  try {
    return await Promise.any(attempts);
  } catch {
    throw new Error('All map servers failed');
  }
}

// Runs one search, shared by every caller asking for the same area at the same time.
function searchOnce(lat, lng) {
  const key = `${lat.toFixed(3)},${lng.toFixed(3)}`;
  if (nearbyInFlight.has(key)) return nearbyInFlight.get(key);

  const job = (async () => {
    try {
      let elements;
      try {
        elements = await queryOverpass(lat, lng);
      } catch {
        console.error('[nearby] retrying once in 2 seconds');
        await new Promise((r) => setTimeout(r, 2000));
        elements = await queryOverpass(lat, lng);
      }
      const hospitals = parseElements(elements);
      if (nearbyCache.size > 200) nearbyCache.clear();
      nearbyCache.set(key, { time: Date.now(), data: hospitals });
      return hospitals;
    } finally {
      nearbyInFlight.delete(key);
    }
  })();

  nearbyInFlight.set(key, job);
  return job;
}

// ── Public (user and guest) reads ──

// Shows every hospital that is not explicitly turned off.
exports.getHospitals = async (req, res) => {
  try {
    const { city, type, emergency } = req.query;
    const filter = { isActive: { $ne: false } };
    if (city) filter.city = new RegExp(escapeRegex(city), 'i');
    if (type) filter.type = type;
    if (emergency === 'true') filter.emergencyRoom = true;

    const list = await Hospital.find(filter).sort({ name: 1 });
    res.json({ success: true, count: list.length, hospitals: list });
  } catch (e) {
    res.status(500).json({ success: false, message: 'Server error', error: e.message });
  }
};

// GET /api/hospitals/nearby?lat=..&lng=..
exports.getNearbyHospitals = async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return res.status(400).json({ success: false, message: 'lat and lng are required.' });
  }

  const key = `${lat.toFixed(3)},${lng.toFixed(3)}`;
  const cached = nearbyCache.get(key);
  if (cached && Date.now() - cached.time < CACHE_MS) {
    return res.json({ success: true, cached: true, hospitals: cached.data });
  }

  try {
    const hospitals = await searchOnce(lat, lng);
    res.json({ success: true, cached: false, hospitals });
  } catch (e) {
    console.error('[nearby] final failure:', e.message);
    res.status(503).json({
      success: false,
      message: 'Nearby search is busy right now. Wait a moment, then tap Try Again.',
    });
  }
};

// ── Admin CRUD ──

exports.getAllHospitals = async (req, res) => {
  try {
    const list = await Hospital.find().sort({ createdAt: -1 });
    res.json({ success: true, count: list.length, hospitals: list });
  } catch (e) {
    res.status(500).json({ success: false, message: 'Server error', error: e.message });
  }
};

exports.createHospital = async (req, res) => {
  try {
    const data = pickHospitalFields(req.body);
    if (!data.name || !String(data.name).trim()) {
      return res.status(400).json({ success: false, message: 'Hospital name is required.' });
    }
    data.name = String(data.name).trim();
    if (data.isActive === undefined) data.isActive = true;

    const h = await Hospital.create(data);

    await safeLog(req, {
      type: 'hospital',
      action: 'hospital_created',
      description: `Added hospital "${h.name}"`,
      target: { model: 'Hospital', id: String(h._id) },
    });

    res.status(201).json({ success: true, message: 'Hospital added.', hospital: h });
  } catch (e) {
    res.status(500).json({ success: false, message: 'Server error', error: e.message });
  }
};

exports.updateHospital = async (req, res) => {
  try {
    const data = pickHospitalFields(req.body);
    if (data.name !== undefined && !String(data.name).trim()) {
      return res.status(400).json({ success: false, message: 'Hospital name cannot be empty.' });
    }
    if (data.name !== undefined) data.name = String(data.name).trim();

    const h = await Hospital.findByIdAndUpdate(req.params.id, data, { new: true, runValidators: true });
    if (!h) return res.status(404).json({ success: false, message: 'Hospital not found.' });

    await safeLog(req, {
      type: 'hospital',
      action: 'hospital_updated',
      description: `Updated hospital "${h.name}"`,
      target: { model: 'Hospital', id: String(h._id) },
    });

    res.json({ success: true, message: 'Hospital updated.', hospital: h });
  } catch (e) {
    res.status(500).json({ success: false, message: 'Server error', error: e.message });
  }
};

exports.deleteHospital = async (req, res) => {
  try {
    const h = await Hospital.findByIdAndDelete(req.params.id);
    if (!h) return res.status(404).json({ success: false, message: 'Hospital not found.' });

    await safeLog(req, {
      type: 'hospital',
      action: 'hospital_deleted',
      description: `Deleted hospital "${h.name}"`,
      target: { model: 'Hospital', id: String(h._id) },
    });

    res.json({ success: true, message: 'Hospital deleted.' });
  } catch (e) {
    res.status(500).json({ success: false, message: 'Server error', error: e.message });
  }
};