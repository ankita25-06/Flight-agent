// All calls to your FastAPI server live here.
import { auth } from './firebase'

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

export async function sendChat(message, history, context = null) {
  const base = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'
  const token = await auth.currentUser?.getIdToken()
  const res = await fetch(`${base}/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: JSON.stringify({ message, history, context }),
  })
  if (!res.ok) {
    let detail = res.statusText
    try { detail = (await res.json()).detail ?? detail } catch { /* keep statusText */ }
    throw new Error(typeof detail === 'string' ? detail : JSON.stringify(detail))
  }
  return res.json()
}