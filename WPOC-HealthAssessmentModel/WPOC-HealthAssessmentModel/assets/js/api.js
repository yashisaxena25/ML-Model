/* WPOC Health Assessment API adapter.
   Set window.WPOC_API_URL in config.js for deployment. */
(function attachWpocApi(global) {
  const configuredUrl = new URLSearchParams(global.location.search).get('apiUrl') || global.WPOC_API_URL;
  if (!configuredUrl) {
    throw new Error('Set WPOC_API_URL in assets/js/config.js before loading the API adapter.');
  }
  const API_URL = configuredUrl.replace(/\/$/, '');

  // Only map symptom IDs whose meaning has a close match in the trained model.
  // Other WPOC symptoms are reported to the user and are not sent to /predict.
  const FEATURE_BY_SYMPTOM = {
    fever: 'fever', fatigue: 'fatigue', chills: 'chills', nsweat: 'sweating',
    wloss: 'recent weight loss', wgain: 'weight gain', appetite: 'decreased appetite',
    thirst: 'thirst', urination: 'frequent urination', lymph: 'swollen lymph nodes',
    coldint: 'feeling cold',
    cough: 'cough', phlegm: 'coughing up sputum', sob: 'shortness of breath',
    wheeze: 'wheezing', throat: 'sore throat', runny: 'coryza',
    congestion: 'nasal congestion', sneeze: 'sneezing', chesttight: 'chest tightness',
    hemoptysis: 'hemoptysis', nausea: 'nausea', vomit: 'vomiting',
    diarrhea: 'diarrhea', constip: 'constipation', bloat: 'stomach bloating',
    heartburn: 'heartburn', regurg: 'regurgitation', swallow: 'difficulty in swallowing',
    bloodstool: 'blood in stool', headache: 'headache', dizzy: 'dizziness',
    numb: 'loss of sensation', weakside: 'focal weakness', slurred: 'slurring words',
    blurvis: 'diminished vision', memory: 'disturbance of memory', tremor: 'abnormal involuntary movements',
    palp: 'palpitations',
    legswell: 'leg swelling', faint: 'fainting', rash: 'skin rash',
    itch: 'itching of skin', dryskin: 'skin dryness, peeling, scaliness, or roughness',
    pale: 'pallor', jaundice: 'jaundice', jointpain: 'joint pain',
    stiff: 'joint stiffness or tightness', jointswell: 'joint swelling',
    myalgia: 'muscle pain', bodyache: 'ache all over', backpain: 'back pain',
    neckstiff: 'neck stiffness or tightness', sad: 'depression',
    anxious: 'anxiety and nervousness', restless: 'restlessness', insomnia: 'insomnia',
  };

  function getGuestId() {
    const key = 'wpoc-health.guest-id';
    let id = global.localStorage.getItem(key);
    if (!id) {
      id = global.crypto?.randomUUID?.() || `wpoc-${Date.now()}-${Math.random().toString(16).slice(2)}`;
      global.localStorage.setItem(key, id);
    }
    return id;
  }

  function supportedSymptoms(ids) {
    const mapped = [];
    const unsupported = [];
    const supportedIds = [];
    for (const id of ids) {
      const feature = FEATURE_BY_SYMPTOM[id];
      if (feature) { mapped.push(feature); supportedIds.push(id); }
      else unsupported.push(id);
    }
    return { symptoms: [...new Set(mapped)], supportedIds, unsupported };
  }

  async function predict(symptoms) {
    let response;
    try {
      response = await global.fetch(`${API_URL}/predict`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symptoms, guest_id: getGuestId() }),
      });
    } catch {
      throw new Error('Could not reach the ML service. Check that it is running at ' + API_URL + '.');
    }

    let payload;
    try { payload = await response.json(); } catch { payload = {}; }
    if (!response.ok) {
      const detail = typeof payload.detail === 'string' ? payload.detail : `The ML service returned HTTP ${response.status}.`;
      throw new Error(detail);
    }
    if (typeof payload.predicted_disease !== 'string' || !payload.predicted_disease.trim()) {
      throw new Error('The ML service returned an incomplete prediction. Please try again.');
    }
    return payload;
  }

  async function sendChat(message, history = [], assessment = null) {
    let response;
    try {
      response = await global.fetch(`${API_URL}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, history, ...(assessment ? { assessment } : {}) }),
      });
    } catch {
      throw new Error('Could not reach the health guide. Check that the ML service is running at ' + API_URL + '.');
    }
    let payload;
    try { payload = await response.json(); } catch { payload = {}; }
    if (!response.ok) {
      const detail = typeof payload.detail === 'string' ? payload.detail : `The health guide returned HTTP ${response.status}.`;
      throw new Error(detail);
    }
    if (typeof payload.reply !== 'string' || !payload.reply.trim()) throw new Error('The health guide returned an empty reply. Please try again.');
    return payload;
  }

  function getCurrentPosition() {
    return new Promise((resolve, reject) => {
      if (!global.navigator?.geolocation) {
        const error = new Error('Location is not available in this browser. Search for a city or address instead.');
        error.code = 'UNAVAILABLE';
        reject(error);
        return;
      }
      global.navigator.geolocation.getCurrentPosition(
        position => resolve({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
        error => {
          const messages = {
            1: ['PERMISSION_DENIED', 'Location permission was denied. Allow location access in your browser, or search for a city or address.'],
            2: ['POSITION_UNAVAILABLE', 'Your location could not be determined. Try again or search for a city or address.'],
            3: ['TIMEOUT', 'The location request timed out. Try again or search for a city or address.'],
          };
          const [code, message] = messages[error.code] || ['UNAVAILABLE', 'Location is unavailable. Search for a city or address instead.'];
          const failure = new Error(message);
          failure.code = code;
          reject(failure);
        },
        { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 },
      );
    });
  }

  async function searchNearby(request) {
    let response;
    try {
      response = await global.fetch(`${API_URL}/nearby`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      });
    } catch {
      throw new Error('Could not reach the nearby-care service. Check that the ML service is running at ' + API_URL + '.');
    }
    let payload;
    try { payload = await response.json(); } catch { payload = {}; }
    if (!response.ok) {
      const detail = typeof payload.detail === 'string' ? payload.detail : `The nearby-care service returned HTTP ${response.status}.`;
      throw new Error(detail);
    }
    if (!payload.origin || !Array.isArray(payload.places)) throw new Error('The nearby-care service returned incomplete location data. Please try again.');
    return payload;
  }

  function distanceKm(origin, place) {
    const radians = value => value * Math.PI / 180;
    const dLat = radians(place.lat - origin.latitude);
    const dLon = radians(place.lon - origin.longitude);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(radians(origin.latitude)) * Math.cos(radians(place.lat)) * Math.sin(dLon / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function facilityCategory(place) {
    const type = String(place.type || place.tags?.healthcare || place.tags?.amenity || '').toLowerCase();
    if (type.includes('hospital')) return 'hospital';
    if (type.includes('clinic')) return 'clinic';
    if (type.includes('doctor')) return 'doctor';
    return 'other';
  }

  function facilitySpecialties(place) {
    const value = place.tags?.['healthcare:speciality'] || place.tags?.['healthcare:specialty'] || '';
    return [...new Set(String(value).split(/[;,]/).map(item => item.trim()).filter(Boolean))];
  }

  function filterNearbyPlaces(places, origin, filters = {}) {
    if (!origin) return [];
    const facilityType = filters.facilityType || 'all';
    const specialty = filters.specialty || 'all';
    return places.map(place => ({ ...place, distance: distanceKm(origin, place), category: facilityCategory(place), specialties: facilitySpecialties(place) }))
      .filter(place => Number.isFinite(place.distance) && place.distance <= Number(filters.radiusKm || 10))
      .filter(place => facilityType === 'all' || place.category === facilityType)
      .filter(place => specialty === 'all' || place.specialties.some(value => value.toLowerCase() === String(specialty).toLowerCase()))
      .sort((a, b) => a.distance - b.distance);
  }

  global.WPOCApi = { distanceKm, facilitySpecialties, filterNearbyPlaces, getCurrentPosition, predict, searchNearby, sendChat, supportedSymptoms };
})(window);
