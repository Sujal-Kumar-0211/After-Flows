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

export function getOpenAIKey(): string {
  const providerConn = useProviderStore.getState().connections.openai
  if (providerConn?.apiKey?.trim()) return providerConn.apiKey.trim()
  const { customApi } = useSettingsStore.getState()
  if (customApi.provider !== 'openai') return ''
  return customApi.apiKey.trim()
}

export function hasOpenAI(): boolean {
  return Boolean(getOpenAIKey())
}

async function openaiRequest(
  path: string,
  init: RequestInit = {},
  timeout = 120000,
): Promise<Response> {
  const key = getOpenAIKey()
  if (!key) throw new ProviderError('Add an OpenAI API key in Settings first.', 401)

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)
  try {
    const response = await fetch(`https://api.openai.com${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${key}`,
        ...(init.headers ?? {}),
      },
    })
    if (!response.ok) {
      const text = await response.text().catch(() => '')
      let detail = text
      try {
        const parsed = JSON.parse(text)
        detail = parsed?.error?.message || text
      } catch {
        /* keep raw text */
      }
      throw new ProviderError(
        `OpenAI ${response.status}: ${String(detail).slice(0, 240)}`,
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
        ? `Could not reach OpenAI: ${error.message}`
        : 'Could not reach OpenAI.',
    )
  } finally {
    clearTimeout(timer)
  }
}

export async function openaiTts(
  text: string,
  voiceId = 'alloy',
  options: {
    model?: string
    speed?: number
    responseFormat?: string
    instructions?: string
  } = {},
): Promise<Blob> {
  const model = options.model || 'gpt-4o-mini-tts'
  const payload: Record<string, unknown> = {
    model,
    input: text,
    voice: voiceId,
    speed: options.speed ?? 1,
    response_format: options.responseFormat || 'mp3',
  }
  if (options.instructions?.trim() && model === 'gpt-4o-mini-tts') {
    payload.instructions = options.instructions.trim()
  }
  const response = await openaiRequest('/v1/audio/speech', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  recordProviderUsage('openai', {
    requests: 1,
    inputTokens: text.length,
    estimatedCost: (text.length / 1000) * 0.015,
  })
  return response.blob()
}

export type OpenAIVoice =
  | 'alloy'
  | 'ash'
  | 'ballad'
  | 'coral'
  | 'echo'
  | 'fable'
  | 'onyx'
  | 'nova'
  | 'sage'
  | 'shimmer'
  | 'verse'

export async function openaiTranscribe(
  audio: Blob,
  options: {
    model?: string
    language?: string
    prompt?: string
    responseFormat?: string
    temperature?: number
  } = {},
): Promise<string> {
  const form = new FormData()
  const extension = audio.type.includes('wav')
    ? 'wav'
    : audio.type.includes('mp4')
      ? 'm4a'
      : 'webm'
  form.append('file', audio, `audio.${extension}`)
  form.append('model', options.model || 'whisper-1')
  if (options.language) form.append('language', options.language)
  if (options.prompt) form.append('prompt', options.prompt)
  form.append('response_format', options.responseFormat || 'text')
  if (options.temperature !== undefined)
    form.append('temperature', String(options.temperature))

  const response = await openaiRequest('/v1/audio/transcriptions', {
    method: 'POST',
    body: form,
  })
  return response.text()
}

export async function openaiTranslate(
  audio: Blob,
  options: { model?: string; prompt?: string; responseFormat?: string } = {},
): Promise<string> {
  const form = new FormData()
  const extension = audio.type.includes('wav')
    ? 'wav'
    : audio.type.includes('mp4')
      ? 'm4a'
      : 'webm'
  form.append('file', audio, `audio.${extension}`)
  form.append('model', options.model || 'whisper-1')
  if (options.prompt) form.append('prompt', options.prompt)
  form.append('response_format', options.responseFormat || 'text')

  const response = await openaiRequest('/v1/audio/translations', {
    method: 'POST',
    body: form,
  })
  return response.text()
}

export async function openaiGenerateSfx(
  text: string,
  options: { model?: string } = {},
): Promise<Blob> {
  const response = await openaiRequest('/v1/audio/speech', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: options.model || 'tts-1',
      input: text,
      voice: 'alloy',
      speed: 1,
      response_format: 'mp3',
    }),
  })
  return response.blob()
}