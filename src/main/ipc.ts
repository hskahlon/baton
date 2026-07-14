import { app, ipcMain, dialog, shell } from 'electron'
import path from 'node:path'
import type { Settings } from '../shared/types'
import { getSettings, updateSettings } from './settings'
import * as vault from './vault'
import * as sessions from './sessions/store'
import * as skills from './skills/store'
import * as taskStore from './tasks/store'
import { startRunner, stopRunner, runnerRunning } from './tasks/runner'
import { sendChat, stopRun, respondApproval } from './agent/chat'
import { testProviderKey } from './providers'
import { generateHandoff } from './agent/handoff'
import { slackTest } from './slack'

export function registerIpc(): void {
  ipcMain.handle('settings:get', () => getSettings())
  ipcMain.handle('settings:set', (_e, patch: Partial<Settings>) => updateSettings(patch))

  ipcMain.handle('vault:setKey', (_e, providerKey: string, key: string) => vault.setKey(providerKey, key))
  ipcMain.handle('vault:list', () => vault.listConfigured())
  ipcMain.handle('vault:test', (_e, providerKey: string) => testProviderKey(providerKey))

  ipcMain.handle('sessions:list', () => sessions.listSessions())
  ipcMain.handle('sessions:create', () => sessions.createSession())
  ipcMain.handle('sessions:get', (_e, id: string) => sessions.getSession(id))
  ipcMain.handle('sessions:delete', (_e, id: string) => sessions.deleteSession(id))
  ipcMain.handle('sessions:setModel', (_e, id: string, modelId: string) => {
    const s = sessions.getSession(id)
    if (s) {
      s.modelId = modelId
      sessions.saveSession(s)
    }
  })
  ipcMain.handle('sessions:setWorkspace', (_e, id: string, workspace: string | null) => {
    const s = sessions.getSession(id)
    if (s) {
      s.workspace = workspace ?? undefined
      sessions.saveSession(s)
      if (workspace) updateSettings({ lastWorkspace: workspace })
    }
    return s
  })
  ipcMain.handle('sessions:branch', (_e, id: string, nodeId: string, name?: string) => {
    const s = sessions.getSession(id)
    if (s) sessions.branchFrom(s, nodeId, name)
    return sessions.getSession(id)
  })
  ipcMain.handle('sessions:setHead', (_e, id: string, headId: string) => {
    const s = sessions.getSession(id)
    if (s && s.heads.some((h) => h.id === headId)) {
      s.activeHeadId = headId
      sessions.saveSession(s)
    }
    return sessions.getSession(id)
  })
  ipcMain.handle('sessions:undo', (_e, id: string) => {
    const s = sessions.getSession(id)
    if (s) sessions.undo(s)
    return sessions.getSession(id)
  })

  ipcMain.handle('chat:send', (_e, sessionId: string, text: string, attachments: string[]) =>
    sendChat(sessionId, text, attachments ?? [])
  )
  ipcMain.handle('chat:stop', (_e, sessionId: string) => stopRun(sessionId))
  ipcMain.handle('chat:respondApproval', (_e, requestId: string, approved: boolean) =>
    respondApproval(requestId, approved)
  )

  ipcMain.handle('workspace:choose', async () => {
    const res = await dialog.showOpenDialog({
      properties: ['openDirectory', 'createDirectory'],
      message: 'Choose a folder for Baton to work in. It cannot touch anything outside it.'
    })
    return res.canceled ? null : res.filePaths[0]
  })
  ipcMain.handle('workspace:chooseFile', async () => {
    const res = await dialog.showOpenDialog({ properties: ['openFile'] })
    return res.canceled ? null : res.filePaths[0]
  })

  ipcMain.handle('skills:list', () => skills.listSkills())
  ipcMain.handle('skills:toggle', (_e, name: string, enabled: boolean) => skills.toggleSkill(name, enabled))
  ipcMain.handle('skills:openFolder', () => shell.openPath(skills.skillsDir()))

  ipcMain.handle('tasks:list', () => taskStore.listTasks())
  ipcMain.handle('tasks:add', (_e, title: string, description: string, workspace: string, modelId?: string) =>
    taskStore.addTask(title, description, workspace, modelId)
  )
  ipcMain.handle('tasks:delete', (_e, id: string) => taskStore.deleteTask(id))
  ipcMain.handle('tasks:start', () => {
    void startRunner()
  })
  ipcMain.handle('tasks:stop', () => stopRunner())
  ipcMain.handle('tasks:runnerRunning', () => runnerRunning())

  ipcMain.handle('slack:test', () => slackTest())
  ipcMain.handle('handoff:generate', (_e, sessionId: string) => generateHandoff(sessionId))
  ipcMain.handle('app:openPath', (_e, p: string) => shell.openPath(p))

  // Seed starter skills on first launch (bundled with the app source).
  skills.seedSkills(path.join(app.getAppPath(), 'skills'))
}
