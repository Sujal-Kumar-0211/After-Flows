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

export function getAzureConfig(): { key: string; region: string; voiceId?: string } | null {
  const providerConn = useProviderStore.getState().connections.azure
  if (providerConn?.apiKey?.trim()) {
    const url = providerConn.baseUrl || ''
    let region = providerConn.customHeaders?.['x-azure-region'] || 'eastus'
    const match = url.match(/https?:\/\/([^.]+)\.(?:tts\.speech\.microsoft\.com|cognitiveservices\.azure\.com)/)
    if (match) region = match[1]
    return {
      key: providerConn.apiKey.trim(),
      region,
      voiceId: providerConn.selectedModels?.tts || 'en-US-JennyNeural',
    }
  }
  const { customApi } = useSettingsStore.getState()
  if (customApi.provider !== 'azure') return null
  const key = customApi.apiKey.trim()
  if (!key) return null
  const url = customApi.baseUrl || ''
  let region = 'eastus'
  const match = url.match(/https?:\/\/([^.]+)\.tts\.speech\.microsoft\.com/)
  if (match) region = match[1]
  return { key, region, voiceId: customApi.voiceId || 'en-US-JennyNeural' }
}

export function hasAzure(): boolean {
  return Boolean(getAzureConfig())
}

async function azureRequest(
  url: string,
  init: RequestInit = {},
  timeout = 120000,
): Promise<Response> {
  const config = getAzureConfig()
  if (!config) throw new ProviderError('Configure Azure Speech in Settings first.', 401)

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)
  try {
    const response = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        'Ocp-Apim-Subscription-Key': config.key,
        ...(init.headers ?? {}),
      },
    })
    if (!response.ok) {
      const text = await response.text().catch(() => '')
      throw new ProviderError(
        `Azure ${response.status}: ${String(text).slice(0, 240)}`,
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
        ? `Could not reach Azure: ${error.message}`
        : 'Could not reach Azure.',
    )
  } finally {
    clearTimeout(timer)
  }
}

export async function azureTts(
  text: string,
  voiceName: string,
  options: {
    rate?: number
    pitch?: number
    volume?: number
    outputFormat?: string
    emotionStyle?: string
  } = {},
  ssmlOverride?: string,
): Promise<Blob> {
  const config = getAzureConfig()
  if (!config) throw new ProviderError('Configure Azure Speech in Settings first.', 401)

  const prosodyBlock = `<prosody rate="${options.rate ?? 0}%" pitch="${options.pitch ?? 0}%" volume="${options.volume ?? 100}%">${text}</prosody>`
  const bodyInner = options.emotionStyle
    ? `<mstts:express-as style="${options.emotionStyle}" styledegree="1.4">${prosodyBlock}</mstts:express-as>`
    : prosodyBlock

  const ssml = ssmlOverride || `
    <speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="en-US">
      <voice name="${voiceName}">
        ${bodyInner}
      </voice>
    </speak>
  `
  const response = await azureRequest(
    `https://${config.region}.tts.speech.microsoft.com/cognitiveservices/v1`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/ssml+xml',
        'X-Microsoft-OutputFormat': options.outputFormat || 'audio-16khz-128kbitrate-mono-mp3',
      },
      body: ssml,
    },
  )
  recordProviderUsage('azure', {
    requests: 1,
    inputTokens: text.length,
    estimatedCost: (text.length / 1000) * 0.016,
  })
  return response.blob()
}

export async function azureTranscribe(
  audio: Blob,
  options: {
    language?: string
    format?: string
    profanity?: string
  } = {},
): Promise<string> {
  const config = getAzureConfig()
  if (!config) throw new ProviderError('Configure Azure Speech in Settings first.', 401)

  const form = new FormData()
  const extension = audio.type.includes('wav') ? 'wav' : 'mp3'
  form.append('file', audio, `audio.${extension}`)
  if (options.language) form.append('language', options.language)
  form.append('format', options.format || 'detailed')
  form.append('profanity', options.profanity || 'masked')

  const response = await azureRequest(
    `https://${config.region}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1`,
    { method: 'POST', body: form },
  )
  return response.text()
}