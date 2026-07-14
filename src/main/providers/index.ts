import type { ModelConfig } from '../../shared/types'
import type { Provider } from './types'
import { anthropicProvider } from './anthropic'
import { openaiCompatProvider } from './openaiCompat'
import { getKey, hasKey } from '../vault'

export * from './types'

export function providerFor(cfg: ModelConfig): Provider {
  const key = getKey(cfg.providerKey)
  if (!key) throw new Error(`No API key configured for provider "${cfg.providerKey}"`)
  return cfg.kind === 'anthropic' ? anthropicProvider(cfg, key) : openaiCompatProvider(cfg, key)
}

export function modelIsUsable(cfg: ModelConfig): boolean {
  return hasKey(cfg.providerKey)
}
