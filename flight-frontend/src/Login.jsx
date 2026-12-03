import { useState } from 'react'
import { GoogleLogin } from '@react-oauth/google'
import { playPlaneSound } from './sound'

const FLIGHT_MS = 2400

function Plane() {
  return (
    <svg className="plane" viewBox="0 0 420 170" aria-hidden>
      <path className="p-tail" d="M40 78 L18 14 L66 14 L118 74Z" />
      <path className="p-wing-far" d="M200 96 L165 138 L205 138 L262 100Z" />
      <path className="p-body" d="M16 92C16 72 56 64 130 64H338C382 64 408 80 408 92C408 104 382 114 338 114H130C56 114 16 110 16 92Z" />
      <path className="p-stripe" d="M30 100H392" />
      <path className="p-win" d="M350 74Q380 76 394 88L350 88Z" />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <circle key={i} className="p-win" cx={120 + i * 26} cy="84" r="5" />
      ))}
      <path className="p-wing" d="M185 100L128 156L190 156L275 106Z" />
      <ellipse className="p-engine" cx="222" cy="132" rx="30" ry="12" />
    </svg>
  )
}

export default function Login({ onLogin }) {
  const [flying, setFlying] = useState(false)

  return (
    <main className={`login ${flying ? 'flying' : ''}`}>
      <div className="panel">
        <div className="sky">
          <div className="stars" />
          <span className="cloud c1" />
          <span className="cloud c2" />
        </div>

        <div className="brand-wrap">
          <h1 className="brand">Redeye</h1>
          <p className="tag">Night flights, found for you.</p>
        </div>

        <Plane />

        <section className="card">
          <h2>Welcome aboard</h2>
          <p>Sign in to search flights and chat with your travel agent.</p>
          <GoogleLogin
            theme="outline"
            size="large"
            shape="pill"
            text="continue_with"
            width="280"
            onSuccess={(res) => {
              if (!res.credential) return
              const credential = res.credential
              playPlaneSound(FLIGHT_MS / 1000)
              setFlying(true)
              setTimeout(() => onLogin(credential), FLIGHT_MS)
            }}
            onError={() => alert('Google sign-in failed. Check your Client ID and allowed origins.')}
          />
          <small>We only save your name, email and photo.</small>
        </section>
      </div>
    </main>
  )
}