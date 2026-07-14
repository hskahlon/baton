import { contextBridge, ipcRenderer } from 'electron'
import type { BatonApi, BatonEvent, Settings } from '../shared/types'

const api: BatonApi = {
  settings: {
    get: () => ipcRenderer.invoke('settings:get'),
    set: (patch: Partial<Settings>) => ipcRenderer.invoke('settings:set', patch)
  },
  vault: {
    setKey: (providerKey, key) => ipcRenderer.invoke('vault:setKey', providerKey, key),
    listConfigured: () => ipcRenderer.invoke('vault:list'),
    testProvider: (providerKey) => ipcRenderer.invoke('vault:test', providerKey)
  },
  sessions: {
    list: () => ipcRenderer.invoke('sessions:list'),
    create: () => ipcRenderer.invoke('sessions:create'),
    get: (id) => ipcRenderer.invoke('sessions:get', id),
    delete: (id) => ipcRenderer.invoke('sessions:delete', id),
    setModel: (id, modelId) => ipcRenderer.invoke('sessions:setModel', id, modelId),
    setWorkspace: (id, workspace) => ipcRenderer.invoke('sessions:setWorkspace', id, workspace),
    branch: (id, nodeId, name) => ipcRenderer.invoke('sessions:branch', id, nodeId, name),
    setHead: (id, headId) => ipcRenderer.invoke('sessions:setHead', id, headId),
    undo: (id) => ipcRenderer.invoke('sessions:undo', id)
  },
  chat: {
    send: (sessionId, text, attachments) => ipcRenderer.invoke('chat:send', sessionId, text, attachments),
    stop: (sessionId) => ipcRenderer.invoke('chat:stop', sessionId),
    respondApproval: (requestId, approved) => ipcRenderer.invoke('chat:respondApproval', requestId, approved)
  },
  workspace: {
    choose: () => ipcRenderer.invoke('workspace:choose'),
    chooseFile: () => ipcRenderer.invoke('workspace:chooseFile')
  },
  skills: {
    list: () => ipcRenderer.invoke('skills:list'),
    toggle: (name, enabled) => ipcRenderer.invoke('skills:toggle', name, enabled),
    openFolder: () => ipcRenderer.invoke('skills:openFolder')
  },
  tasks: {
    list: () => ipcRenderer.invoke('tasks:list'),
    add: (title, description, workspace, modelId) =>
      ipcRenderer.invoke('tasks:add', title, description, workspace, modelId),
    delete: (id) => ipcRenderer.invoke('tasks:delete', id),
    start: () => ipcRenderer.invoke('tasks:start'),
    stop: () => ipcRenderer.invoke('tasks:stop'),
    runnerRunning: () => ipcRenderer.invoke('tasks:runnerRunning')
  },
  slack: {
    test: () => ipcRenderer.invoke('slack:test')
  },
  handoff: {
    generate: (sessionId) => ipcRenderer.invoke('handoff:generate', sessionId)
  },
  app: {
    openPath: (p) => ipcRenderer.invoke('app:openPath', p)
  },
  onEvent: (cb: (e: BatonEvent) => void) => {
    const listener = (_e: unknown, event: BatonEvent): void => cb(event)
    ipcRenderer.on('baton:event', listener)
    return () => ipcRenderer.removeListener('baton:event', listener)
  }
}

contextBridge.exposeInMainWorld('baton', api)
