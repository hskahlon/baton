import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { ChatNode } from '../../../shared/types'
import { useStore } from '../store'

export default function MessageBubble({ node }: { node: ChatNode }): React.JSX.Element {
  const branchFrom = useStore((s) => s.branchFrom)
  const [showTrace, setShowTrace] = useState(false)

  return (
    <div className={`msg ${node.role}`}>
      {node.note && <div className="switch-note">🔄 {node.note}</div>}

      {node.role === 'assistant' && node.trace && node.trace.length > 0 && (
        <button className="trace-toggle" onClick={() => setShowTrace(!showTrace)}>
          {showTrace ? '▾' : '▸'} {node.trace.length} tool step{node.trace.length > 1 ? 's' : ''}
        </button>
      )}
      {showTrace &&
        node.trace?.map((t, i) => (
          <div key={i} className={`tool-chip ${t.isError ? 'err' : 'ok'}`}>
            <div>
              {t.isError ? '⚠️' : '✓'} <b>{t.call.name}</b>{' '}
              <span className="dim">{JSON.stringify(t.call.input).slice(0, 120)}</span>
            </div>
            <pre className="tool-output">{t.output.slice(0, 800)}</pre>
          </div>
        ))}

      <div className="msg-body">
        {node.role === 'assistant' ? (
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{node.text}</ReactMarkdown>
        ) : (
          <>
            {node.text}
            {node.attachments?.map((a) => (
              <div key={a} className="attachment-chip">
                📎 {a.split('/').pop()}
              </div>
            ))}
          </>
        )}
      </div>

      <div className="msg-actions">
        {node.model && <span className="dim tiny-label">{node.model}</span>}
        <button className="icon-btn" title="Branch the conversation from this point" onClick={() => void branchFrom(node.id)}>
          ⑂
        </button>
        <button className="icon-btn" title="Copy" onClick={() => void navigator.clipboard.writeText(node.text)}>
          ⧉
        </button>
      </div>
    </div>
  )
}
