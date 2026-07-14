import Anthropic from '@anthropic-ai/sdk'
import type { ModelConfig } from '../../shared/types'
import type { Provider, Turn, ToolSpec, ChatResult } from './types'

function toAnthropicMessages(turns: Turn[]): Anthropic.MessageParam[] {
  const messages: Anthropic.MessageParam[] = []
  for (const turn of turns) {
    if (turn.role === 'user') {
      messages.push({ role: 'user', content: turn.text })
    } else if (turn.role === 'assistant') {
      const content: Anthropic.ContentBlockParam[] = []
      if (turn.text) content.push({ type: 'text', text: turn.text })
      for (const call of turn.toolCalls) {
        content.push({ type: 'tool_use', id: call.id, name: call.name, input: call.input })
      }
      if (content.length) messages.push({ role: 'assistant', content })
    } else {
      messages.push({
        role: 'user',
        content: turn.results.map((r) => ({
          type: 'tool_result' as const,
          tool_use_id: r.id,
          content: r.output,
          is_error: r.isError ?? false
        }))
      })
    }
  }
  return messages
}

export function anthropicProvider(cfg: ModelConfig, apiKey: string): Provider {
  return {
    async chat(system, turns, tools, onText, signal): Promise<ChatResult> {
      const client = new Anthropic({ apiKey, baseURL: cfg.baseURL })
      const stream = client.messages.stream(
        {
          model: cfg.model,
          max_tokens: 8192,
          system,
          messages: toAnthropicMessages(turns),
          tools: tools.map((t: ToolSpec) => ({
            name: t.name,
            description: t.description,
            input_schema: t.schema as Anthropic.Tool['input_schema']
          }))
        },
        { signal }
      )
      stream.on('text', (t) => onText(t))
      const final = await stream.finalMessage()
      const text = final.content
        .filter((b): b is Anthropic.TextBlock => b.type === 'text')
        .map((b) => b.text)
        .join('')
      const toolCalls = final.content
        .filter((b): b is Anthropic.ToolUseBlock => b.type === 'tool_use')
        .map((b) => ({ id: b.id, name: b.name, input: b.input as Record<string, unknown> }))
      return { text, toolCalls, stopReason: final.stop_reason ?? 'end_turn' }
    }
  }
}
