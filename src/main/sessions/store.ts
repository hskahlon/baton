import { app } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import type { Session, SessionSummary, ChatNode, Head } from '../../shared/types'
import { getSettings } from '../settings'

// Sessions are trees, not lists. Each message node points at its parent;
// a "head" is a named pointer to a leaf. Branching = new head at any node.
// Undo = move the head above the last user message. Nothing is ever deleted.

function dir(): string {
  const d = path.join(app.getPath('userData'), 'sessions')
  fs.mkdirSync(d, { recursive: true })
  return d
}

const file = (id: string): string => path.join(dir(), `${id}.json`)
export const newId = (): string => crypto.randomBytes(6).toString('hex')

export function listSessions(): SessionSummary[] {
  return fs
    .readdirSync(dir())
    .filter((f) => f.endsWith('.json'))
    .map((f): SessionSummary | null => {
      try {
        const s = JSON.parse(fs.readFileSync(path.join(dir(), f), 'utf8')) as Session
        return {
          id: s.id,
          title: s.title,
          updatedAt: s.updatedAt,
          workspace: s.workspace,
          modelId: s.modelId,
          headCount: s.heads.length
        }
      } catch {
        return null
      }
    })
    .filter((s): s is SessionSummary => !!s)
    .sort((a, b) => b.updatedAt - a.updatedAt)
}

export function createSession(): Session {
  const settings = getSettings()
  const headId = newId()
  const session: Session = {
    id: newId(),
    title: 'New chat',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    workspace: settings.lastWorkspace,
    modelId: settings.defaultModelId,
    nodes: {},
    heads: [{ id: headId, name: 'main', nodeId: null }],
    activeHeadId: headId
  }
  saveSession(session)
  return session
}

export function getSession(id: string): Session | null {
  try {
    return JSON.parse(fs.readFileSync(file(id), 'utf8')) as Session
  } catch {
    return null
  }
}

export function saveSession(s: Session): void {
  s.updatedAt = Date.now()
  fs.writeFileSync(file(s.id), JSON.stringify(s, null, 2))
}

export function deleteSession(id: string): void {
  try {
    fs.unlinkSync(file(id))
  } catch {
    /* already gone */
  }
}

export function activeHead(s: Session): Head {
  return s.heads.find((h) => h.id === s.activeHeadId) ?? s.heads[0]
}

/** Nodes from root to the given node (inclusive), in order. */
export function pathToNode(s: Session, nodeId: string | null): ChatNode[] {
  const out: ChatNode[] = []
  let cur = nodeId
  while (cur) {
    const node = s.nodes[cur]
    if (!node) break
    out.unshift(node)
    cur = node.parentId
  }
  return out
}

export function appendNode(s: Session, node: Omit<ChatNode, 'id' | 'parentId'>): ChatNode {
  const head = activeHead(s)
  const full: ChatNode = { ...node, id: newId(), parentId: head.nodeId }
  s.nodes[full.id] = full
  head.nodeId = full.id
  if (s.title === 'New chat' && node.role === 'user') {
    s.title = node.text.replace(/\s+/g, ' ').slice(0, 48) || 'New chat'
  }
  saveSession(s)
  return full
}

export function branchFrom(s: Session, nodeId: string, name?: string): Head {
  const head: Head = {
    id: newId(),
    name: name || `branch ${s.heads.length}`,
    nodeId
  }
  s.heads.push(head)
  s.activeHeadId = head.id
  saveSession(s)
  return head
}

/** Undo the last exchange: move the head above the most recent user node. */
export function undo(s: Session): void {
  const head = activeHead(s)
  const nodePath = pathToNode(s, head.nodeId)
  for (let i = nodePath.length - 1; i >= 0; i--) {
    if (nodePath[i].role === 'user') {
      head.nodeId = nodePath[i].parentId
      saveSession(s)
      return
    }
  }
}
