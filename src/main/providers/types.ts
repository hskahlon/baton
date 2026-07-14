import type { ToolCall } from '../../shared/types'

export type Turn =
  | { role: 'user'; text: string }
  | { role: 'assistant'; text: string; toolCalls: ToolCall[] }
  | { role: 'toolResults'; results: ToolResultItem[] }

export interface ToolResultItem {
  id: string
  output: string
  isError?: boolean
}

export interface ToolSpec {
  name: string
  description: string
  schema: Record<string, unknown>
}

export interface ChatResult {
  text: string
  toolCalls: ToolCall[]
  stopReason: string
}

export interface Provider {
  chat(
    system: string,
    turns: Turn[],
    tools: ToolSpec[],
    onText: (t: string) => void,
    signal?: AbortSignal
  ): Promise<ChatResult>
}

/** Thrown when a provider's key is out of credit / invalid — triggers the handoff chain. */
export class ExhaustedError extends Error {
  constructor(
    message: string,
    public readonly reason: string
  ) {
    super(message)
    this.name = 'ExhaustedError'
  }
}

export function classifyProviderError(e: unknown): 'exhausted' | 'other' {
  const err = e as { status?: number; message?: string }
  const msg = (err?.message ?? '').toLowerCase()
  if (err?.status === 401 || err?.status === 402 || err?.status === 403) return 'exhausted'
  if (err?.status === 429 && /(quota|credit|billing|insufficient)/.test(msg)) return 'exhausted'
  if (/(insufficient_quota|credit balance|billing)/.test(msg)) return 'exhausted'
  return 'other'
}
