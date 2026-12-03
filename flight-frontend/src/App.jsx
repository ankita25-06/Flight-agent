import { useState } from 'react'
import { jwtDecode } from 'jwt-decode'
import Login from './Login'
import Hero from './Hero'
import { logUser } from './logUser'

export default function App() {
  const [user, setUser] = useState(null)

  const handleLogin = (credential) => {
    setUser(jwtDecode(credential))
    logUser(credential)
  }

  if (!user) return <Login onLogin={handleLogin} />

  return <Hero user={user} />
}