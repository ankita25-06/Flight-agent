import { useEffect, useRef, useState } from 'react'
import { sendChat } from './api'

const GREETING = { role: 'assistant', content: 'Hi! Tell me where you want to fly and when.' }

// Sent automatically (and hidden from the chat) right after every search.
const AUTO_PROMPT =
  'I just searched for flights; the results are in the context you were given. ' +
  'In plain text with no tables, give a short analysis (under 110 words): the best-value option, ' +
  'whether the cheapest price looks low, and anything notable about stops, baggage or refund rules. ' +
  'Then add one line about the weather at the destination on arrival.'

const CHIPS = [
  'Is the cheapest price low?',
  'Which is the fastest option?',
  'Which one includes baggage?',
  'What is the weather there?',
]

export default function Chat({ trigger }) {
  const [open, setOpen] = useState(false)
  const [msgs, setMsgs] = useState([GREETING])
  const [context, setContext] = useState(null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const end = useRef(null)
  const handled = useRef(null)

  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }) }, [msgs, busy])

  const ask = async (message, history, ctx) => {
    setBusy(true)
    try {
      const { reply } = await sendChat(message, history, ctx)
      setMsgs((m) => [...m, { role: 'assistant', content: reply }])
    } catch (err) {
      setMsgs((m) => [...m, { role: 'assistant', content: `Something went wrong: ${err.message}` }])
    } finally {
      setBusy(false)
    }
  }

  // A new search happened: open the chat and analyse the results straight away.
  useEffect(() => {
    if (!trigger || handled.current === trigger.id) return
    handled.current = trigger.id
    const { from, to } = trigger.context.search
    setContext(trigger.context)
    setMsgs([
      { role: 'assistant', content: `Found flights from ${from} to ${to}. Let me take a look…` },
      { role: 'user', content: AUTO_PROMPT, hidden: true },
    ])
    setOpen(true)
    ask(AUTO_PROMPT, [], trigger.context)
  }, [trigger]) // eslint-disable-line react-hooks/exhaustive-deps

  const submit = (message) => {
    const q = message.trim()
    if (!q || busy) return
    const history = msgs.slice(1) // skip the first assistant line; the server adds the new message itself
    setMsgs([...msgs, { role: 'user', content: q }])
    setText('')
    ask(q, history, context)
  }

  return (
    <>
      <button className="chat-fab" onClick={() => setOpen(!open)} aria-label="Open flight agent chat">
        {open ? '✕' : '✈'}
      </button>
      {open && (
        <section className="chat">
          <div className="chat-log">
            {msgs.filter((m) => !m.hidden).map((m, i) => <p key={i} className={m.role}>{m.content}</p>)}
            {busy && <p className="assistant typing">Searching the skies…</p>}
            <div ref={end} />
          </div>
          {context && !busy && (
            <div className="chat-chips">
              {CHIPS.map((c) => (
                <button key={c} type="button" onClick={() => submit(c)}>{c}</button>
              ))}
            </div>
          )}
          <form onSubmit={(e) => { e.preventDefault(); submit(text) }}>
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Cheapest flight to Delhi on Friday" />
            <button disabled={busy}>Send</button>
          </form>
        </section>
      )}
    </>
  )
}