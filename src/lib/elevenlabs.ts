import { pcm16ToWavBlob } from '@/lib/audio'
import { dispatchClientWebhooks, useSettingsStore } from '@/stores/settings'
import { recordProviderUsage, useProviderStore } from '@/lib/provider-manager'

const API_BASE = 'https://api.elevenlabs.io'
const WS_BASE = 'wss://api.elevenlabs.io'

export class ProviderError extends Error {
  status: number
  constructor(message: string, status = 0) {
    super(message)
    this.name = 'ProviderError'
    this.status = status
  }
}

export function getElevenLabsKey(): string {
  const providerConn = useProviderStore.getState().connections.elevenlabs
  if (providerConn?.apiKey?.trim()) return providerConn.apiKey.trim()
  const { customApi } = useSettingsStore.getState()
  if (customApi.provider !== 'elevenlabs') return ''
  return customApi.apiKey.trim()
}

export function hasElevenLabs(): boolean {
  return Boolean(getElevenLabsKey())
}

async function request(
  path: string,
  init: RequestInit = {},
  timeout = 120000,
): Promise<Response> {
  const key = getElevenLabsKey()
  if (!key) throw new ProviderError('Add an ElevenLabs API key in Settings first.', 401)

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        'xi-api-key': key,
        ...(init.headers ?? {}),
      },
    })
    if (!response.ok) {
      const text = await response.text().catch(() => '')
      let detail = text
      try {
        const parsed = JSON.parse(text)
        detail =
          parsed?.detail?.message ||
          parsed?.detail?.status ||
          parsed?.message ||
          text
      } catch {
        /* keep raw text */
      }
      throw new ProviderError(
        `ElevenLabs ${response.status}: ${String(detail).slice(0, 240)}`,
        response.status,
      )
    }
    return response
  } catch (error) {
    if (error instanceof ProviderError) throw error
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ProviderError('The provider timed out. Try a shorter request.')
    }
    throw new ProviderError(
      error instanceof Error
        ? `Could not reach ElevenLabs: ${error.message}`
        : 'Could not reach ElevenLabs.',
    )
  } finally {
    clearTimeout(timer)
  }
}

async function requestJson<T>(
  path: string,
  init?: RequestInit,
  timeout?: number,
): Promise<T> {
  const response = await request(path, init, timeout)
  return (await response.json()) as T
}

export type ElevenLabsTtsOptions = {
  modelId?: string
  stability?: number
  similarity?: number
  style?: number
  speed?: number
  languageCode?: string
  seed?: number
  outputFormat?: string
  previousText?: string
  nextText?: string
  applyTextNormalization?: 'auto' | 'on' | 'off'
  pronunciationDictionaryLocators?: { pronunciation_dictionary_id: string; version_id: string }[]
  useSpeakerBoost?: boolean
}

export type TimestampedWord = {
  word: string
  start: number
  end: number
}

export type ElevenLabsAlignment = {
  characters: string[]
  character_start_times_seconds: number[]
  character_end_times_seconds: number[]
}

export function alignmentToWords(alignment?: ElevenLabsAlignment | null): TimestampedWord[] {
  if (!alignment?.characters?.length) return []
  const words: TimestampedWord[] = []
  let current = ''
  let wordStart = -1
  let wordEnd = 0

  alignment.characters.forEach((ch, idx) => {
    const start = alignment.character_start_times_seconds[idx] ?? wordEnd
    const end = alignment.character_end_times_seconds[idx] ?? start
    if (/\s/.test(ch)) {
      if (current) {
        words.push({ word: current, start: wordStart, end: wordEnd })
        current = ''
        wordStart = -1
      }
    } else {
      if (wordStart < 0) wordStart = start
      current += ch
      wordEnd = end
    }
  })
  if (current) {
    words.push({ word: current, start: wordStart, end: wordEnd })
  }
  return words
}

function buildTtsPayload(text: string, options: ElevenLabsTtsOptions) {
  return {
    text,
    model_id: options.modelId || 'eleven_multilingual_v2',
    language_code: options.languageCode || undefined,
    seed: options.seed,
    previous_text: options.previousText || undefined,
    next_text: options.nextText || undefined,
    apply_text_normalization: options.applyTextNormalization || undefined,
    pronunciation_dictionary_locators: options.pronunciationDictionaryLocators?.length
      ? options.pronunciationDictionaryLocators
      : undefined,
    voice_settings: {
      stability: options.stability ?? 0.5,
      similarity_boost: options.similarity ?? 0.75,
      style: options.style ?? 0,
      use_speaker_boost: options.useSpeakerBoost ?? true,
      speed: options.speed ?? 1,
    },
  }
}

export async function elevenLabsTts(
  text: string,
  voiceId: string,
  options: ElevenLabsTtsOptions = {},
): Promise<Blob> {
  const response = await request(
    `/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=${
      options.outputFormat ?? 'mp3_44100_128'
    }`,
    {
      method: 'POST',
      headers: {
        Accept: 'audio/mpeg',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(buildTtsPayload(text, options)),
    },
  )
  recordProviderUsage('elevenlabs', {
    requests: 1,
    inputTokens: text.length,
    estimatedCost: (text.length / 1000) * 0.18,
  })
  void dispatchClientWebhooks('tts.completed', { provider: 'elevenlabs', voiceId, characters: text.length })
  const rawBlob = await response.blob()
  if (options.outputFormat?.startsWith('pcm_')) {
    const rate = Number(options.outputFormat.replace('pcm_', '')) || 44100
    return pcm16ToWavBlob(await rawBlob.arrayBuffer(), rate)
  }
  return rawBlob
}

export async function elevenLabsTtsStream(
  text: string,
  voiceId: string,
  options: ElevenLabsTtsOptions = {},
  onChunk?: (chunk: Uint8Array, totalBytes: number, ttfbMs: number) => void,
): Promise<{ blob: Blob; ttfbMs: number; bytes: number }> {
  const startedAt = performance.now()
  const response = await request(
    `/v1/text-to-speech/${encodeURIComponent(voiceId)}/stream?output_format=${
      options.outputFormat ?? 'mp3_44100_128'
    }`,
    {
      method: 'POST',
      headers: {
        Accept: 'audio/mpeg',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(buildTtsPayload(text, options)),
    },
  )
  const reader = response.body?.getReader()
  if (!reader) {
    const blob = await response.blob()
    const ttfbMs = Math.round(performance.now() - startedAt)
    return { blob, ttfbMs, bytes: blob.size }
  }
  const parts: BlobPart[] = []
  let totalBytes = 0
  let ttfbMs = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    if (value) {
      if (ttfbMs === 0) ttfbMs = Math.round(performance.now() - startedAt)
      totalBytes += value.byteLength
      parts.push(new Uint8Array(value))
      onChunk?.(value, totalBytes, ttfbMs)
    }
  }
  const blob = new Blob(parts, { type: 'audio/mpeg' })
  recordProviderUsage('elevenlabs', {
    requests: 1,
    inputTokens: text.length,
    estimatedCost: (text.length / 1000) * 0.18,
  })
  void dispatchClientWebhooks('tts.stream.completed', { provider: 'elevenlabs', voiceId, characters: text.length, ttfbMs })
  return { blob, ttfbMs, bytes: totalBytes }
}

export async function elevenLabsTtsWithTimestamps(
  text: string,
  voiceId: string,
  options: ElevenLabsTtsOptions = {},
): Promise<{ blob: Blob; alignment: ElevenLabsAlignment | null; words: TimestampedWord[] }> {
  const data = await requestJson<{
    audio_base64: string
    alignment?: ElevenLabsAlignment
    normalized_alignment?: ElevenLabsAlignment
  }>(
    `/v1/text-to-speech/${encodeURIComponent(voiceId)}/with-timestamps?output_format=${
      options.outputFormat ?? 'mp3_44100_128'
    }`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(buildTtsPayload(text, options)),
    },
  )
  const blob = await base64AudioToBlob(data.audio_base64, 'audio/mpeg')
  const alignment = data.normalized_alignment || data.alignment || null
  recordProviderUsage('elevenlabs', {
    requests: 1,
    inputTokens: text.length,
    estimatedCost: (text.length / 1000) * 0.18,
  })
  return { blob, alignment, words: alignmentToWords(alignment) }
}

export async function elevenLabsTtsWebSocket(
  text: string,
  voiceId: string,
  options: ElevenLabsTtsOptions = {},
): Promise<{ blob: Blob; words: TimestampedWord[]; ttfbMs: number }> {
  const key = getElevenLabsKey()
  if (!key) throw new ProviderError('Add an ElevenLabs API key in Settings first.', 401)
  const modelId = options.modelId || 'eleven_flash_v2_5'
  const wsUrl = `${WS_BASE}/v1/text-to-speech/${encodeURIComponent(voiceId)}/stream-input?model_id=${encodeURIComponent(modelId)}&output_format=${encodeURIComponent(options.outputFormat ?? 'mp3_44100_128')}`

  const startedAt = performance.now()
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl)
    const audioParts: BlobPart[] = []
    const allWords: TimestampedWord[] = []
    let ttfbMs = 0
    let settled = false

    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true
        ws.close()
        reject(new ProviderError('ElevenLabs WebSocket timed out.'))
      }
    }, 60000)

    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          text: ' ',
          xi_api_key: key,
          voice_settings: {
            stability: options.stability ?? 0.5,
            similarity_boost: options.similarity ?? 0.75,
            style: options.style ?? 0,
            use_speaker_boost: options.useSpeakerBoost ?? true,
            speed: options.speed ?? 1,
          },
        }),
      )
      // Stream text sentence-by-sentence
      const chunks = text.match(/[^.!?]+[.!?]*\s*/g) || [text]
      for (const chunk of chunks) {
        ws.send(JSON.stringify({ text: chunk, try_trigger_generation: true }))
      }
      ws.send(JSON.stringify({ text: '' }))
    }

    ws.onmessage = async (event) => {
      try {
        const msg = JSON.parse(String(event.data))
        if (msg.error || msg.message) {
          if (!settled) {
            settled = true
            clearTimeout(timeout)
            ws.close()
            reject(new ProviderError(`ElevenLabs WS: ${msg.message || msg.error}`))
          }
          return
        }
        if (msg.audio) {
          if (ttfbMs === 0) ttfbMs = Math.round(performance.now() - startedAt)
          const chunkBlob = await base64AudioToBlob(msg.audio, 'audio/mpeg')
          audioParts.push(chunkBlob)
        }
        if (msg.alignment) {
          allWords.push(...alignmentToWords(msg.alignment))
        }
        if (msg.isFinal && !settled) {
          settled = true
          clearTimeout(timeout)
          ws.close()
          recordProviderUsage('elevenlabs', {
            requests: 1,
            inputTokens: text.length,
            estimatedCost: (text.length / 1000) * 0.18,
          })
          resolve({
            blob: new Blob(audioParts, { type: 'audio/mpeg' }),
            words: allWords,
            ttfbMs,
          })
        }
      } catch {
        /* ignore non-json frames */
      }
    }

    ws.onerror = () => {
      if (!settled) {
        settled = true
        clearTimeout(timeout)
        reject(new ProviderError('ElevenLabs WebSocket connection error.'))
      }
    }

    ws.onclose = () => {
      if (!settled) {
        settled = true
        clearTimeout(timeout)
        if (audioParts.length > 0) {
          resolve({
            blob: new Blob(audioParts, { type: 'audio/mpeg' }),
            words: allWords,
            ttfbMs,
          })
        } else {
          reject(new ProviderError('WebSocket closed before receiving audio.'))
        }
      }
    }
  })
}

export async function textToDialogueElevenLabs(
  inputs: { text: string; voice_id: string }[],
  options: { modelId?: string; outputFormat?: string; seed?: number } = {},
): Promise<Blob> {
  const response = await request(
    `/v1/text-to-dialogue?output_format=${options.outputFormat ?? 'mp3_44100_128'}`,
    {
      method: 'POST',
      headers: {
        Accept: 'audio/mpeg',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        inputs,
        model_id: options.modelId || 'eleven_v3',
        seed: options.seed,
      }),
    },
  )
  const chars = inputs.reduce((acc, i) => acc + i.text.length, 0)
  recordProviderUsage('elevenlabs', {
    requests: 1,
    inputTokens: chars,
    estimatedCost: (chars / 1000) * 0.18,
  })
  return response.blob()
}

export async function createSingleUseToken(
  tokenType: 'realtime_scribe' | 'tts_websocket' = 'tts_websocket',
): Promise<string> {
  const data = await requestJson<{ token: string }>(`/v1/single-use-token/${tokenType}`, {
    method: 'POST',
  })
  return data.token
}

export type ElevenVoice = {
  voice_id: string
  name: string
  category?: string
  description?: string
  labels?: Record<string, string>
  preview_url?: string
  sharing?: { status?: string; public_owner_id?: string }
  fine_tuning?: { is_allowed_to_fine_tune?: boolean; state?: Record<string, string> }
}

export async function listElevenLabsVoices(): Promise<ElevenVoice[]> {
  const data = await requestJson<{ voices: ElevenVoice[] }>('/v1/voices')
  return data.voices ?? []
}

export async function getElevenLabsVoice(voiceId: string): Promise<ElevenVoice> {
  return requestJson<ElevenVoice>(`/v1/voices/${encodeURIComponent(voiceId)}`)
}

export async function editElevenLabsVoice(
  voiceId: string,
  name: string,
  description?: string,
  labels: Record<string, string> = {},
): Promise<void> {
  const form = new FormData()
  form.append('name', name)
  if (description !== undefined) form.append('description', description)
  if (Object.keys(labels).length > 0) form.append('labels', JSON.stringify(labels))
  await request(`/v1/voices/${encodeURIComponent(voiceId)}/edit`, {
    method: 'POST',
    body: form,
  })
}

export type SharedVoice = {
  public_owner_id: string
  voice_id: string
  name: string
  category?: string
  gender?: string
  age?: string
  accent?: string
  language?: string
  description?: string
  preview_url?: string
  use_case?: string
  cloned_by_count?: number
  rate?: number
  featured?: boolean
}

export async function listSharedVoices(params: {
  pageSize?: number
  category?: string
  gender?: string
  age?: string
  accent?: string
  language?: string
  search?: string
  useCases?: string[]
  featured?: boolean
  sort?: string
} = {}): Promise<{ voices: SharedVoice[]; has_more?: boolean }> {
  const query = new URLSearchParams()
  query.set('page_size', String(params.pageSize ?? 30))
  if (params.category && params.category !== 'all') query.set('category', params.category)
  if (params.gender && params.gender !== 'all') query.set('gender', params.gender)
  if (params.age && params.age !== 'all') query.set('age', params.age)
  if (params.accent) query.set('accent', params.accent)
  if (params.language && params.language !== 'all') query.set('language', params.language)
  if (params.search) query.set('search', params.search)
  if (params.featured) query.set('featured', 'true')
  if (params.sort) query.set('sort', params.sort)
  if (params.useCases?.length) query.set('use_cases', params.useCases.join(','))
  return requestJson<{ voices: SharedVoice[]; has_more?: boolean }>(`/v1/shared-voices?${query.toString()}`)
}

export async function addSharedVoice(
  publicUserId: string,
  voiceId: string,
  newName: string,
): Promise<{ voice_id: string }> {
  return requestJson<{ voice_id: string }>(
    `/v1/voices/add/${encodeURIComponent(publicUserId)}/${encodeURIComponent(voiceId)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ new_name: newName }),
    },
  )
}

export async function cloneElevenLabsVoice(
  name: string,
  description: string,
  samples: Blob[],
  labels: Record<string, string> = {},
  removeBackgroundNoise = true,
): Promise<string> {
  if (samples.length === 0) {
    throw new ProviderError('Record at least one audio sample first.')
  }
  const form = new FormData()
  form.append('name', name)
  if (description) form.append('description', description)
  form.append('labels', JSON.stringify(labels))
  form.append('remove_background_noise', String(removeBackgroundNoise))
  samples.forEach((sample, index) => {
    const extension = sample.type.includes('wav')
      ? 'wav'
      : sample.type.includes('mp4')
        ? 'm4a'
        : sample.type.includes('mpeg') || sample.type.includes('mp3')
          ? 'mp3'
          : 'webm'
    form.append('files', sample, `sample-${index + 1}.${extension}`)
  })
  const data = await requestJson<{ voice_id: string }>('/v1/voices/add', {
    method: 'POST',
    body: form,
  })
  recordProviderUsage('elevenlabs', { requests: 1 })
  void dispatchClientWebhooks('voice.cloned', { voiceId: data.voice_id, name })
  return data.voice_id
}

export async function createPvcVoice(
  name: string,
  language: string,
  description?: string,
  labels: Record<string, string> = {},
): Promise<{ voice_id: string }> {
  return requestJson<{ voice_id: string }>('/v1/voices/pvc', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, language, description, labels }),
  })
}

export async function uploadPvcSamples(
  voiceId: string,
  samples: Blob[],
  removeBackgroundNoise = true,
): Promise<{ sample_id: string }[]> {
  const form = new FormData()
  form.append('remove_background_noise', String(removeBackgroundNoise))
  samples.forEach((sample, index) => {
    const ext = sample.type.includes('wav') ? 'wav' : sample.type.includes('flac') ? 'flac' : 'mp3'
    form.append('files', sample, `pvc-sample-${index + 1}.${ext}`)
  })
  return requestJson<{ sample_id: string }[]>(
    `/v1/voices/pvc/${encodeURIComponent(voiceId)}/samples`,
    { method: 'POST', body: form },
  )
}

export async function startPvcTraining(voiceId: string, modelId = 'eleven_multilingual_v2'): Promise<void> {
  await request(`/v1/voices/pvc/${encodeURIComponent(voiceId)}/train`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model_id: modelId }),
  })
}

export async function deleteElevenLabsVoice(voiceId: string): Promise<void> {
  await request(`/v1/voices/${encodeURIComponent(voiceId)}`, { method: 'DELETE' })
}

export type VoiceDesignPreview = {
  generated_voice_id: string
  audio_base_64: string
  media_type: string
  duration_secs?: number
}

export async function designElevenLabsVoice(
  description: string,
  text: string,
  loudnessOrOptions:
    | number
    | {
        loudness?: number
        guidanceScale?: number
        seed?: number
        modelId?: string
        autoGenerateText?: boolean
      } = 0.5,
): Promise<VoiceDesignPreview[]> {
  const opts = typeof loudnessOrOptions === 'number' ? { loudness: loudnessOrOptions } : loudnessOrOptions
  const data = await requestJson<{ previews: VoiceDesignPreview[] }>(
    '/v1/text-to-voice/design',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        voice_description: description,
        text: opts.autoGenerateText ? undefined : text,
        auto_generate_text: opts.autoGenerateText ?? false,
        loudness: opts.loudness ?? 0.5,
        guidance_scale: opts.guidanceScale ?? 5,
        seed: opts.seed,
        model_id: opts.modelId || 'eleven_ttv_v3',
      }),
    },
  )
  recordProviderUsage('elevenlabs', { requests: 1, inputTokens: text.length })
  return data.previews ?? []
}

export async function remixElevenLabsVoice(
  voiceId: string,
  description: string,
  options: {
    text?: string
    loudness?: number
    guidanceScale?: number
    seed?: number
    promptStrength?: number
  } = {},
): Promise<VoiceDesignPreview[]> {
  const data = await requestJson<{ previews: VoiceDesignPreview[] }>(
    `/v1/text-to-voice/${encodeURIComponent(voiceId)}/remix`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        voice_description: description,
        text: options.text,
        auto_generate_text: !options.text,
        loudness: options.loudness ?? 0.5,
        guidance_scale: options.guidanceScale ?? 2,
        prompt_strength: options.promptStrength ?? 0.5,
        seed: options.seed,
      }),
    },
  )
  recordProviderUsage('elevenlabs', { requests: 1 })
  return data.previews ?? []
}

export async function saveDesignedVoice(
  name: string,
  description: string,
  generatedVoiceId: string,
  labels?: Record<string, string>,
): Promise<string> {
  const data = await requestJson<{ voice_id: string }>('/v1/text-to-voice', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      voice_name: name,
      voice_description: description,
      generated_voice_id: generatedVoiceId,
      labels,
    }),
  })
  return data.voice_id
}

export async function speechToSpeechElevenLabs(
  audio: Blob,
  voiceId: string,
  options: {
    modelId?: string
    removeBackgroundNoise?: boolean
    seed?: number
    stream?: boolean
    outputFormat?: string
    voiceSettings?: { stability?: number; similarity?: number; style?: number; useSpeakerBoost?: boolean }
  } = {},
): Promise<Blob> {
  const form = new FormData()
  const extension = audio.type.includes('wav')
    ? 'wav'
    : audio.type.includes('mp4')
      ? 'm4a'
      : 'webm'
  form.append('audio', audio, `input.${extension}`)
  form.append('model_id', options.modelId || 'eleven_multilingual_sts_v2')
  form.append('remove_background_noise', String(options.removeBackgroundNoise ?? true))
  if (options.seed !== undefined) form.append('seed', String(options.seed))
  if (options.voiceSettings) {
    form.append(
      'voice_settings',
      JSON.stringify({
        stability: options.voiceSettings.stability ?? 0.5,
        similarity_boost: options.voiceSettings.similarity ?? 0.9,
        style: options.voiceSettings.style ?? 0,
        use_speaker_boost: options.voiceSettings.useSpeakerBoost ?? true,
      }),
    )
  }
  const suffix = options.stream ? '/stream' : ''
  const response = await request(
    `/v1/speech-to-speech/${encodeURIComponent(voiceId)}${suffix}?output_format=${encodeURIComponent(options.outputFormat || 'mp3_44100_192')}`,
    { method: 'POST', body: form },
  )
  recordProviderUsage('elevenlabs', { requests: 1 })
  return response.blob()
}

export async function isolateAudioElevenLabs(audio: Blob): Promise<Blob> {
  const form = new FormData()
  const extension = audio.type.includes('wav') ? 'wav' : audio.type.includes('mp4') ? 'mp4' : 'mp3'
  form.append('audio', audio, `input.${extension}`)
  const response = await request('/v1/audio-isolation', {
    method: 'POST',
    body: form,
  })
  recordProviderUsage('elevenlabs', { requests: 1 })
  return response.blob()
}

export async function generateSfxElevenLabs(
  text: string,
  durationSeconds?: number,
  promptInfluence = 0.3,
  options: { loop?: boolean; modelId?: string } = {},
): Promise<Blob> {
  const response = await request('/v1/sound-generation', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text,
      duration_seconds: durationSeconds,
      prompt_influence: promptInfluence,
      loop: options.loop ?? false,
      model_id: options.modelId || 'eleven_text_to_sound_v2',
    }),
  })
  recordProviderUsage('elevenlabs', { requests: 1, inputTokens: text.length })
  return response.blob()
}

export async function generateMusicPlanElevenLabs(
  prompt: string,
  musicLengthMs = 30000,
): Promise<Record<string, unknown>> {
  return requestJson<Record<string, unknown>>('/v1/music/plan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt,
      music_length_ms: Math.min(600000, Math.max(10000, musicLengthMs)),
    }),
  })
}

export async function generateMusicElevenLabs(
  prompt: string,
  musicLengthMs = 30000,
  modelId = 'music_v1',
  options: { forceInstrumental?: boolean; compositionPlan?: Record<string, unknown> } = {},
): Promise<Blob> {
  const response = await request('/v1/music', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt: options.compositionPlan ? undefined : prompt,
      composition_plan: options.compositionPlan || undefined,
      music_length_ms: Math.min(600000, Math.max(10000, musicLengthMs)),
      model_id: modelId,
      force_instrumental: options.forceInstrumental ?? false,
    }),
  })
  recordProviderUsage('elevenlabs', { requests: 1, inputTokens: prompt.length })
  return response.blob()
}

export type TranscriptWord = {
  text: string
  start: number
  end: number
  type?: string
  speaker_id?: string
}

export type TranscriptionResult = {
  text: string
  language_code?: string
  language_probability?: number
  words?: TranscriptWord[]
  audio_duration_secs?: number
}

export async function transcribeElevenLabs(
  audio: Blob,
  options: {
    modelId?: string
    languageCode?: string
    diarize?: boolean
    tagAudioEvents?: boolean
    timestampsGranularity?: 'word' | 'character' | 'none'
    keyterms?: string[]
  } = {},
): Promise<TranscriptionResult> {
  const form = new FormData()
  const extension = audio.type.includes('wav')
    ? 'wav'
    : audio.type.includes('mp4')
      ? 'm4a'
      : 'webm'
  form.append('file', audio, `audio.${extension}`)
  form.append('model_id', options.modelId || 'scribe_v2')
  if (options.languageCode) form.append('language_code', options.languageCode)
  form.append('diarize', String(options.diarize ?? true))
  form.append('tag_audio_events', String(options.tagAudioEvents ?? true))
  if (options.timestampsGranularity) {
    form.append('timestamps_granularity', options.timestampsGranularity)
  }
  if (options.keyterms?.length) {
    options.keyterms.forEach((term) => form.append('keyterms', term))
  }
  const result = await requestJson<TranscriptionResult>('/v1/speech-to-text', {
    method: 'POST',
    body: form,
  })
  recordProviderUsage('elevenlabs', { requests: 1, outputTokens: result.text?.length || 0 })
  return result
}

export type ForcedAlignmentResult = {
  characters: { text: string; start: number; end: number }[]
  words: { text: string; start: number; end: number; loss?: number }[]
  loss?: number
}

export async function forcedAlignmentElevenLabs(
  audio: Blob,
  text: string,
): Promise<ForcedAlignmentResult> {
  const form = new FormData()
  const extension = audio.type.includes('wav') ? 'wav' : audio.type.includes('mp4') ? 'm4a' : 'mp3'
  form.append('file', audio, `audio.${extension}`)
  form.append('text', text)
  const result = await requestJson<ForcedAlignmentResult>('/v1/forced-alignment', {
    method: 'POST',
    body: form,
  })
  recordProviderUsage('elevenlabs', { requests: 1, inputTokens: text.length })
  return result
}

export type DubbingJob = {
  dubbing_id: string
  name?: string
  status: string
  error?: string | null
  target_languages?: string[]
  source_language?: string
}

export type DubbingTranscriptSegment = {
  id?: string
  start_s: number
  end_s: number
  speaker?: string
  text: string
}

export async function createDubbing(
  file: Blob,
  targetLanguage: string,
  options: {
    sourceLanguage?: string
    numSpeakers?: number
    watermark?: boolean
    name?: string
    startTime?: number
    endTime?: number
    dropBackgroundAudio?: boolean
    highestResolution?: boolean
    useProfanityFilter?: boolean
  } = {},
): Promise<DubbingJob> {
  const form = new FormData()
  const extension = file.type.includes('wav')
    ? 'wav'
    : file.type.includes('mp4')
      ? 'mp4'
      : 'mp3'
  form.append('file', file, `source.${extension}`)
  form.append('target_lang', targetLanguage)
  if (options.sourceLanguage && options.sourceLanguage !== 'auto') {
    form.append('source_lang', options.sourceLanguage)
  }
  if (options.numSpeakers) form.append('num_speakers', String(options.numSpeakers))
  form.append('watermark', String(options.watermark ?? false))
  if (options.name) form.append('name', options.name)
  if (options.startTime !== undefined) form.append('start_time', String(options.startTime))
  if (options.endTime !== undefined) form.append('end_time', String(options.endTime))
  if (options.dropBackgroundAudio !== undefined) {
    form.append('drop_background_audio', String(options.dropBackgroundAudio))
  }
  if (options.highestResolution !== undefined) {
    form.append('highest_resolution', String(options.highestResolution))
  }
  if (options.useProfanityFilter !== undefined) {
    form.append('use_profanity_filter', String(options.useProfanityFilter))
  }
  const job = await requestJson<DubbingJob>('/v1/dubbing', { method: 'POST', body: form })
  recordProviderUsage('elevenlabs', { requests: 1 })
  void dispatchClientWebhooks('dubbing.created', { dubbingId: job.dubbing_id, targetLanguage })
  return job
}

export async function listDubbingProjects(): Promise<{ dubs: DubbingJob[] }> {
  return requestJson<{ dubs: DubbingJob[] }>('/v1/dubbing')
}

export async function getDubbing(dubbingId: string): Promise<DubbingJob> {
  return requestJson<DubbingJob>(`/v1/dubbing/${encodeURIComponent(dubbingId)}`)
}

export async function getDubbingTranscript(
  dubbingId: string,
  languageCode: string,
): Promise<{ srt?: string; segments?: DubbingTranscriptSegment[] }> {
  return requestJson<{ srt?: string; segments?: DubbingTranscriptSegment[] }>(
    `/v1/dubbing/${encodeURIComponent(dubbingId)}/transcript/${encodeURIComponent(languageCode)}?format_type=json`,
  )
}

export async function updateDubbingTranscript(
  dubbingId: string,
  languageCode: string,
  segments: DubbingTranscriptSegment[],
): Promise<void> {
  await request(
    `/v1/dubbing/${encodeURIComponent(dubbingId)}/transcript/${encodeURIComponent(languageCode)}`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ segments }),
    },
  )
}

export async function dubSegments(
  dubbingId: string,
  segments: string[],
  languages: string[],
): Promise<void> {
  await request(`/v1/dubbing/${encodeURIComponent(dubbingId)}/dub`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ segments, languages }),
  })
}

export async function deleteDubbing(dubbingId: string): Promise<void> {
  await request(`/v1/dubbing/${encodeURIComponent(dubbingId)}`, { method: 'DELETE' })
}

export async function downloadDubbing(
  dubbingId: string,
  language: string,
): Promise<Blob> {
  const response = await request(
    `/v1/dubbing/${encodeURIComponent(dubbingId)}/audio/${encodeURIComponent(language)}`,
  )
  return response.blob()
}

// Studio Projects API
export type ElevenStudioProject = {
  project_id: string
  name: string
  create_date_unix?: number
  default_title_voice_id?: string
  default_paragraph_voice_id?: string
  default_model_id?: string
  state?: string
}

export async function listStudioProjects(): Promise<{ projects: ElevenStudioProject[] }> {
  return requestJson<{ projects: ElevenStudioProject[] }>('/v1/studio/projects')
}

export async function createStudioProject(options: {
  name: string
  defaultTitleVoiceId: string
  defaultParagraphVoiceId: string
  defaultModelId?: string
  fromContentJson?: string
}): Promise<{ project: ElevenStudioProject }> {
  const form = new FormData()
  form.append('name', options.name)
  form.append('default_title_voice_id', options.defaultTitleVoiceId)
  form.append('default_paragraph_voice_id', options.defaultParagraphVoiceId)
  form.append('default_model_id', options.defaultModelId || 'eleven_multilingual_v2')
  if (options.fromContentJson) form.append('from_content_json', options.fromContentJson)
  return requestJson<{ project: ElevenStudioProject }>('/v1/studio/projects', {
    method: 'POST',
    body: form,
  })
}

export async function convertStudioProject(projectId: string): Promise<void> {
  await request(`/v1/studio/projects/${encodeURIComponent(projectId)}/convert`, {
    method: 'POST',
  })
}

// Pronunciation Dictionaries API
export type ElevenPronunciationDictionary = {
  id: string
  name: string
  latest_version_id: string
  latest_version_rules_num?: number
  description?: string
}

export async function listPronunciationDictionaries(): Promise<{
  pronunciation_dictionaries: ElevenPronunciationDictionary[]
}> {
  return requestJson<{ pronunciation_dictionaries: ElevenPronunciationDictionary[] }>(
    '/v1/pronunciation-dictionaries',
  )
}

export async function createPronunciationDictionaryFromRules(
  name: string,
  rules: Array<
    | { type: 'alias'; string_to_replace: string; alias: string }
    | { type: 'phoneme'; string_to_replace: string; phoneme: string; alphabet: 'ipa' | 'cmu-arpabet' }
  >,
  description?: string,
): Promise<{ id: string; name: string; version_id: string }> {
  return requestJson<{ id: string; name: string; version_id: string }>(
    '/v1/pronunciation-dictionaries/add-from-rules',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, description, rules }),
    },
  )
}

// History API
export type ElevenHistoryItem = {
  history_item_id: string
  voice_id: string
  voice_name: string
  model_id?: string
  text: string
  date_unix: number
  character_count_change_from?: number
  character_count_change_to?: number
  content_type?: string
  state?: string
}

export async function listElevenLabsHistory(pageSize = 30): Promise<{ history: ElevenHistoryItem[] }> {
  return requestJson<{ history: ElevenHistoryItem[] }>(`/v1/history?page_size=${pageSize}`)
}

export async function getElevenLabsHistoryAudio(historyItemId: string): Promise<Blob> {
  const response = await request(`/v1/history/${encodeURIComponent(historyItemId)}/audio`)
  return response.blob()
}

export async function deleteElevenLabsHistoryItem(historyItemId: string): Promise<void> {
  await request(`/v1/history/${encodeURIComponent(historyItemId)}`, { method: 'DELETE' })
}

// Workspace Webhooks API
export type ElevenWorkspaceWebhook = {
  webhook_id: string
  name: string
  webhook_url: string
  is_disabled?: boolean
  auth_type?: string
}

export async function listWorkspaceWebhooks(): Promise<{ webhooks: ElevenWorkspaceWebhook[] }> {
  return requestJson<{ webhooks: ElevenWorkspaceWebhook[] }>('/v1/workspace/webhooks')
}

export async function createWorkspaceWebhook(
  name: string,
  webhookUrl: string,
): Promise<{ webhook_id: string; webhook_secret?: string }> {
  return requestJson<{ webhook_id: string; webhook_secret?: string }>('/v1/workspace/webhooks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ settings: { auth_type: 'hmac', name, webhook_url: webhookUrl } }),
  })
}

export async function deleteWorkspaceWebhook(webhookId: string): Promise<void> {
  await request(`/v1/workspace/webhooks/${encodeURIComponent(webhookId)}`, { method: 'DELETE' })
}

// Conversational AI (ElevenAgents) API
export type ElevenConvAiAgent = {
  agent_id: string
  name: string
  created_at_unix_secs?: number
}

export async function listConvAiAgents(): Promise<{ agents: ElevenConvAiAgent[] }> {
  return requestJson<{ agents: ElevenConvAiAgent[] }>('/v1/convai/agents')
}

export async function createConvAiAgent(options: {
  name: string
  systemPrompt: string
  firstMessage: string
  voiceId: string
  language?: string
}): Promise<{ agent_id: string }> {
  return requestJson<{ agent_id: string }>('/v1/convai/agents/create', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: options.name,
      conversation_config: {
        agent: {
          prompt: { prompt: options.systemPrompt },
          first_message: options.firstMessage,
          language: options.language || 'en',
        },
        tts: { voice_id: options.voiceId },
      },
    }),
  })
}

export async function getConvAiSignedUrl(agentId: string): Promise<{ signed_url: string }> {
  return requestJson<{ signed_url: string }>(
    `/v1/convai/conversation/get-signed-url?agent_id=${encodeURIComponent(agentId)}`,
  )
}

// Audio Native API
export async function createAudioNativeProject(options: {
  name: string
  title?: string
  author?: string
  voiceId?: string
  textColor?: string
  backgroundColor?: string
  autoConvert?: boolean
}): Promise<{ project_id: string; html_snippet: string }> {
  const form = new FormData()
  form.append('name', options.name)
  if (options.title) form.append('title', options.title)
  if (options.author) form.append('author', options.author)
  if (options.voiceId) form.append('voice_id', options.voiceId)
  if (options.textColor) form.append('text_color', options.textColor)
  if (options.backgroundColor) form.append('background_color', options.backgroundColor)
  form.append('auto_convert', String(options.autoConvert ?? true))
  return requestJson<{ project_id: string; html_snippet: string }>('/v1/audio-native', {
    method: 'POST',
    body: form,
  })
}

export type ElevenModel = {
  model_id: string
  name: string
  description?: string
  languages?: { language_id: string; name: string }[]
  can_do_text_to_speech?: boolean
  can_do_voice_conversion?: boolean
  max_characters_request_free_user?: number
}

export async function listElevenLabsModels(): Promise<ElevenModel[]> {
  return requestJson<ElevenModel[]>('/v1/models')
}

export type Subscription = {
  tier?: string
  character_count?: number
  character_limit?: number
  can_extend_character_limit?: boolean
  voice_limit?: number
  professional_voice_limit?: number
  currency?: string
  status?: string
  next_character_count_reset_unix?: number
}

export async function getElevenLabsSubscription(): Promise<Subscription> {
  return requestJson<Subscription>('/v1/user/subscription')
}

export async function getElevenLabsUser(): Promise<Record<string, unknown>> {
  return requestJson<Record<string, unknown>>('/v1/user')
}

export async function base64AudioToBlob(base64: string, mediaType = 'audio/mpeg'): Promise<Blob> {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return new Blob([bytes], { type: mediaType })
}

export async function fileToBase64(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer()
  let binary = ''
  const bytes = new Uint8Array(buffer)
  const chunk = 0x8000
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk))
  }
  return btoa(binary)
}
