import { app } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import type { Settings, ModelConfig } from '../shared/types'

const DEFAULT_MODELS: ModelConfig[] = [
  { id: 'claude-sonnet', label: 'Claude Sonnet 5', kind: 'anthropic', providerKey: 'anthropic', model: 'claude-sonnet-5' },
  { id: 'claude-opus', label: 'Claude Opus 4.8', kind: 'anthropic', providerKey: 'anthropic', model: 'claude-opus-4-8' },
  { id: 'claude-haiku', label: 'Claude Haiku 4.5', kind: 'anthropic', providerKey: 'anthropic', model: 'claude-haiku-4-5-20251001' },
  { id: 'gpt', label: 'GPT-5.1', kind: 'openai-compat', providerKey: 'openai', model: 'gpt-5.1' },
  {
    id: 'gemini',
    label: 'Gemini 2.5 Pro',
    kind: 'openai-compat',
    providerKey: 'google',
    baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai/',
    model: 'gemini-2.5-pro'
  },
  {
    id: 'openrouter',
    label: 'OpenRouter (auto)',
    kind: 'openai-compat',
    providerKey: 'openrouter',
    baseURL: 'https://openrouter.ai/api/v1',
    model: 'openrouter/auto'
  },
  {
    id: 'ollama',
    label: 'Ollama (local)',
    kind: 'openai-compat',
    providerKey: 'ollama',
    baseURL: 'http://localhost:11434/v1',
    model: 'llama3.3'
  }
]

const DEFAULTS: Settings = {
  models: DEFAULT_MODELS,
  defaultModelId: 'claude-sonnet',
  fallbackChain: ['claude-sonnet', 'gpt', 'gemini'],
  reviewerModelId: 'claude-sonnet',
  slackWebhookUrl: '',
  approveShell: true,
  skillsEnabled: {},
  onboarded: false
}

function settingsPath(): string {
  return path.join(app.getPath('userData'), 'settings.json')
}

let cache: Settings | null = null

export function getSettings(): Settings {
  if (cache) return cache
  try {
    const raw = JSON.parse(fs.readFileSync(settingsPath(), 'utf8'))
    cache = { ...DEFAULTS, ...raw }
  } catch {
    cache = { ...DEFAULTS }
  }
  return cache!
}

export function updateSettings(patch: Partial<Settings>): Settings {
  const next = { ...getSettings(), ...patch }
  cache = next
  fs.mkdirSync(path.dirname(settingsPath()), { recursive: true })
  fs.writeFileSync(settingsPath(), JSON.stringify(next, null, 2))
  return next
}

export function modelById(id: string): ModelConfig | undefined {
  return getSettings().models.find((m) => m.id === id)
}
