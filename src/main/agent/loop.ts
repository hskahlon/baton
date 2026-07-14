import type { ModelConfig, TraceEntry, ToolCall } from '../../shared/types'
import { providerFor, classifyProviderError, type Turn, type ToolSpec } from '../providers'
import { executeTool, type ToolContext } from './tools'

export interface AgentRunOptions {
  /** Model to start with, followed by fallbacks (all must have keys). */
  chain: ModelConfig[]
  system: string
  turns: Turn[]
  tools: ToolSpec[]
  toolCtx: ToolContext
  signal: AbortSignal
  maxIterations?: number
  onText: (delta: string) => void
  onToolStart: (call: ToolCall) => void
  onToolEnd: (callId: string, output: string, isError?: boolean) => void
  onModelSwitch: (from: string, to: string, reason: string) => void
}

export interface AgentRunResult {
  text: string
  trace: TraceEntry[]
  modelId: string
  switches: { from: string; to: string; reason: string }[]
}

/**
 * The agentic loop: call the model, execute any tool calls, feed results back,
 * repeat until the model stops calling tools. If a provider's key runs out
 * mid-run, hand off to the next model in the chain with a continuation note.
 */
export async function runAgent(opts: AgentRunOptions): Promise<AgentRunResult> {
  const turns: Turn[] = [...opts.turns]
  const trace: TraceEntry[] = []
  const switches: AgentRunResult['switches'] = []
  const texts: string[] = []
  let chainIdx = 0
  const maxIterations = opts.maxIterations ?? 40

  for (let iter = 0; iter < maxIterations; iter++) {
    if (opts.signal.aborted) throw new Error('Stopped by user')
    const cfg = opts.chain[chainIdx]

    let result
    try {
      const provider = providerFor(cfg)
      result = await provider.chat(opts.system, turns, opts.tools, opts.onText, opts.signal)
    } catch (e) {
      if (opts.signal.aborted) throw new Error('Stopped by user')
      const reason = (e as Error).message ?? String(e)
      if (classifyProviderError(e) === 'exhausted' && chainIdx < opts.chain.length - 1) {
        const from = cfg
        chainIdx++
        const to = opts.chain[chainIdx]
        switches.push({ from: from.id, to: to.id, reason })
        opts.onModelSwitch(from.label, to.label, reason)
        turns.push({
          role: 'user',
          text:
            `[Baton handoff] The previous model (${from.label}) became unavailable: ${reason}. ` +
            `You are now ${to.label}. Read the conversation above and continue the task seamlessly ` +
            `from where it left off. Do not restart work that is already done.`
        })
        continue
      }
      throw e
    }

    if (result.text.trim()) texts.push(result.text)
    if (!result.toolCalls.length) break

    turns.push({ role: 'assistant', text: result.text, toolCalls: result.toolCalls })
    const results: { id: string; output: string; isError?: boolean }[] = []
    for (const call of result.toolCalls) {
      opts.onToolStart(call)
      const r = await executeTool(opts.toolCtx, call)
      trace.push({ call, output: r.output.slice(0, 2000), isError: r.isError })
      opts.onToolEnd(call.id, r.output.slice(0, 2000), r.isError)
      results.push({ id: call.id, output: r.output, isError: r.isError })
    }
    turns.push({ role: 'toolResults', results })
  }

  return {
    text: texts.join('\n\n'),
    trace,
    modelId: opts.chain[chainIdx].id,
    switches
  }
}
