import { useRef, useState } from 'react'
import { useStore } from '../store'

export default function Composer(): React.JSX.Element {
  const { session, streams, send, stop } = useStore()
  const [text, setText] = useState('')
  const [attachments, setAttachments] = useState<string[]>([])
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const running = session ? streams[session.id]?.running : false

  async function attach(): Promise<void> {
    const file = await window.baton.workspace.chooseFile()
    if (file) setAttachments((a) => [...a, file])
  }

  function submit(): void {
    const trimmed = text.trim()
    if (!trimmed || running) return
    void send(trimmed, attachments)
    setText('')
    setAttachments([])
    if (textareaRef.current) textareaRef.current.style.height = 'auto'
  }

  return (
    <div className="composer">
      {attachments.length > 0 && (
        <div className="attachment-row">
          {attachments.map((a) => (
            <span key={a} className="attachment-chip">
              📎 {a.split('/').pop()}
              <button className="icon-btn" onClick={() => setAttachments(attachments.filter((x) => x !== a))}>
                ×
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="composer-row">
        <button className="icon-btn big" title="Attach a document (Word, PowerPoint, Excel, PDF…)" onClick={() => void attach()}>
          ＋
        </button>
        <textarea
          ref={textareaRef}
          value={text}
          placeholder="Message Baton — Shift+Return for a new line"
          rows={1}
          onChange={(e) => {
            setText(e.target.value)
            e.target.style.height = 'auto'
            e.target.style.height = Math.min(e.target.scrollHeight, 200) + 'px'
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              submit()
            }
          }}
        />
        {running ? (
          <button className="btn danger" onClick={() => void stop()}>
            ◼ Stop
          </button>
        ) : (
          <button className="btn primary" disabled={!text.trim()} onClick={submit}>
            ↑ Send
          </button>
        )}
      </div>
    </div>
  )
}
