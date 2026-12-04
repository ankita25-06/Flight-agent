import { useEffect, useState } from 'react'
import { signOut } from 'firebase/auth'
import { auth } from './firebase'
import Login from './Login'
import Hero from './Hero'
import Intro from './Intro'
import { logUser } from './logUser'

const toUser = (u) => ({
  name: u.displayName || (u.email ? u.email.split('@')[0] : 'Traveller'),
  email: u.email,
  picture: u.photoURL || '',
})

export default function App() {
  const [user, setUser] = useState(null)
  const [showLogin, setShowLogin] = useState(true)
  const [intro, setIntro] = useState(null) // the signed-in user while the intro plays
  const [ready, setReady] = useState(false)

  // Returning visitors with a saved session skip the login page and the intro.
  useEffect(() => {
    auth.authStateReady().then(() => {
      if (auth.currentUser) { setUser(toUser(auth.currentUser)); setShowLogin(false) }
      setReady(true)
    })
  }, [])

  const handleReveal = () => { setUser(toUser(intro)); logUser(intro); setShowLogin(false) }
  const handleSignOut = () => signOut(auth).then(() => { setUser(null); setShowLogin(true) })

  if (!ready) return null
  return (
    <>
      {user && <Hero user={user} onSignOut={handleSignOut} />}
      {showLogin && <Login onStart={setIntro} />}
      {intro && <Intro onReveal={handleReveal} onExit={() => setIntro(null)} />}
    </>
  )
}