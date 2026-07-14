import type { ModelConfig } from '../../shared/types'
import type { Provider } from './types'
import { anthropicProvider } from './anthropic'
import { openaiCompatProvider } from './openaiCompat'
import { getKey, hasKey } from '../vault'
import { getSettings } from '../settings'

export * from './types'

export function providerFor(cfg: ModelConfig): Provider {
  const key = getKey(cfg.providerKey)
  if (!key) throw new Error(`No API key configured for provider "${cfg.providerKey}"`)
  return cfg.kind === 'anthropic' ? anthropicProvider(cfg, key) : openaiCompatProvider(cfg, key)
}

export function modelIsUsable(cfg: ModelConfig): boolean {
  return hasKey(cfg.providerKey)
}

/** Fire a minimal real request at a provider so the user can verify their key works. */
export async function testProviderKey(
  providerKey: string
): Promise<{ ok: boolean; error?: string; model?: string }> {
  const cfg = getSettings().models.find((m) => m.providerKey === providerKey)
  if (!cfg) return { ok: false, error: 'No model configured for this provider' }
  if (!hasKey(providerKey)) return { ok: false, error: 'No API key saved for this provider' }
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 20_000)
  try {
    const provider = providerFor(cfg)
    await provider.chat(
      'You are a connection test.',
      [{ role: 'user', text: 'Reply with the single word OK.' }],
      [],
      () => {},
      ctrl.signal
    )
    return { ok: true, model: cfg.label }
  } catch (e) {
    const msg = ctrl.signal.aborted ? 'Timed out after 20s' : ((e as Error).message ?? String(e))
    return { ok: false, error: msg.slice(0, 400), model: cfg.label }
  } finally {
    clearTimeout(timer)
  }
}
