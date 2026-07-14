import { app } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import type { Task } from '../../shared/types'
import { getSettings, modelById } from '../settings'
import { listTasks, updateTask, appendTaskLog } from './store'
import { Sandbox } from '../sandbox'
import { toolSpecs, type ToolContext } from '../agent/tools'
import { runAgent } from '../agent/loop'
import { buildSystemPrompt } from '../agent/systemPrompt'
import { buildChain } from '../agent/chat'
import { providerFor } from '../providers'
import { slackNotify } from '../slack'
import { broadcast } from '../events'

const exec = promisify(execFile)

let running = false
let currentAbort: AbortController | null = null

export function runnerRunning(): boolean {
  return running
}

export function stopRunner(): void {
  running = false
  currentAbort?.abort()
  broadcast({ type: 'runner-state', running: false })
}

/**
 * The autonomous loop: pick up queued tasks one at a time, work each in an
 * isolated git worktree (when the workspace is a repo), commit, try to open
 * a PR, optionally have a second model review the diff, and ping Slack.
 */
export async function startRunner(): Promise<void> {
  if (running) return
  running = true
  broadcast({ type: 'runner-state', running: true })
  try {
    while (running) {
      const next = listTasks().find((t) => t.status === 'queued')
      if (!next) break
      await runTask(next)
    }
  } finally {
    running = false
    broadcast({ type: 'runner-state', running: false })
  }
}

async function git(cwd: string, ...args: string[]): Promise<string> {
  const { stdout } = await exec('git', args, { cwd, maxBuffer: 10_000_000 })
  return stdout.trim()
}

async function isGitRepo(dir: string): Promise<boolean> {
  try {
    return (await git(dir, 'rev-parse', '--is-inside-work-tree')) === 'true'
  } catch {
    return false
  }
}

const slug = (s: string): string =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'task'

async function runTask(task: Task): Promise<void> {
  const log = (line: string): void => appendTaskLog(task.id, line)
  updateTask(task.id, { status: 'running', error: undefined })
  log(`Starting task: ${task.title}`)

  try {
    if (!task.workspace || !fs.existsSync(task.workspace)) {
      throw new Error('Task has no valid workspace folder')
    }

    // Work in an isolated git worktree so the user's checkout is untouched.
    let workDir = task.workspace
    let branch: string | undefined
    const repo = await isGitRepo(task.workspace)
    if (repo) {
      branch = `baton/${slug(task.title)}-${task.id}`
      const worktreeDir = path.join(app.getPath('userData'), 'worktrees', task.id)
      fs.mkdirSync(path.dirname(worktreeDir), { recursive: true })
      await git(task.workspace, 'worktree', 'add', '-b', branch, worktreeDir)
      workDir = worktreeDir
      updateTask(task.id, { branch, worktree: worktreeDir })
      log(`Created branch ${branch} in an isolated worktree`)
    }

    const settings = getSettings()
    const chain = buildChain(task.modelId ?? settings.defaultModelId)
    const abort = new AbortController()
    currentAbort = abort
    const sandbox = new Sandbox(workDir)
    const toolCtx: ToolContext = {
      sandbox,
      approveShell: false, // autonomous mode — the macOS write-guard still applies
      signal: abort.signal,
      requestApproval: async () => true
    }

    log(`Running with ${chain[0].label}…`)
    const result = await runAgent({
      chain,
      system: buildSystemPrompt({ workspace: workDir, taskMode: true }),
      turns: [
        {
          role: 'user',
          text: `Task: ${task.title}\n\n${task.description}\n\nComplete this task now.`
        }
      ],
      tools: toolSpecs(toolCtx),
      toolCtx,
      signal: abort.signal,
      maxIterations: 60,
      onText: () => {},
      onToolStart: (call) => log(`→ ${call.name} ${JSON.stringify(call.input).slice(0, 120)}`),
      onToolEnd: (_id, _out, isError) => {
        if (isError) log('  ⚠️ tool reported an error')
      },
      onModelSwitch: (from, to) => log(`Handed off ${from} → ${to}`)
    })
    updateTask(task.id, { summary: result.text.slice(0, 4000) })
    log('Agent finished; summarized results.')

    let diff = ''
    if (repo && branch) {
      const status = await git(workDir, 'status', '--porcelain')
      if (status) {
        await git(workDir, 'add', '-A')
        await git(workDir, 'commit', '-m', `${task.title}\n\n${task.description.slice(0, 400)}\n\nAutonomous change by Baton.`)
        log('Committed changes.')
      }
      try {
        diff = await git(workDir, 'diff', 'HEAD~1..HEAD')
      } catch {
        diff = ''
      }

      // Try to publish a PR — needs a remote and the gh CLI; fail soft otherwise.
      if (diff) {
        try {
          await git(workDir, 'push', '-u', 'origin', branch)
          const { stdout } = await exec(
            'gh',
            ['pr', 'create', '--title', task.title, '--body', `${task.description}\n\n🤖 Autonomous change by Baton.`, '--head', branch],
            { cwd: workDir }
          )
          const prUrl = stdout.trim().split('\n').pop() ?? ''
          updateTask(task.id, { prUrl })
          log(`Opened PR: ${prUrl}`)
        } catch (e) {
          log(`Could not open a PR (no remote or gh CLI?): ${(e as Error).message.split('\n')[0]}`)
        }
      } else {
        log('No file changes were made.')
      }
    }

    // Auto-review: a second model reads the diff and issues a verdict.
    let verdict = 'done'
    if (diff && settings.reviewerModelId) {
      const reviewerCfg = modelById(settings.reviewerModelId)
      if (reviewerCfg) {
        try {
          log(`Auto-review with ${reviewerCfg.label}…`)
          const reviewer = providerFor(reviewerCfg)
          const res = await reviewer.chat(
            'You are a rigorous but fair code reviewer. Review the diff for bugs, security issues and sloppiness. ' +
              'End your review with exactly one line: VERDICT: APPROVE or VERDICT: REQUEST_CHANGES.',
            [{ role: 'user', text: `Task: ${task.title}\n\nDiff:\n\`\`\`diff\n${diff.slice(0, 60_000)}\n\`\`\`` }],
            [],
            () => {}
          )
          updateTask(task.id, { review: res.text })
          if (/VERDICT:\s*REQUEST_CHANGES/i.test(res.text)) verdict = 'changes-requested'
          log(`Review verdict: ${verdict === 'done' ? 'approved' : 'changes requested'}`)
        } catch (e) {
          log(`Auto-review failed: ${(e as Error).message}`)
        }
      }
    }

    updateTask(task.id, { status: verdict as Task['status'] })
    const t = listTasks().find((x) => x.id === task.id)
    slackNotify(
      `✅ Baton finished task "${task.title}" (${verdict === 'done' ? 'approved' : 'review requested changes'})` +
        (t?.prUrl ? `\nPR: ${t.prUrl}` : '')
    )
  } catch (e) {
    const msg = (e as Error).message
    updateTask(task.id, { status: 'failed', error: msg })
    log(`Failed: ${msg}`)
    slackNotify(`❌ Baton task "${task.title}" failed: ${msg.slice(0, 300)}`)
  } finally {
    currentAbort = null
  }
}
