import { useState } from 'react'
import {
  createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithPopup,
  updateProfile, sendPasswordResetEmail,
} from 'firebase/auth'
import { auth, googleProvider } from './firebase'
import { playPlaneSound } from './sound'
import Globe from './Globe'
import IsoPlane from './IsoPlane'

const FLIGHT_MS = 2600

const ERRORS = {
  'auth/invalid-credential': 'Wrong email or password.',
  'auth/email-already-in-use': 'That email already has an account. Try signing in.',
  'auth/weak-password': 'Password must be at least 6 characters.',
  'auth/invalid-email': 'Please enter a valid email address.',
  'auth/too-many-requests': 'Too many attempts. Please wait a bit and try again.',
  'auth/unauthorized-domain': 'This website address is not allowed in Firebase yet.',
  'auth/popup-closed-by-user': '',
}

function FlyPlane({ go }) {
  return <IsoPlane className={`fly-plane ${go ? 'takeoff' : ''}`} />
}

const GoogleG = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
    <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z" />
    <path fill="#FBBC05" d="M10.5 28.7c-.5-1.5-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z" />
    <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.8 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
  </svg>
)

export default function Login({ onStart, onDone }) {
  const [mode, setMode] = useState('signin')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState({ text: '', ok: false })
  const [flying, setFlying] = useState(false)
  const signup = mode === 'signup'

  const fail = (err) => setMsg({ text: ERRORS[err.code] ?? 'Something went wrong. Please try again.', ok: false })
  const finish = (user) => {
    playPlaneSound(FLIGHT_MS / 1000)
    setFlying(true)
    setTimeout(() => { onStart(user); onDone() }, FLIGHT_MS)
  }

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setMsg({ text: '', ok: false })
    try {
      if (signup) {
        const cred = await createUserWithEmailAndPassword(auth, email, password)
        if (name.trim()) await updateProfile(cred.user, { displayName: name.trim() })
        finish(cred.user)
      } else {
        finish((await signInWithEmailAndPassword(auth, email, password)).user)
      }
    } catch (err) { fail(err) } finally { setBusy(false) }
  }

  const google = async () => {
    setBusy(true); setMsg({ text: '', ok: false })
    try { finish((await signInWithPopup(auth, googleProvider)).user) }
    catch (err) { fail(err) } finally { setBusy(false) }
  }

  const reset = async () => {
    if (!email) { setMsg({ text: 'Type your email first, then click "Forgot password".', ok: false }); return }
    try { await sendPasswordResetEmail(auth, email); setMsg({ text: 'Password reset email sent. Check your inbox.', ok: true }) }
    catch (err) { fail(err) }
  }

  return (
    <>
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

        <Globe spinFast={flying} />

        <section className="card">
          <h2>{signup ? 'Create your account' : 'Welcome aboard'}</h2>
          <p>{signup ? 'It takes a few seconds.' : 'Sign in to search flights and chat with your travel agent.'}</p>

          <form className="auth" onSubmit={submit}>
            {signup && (
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" autoComplete="name" />
            )}
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" autoComplete="email" />
            <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)}
              placeholder="Password" autoComplete={signup ? 'new-password' : 'current-password'} />
            {!signup && <button type="button" className="link right" onClick={reset}>Forgot password?</button>}
            {msg.text && <p className={`msg ${msg.ok ? 'ok' : ''}`} role="alert">{msg.text}</p>}
            <button className="primary" disabled={busy}>{signup ? 'Create account' : 'Sign in'}</button>
          </form>

          <div className="divider">or</div>
          <button type="button" className="gbtn" onClick={google} disabled={busy}><GoogleG /> Continue with Google</button>

          <small>
            {signup ? 'Already have an account? ' : 'New here? '}
            <button type="button" className="link" onClick={() => { setMode(signup ? 'signin' : 'signup'); setMsg({ text: '', ok: false }) }}>
              {signup ? 'Sign in' : 'Create an account'}
            </button>
          </small>
        </section>
      </div>
    </main>
    <FlyPlane go={flying} />
    </>
  )
}