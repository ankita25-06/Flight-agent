// All calls to your FastAPI server live here.
const BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000'

async function request(path, options) {
  const res = await fetch(BASE + path, options)
  if (!res.ok) {
    let detail = ''
    try { detail = (await res.json()).detail } catch { /* not JSON */ }
    throw new Error(detail || res.statusText)
  }
  return res.json()
}

export const searchLocations = (query) =>
  request(`/locations?query=${encodeURIComponent(query)}`)

export const searchFlights = ({ origin, destination, date, adults, cabin }) =>
  request('/flights/search?' + new URLSearchParams({ origin, destination, date, adults, cabin }))

export const sendChat = (message, history) =>
  request('/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, history }),
  })