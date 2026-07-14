import { useState } from 'react'
import { useStore } from '../store'

export default function Onboarding(): React.JSX.Element {
  const { saveKey, saveSettings, configuredProviders } = useStore()
  const [provider, setProvider] = useState('anthropic')
  const [key, setKey] = useState('')

  const hasAnyKey = configuredProviders.some((p) => p !== 'ollama')

  return (
    <div className="onboarding">
      <div className="onboarding-card">
        <div className="onboarding-logo">⌘</div>
        <h1>Welcome to Baton</h1>
        <p className="tagline">
          One workbench, every AI model. Chat, work on documents, branch conversations, and queue autonomous tasks —
          all inside a folder you choose, and nowhere else.
        </p>

        <div className="onboarding-step">
          <h3>1 · Add an API key</h3>
          <p className="panel-hint">
            Baton talks directly to the model providers with your own key. Add more later in Settings — when one runs
            out, Baton passes the work to the next.
          </p>
          <div className="key-row">
            <select value={provider} onChange={(e) => setProvider(e.target.value)}>
              <option value="anthropic">Anthropic (Claude)</option>
              <option value="openai">OpenAI (GPT)</option>
              <option value="google">Google (Gemini)</option>
              <option value="openrouter">OpenRouter</option>
            </select>
            <input
              type="password"
              placeholder="Paste your API key"
              value={key}
              onChange={(e) => setKey(e.target.value)}
            />
            <button
              className="btn primary"
              disabled={!key.trim()}
              onClick={() => {
                void saveKey(provider, key)
                setKey('')
              }}
            >
              Save
            </button>
          </div>
          {hasAnyKey && <div className="ok-note">✓ Key saved — you're ready.</div>}
        </div>

        <button
          className="btn primary block big-btn"
          disabled={!hasAnyKey}
          onClick={() => void saveSettings({ onboarded: true })}
        >
          Start using Baton →
        </button>
        <button className="btn block subtle" onClick={() => void saveSettings({ onboarded: true })}>
          Skip for now (Ollama / local models only)
        </button>
      </div>
    </div>
  )
}
