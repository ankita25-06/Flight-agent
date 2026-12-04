import { useEffect, useRef, useState } from 'react'
import { startJourney } from './mapScene'
import { playPlaneSound } from './sound'
import './intro.css'

const DURATION = 6.4 // seconds of flying before the white-out

// Shown after login: fly over a world map, plane fills the screen, logo reveal, then the home page.
export default function Intro({ onReveal, onExit }) {
  const mount = useRef(null)
  const revealed = useRef(false)
  const soundPlayed = useRef(false)
  const [phase, setPhase] = useState('start')

  const reveal = () => {
    if (revealed.current) return
    revealed.current = true
    onReveal() // home page mounts underneath
    setPhase('out')
    setTimeout(onExit, 1000)
  }

  useEffect(() => {
    if (!soundPlayed.current) { soundPlayed.current = true; playPlaneSound(DURATION) }
    const stop = startJourney(mount.current, DURATION)
    const timers = [
      setTimeout(() => setPhase('fly'), 30),
      setTimeout(() => setPhase('white'), (DURATION - 0.8) * 1000),
      setTimeout(() => setPhase('logo'), (DURATION + 0.2) * 1000),
      setTimeout(reveal, (DURATION + 1.6) * 1000),
    ]
    return () => { stop(); timers.forEach(clearTimeout) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={`intro ${phase}`}>
      <div className="intro-canvas" ref={mount} />
      <div className="intro-white" />
      <div className="intro-logo"><h1>Redeye</h1><p>Night flights, found for you.</p></div>
      <button className="intro-skip" onClick={reveal}>Skip</button>
    </div>
  )
}