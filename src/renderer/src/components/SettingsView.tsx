import { useState } from 'react'
import { useStore } from '../store'

const PROVIDER_LABELS: Record<string, string> = {
  anthropic: 'Anthropic (Claude)',
  openai: 'OpenAI (GPT)',
  google: 'Google (Gemini)',
  openrouter: 'OpenRouter',
  ollama: 'Ollama (local — no key needed)'
}

export default function SettingsView(): React.JSX.Element {
  const { settings, configuredProviders, saveKey, saveSettings, showToast } = useStore()
  const [keys, setKeys] = useState<Record<string, string>>({})
  const [webhook, setWebhook] = useState(settings?.slackWebhookUrl ?? '')

  if (!settings) return <div className="empty-state">Loading…</div>

  const providerKeys = [...new Set(settings.models.map((m) => m.providerKey))]

  return (
    <div className="settings">
      <h2>Settings</h2>

      <section>
        <h3>API keys</h3>
        <p className="panel-hint">
          Keys are encrypted with your Mac's keychain and never leave this app. Add as many providers as you like —
          Baton hands work between them.
        </p>
        {providerKeys
          .filter((p) => p !== 'ollama')
          .map((p) => (
            <div key={p} className="key-row">
              <label>{PROVIDER_LABELS[p] ?? p}</label>
              <input
                type="password"
                placeholder={configuredProviders.includes(p) ? '••••••••  (saved)' : 'Paste API key'}
                value={keys[p] ?? ''}
                onChange={(e) => setKeys({ ...keys, [p]: e.target.value })}
              />
              <button
                className="btn"
                disabled={!keys[p]?.trim()}
                onClick={() => {
                  void saveKey(p, keys[p])
                  setKeys({ ...keys, [p]: '' })
                }}
              >
                Save
              </button>
              <button
                className="btn"
                disabled={!configuredProviders.includes(p)}
                title="Send a tiny test request to verify this key works"
                onClick={async () => {
                  showToast(`Testing ${PROVIDER_LABELS[p] ?? p}…`)
                  const res = await window.baton.vault.testProvider(p)
                  showToast(
                    res.ok
                      ? `✓ ${res.model} responded — this key works`
                      : `✗ ${res.model ?? p} failed: ${res.error}`
                  )
                }}
              >
                Test
              </button>
            </div>
          ))}
      </section>

      <section>
        <h3>Models &amp; fallback</h3>
        <div className="key-row">
          <label>Default model</label>
          <select
            value={settings.defaultModelId}
            onChange={(e) => void saveSettings({ defaultModelId: e.target.value })}
          >
            {settings.models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
        <div className="key-row">
          <label>Reviewer model (auto-review)</label>
          <select
            value={settings.reviewerModelId}
            onChange={(e) => void saveSettings({ reviewerModelId: e.target.value })}
          >
            {settings.models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
        <p className="panel-hint">
          Fallback order when a key runs out: {settings.fallbackChain.join(' → ')}. When the active model's credits
          are exhausted mid-conversation, Baton hands the baton to the next configured model with a continuation
          brief — the work keeps moving.
        </p>
      </section>

      <section>
        <h3>Slack</h3>
        <p className="panel-hint">
          Paste an incoming webhook URL (Slack → Apps → Incoming Webhooks). Baton pings you when tasks finish, PRs
          open, approvals are needed, or a model hands off.
        </p>
        <div className="key-row">
          <label>Webhook URL</label>
          <input
            type="password"
            placeholder="https://hooks.slack.com/services/…"
            value={webhook}
            onChange={(e) => setWebhook(e.target.value)}
          />
          <button
            className="btn"
            onClick={async () => {
              await saveSettings({ slackWebhookUrl: webhook.trim() })
              const res = await window.baton.slack.test()
              showToast(res.ok ? 'Slack connected — check your channel!' : `Slack test failed: ${res.error}`)
            }}
          >
            Save &amp; test
          </button>
        </div>
      </section>

      <section>
        <h3>Safety</h3>
        <label className="skill-item">
          <div className="skill-text">
            <div className="skill-name">Ask before running shell commands</div>
            <div className="skill-desc">
              File tools are always sandboxed to the chat's folder. On macOS, shell commands are additionally
              write-guarded to the workspace.
            </div>
          </div>
          <span className={`switch ${settings.approveShell ? 'on' : ''}`}>
            <input
              type="checkbox"
              checked={settings.approveShell}
              onChange={(e) => void saveSettings({ approveShell: e.target.checked })}
            />
            <span className="knob" />
          </span>
        </label>
      </section>
    </div>
  )
}
