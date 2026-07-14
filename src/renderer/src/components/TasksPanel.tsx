import { useState } from 'react'
import { useStore } from '../store'
import type { Task } from '../../../shared/types'

const STATUS_LABEL: Record<Task['status'], string> = {
  queued: 'Queued',
  running: 'Running…',
  done: 'Done ✓',
  'changes-requested': 'Changes requested',
  failed: 'Failed'
}

export default function TasksPanel(): React.JSX.Element {
  const { tasks, addTask, deleteTask, startRunner, stopRunner, runnerRunning, session, settings, setRightPanel } =
    useStore()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [expanded, setExpanded] = useState<string | null>(null)

  const workspace = session?.workspace ?? settings?.lastWorkspace ?? ''

  function queue(): void {
    if (!title.trim()) return
    void addTask(title.trim(), description.trim() || title.trim(), workspace, session?.modelId)
    setTitle('')
    setDescription('')
  }

  return (
    <aside className="panel wide">
      <div className="panel-header">
        <h3>Tasks</h3>
        <button className="icon-btn" onClick={() => setRightPanel('none')}>
          ×
        </button>
      </div>
      <p className="panel-hint">
        Queue work, press Run, and Baton works through it autonomously — new git branch per task, a PR when possible,
        and an automatic review by a second model. You'll get a Slack ping when each one lands.
      </p>

      <div className="task-form">
        <input placeholder="Task title" value={title} onChange={(e) => setTitle(e.target.value)} />
        <textarea
          placeholder="What should Baton do? Be specific about the outcome you want."
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <div className="dim tiny-label">Workspace: {workspace || '⚠️ none — attach a folder to the chat first'}</div>
        <button className="btn block" disabled={!title.trim() || !workspace} onClick={queue}>
          ＋ Queue task
        </button>
      </div>

      <div className="runner-controls">
        {runnerRunning ? (
          <button className="btn danger block" onClick={() => void stopRunner()}>
            ◼ Stop runner
          </button>
        ) : (
          <button
            className="btn primary block"
            disabled={!tasks.some((t) => t.status === 'queued')}
            onClick={() => void startRunner()}
          >
            ▶ Run queued tasks
          </button>
        )}
      </div>

      <div className="task-list">
        {tasks.map((t) => (
          <div key={t.id} className={`task-item ${t.status}`}>
            <div className="task-row" onClick={() => setExpanded(expanded === t.id ? null : t.id)}>
              <span className={`status-dot ${t.status}`} />
              <div className="task-text">
                <div className="task-title">{t.title}</div>
                <div className="task-meta dim">
                  {STATUS_LABEL[t.status]}
                  {t.branch ? ` · ${t.branch}` : ''}
                </div>
              </div>
              <button
                className="icon-btn danger"
                onClick={(e) => {
                  e.stopPropagation()
                  void deleteTask(t.id)
                }}
              >
                ×
              </button>
            </div>
            {expanded === t.id && (
              <div className="task-detail">
                {t.prUrl && (
                  <div>
                    PR: <a href={t.prUrl}>{t.prUrl}</a>
                  </div>
                )}
                {t.error && <div className="error-banner">⚠️ {t.error}</div>}
                {t.summary && (
                  <details open>
                    <summary>Result summary</summary>
                    <pre>{t.summary}</pre>
                  </details>
                )}
                {t.review && (
                  <details>
                    <summary>Auto-review</summary>
                    <pre>{t.review}</pre>
                  </details>
                )}
                {t.log.length > 0 && (
                  <details>
                    <summary>Activity log</summary>
                    <pre>{t.log.slice(-40).join('\n')}</pre>
                  </details>
                )}
              </div>
            )}
          </div>
        ))}
        {tasks.length === 0 && <div className="dim">No tasks queued yet.</div>}
      </div>
    </aside>
  )
}
