import { app, safeStorage } from 'electron'
import fs from 'node:fs'
import path from 'node:path'

// API keys are encrypted at rest with the OS keychain (Electron safeStorage).
// They never leave the main process; the renderer only sees which providers are configured.

function vaultPath(): string {
  return path.join(app.getPath('userData'), 'vault.bin')
}

function readAll(): Record<string, string> {
  try {
    const buf = fs.readFileSync(vaultPath())
    const json = safeStorage.isEncryptionAvailable()
      ? safeStorage.decryptString(buf)
      : buf.toString('utf8')
    return JSON.parse(json)
  } catch {
    return {}
  }
}

function writeAll(keys: Record<string, string>): void {
  const json = JSON.stringify(keys)
  const buf = safeStorage.isEncryptionAvailable()
    ? safeStorage.encryptString(json)
    : Buffer.from(json, 'utf8')
  fs.mkdirSync(path.dirname(vaultPath()), { recursive: true })
  fs.writeFileSync(vaultPath(), buf)
}

export function setKey(providerKey: string, key: string): string[] {
  const all = readAll()
  if (key.trim()) all[providerKey] = key.trim()
  else delete all[providerKey]
  writeAll(all)
  return listConfigured()
}

export function getKey(providerKey: string): string | undefined {
  if (providerKey === 'ollama') return 'ollama' // local, no key needed
  return readAll()[providerKey]
}

export function listConfigured(): string[] {
  return [...Object.keys(readAll()), 'ollama']
}

export function hasKey(providerKey: string): boolean {
  return providerKey === 'ollama' || !!readAll()[providerKey]
}
