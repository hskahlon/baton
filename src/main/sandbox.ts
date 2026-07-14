import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'

/**
 * Workspace sandbox. Every file tool call is resolved against the workspace
 * root; symlink escapes are defeated by realpath-ing the nearest existing
 * ancestor. Shell commands run with cwd locked to the workspace and, on
 * macOS, inside a sandbox-exec profile that denies writes outside it.
 */
export class Sandbox {
  readonly root: string

  constructor(root: string) {
    this.root = fs.realpathSync(root)
  }

  /** Resolve a path and throw if it escapes the workspace. */
  resolve(p: string): string {
    const abs = path.resolve(this.root, p)
    let probe = abs
    while (!fs.existsSync(probe)) {
      const parent = path.dirname(probe)
      if (parent === probe) break
      probe = parent
    }
    const realProbe = fs.realpathSync(probe)
    const real = path.join(realProbe, path.relative(probe, abs))
    const rel = path.relative(this.root, real)
    if (rel === '..' || rel.startsWith('..' + path.sep) || path.isAbsolute(rel)) {
      throw new Error(`Path escapes the workspace sandbox: ${p}`)
    }
    return abs
  }

  private sandboxProfile(): string {
    const esc = (s: string): string => s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
    return [
      '(version 1)',
      '(allow default)',
      '(deny file-write*)',
      `(allow file-write* (subpath "${esc(this.root)}") (subpath "/private/tmp") (subpath "/private/var/folders") (subpath "/dev") (literal "/dev/null"))`
    ].join('\n')
  }

  /** Run a shell command with cwd locked to the workspace (write-guarded on macOS). */
  runCommand(command: string, opts: { signal?: AbortSignal; timeoutMs?: number } = {}): Promise<{ output: string; code: number }> {
    const timeoutMs = opts.timeoutMs ?? 120_000
    const useGuard = process.platform === 'darwin'
    const bin = useGuard ? '/usr/bin/sandbox-exec' : '/bin/sh'
    const args = useGuard
      ? ['-p', this.sandboxProfile(), '/bin/zsh', '-lc', command]
      : ['-lc', command]

    return new Promise((resolvePromise) => {
      const child = spawn(bin, args, {
        cwd: this.root,
        signal: opts.signal,
        env: { ...process.env, BATON_WORKSPACE: this.root }
      })
      let out = ''
      const cap = (chunk: Buffer): void => {
        if (out.length < 200_000) out += chunk.toString('utf8')
      }
      child.stdout.on('data', cap)
      child.stderr.on('data', cap)
      const timer = setTimeout(() => child.kill('SIGKILL'), timeoutMs)
      child.on('error', (err) => {
        clearTimeout(timer)
        resolvePromise({ output: `Failed to run command: ${err.message}`, code: 1 })
      })
      child.on('close', (code) => {
        clearTimeout(timer)
        resolvePromise({ output: out || '(no output)', code: code ?? 1 })
      })
    })
  }
}
