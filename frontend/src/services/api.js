const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8765').replace(/\/$/, '');

function getGuestId() {
  const key = 'oye-tabiyat.guest-id';
  let id = localStorage.getItem(key);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(key, id);
  }
  return id;
}

async function request(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, options);
  if (!response.ok) {
    let detail = `Request failed (HTTP ${response.status}).`;
    try {
      const body = await response.json();
      if (typeof body.detail === 'string') detail = body.detail;
    } catch { /* Keep the HTTP message when the response is not JSON. */ }
    throw new Error(detail);
  }
  return response.json();
}

export function predictSymptoms(symptoms) {
  return request('/predict', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ symptoms, guest_id: getGuestId() }),
  });
}

export function interpretPrediction(symptoms, mlPrediction) {
  return request('/ai-analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ symptoms, ml_prediction: mlPrediction }),
  });
}

export function fetchPredictionHistory() {
  return request(`/history?guest_id=${encodeURIComponent(getGuestId())}`);
}

export function sendHealthChat(message, history = []) {
  return request('/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, history }),
  });
}

export function searchNearbyCare(locationRequest) {
  return request('/nearby', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(locationRequest),
  });
}
