import { BrowserWindow } from 'electron'
import type { BatonEvent } from '../shared/types'

export function broadcast(event: BatonEvent): void {
  for (const win of BrowserWindow.getAllWindows()) {
    win.webContents.send('baton:event', event)
  }
}
