import { create } from 'zustand'
import type {
  Settings,
  Session,
  SessionSummary,
  SkillInfo,
  Task,
  BatonEvent,
  ToolCall
} from '../../shared/types'

const api = window.baton

export interface ToolActivity {
  call: ToolCall
  output?: string
  isError?: boolean
  done: boolean
}

export interface StreamState {
  running: boolean
  text: string
  tools: ToolActivity[]
  approval?: { requestId: string; command: string }
  switchNote?: string
  error?: string
}

interface BatonStore {
  ready: boolean
  settings: Settings | null
  configuredProviders: string[]
  sessions: SessionSummary[]
  session: Session | null
  streams: Record<string, StreamState>
  skills: SkillInfo[]
  tasks: Task[]
  runnerRunning: boolean
  view: 'chat' | 'settings'
  rightPanel: 'none' | 'skills' | 'tasks'
  toast: string | null

  init(): Promise<void>
  refreshSessions(): Promise<void>
  openSession(id: string): Promise<void>
  newSession(): Promise<void>
  deleteSession(id: string): Promise<void>
  send(text: string, attachments: string[]): Promise<void>
  stop(): Promise<void>
  respondApproval(approved: boolean): Promise<void>
  setModel(modelId: string): Promise<void>
  chooseWorkspace(): Promise<void>
  branchFrom(nodeId: string): Promise<void>
  switchHead(headId: string): Promise<void>
  undo(): Promise<void>
  toggleSkill(name: string, enabled: boolean): Promise<void>
  refreshTasks(): Promise<void>
  addTask(title: string, description: string, workspace: string, modelId?: string): Promise<void>
  deleteTask(id: string): Promise<void>
  startRunner(): Promise<void>
  stopRunner(): Promise<void>
  saveSettings(patch: Partial<Settings>): Promise<void>
  saveKey(providerKey: string, key: string): Promise<void>
  setView(v: 'chat' | 'settings'): void
  setRightPanel(p: 'none' | 'skills' | 'tasks'): void
  generateHandoff(): Promise<void>
  showToast(msg: string): void
}

const emptyStream = (): StreamState => ({ running: false, text: '', tools: [] })

export const useStore = create<BatonStore>((set, get) => {
  function handleEvent(e: BatonEvent): void {
    if (e.type === 'tasks-updated') {
      set({ tasks: e.tasks })
      return
    }
    if (e.type === 'runner-state') {
      set({ runnerRunning: e.running })
      return
    }
    if (e.type === 'task-log') {
      return // tasks-updated carries the log; avoid double work
    }
    const sessionId = e.sessionId
    const streams = { ...get().streams }
    const s = streams[sessionId] ?? emptyStream()
    switch (e.type) {
      case 'run-start':
        streams[sessionId] = { ...emptyStream(), running: true }
        break
      case 'text-delta':
        streams[sessionId] = { ...s, text: s.text + e.delta }
        break
      case 'tool-start':
        streams[sessionId] = { ...s, tools: [...s.tools, { call: e.call, done: false }] }
        break
      case 'tool-end':
        streams[sessionId] = {
          ...s,
          tools: s.tools.map((t) =>
            t.call.id === e.callId ? { ...t, done: true, output: e.output, isError: e.isError } : t
          )
        }
        break
      case 'approval-request':
        streams[sessionId] = { ...s, approval: { requestId: e.requestId, command: e.command } }
        break
      case 'model-switch':
        streams[sessionId] = {
          ...s,
          switchNote: `Handed off: ${e.from} → ${e.to} (${e.reason.slice(0, 180)})`,
          text: s.text + '\n\n'
        }
        break
      case 'run-end':
        streams[sessionId] = emptyStream()
        void get().refreshSessions()
        if (get().session?.id === sessionId) void get().openSession(sessionId)
        break
      case 'run-error':
        streams[sessionId] = { ...emptyStream(), error: e.error }
        break
    }
    set({ streams })
  }

  return {
    ready: false,
    settings: null,
    configuredProviders: [],
    sessions: [],
    session: null,
    streams: {},
    skills: [],
    tasks: [],
    runnerRunning: false,
    view: 'chat',
    rightPanel: 'none',
    toast: null,

    async init() {
      api.onEvent(handleEvent)
      const [settings, providers, sessions, skills, tasks, runnerRunning] = await Promise.all([
        api.settings.get(),
        api.vault.listConfigured(),
        api.sessions.list(),
        api.skills.list(),
        api.tasks.list(),
        api.tasks.runnerRunning()
      ])
      set({ settings, configuredProviders: providers, sessions, skills, tasks, runnerRunning, ready: true })
      if (sessions.length) await get().openSession(sessions[0].id)
      else await get().newSession()
    },

    async refreshSessions() {
      set({ sessions: await api.sessions.list() })
    },

    async openSession(id) {
      const session = await api.sessions.get(id)
      if (session) set({ session, view: 'chat' })
    },

    async newSession() {
      const session = await api.sessions.create()
      set({ session, view: 'chat' })
      await get().refreshSessions()
    },

    async deleteSession(id) {
      await api.sessions.delete(id)
      await get().refreshSessions()
      const { sessions } = get()
      if (get().session?.id === id) {
        if (sessions.length) await get().openSession(sessions[0].id)
        else await get().newSession()
      }
    },

    async send(text, attachments) {
      const session = get().session
      if (!session) return
      const streams = { ...get().streams, [session.id]: { ...emptyStream(), running: true } }
      set({ streams })
      // Refresh to show the user's message immediately after main persists it.
      void api.chat.send(session.id, text, attachments).catch(() => {})
      setTimeout(() => {
        if (get().session?.id === session.id) void get().openSession(session.id)
      }, 250)
    },

    async stop() {
      const id = get().session?.id
      if (id) await api.chat.stop(id)
    },

    async respondApproval(approved) {
      const session = get().session
      if (!session) return
      const stream = get().streams[session.id]
      if (!stream?.approval) return
      await api.chat.respondApproval(stream.approval.requestId, approved)
      set({
        streams: { ...get().streams, [session.id]: { ...stream, approval: undefined } }
      })
    },

    async setModel(modelId) {
      const session = get().session
      if (!session) return
      await api.sessions.setModel(session.id, modelId)
      set({ session: { ...session, modelId } })
    },

    async chooseWorkspace() {
      const session = get().session
      if (!session) return
      const folder = await api.workspace.choose()
      if (folder) {
        const updated = await api.sessions.setWorkspace(session.id, folder)
        if (updated) set({ session: updated })
      }
    },

    async branchFrom(nodeId) {
      const session = get().session
      if (!session) return
      const updated = await api.sessions.branch(session.id, nodeId)
      if (updated) set({ session: updated })
      get().showToast('Branched — you are now on a new head')
    },

    async switchHead(headId) {
      const session = get().session
      if (!session) return
      const updated = await api.sessions.setHead(session.id, headId)
      if (updated) set({ session: updated })
    },

    async undo() {
      const session = get().session
      if (!session) return
      const updated = await api.sessions.undo(session.id)
      if (updated) set({ session: updated })
      get().showToast('Undid the last exchange (the branch is preserved in history)')
    },

    async toggleSkill(name, enabled) {
      set({ skills: await api.skills.toggle(name, enabled) })
    },

    async refreshTasks() {
      set({ tasks: await api.tasks.list() })
    },

    async addTask(title, description, workspace, modelId) {
      set({ tasks: await api.tasks.add(title, description, workspace, modelId) })
    },

    async deleteTask(id) {
      set({ tasks: await api.tasks.delete(id) })
    },

    async startRunner() {
      await api.tasks.start()
    },

    async stopRunner() {
      await api.tasks.stop()
    },

    async saveSettings(patch) {
      set({ settings: await api.settings.set(patch) })
    },

    async saveKey(providerKey, key) {
      const configured = await api.vault.setKey(providerKey, key)
      set({ configuredProviders: configured })
      get().showToast('API key saved to the encrypted vault')
    },

    setView(v) {
      set({ view: v })
    },

    setRightPanel(p) {
      set({ rightPanel: p })
    },

    async generateHandoff() {
      const session = get().session
      if (!session) return
      get().showToast('Generating handoff brief…')
      try {
        const res = await api.handoff.generate(session.id)
        get().showToast(`Handoff brief saved: ${res.path}`)
        void api.app.openPath(res.path)
      } catch (e) {
        get().showToast(`Handoff failed: ${(e as Error).message}`)
      }
    },

    showToast(msg) {
      set({ toast: msg })
      setTimeout(() => set({ toast: null }), 4000)
    }
  }
})
