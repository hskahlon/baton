import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore, type StreamState } from '../store'
import type { ChatNode } from '../../../shared/types'
import MessageBubble from './MessageBubble'
import Composer from './Composer'

function pathNodes(nodes: Record<string, ChatNode>, headNodeId: string | null): ChatNode[] {
  const out: ChatNode[] = []
  let cur = headNodeId
  while (cur) {
    const n = nodes[cur]
    if (!n) break
    out.unshift(n)
    cur = n.parentId
  }
  return out
}

export default function ChatView(): React.JSX.Element {
  const { session, settings, streams, setModel, chooseWorkspace, undo, switchHead, generateHandoff, respondApproval } =
    useStore()
  const scrollRef = useRef<HTMLDivElement>(null)
  const [autoScroll, setAutoScroll] = useState(true)

  const stream: StreamState | undefined = session ? streams[session.id] : undefined
  const activeHead = session?.heads.find((h) => h.id === session.activeHeadId)
  const nodes = useMemo(
    () => (session && activeHead ? pathNodes(session.nodes, activeHead.nodeId) : []),
    [session, activeHead]
  )

  useEffect(() => {
    if (autoScroll && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [nodes.length, stream?.text, stream?.tools.length, autoScroll])

  if (!session || !settings) return <div className="empty-state">Loading…</div>

  const workspaceName = session.workspace ? session.workspace.split('/').pop() : null

  return (
    <div className="chat">
      <header className="chat-header">
        <div className="chat-header-left">
          <select
            className="model-picker"
            value={session.modelId}
            onChange={(e) => void setModel(e.target.value)}
            title="Model for this chat"
          >
            {settings.models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
          <button className="chip" onClick={() => void chooseWorkspace()} title="Folder this chat can read and write">
            {workspaceName ? `📁 ${workspaceName}` : '📁 Choose folder…'}
          </button>
        </div>
        <div className="chat-header-right">
          {session.heads.length > 1 && (
            <div className="branch-bar" title="Conversation branches">
              {session.heads.map((h) => (
                <button
                  key={h.id}
                  className={`pill ${h.id === session.activeHeadId ? 'active' : ''}`}
                  onClick={() => void switchHead(h.id)}
                >
                  ⑂ {h.name}
                </button>
              ))}
            </div>
          )}
          <button className="chip" onClick={() => void undo()} title="Undo the last exchange">
            ⌫ Undo
          </button>
          <button className="chip" onClick={() => void generateHandoff()} title="Save a brief so another model or tool can continue">
            🏃 Handoff
          </button>
        </div>
      </header>

      <div
        className="messages"
        ref={scrollRef}
        onScroll={(e) => {
          const el = e.currentTarget
          setAutoScroll(el.scrollHeight - el.scrollTop - el.clientHeight < 80)
        }}
      >
        {nodes.length === 0 && !stream?.running && (
          <div className="empty-state">
            <h2>What are we working on?</h2>
            <p>
              Attach a folder to give Baton a safe sandbox, drop in a document, or just start typing.
              <br />
              Switch models any time — the conversation follows you.
            </p>
          </div>
        )}
        {nodes.map((n) => (
          <MessageBubble key={n.id} node={n} />
        ))}

        {stream?.running && (
          <div className="msg assistant streaming">
            {stream.switchNote && <div className="switch-note">🔄 {stream.switchNote}</div>}
            {stream.tools.map((t) => (
              <div key={t.call.id} className={`tool-chip ${t.done ? (t.isError ? 'err' : 'ok') : 'busy'}`}>
                {t.done ? (t.isError ? '⚠️' : '✓') : '⏳'} {t.call.name}
                {typeof t.call.input.path === 'string' ? ` · ${t.call.input.path}` : ''}
                {typeof t.call.input.command === 'string' ? ` · ${String(t.call.input.command).slice(0, 60)}` : ''}
              </div>
            ))}
            {stream.approval && (
              <div className="approval-card">
                <div className="approval-title">Baton wants to run a command</div>
                <code className="approval-cmd">{stream.approval.command}</code>
                <div className="approval-actions">
                  <button className="btn primary" onClick={() => void respondApproval(true)}>
                    Allow
                  </button>
                  <button className="btn" onClick={() => void respondApproval(false)}>
                    Deny
                  </button>
                </div>
              </div>
            )}
            <div className="stream-text">{stream.text || <span className="thinking">Thinking…</span>}</div>
          </div>
        )}
        {stream?.error && <div className="error-banner">⚠️ {stream.error}</div>}
      </div>

      <Composer />
    </div>
  )
}
