// Sends the Google ID token to your Apps Script, which verifies it and writes the row.
export async function logUser(credential) {
  const url = import.meta.env.VITE_SHEET_URL
  if (!url) return
  try {
    await fetch(url, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ credential }),
    })
  } catch {
    /* logging must never block login */
  }
}