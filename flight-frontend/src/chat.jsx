import { useEffect, useRef, useState } from 'react'
import { sendChat } from './api'

const GREETING = { role: 'assistant', content: 'Hi! Tell me where you want to fly and when.' }

export default function Chat() {
  const [open, setOpen] = useState(false)
  const [msgs, setMsgs] = useState([GREETING])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const end = useRef(null)

  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }) }, [msgs, busy])

  const send = async (e) => {
    e.preventDefault()
    const message = text.trim()
    if (!message || busy) return
    const history = msgs.slice(1) // skip the greeting; the server adds the new message itself
    setMsgs([...msgs, { role: 'user', content: message }])
    setText('')
    setBusy(true)
    try {
      const { reply } = await sendChat(message, history)
      setMsgs((m) => [...m, { role: 'assistant', content: reply }])
    } catch (err) {
      setMsgs((m) => [...m, { role: 'assistant', content: `Something went wrong: ${err.message}` }])
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button className="chat-fab" onClick={() => setOpen(!open)} aria-label="Open flight agent chat">
        {open ? '✕' : '✈'}
      </button>
      {open && (
        <section className="chat">
          <div className="chat-log">
            {msgs.map((m, i) => <p key={i} className={m.role}>{m.content}</p>)}
            {busy && <p className="assistant typing">Searching the skies…</p>}
            <div ref={end} />
          </div>
          <form onSubmit={send}>
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Cheapest flight to Delhi on Friday" />
            <button disabled={busy}>Send</button>
          </form>
        </section>
      )}
    </>
  )
}