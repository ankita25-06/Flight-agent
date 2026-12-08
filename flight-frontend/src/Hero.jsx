import { useEffect, useRef, useState } from 'react'
import { searchFlights, searchLocations } from './api'
import Chat from './chat'
import Plane from './Plane'
import Planner from './Planner'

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
        const unique = (list) => {
      const seen = new Map()
      for (const o of list) {
        const prev = seen.get(o.iata)
        if (!prev || (o.type === 'airport' && prev.type !== 'airport')) seen.set(o.iata, o)
      }
      return [...seen.values()]
    }
    const t = setTimeout(() => searchLocations(text).then((r) => setOptions(unique(r))).catch(() => setOptions([])), 300)
    return () => clearTimeout(t)
  }, [text]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <label className="field">
      {title}
            <input value={text} placeholder="City or airport" autoComplete="off" spellCheck={false} autoCorrect="off"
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

const mins = (d) => {
  const m = /(?:(\d+)\s*h)?\s*(?:(\d+)\s*m)?/.exec(d || '')
  return (+m[1] || 0) * 60 + (+m[2] || 0)
}
const SORTS = {
  price: { label: 'Cheapest', fn: (a, b) => Number(a.price) - Number(b.price) },
  fastest: { label: 'Fastest', fn: (a, b) => mins(a.duration) - mins(b.duration) },
  stops: { label: 'Fewest stops', fn: (a, b) => a.stops - b.stops || Number(a.price) - Number(b.price) },
  early: { label: 'Earliest departure', fn: (a, b) => String(a.depart).localeCompare(String(b.depart)) },
}
const clock = (iso) => String(iso).slice(11, 16)
const day = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
const dayDiff = (a, b) => Math.round((new Date(String(b).slice(0, 10)) - new Date(String(a).slice(0, 10))) / 864e5)

function FlightCard({ f, cheapest, fastest }) {
  const plus = dayDiff(f.depart, f.arrive)
  const until = new Date(f.offer_expires)
  const verdict = f.price_insight?.verdict
  return (
    <article className="flight">
      <div className="f-main">
        <div className="f-top">
          <strong className="f-airline">{f.airline}</strong>
          {cheapest && <span className="tag good">Cheapest</span>}
          {fastest && <span className="tag">Fastest</span>}
        </div>
        <div className="f-route">
          <div><b>{clock(f.depart)}</b><small>{day(f.depart)}</small></div>
          <div className="f-line">
            <span>{f.duration}</span><i />
            <span>{f.stops === 0 ? 'Non-stop' : `${f.stops} stop${f.stops > 1 ? 's' : ''}`}</span>
          </div>
          <div><b>{clock(f.arrive)}{plus > 0 && <sup>+{plus}</sup>}</b><small>{day(f.arrive)}</small></div>
        </div>
        <ul className="f-chips">
          <li>{f.cabin}</li>
          {f.wifi && <li>Wi-Fi</li>}
          <li>{f.refundable ? 'Refundable' : 'Non-refundable'}</li>
          <li>{f.changeable ? 'Changeable' : 'Not changeable'}</li>
          {f.co2_kg != null && <li>{f.co2_kg} kg CO₂</li>}
        </ul>
      </div>
      <div className="f-price">
        <strong>{f.currency} {Number(f.price).toFixed(2)}</strong>
        {f.price_inr != null && <span className="inr">≈ ₹{f.price_inr.toLocaleString('en-IN')}</span>}
        {verdict && <em title={f.price_insight.basis}>{verdict}</em>}
        {!Number.isNaN(until.getTime()) && (
          <small>Offer valid until {until.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small>
        )}
      </div>
    </article>
  )
}

export default function Hero({ user, onSignOut }) {
  const [from, setFrom] = useState(null)
  const [to, setTo] = useState(null)
  const [date, setDate] = useState('')
  const [adults, setAdults] = useState(1)
  const [cabin, setCabin] = useState('economy')
  const [status, setStatus] = useState('idle')
  const [flights, setFlights] = useState([])
  const [error, setError] = useState('')
  const [sort, setSort] = useState('price')
  const [nonstop, setNonstop] = useState(false)
  const [chatTrigger, setChatTrigger] = useState(null)

  // Scrolling drives --p (0 to 1): the big plane flies away and the next part slides in.
  const homeRef = useRef(null)
    useEffect(() => {
    window.scrollTo(0, 0)
    const home = homeRef.current
    let raw = 40
    const mix = (a, b, t) => a + (b - a) * t
    const onScroll = () => {
      const y = window.scrollY, vw = window.innerWidth, vh = window.innerHeight
      const p = Math.min(1, y / (vh * 0.8))
      const w = Math.min(1, Math.max(0, (y - vh * 0.4) / (vh * 0.6)))
      const W = Math.min(520, Math.max(220, Math.min(vw * 0.32, vh * 0.46))), H = W * 1.1
      const ph = y / 420
      const roamX = vw * (0.5 + 0.34 * Math.sin(ph)), roamY = vh * (0.5 + 0.2 * Math.sin(ph * 0.7 + 1))
      const dx = vw * 0.34 * Math.cos(ph), dy = vh * 0.2 * 0.7 * Math.cos(ph * 0.7 + 1)
      let a = (Math.atan2(dx, -dy) * 180) / Math.PI
      a += 360 * Math.round((raw - a) / 360); raw = a
      const cx = mix(vw * 0.95 - W / 2, roamX, w), cy = mix(vh * 0.09 + H / 2, roamY, w)
      const s = home.style
      s.setProperty('--p', p)
      s.setProperty('--tx', `${cx - W / 2}px`); s.setProperty('--ty', `${cy - H / 2}px`)
      s.setProperty('--rot', `${mix(40, raw, w)}deg`); s.setProperty('--sc', mix(1, 0.42, p)); s.setProperty('--op', mix(1, 0.6, p))
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const search = async (e) => {
    e.preventDefault()
    if (!from || !to || !date) { setError('Pick both airports from the list, and a date.'); return }
    setStatus('loading'); setError('')
    try {
      const results = await searchFlights({ origin: from.iata, destination: to.iata, date, adults, cabin })
      setFlights(results)
      setStatus('done')
      if (results.length) {
        setChatTrigger({
          id: Date.now(),
          context: {
            search: { from: from.iata, to: to.iata, date, adults, cabin },
            flights: results.slice(0, 6).map(
              ({ airline, flight_numbers, depart, arrive, duration, stops, via, cabin, baggage, refundable, changeable, co2_kg, price, price_inr, currency, price_insight }) =>
                ({ airline, flight_numbers, depart, arrive, duration, stops, via, cabin, baggage, refundable, changeable, co2_kg, price, price_inr, currency, price_insight })
            ),
          },
        })
      }
      setTimeout(() => document.getElementById('results')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80)
    } catch (err) {
      setError(err.message); setStatus('error')
    }
  }

  const shown = flights.filter((f) => !nonstop || f.stops === 0).sort(SORTS[sort].fn)
  const lowest = Math.min(...flights.map((f) => Number(f.price)))
  const quickest = Math.min(...flights.map((f) => mins(f.duration)))

  return (
    <div className="home" ref={homeRef}>
      <div className="home-sky" aria-hidden>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          <path d="M-5 82C25 55 45 95 70 62S100 32 110 22" />
          <path d="M-5 30C20 10 40 40 60 20S90 5 110 12" />
        </svg>
        <span className="cloud d1" /><span className="cloud d2" /><span className="cloud d3" />
      </div>
      <Plane className="scroll-plane" />
      <header className="nav">
        <strong>Redeye</strong>
        <span>{user.picture && <img src={user.picture} alt="" referrerPolicy="no-referrer" />} {user.name.split(' ')[0]} <button className="signout" onClick={onSignOut}>Sign out</button></span>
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
        <section className="results" id="results">
          <div className="sortbar">
            <span>{shown.length} flight{shown.length === 1 ? '' : 's'}</span>
            <div role="group" aria-label="Sort flights">
              {Object.entries(SORTS).map(([k, v]) => (
                <button key={k} className={sort === k ? 'on' : ''} onClick={() => setSort(k)}>{v.label}</button>
              ))}
            </div>
            <label><input type="checkbox" checked={nonstop} onChange={(e) => setNonstop(e.target.checked)} /> Non-stop only</label>
          </div>
          {flights.length === 0 ? <p>No flights found for that day. Try another date.</p>
            : shown.length === 0 ? <p>No non-stop flights on this day. Untick “Non-stop only” to see all.</p>
            : shown.map((f) => (
              <FlightCard key={f.id} f={f} cheapest={Number(f.price) === lowest} fastest={mins(f.duration) === quickest} />
            ))}
        </section>
      )}

      <Planner />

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

      <section className="steps">
        <article><h3>Search</h3><p>Pick two airports and a date. Results come straight from live flight data.</p></article>
        <article><h3>Price insight</h3><p>Every flight shows whether the price is a good one, based on past searches.</p></article>
        <article><h3>Ask the agent</h3><p>Not sure where to go? Chat with the agent and let it search for you.</p></article>
      </section>

      <Chat trigger={chatTrigger} />

    </div>
  )
}