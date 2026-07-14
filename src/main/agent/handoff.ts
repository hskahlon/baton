import { app } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import { getSession, pathToNode, activeHead } from '../sessions/store'
import { listTasks } from '../tasks/store'
import { buildChain, sessionTurns } from './chat'
import { providerFor } from '../providers'

/**
 * A handoff brief is a portable markdown file capturing the state of a
 * session — what was being worked on, what's done, and the next steps — so
 * any other model (or another tool entirely) can pick the work up.
 */
export async function generateHandoff(sessionId: string): Promise<{ path: string; content: string }> {
  const session = getSession(sessionId)
  if (!session) throw new Error('Session not found')
  const nodes = pathToNode(session, activeHead(session).nodeId)

  let nextSteps = ''
  try {
    const chain = buildChain(session.modelId)
    const provider = providerFor(chain[0])
    const turns = sessionTurns(sessionId)
    turns.push({
      role: 'user',
      text:
        'Produce a handoff brief for another AI model to continue this work. ' +
        'Sections: "State of the work" (what was asked, what is done, key decisions), ' +
        '"Files touched" (if any), and "Next steps" (a concrete numbered list). ' +
        'Be specific; no preamble.'
    })
    const res = await provider.chat('You write crisp engineering handoff briefs.', turns, [], () => {})
    nextSteps = res.text
  } catch (e) {
    // Model unavailable (that may be exactly why we're handing off) — build a mechanical brief.
    const recent = nodes.slice(-10)
    nextSteps =
      '### Recent conversation (auto-extract — model unavailable: ' + (e as Error).message + ')\n\n' +
      recent.map((n) => `**${n.role}:** ${n.text.slice(0, 600)}`).join('\n\n')
  }

  const tasks = listTasks().filter((t) => t.status === 'queued' || t.status === 'running')
  const content = [
    `# Baton handoff brief — ${session.title}`,
    `- Generated: ${new Date().toISOString()}`,
    `- Session model: ${session.modelId}`,
    session.workspace ? `- Workspace: ${session.workspace}` : '- Workspace: (none)',
    tasks.length ? `\n## Open tasks\n${tasks.map((t) => `- [ ] ${t.title}`).join('\n')}` : '',
    '\n' + nextSteps
  ].join('\n')

  const baseDir = session.workspace
    ? path.join(session.workspace, '.baton')
    : path.join(app.getPath('userData'), 'handoffs')
  fs.mkdirSync(baseDir, { recursive: true })
  const outPath = path.join(baseDir, `handoff-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.md`)
  fs.writeFileSync(outPath, content)
  return { path: outPath, content }
}
