import { useStore } from '../store'

export default function Sidebar(): React.JSX.Element {
  const { sessions, session, openSession, newSession, deleteSession, setView, view, setRightPanel, rightPanel, runnerRunning } =
    useStore()

  return (
    <aside className="sidebar">
      <div className="sidebar-top">
        <div className="brand">
          <span className="brand-mark">⌘</span> Baton
        </div>
        <button className="btn primary block" onClick={() => void newSession()}>
          ＋ New chat
        </button>
      </div>

      <nav className="session-list">
        {sessions.map((s) => (
          <div
            key={s.id}
            className={`session-item ${session?.id === s.id && view === 'chat' ? 'active' : ''}`}
            onClick={() => void openSession(s.id)}
          >
            <div className="session-title">{s.title}</div>
            <div className="session-meta">
              {s.headCount > 1 && <span className="pill tiny">⑂ {s.headCount}</span>}
              <button
                className="icon-btn danger"
                title="Delete chat"
                onClick={(e) => {
                  e.stopPropagation()
                  void deleteSession(s.id)
                }}
              >
                ×
              </button>
            </div>
          </div>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <button
          className={`nav-btn ${rightPanel === 'tasks' ? 'active' : ''}`}
          onClick={() => setRightPanel(rightPanel === 'tasks' ? 'none' : 'tasks')}
        >
          ☑︎ Tasks {runnerRunning && <span className="dot live" title="Runner active" />}
        </button>
        <button
          className={`nav-btn ${rightPanel === 'skills' ? 'active' : ''}`}
          onClick={() => setRightPanel(rightPanel === 'skills' ? 'none' : 'skills')}
        >
          ✦ Skills
        </button>
        <button className={`nav-btn ${view === 'settings' ? 'active' : ''}`} onClick={() => setView(view === 'settings' ? 'chat' : 'settings')}>
          ⚙ Settings
        </button>
      </div>
    </aside>
  )
}
