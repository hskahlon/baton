import { useEffect } from 'react'
import { useStore } from './store'
import Sidebar from './components/Sidebar'
import ChatView from './components/ChatView'
import SettingsView from './components/SettingsView'
import SkillsPanel from './components/SkillsPanel'
import TasksPanel from './components/TasksPanel'
import Onboarding from './components/Onboarding'

export default function App(): React.JSX.Element {
  const { ready, init, view, rightPanel, settings, toast } = useStore()

  useEffect(() => {
    void init()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!ready || !settings) {
    return (
      <div className="boot">
        <div className="boot-logo">🏃‍♂️</div>
        <div>Starting Baton…</div>
      </div>
    )
  }

  if (!settings.onboarded) return <Onboarding />

  return (
    <div className="app">
      <div className="titlebar-drag" />
      <Sidebar />
      <main className="main">{view === 'settings' ? <SettingsView /> : <ChatView />}</main>
      {rightPanel === 'skills' && <SkillsPanel />}
      {rightPanel === 'tasks' && <TasksPanel />}
      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}
