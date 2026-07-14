import { getSettings } from './settings'

/**
 * Slack notifications via an incoming webhook (2-minute setup, no OAuth app
 * needed). Baton pings you when a task finishes, a PR opens, a model hands
 * off, or an approval is waiting — so you can step away from the desk.
 */
export async function slackNotify(text: string): Promise<{ ok: boolean; error?: string }> {
  const url = getSettings().slackWebhookUrl
  if (!url) return { ok: false, error: 'No Slack webhook configured' }
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text })
    })
    if (!res.ok) return { ok: false, error: `Slack responded ${res.status}` }
    return { ok: true }
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  }
}

export async function slackTest(): Promise<{ ok: boolean; error?: string }> {
  return slackNotify('👋 Baton is connected to this channel. You will get updates on tasks, PRs and handoffs here.')
}
