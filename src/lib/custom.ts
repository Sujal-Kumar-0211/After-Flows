import { useSettingsStore } from '@/stores/settings'
import { recordProviderUsage, useProviderStore } from '@/lib/provider-manager'

export class ProviderError extends Error {
  status: number
  constructor(message: string, status = 0) {
    super(message)
    this.name = 'ProviderError'
    this.status = status
  }
}

export function getCustomConfig(): { apiKey: string; baseUrl: string; providerId: string } | null {
  const { connections } = useProviderStore.getState()
  for (const pid of ['custom', 'local']) {
    const conn = connections[pid]
    if (conn?.isConnected && conn.baseUrl?.trim()) {
      return {
        apiKey: conn.apiKey?.trim() || '',
        baseUrl: conn.baseUrl.trim(),
        providerId: pid,
      }
    }
  }
  const { customApi } = useSettingsStore.getState()
  if (customApi.provider !== 'custom') return null
  const apiKey = customApi.apiKey.trim()
  const baseUrl = customApi.baseUrl?.trim() ?? ''
  if (!baseUrl) return null
  return { apiKey, baseUrl, providerId: 'custom' }
}

export function hasCustom(): boolean {
  return Boolean(getCustomConfig())
}

async function customRequest(
  url: string,
  init: RequestInit = {},
  timeout = 120000,
): Promise<Response> {
  const config = getCustomConfig()
  if (!config) throw new ProviderError('Configure a Custom endpoint in Settings first.', 401)

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)
  try {
    const response = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}),
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
    })
    if (!response.ok) {
      const text = await response.text().catch(() => '')
      throw new ProviderError(
        `Custom API ${response.status}: ${String(text).slice(0, 240)}`,
        response.status,
      )
    }
    return response
  } catch (error) {
    if (error instanceof ProviderError) throw error
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ProviderError('The provider timed out.')
    }
    throw new ProviderError(
      error instanceof Error
        ? `Could not reach custom endpoint: ${error.message}`
        : 'Could not reach custom endpoint.',
    )
  } finally {
    clearTimeout(timer)
  }
}

export async function customTts(
  text: string,
  options: {
    voice?: string
    model?: string
    speed?: number
    pitch?: number
    emotion?: string
  } = {},
): Promise<Blob> {
  const config = getCustomConfig()
  if (!config) throw new ProviderError('Configure a Custom endpoint in Settings first.', 401)

  const response = await customRequest(config.baseUrl, {
    method: 'POST',
    body: JSON.stringify({
      text,
      input: text,
      voice: options.voice || 'default',
      model: options.model,
      speed: options.speed ?? 1,
      pitch: options.pitch ?? 0,
      ...(options.emotion && options.emotion !== 'neutral' ? { emotion: options.emotion } : {}),
    }),
  })
  recordProviderUsage(config.providerId, {
    requests: 1,
    inputTokens: text.length,
  })
  return response.blob()
}

export async function customCloneVoice(
  name: string,
  description: string,
  samples: Blob[],
  labels: Record<string, string> = {},
): Promise<string> {
  const config = getCustomConfig()
  if (!config) throw new ProviderError('Configure a Custom endpoint in Settings first.', 401)
  if (samples.length === 0) throw new ProviderError('Add at least one audio sample first.')

  const cloneUrl = config.baseUrl
    .replace(/\/v1\/audio\/speech\/?$/i, '/v1/voices/add')
    .replace(/\/audio\/speech\/?$/i, '/voices/add')
    .replace(/\/tts\/?$/i, '/voices/add')
  const targetUrl = cloneUrl === config.baseUrl ? `${config.baseUrl.replace(/\/$/, '')}/voices/add` : cloneUrl

  const form = new FormData()
  form.append('name', name)
  if (description) form.append('description', description)
  form.append('labels', JSON.stringify(labels))
  samples.forEach((sample, index) => {
    const ext = sample.type.includes('wav')
      ? 'wav'
      : sample.type.includes('mp4')
        ? 'm4a'
        : sample.type.includes('mpeg') || sample.type.includes('mp3')
          ? 'mp3'
          : 'webm'
    form.append('files', sample, `sample-${index + 1}.${ext}`)
  })

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 120000)
  try {
    const response = await fetch(targetUrl, {
      method: 'POST',
      signal: controller.signal,
      headers: config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {},
      body: form,
    })
    if (!response.ok) {
      const errText = await response.text().catch(() => '')
      throw new ProviderError(`Custom Cloning ${response.status}: ${errText.slice(0, 240)}`, response.status)
    }
    const data = (await response.json()) as { voice_id?: string; id?: string }
    const voiceId = data.voice_id || data.id
    if (!voiceId) {
      throw new ProviderError('Custom cloning endpoint did not return a voice_id.')
    }
    recordProviderUsage(config.providerId, { requests: 1 })
    return voiceId
  } catch (error) {
    if (error instanceof ProviderError) throw error
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ProviderError('Voice cloning request timed out.')
    }
    throw new ProviderError(
      error instanceof Error ? `Custom voice cloning failed: ${error.message}` : 'Custom voice cloning failed.',
    )
  } finally {
    clearTimeout(timer)
  }
}

export async function customTranscribe(
  audio: Blob,
  options: { model?: string; language?: string } = {},
): Promise<string> {
  const config = getCustomConfig()
  if (!config) throw new ProviderError('Configure a Custom endpoint in Settings first.', 401)

  const form = new FormData()
  const extension = audio.type.includes('wav')
    ? 'wav'
    : audio.type.includes('mp4')
      ? 'm4a'
      : 'webm'
  form.append('file', audio, `audio.${extension}`)
  form.append('model', options.model || 'whisper-1')
  if (options.language) form.append('language', options.language)

  const response = await customRequest(config.baseUrl.replace('/audio/speech', '/audio/transcriptions'), {
    method: 'POST',
    body: form,
  })
  return response.text()
}