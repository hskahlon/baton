// Types shared between main, preload and renderer.

export type ProviderKind = 'anthropic' | 'openai-compat'

export interface ModelConfig {
  id: string
  label: string
  kind: ProviderKind
  /** Which vault key this model uses (anthropic | openai | google | openrouter | ollama | custom) */
  providerKey: string
  baseURL?: string
  model: string
}

export interface Settings {
  models: ModelConfig[]
  defaultModelId: string
  /** Ordered model ids to fall back to when the active model's key runs out. */
  fallbackChain: string[]
  reviewerModelId: string
  slackWebhookUrl: string
  approveShell: boolean
  lastWorkspace?: string
  skillsEnabled: Record<string, boolean>
  onboarded: boolean
}

export interface ToolCall {
  id: string
  name: string
  input: Record<string, unknown>
}

export interface TraceEntry {
  call: ToolCall
  output: string
  isError?: boolean
}

export interface ChatNode {
  id: string
  parentId: string | null
  role: 'user' | 'assistant'
  text: string
  createdAt: number
  model?: string
  trace?: TraceEntry[]
  /** System notes, e.g. "handed off from X to Y" */
  note?: string
  attachments?: string[]
}

export interface Head {
  id: string
  name: string
  nodeId: string | null
}

export interface Session {
  id: string
  title: string
  createdAt: number
  updatedAt: number
  workspace?: string
  modelId: string
  nodes: Record<string, ChatNode>
  heads: Head[]
  activeHeadId: string
}

export interface SessionSummary {
  id: string
  title: string
  updatedAt: number
  workspace?: string
  modelId: string
  headCount: number
}

export type TaskStatus = 'queued' | 'running' | 'done' | 'changes-requested' | 'failed'

export interface Task {
  id: string
  title: string
  description: string
  workspace: string
  status: TaskStatus
  createdAt: number
  modelId?: string
  branch?: string
  worktree?: string
  prUrl?: string
  review?: string
  summary?: string
  error?: string
  log: string[]
}

export interface SkillInfo {
  name: string
  description: string
  enabled: boolean
  file: string
}

export type BatonEvent =
  | { type: 'run-start'; sessionId: string; model: string }
  | { type: 'text-delta'; sessionId: string; delta: string }
  | { type: 'tool-start'; sessionId: string; call: ToolCall }
  | { type: 'tool-end'; sessionId: string; callId: string; output: string; isError?: boolean }
  | { type: 'approval-request'; sessionId: string; requestId: string; command: string }
  | { type: 'model-switch'; sessionId: string; from: string; to: string; reason: string }
  | { type: 'run-end'; sessionId: string; node: ChatNode }
  | { type: 'run-error'; sessionId: string; error: string }
  | { type: 'tasks-updated'; tasks: Task[] }
  | { type: 'task-log'; taskId: string; line: string }
  | { type: 'runner-state'; running: boolean }

export interface BatonApi {
  settings: {
    get(): Promise<Settings>
    set(patch: Partial<Settings>): Promise<Settings>
  }
  vault: {
    setKey(providerKey: string, key: string): Promise<string[]>
    listConfigured(): Promise<string[]>
    testProvider(providerKey: string): Promise<{ ok: boolean; error?: string; model?: string }>
  }
  sessions: {
    list(): Promise<SessionSummary[]>
    create(): Promise<Session>
    get(id: string): Promise<Session | null>
    delete(id: string): Promise<void>
    setModel(id: string, modelId: string): Promise<void>
    setWorkspace(id: string, workspace: string | null): Promise<Session | null>
    branch(id: string, nodeId: string, name?: string): Promise<Session | null>
    setHead(id: string, headId: string): Promise<Session | null>
    undo(id: string): Promise<Session | null>
  }
  chat: {
    send(sessionId: string, text: string, attachments: string[]): Promise<void>
    stop(sessionId: string): Promise<void>
    respondApproval(requestId: string, approved: boolean): Promise<void>
  }
  workspace: {
    choose(): Promise<string | null>
    chooseFile(): Promise<string | null>
  }
  skills: {
    list(): Promise<SkillInfo[]>
    toggle(name: string, enabled: boolean): Promise<SkillInfo[]>
    openFolder(): Promise<void>
  }
  tasks: {
    list(): Promise<Task[]>
    add(title: string, description: string, workspace: string, modelId?: string): Promise<Task[]>
    delete(id: string): Promise<Task[]>
    start(): Promise<void>
    stop(): Promise<void>
    runnerRunning(): Promise<boolean>
  }
  slack: {
    test(): Promise<{ ok: boolean; error?: string }>
  }
  handoff: {
    generate(sessionId: string): Promise<{ path: string; content: string }>
  }
  app: {
    openPath(p: string): Promise<void>
  }
  onEvent(cb: (e: BatonEvent) => void): () => void
}
