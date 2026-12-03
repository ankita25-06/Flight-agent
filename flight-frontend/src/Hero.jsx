import { useEffect, useState } from 'react'
import { searchFlights, searchLocations } from './api'
import Chat from './Chat'

const POPULAR = [
  { iata: 'DEL', city: 'Delhi', name: 'Indira Gandhi International' },
  { iata: 'BOM', city: 'Mumbai', name: 'Chhatrapati Shivaji Maharaj International' },
  { iata: 'DXB', city: 'Dubai', name: 'Dubai International' },
  { iata: 'SIN', city: 'Singapore', name: 'Changi' },
  { iata: 'LHR', city: 'London', name: 'Heathrow' },
]

const label = (p) => (p ? `${p.city} (${p.iata})` : '')

function AirportInput({ title, value, onPick }) {
  const [text, setText] = useState(label(value))
  const [options, setOptions] = useState([])

  useEffect(() => { if (value) setText(label(value)) }, [value])

  useEffect(() => {
    if (text.length < 2 || (value && text === label(value))) { setOptions([]); return }
    const t = setTimeout(() => searchLocations(text).then(setOptions).catch(() => setOptions([])), 300)
    return () => clearTimeout(t)
  }, [text]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <label className="field">
      {title}
      <input value={text} placeholder="City or airport"
        onChange={(e) => { setText(e.target.value); onPick(null) }} />
      {options.length > 0 && (
        <ul className="options">
          {options.map((o) => (
            <li key={o.iata + o.name}>
              <button type="button" onClick={() => { onPick(o); setOptions([]) }}>
                {label(o)} <span>{o.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </label>
  )
}

// Shows every simple field the server returns, so it works before we know the exact shape.
function FlightCard({ f }) {
  const { price, currency, price_insight, ...rest } = f
  const details = Object.entries(rest).filter(([, v]) => v !== null && typeof v !== 'object')
  return (
    <article className="flight">
      <div className="flight-info">
        {details.map(([k, v]) => <span key={k}><b>{k.replace(/_/g, ' ')}</b> {String(v)}</span>)}
      </div>
      <div className="flight-price">
        <strong>{currency ?? ''} {price}</strong>
        {price_insight && <em>{typeof price_insight === 'string' ? price_insight : JSON.stringify(price_insight)}</em>}
      </div>
    </article>
  )
}

export default function Hero({ user }) {
  const [from, setFrom] = useState(null)
  const [to, setTo] = useState(null)
  const [date, setDate] = useState('')
  const [adults, setAdults] = useState(1)
  const [cabin, setCabin] = useState('economy')
  const [status, setStatus] = useState('idle')
  const [flights, setFlights] = useState([])
  const [error, setError] = useState('')

  const search = async (e) => {
    e.preventDefault()
    if (!from || !to || !date) { setError('Pick both airports from the list, and a date.'); return }
    setStatus('loading'); setError('')
    try {
      setFlights(await searchFlights({ origin: from.iata, destination: to.iata, date, adults, cabin }))
      setStatus('done')
    } catch (err) {
      setError(err.message); setStatus('error')
    }
  }

  return (
    <div className="home">
      <header className="nav">
        <strong>Redeye</strong>
        <span><img src={user.picture} alt="" referrerPolicy="no-referrer" /> {user.name.split(' ')[0]}</span>
      </header>

      <section className="search-hero">
        <h1>Where are you flying?</h1>
        <form className={`search ${status === 'loading' ? 'searching' : ''}`} onSubmit={search}>
          <AirportInput title="From" value={from} onPick={setFrom} />
          <AirportInput title="To" value={to} onPick={setTo} />
          <label className="field">Date
            <input type="date" value={date} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label className="field">Passengers
            <input type="number" min="1" max="9" value={adults} onChange={(e) => setAdults(e.target.value)} />
          </label>
          <label className="field">Class
            <select value={cabin} onChange={(e) => setCabin(e.target.value)}>
              <option value="economy">Economy</option>
              <option value="premium_economy">Premium economy</option>
              <option value="business">Business</option>
              <option value="first">First</option>
            </select>
          </label>
          <button className="go" disabled={status === 'loading'}>Search flights</button>
          <svg className="bar-plane" viewBox="0 0 24 24" aria-hidden>
            <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" />
          </svg>
        </form>
        {error && <p className="error">{error}</p>}
      </section>

      {status === 'done' && (
        <section className="results">
          {flights.length === 0 ? <p>No flights found for that day. Try another date.</p>
            : flights.map((f, i) => <FlightCard key={i} f={f} />)}
        </section>
      )}

      <section className="popular">
        <h2>Popular destinations</h2>
        <div>
          {POPULAR.map((p) => (
            <button key={p.iata} onClick={() => { setTo(p); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>
              <strong>{p.city}</strong><span>{p.iata}</span>
            </button>
          ))}
        </div>
      </section>

      <Chat />
    </div>
  )
}