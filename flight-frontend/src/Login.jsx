import { useState } from 'react'
import { GoogleLogin } from '@react-oauth/google'

const FLIGHT_MS = 2200

export default function Login({ onLogin }) {
  const [flying, setFlying] = useState(false)

  return (
    <main className={`login ${flying ? 'flying' : ''}`}>
      <div className="stars" />
      <svg className="route" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        <path d="M0 85 Q 50 70 100 15" />
      </svg>

      <section className="card">
        <h1>Redeye</h1>
        <p>Search, compare and book flights with an agent that works through the night.</p>
        <GoogleLogin
          theme="filled_black"
          shape="pill"
          text="continue_with"
          onSuccess={(res) => {
            if (!res.credential) return
            const credential = res.credential
            setFlying(true)
            setTimeout(() => onLogin(credential), FLIGHT_MS)
          }}
          onError={() => alert('Google sign-in failed. Check your Client ID and allowed origins.')}
        />
      </section>

      <svg className="plane" viewBox="0 0 24 24" aria-hidden>
        <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" />
      </svg>
    </main>
  )
}