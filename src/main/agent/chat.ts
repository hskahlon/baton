import crypto from 'node:crypto'
import type { ModelConfig } from '../../shared/types'
import { getSettings, modelById } from '../settings'
import { modelIsUsable } from '../providers'
import type { Turn } from '../providers'
import { getSession, saveSession, appendNode, pathToNode, activeHead } from '../sessions/store'
import { broadcast } from '../events'
import { Sandbox } from '../sandbox'
import { toolSpecs, type ToolContext } from './tools'
import { runAgent } from './loop'
import { buildSystemPrompt } from './systemPrompt'
import { extractDocumentText } from '../docs'
import { addTask } from '../tasks/store'
import { slackNotify } from '../slack'

const activeRuns = new Map<string, AbortController>()
const pendingApprovals = new Map<string, (approved: boolean) => void>()

export function respondApproval(requestId: string, approved: boolean): void {
  pendingApprovals.get(requestId)?.(approved)
  pendingApprovals.delete(requestId)
}

export function stopRun(sessionId: string): void {
  activeRuns.get(sessionId)?.abort()
}

/** Build the model chain: session model first, then the fallback chain (usable models only). */
export function buildChain(startModelId: string): ModelConfig[] {
  const settings = getSettings()
  const start = modelById(startModelId)
  if (!start) throw new Error(`Unknown model "${startModelId}" — pick a model in the chat header.`)
  if (!modelIsUsable(start)) {
    throw new Error(
      `${start.label} has no API key saved (provider "${start.providerKey}"). Add one in Settings or pick a different model.`
    )
  }
  const ids = [startModelId, ...settings.fallbackChain.filter((id) => id !== startModelId)]
  const chain = ids
    .map((id) => modelById(id))
    .filter((m): m is ModelConfig => !!m && modelIsUsable(m))
  if (!chain.length) throw new Error('No usable models — add an API key in Settings.')
  return chain
}

/** Convert stored session history into provider turns (older tool traces elided). */
export function sessionTurns(sessionId: string): Turn[] {
  const session = getSession(sessionId)
  if (!session) return []
  const nodes = pathToNode(session, activeHead(session).nodeId)
  return nodes.map((n): Turn => {
    if (n.role === 'user') return { role: 'user', text: n.text }
    const toolNote = n.trace?.length
      ? `\n\n[Used tools: ${n.trace.map((t) => t.call.name).join(', ')}]`
      : ''
    return { role: 'assistant', text: (n.text || '(worked with tools)') + toolNote, toolCalls: [] }
  })
}

export async function sendChat(sessionId: string, text: string, attachments: string[]): Promise<void> {
  const session = getSession(sessionId)
  if (!session) throw new Error('Session not found')
  if (activeRuns.has(sessionId)) throw new Error('A response is already in progress')

  // Attachments (user-chosen files, may live outside the workspace) are
  // extracted and inlined into the user turn.
  let fullText = text
  for (const filePath of attachments) {
    try {
      const doc = await extractDocumentText(filePath)
      fullText += `\n\n--- Attached document: ${filePath.split('/').pop()} ---\n${doc}`
    } catch (e) {
      fullText += `\n\n[Attachment ${filePath} could not be read: ${(e as Error).message}]`
    }
  }

  appendNode(session, { role: 'user', text, createdAt: Date.now(), attachments })

  const controller = new AbortController()
  activeRuns.set(sessionId, controller)
  const settings = getSettings()
  const chain = buildChain(session.modelId)
  broadcast({ type: 'run-start', sessionId, model: chain[0].label })

  const sandbox = session.workspace ? new Sandbox(session.workspace) : null
  const toolCtx: ToolContext = {
    sandbox,
    approveShell: settings.approveShell,
    signal: controller.signal,
    addTask: (title, description) => {
      addTask(title, description, session.workspace ?? '', session.modelId)
    },
    requestApproval: (command) =>
      new Promise((resolve) => {
        const requestId = crypto.randomBytes(4).toString('hex')
        pendingApprovals.set(requestId, resolve)
        broadcast({ type: 'approval-request', sessionId, requestId, command })
        slackNotify(`🖐️ Baton needs approval to run a command:\n\`${command}\``)
      })
  }

  // Replace the just-appended plain user turn with the attachment-expanded text.
  const turns = sessionTurns(sessionId)
  if (turns.length) turns[turns.length - 1] = { role: 'user', text: fullText }

  try {
    const result = await runAgent({
      chain,
      system: buildSystemPrompt({ workspace: session.workspace }),
      turns,
      tools: toolSpecs(toolCtx),
      toolCtx,
      signal: controller.signal,
      onText: (delta) => broadcast({ type: 'text-delta', sessionId, delta }),
      onToolStart: (call) => broadcast({ type: 'tool-start', sessionId, call }),
      onToolEnd: (callId, output, isError) => broadcast({ type: 'tool-end', sessionId, callId, output, isError }),
      onModelSwitch: (from, to, reason) => {
        broadcast({ type: 'model-switch', sessionId, from, to, reason })
        slackNotify(`🔄 Baton handed off "${session.title}" from ${from} to ${to} (${reason})`)
      }
    })

    const fresh = getSession(sessionId)!
    const node = appendNode(fresh, {
      role: 'assistant',
      text: result.text,
      createdAt: Date.now(),
      model: modelById(result.modelId)?.label ?? result.modelId,
      trace: result.trace,
      note: result.switches.length
        ? result.switches
            .map(
              (s) =>
                `Handed off ${modelById(s.from)?.label ?? s.from} → ${modelById(s.to)?.label ?? s.to} — ${s.reason.slice(0, 200)}`
            )
            .join('; ')
        : undefined
    })
    if (result.modelId !== session.modelId) {
      fresh.modelId = result.modelId
      saveSession(fresh)
    }
    broadcast({ type: 'run-end', sessionId, node })
  } catch (e) {
    broadcast({ type: 'run-error', sessionId, error: (e as Error).message })
  } finally {
    activeRuns.delete(sessionId)
  }
}
