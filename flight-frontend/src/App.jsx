import { useEffect, useState } from 'react'
import { signOut } from 'firebase/auth'
import { auth } from './firebase'
import Login from './Login'
import Hero from './Hero'
import { logUser } from './logUser'

const toUser = (u) => ({
  name: u.displayName || (u.email ? u.email.split('@')[0] : 'Traveller'),
  email: u.email,
  picture: u.photoURL || '',
})

export default function App() {
  const [user, setUser] = useState(null)
  const [showLogin, setShowLogin] = useState(true)
  const [ready, setReady] = useState(false)

  // Returning visitors with a saved session skip the login page.
  useEffect(() => {
    auth.authStateReady().then(() => {
      if (auth.currentUser) { setUser(toUser(auth.currentUser)); setShowLogin(false) }
      setReady(true)
    })
  }, [])

  // The home page mounts underneath the login while the plane drags the login away.
  const handleStart = (firebaseUser) => {
    setUser(toUser(firebaseUser))
    logUser(firebaseUser)
  }
  const handleSignOut = () => signOut(auth).then(() => { setUser(null); setShowLogin(true) })

  if (!ready) return null
  return (
    <>
      {user && <Hero user={user} onSignOut={handleSignOut} />}
      {showLogin && <Login onStart={handleStart} onDone={() => setShowLogin(false)} />}
    </>
  )
}