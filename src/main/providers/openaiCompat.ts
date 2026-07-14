import OpenAI from 'openai'
import type { ModelConfig } from '../../shared/types'
import type { Provider, Turn, ChatResult } from './types'

// Serves OpenAI, Gemini (OpenAI-compatible endpoint), OpenRouter, Groq, xAI,
// Ollama and any other /chat/completions-compatible API.

function toMessages(system: string, turns: Turn[]): OpenAI.ChatCompletionMessageParam[] {
  const messages: OpenAI.ChatCompletionMessageParam[] = [{ role: 'system', content: system }]
  for (const turn of turns) {
    if (turn.role === 'user') {
      messages.push({ role: 'user', content: turn.text })
    } else if (turn.role === 'assistant') {
      const msg: OpenAI.ChatCompletionAssistantMessageParam = {
        role: 'assistant',
        content: turn.text || null
      }
      if (turn.toolCalls.length) {
        msg.tool_calls = turn.toolCalls.map((c) => ({
          id: c.id,
          type: 'function' as const,
          function: { name: c.name, arguments: JSON.stringify(c.input) }
        }))
      }
      messages.push(msg)
    } else {
      for (const r of turn.results) {
        messages.push({ role: 'tool', tool_call_id: r.id, content: r.output })
      }
    }
  }
  return messages
}

export function openaiCompatProvider(cfg: ModelConfig, apiKey: string): Provider {
  return {
    async chat(system, turns, tools, onText, signal): Promise<ChatResult> {
      const client = new OpenAI({ apiKey: apiKey || 'none', baseURL: cfg.baseURL })
      const stream = await client.chat.completions.create(
        {
          model: cfg.model,
          messages: toMessages(system, turns),
          stream: true,
          tools: tools.length
            ? tools.map((t) => ({
                type: 'function' as const,
                function: { name: t.name, description: t.description, parameters: t.schema }
              }))
            : undefined
        },
        { signal }
      )

      let text = ''
      let stopReason = 'stop'
      const partial = new Map<number, { id: string; name: string; args: string }>()

      for await (const chunk of stream) {
        const choice = chunk.choices?.[0]
        if (!choice) continue
        const delta = choice.delta
        if (delta?.content) {
          text += delta.content
          onText(delta.content)
        }
        for (const tc of delta?.tool_calls ?? []) {
          let slot = partial.get(tc.index)
          if (!slot) {
            slot = { id: '', name: '', args: '' }
            partial.set(tc.index, slot)
          }
          if (tc.id) slot.id = tc.id
          if (tc.function?.name) slot.name = tc.function.name
          if (tc.function?.arguments) slot.args += tc.function.arguments
        }
        if (choice.finish_reason) stopReason = choice.finish_reason
      }

      const toolCalls = [...partial.values()].map((c, i) => ({
        id: c.id || `call_${Date.now()}_${i}`,
        name: c.name,
        input: safeParse(c.args)
      }))
      return { text, toolCalls, stopReason }
    }
  }
}

function safeParse(s: string): Record<string, unknown> {
  try {
    return JSON.parse(s || '{}')
  } catch {
    return { _raw: s }
  }
}
