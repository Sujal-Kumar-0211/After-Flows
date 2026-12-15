import { pcm16ToWavBlob } from '@/lib/audio'
import { recordProviderUsage, useProviderStore } from '@/lib/provider-manager'
import { useSettingsStore } from '@/stores/settings'

const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta'

export class ProviderError extends Error {
  status: number
  constructor(message: string, status = 0) {
    super(message)
    this.name = 'ProviderError'
    this.status = status
  }
}

export function getGoogleKey(): string {
  const providerConn = useProviderStore.getState().connections.google
  if (providerConn?.apiKey?.trim()) return providerConn.apiKey.trim()
  const { customApi } = useSettingsStore.getState()
  if (customApi.provider === ('google' as string)) return customApi.apiKey.trim()
  return ''
}

export function hasGoogle(): boolean {
  return Boolean(getGoogleKey())
}

const GEMINI_FEMALE_VOICES = ['Kore', 'Aoede', 'Leda', 'Zephyr'] as const
const GEMINI_MALE_VOICES = ['Puck', 'Charon', 'Fenrir', 'Orus'] as const

function pickGeminiVoice(voiceId?: string, gender?: string): string {
  const all = [...GEMINI_FEMALE_VOICES, ...GEMINI_MALE_VOICES]
  if (voiceId && all.includes(voiceId as (typeof all)[number])) {
    return voiceId
  }
  if (gender === 'male') return 'Charon'
  if (gender === 'neutral') return 'Zephyr'
  return 'Kore'
}

function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const binary = atob(b64)
  const len = binary.length
  const bytes = new Uint8Array(len)
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes.buffer
}

export async function googleTts(
  text: string,
  options: {
    voice?: string
    gender?: string
    model?: string
    emotionPrompt?: string
  } = {},
): Promise<Blob> {
  const key = getGoogleKey()
  if (!key) throw new ProviderError('Add a Google Gemini API key in Settings first.', 401)

  const conn = useProviderStore.getState().connections.google
  const baseUrl = (conn?.baseUrl?.trim() || GEMINI_BASE).replace(/\/$/, '')
  const modelId = (options.model || conn?.selectedModels?.tts || 'gemini-2.5-flash-preview-tts').replace(/^models\//, '')
  const ttsModel = modelId.includes('tts') ? modelId : 'gemini-2.5-flash-preview-tts'
  const voiceName = pickGeminiVoice(options.voice, options.gender)
  const spokenText = options.emotionPrompt ? `${options.emotionPrompt}: ${text}` : text

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 120000)

  try {
    const response = await fetch(
      `${baseUrl}/models/${encodeURIComponent(ttsModel)}:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          ...(conn?.customHeaders || {}),
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: spokenText }],
            },
          ],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName,
                },
              },
            },
          },
        }),
      },
    )

    if (!response.ok) {
      const errText = await response.text().catch(() => '')
      let detail = errText
      try {
        const parsed = JSON.parse(errText)
        detail = parsed?.error?.message || errText
      } catch {
        // keep text
      }
      throw new ProviderError(`Google Gemini ${response.status}: ${String(detail).slice(0, 240)}`, response.status)
    }

    const data = (await response.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{
            inlineData?: { data?: string; mimeType?: string }
          }>
        }
      }>
    }

    const part = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)
    const b64 = part?.inlineData?.data
    const mime = (part?.inlineData?.mimeType || 'audio/L16;rate=24000').toLowerCase()

    if (!b64) {
      throw new ProviderError('Google Gemini returned no audio data. Check quota or use gemini-2.5-flash-preview-tts.', 502)
    }

    const buffer = base64ToArrayBuffer(b64)
    recordProviderUsage('google', { requests: 1, inputTokens: text.length })

    if (mime.includes('wav') || mime.includes('mpeg') || mime.includes('mp3') || mime.includes('ogg')) {
      return new Blob([buffer], { type: part?.inlineData?.mimeType || 'audio/wav' })
    }

    const rateMatch = mime.match(/rate=(\d+)/)
    const sampleRate = rateMatch ? Number(rateMatch[1]) || 24000 : 24000
    return pcm16ToWavBlob(buffer, sampleRate, 1)
  } catch (error) {
    if (error instanceof ProviderError) throw error
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ProviderError('Google Gemini TTS request timed out.')
    }
    throw new ProviderError(
      error instanceof Error ? `Google Gemini TTS failed: ${error.message}` : 'Google Gemini TTS failed.',
    )
  } finally {
    clearTimeout(timer)
  }
}
