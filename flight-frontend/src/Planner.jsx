import { useEffect, useRef, useState } from 'react'
import { sendChat } from './api'

const GREETING = {
  role: 'assistant',
  content:
    'Hi! Tell me where you want to go. I can plan your days, suggest places to visit nearby and ' +
    'tell you how to get there by cab, bus or train.',
}

const STARTERS = [
  'Plan a 4-day trip to Goa from Bhubaneswar',
  'What can I visit near Puri and how do I get there?',
  'Weekend getaways near Bhubaneswar',
  'Budget trip to Dubai for 5 days',
]

export default function Planner() {
  const [msgs, setMsgs] = useState([GREETING])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const log = useRef(null)

  // Scroll only the message box, never the whole page.
  useEffect(() => {
    const el = log.current
    if (el) el.scrollTop = el.scrollHeight
  }, [msgs, busy])

  const submit = async (message) => {
    const q = message.trim()
    if (!q || busy) return
    const history = msgs.slice(1) // skip the greeting; the server adds the new message itself
    setMsgs([...msgs, { role: 'user', content: q }])
    setText('')
    setBusy(true)
    try {
      const { reply } = await sendChat(q, history)
      setMsgs((m) => [...m, { role: 'assistant', content: reply }])
    } catch (err) {
      setMsgs((m) => [...m, { role: 'assistant', content: `Something went wrong: ${err.message}` }])
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="planner" id="planner">
      <div className="planner-head">
        <h2>Plan your trip with AI</h2>
        <p>
          Ask for a full holiday plan, places to visit nearby and how to reach them by cab, bus or
          train. For flight suggestions, search above and use the ✈ button.
        </p>
      </div>
      <div className="planner-box">
        <div className="planner-log" ref={log}>
          {msgs.map((m, i) => (
            <p key={i} className={m.role}>{m.content}</p>
          ))}
          {busy && <p className="assistant typing">Planning your trip…</p>}
        </div>
        <div className="planner-chips">
          {STARTERS.map((c) => (
            <button key={c} type="button" disabled={busy} onClick={() => submit(c)}>{c}</button>
          ))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); submit(text) }}>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Plan a 4-day trip to Goa from Bhubaneswar"
            aria-label="Message to the trip planner"
          />
          <button disabled={busy}>Send</button>
        </form>
      </div>
    </section>
  )
}