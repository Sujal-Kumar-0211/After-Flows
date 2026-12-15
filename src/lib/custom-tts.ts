import type { Voice } from '@/data/voices'
import type { SpeechSettings, PronunciationRule } from '@/lib/tts'
import { applyPronunciationRules, textToSSML } from '@/lib/tts'
import { applyEmotionToRequest, type EmotionId } from '@/lib/emotions'
import { useProviderStore } from './provider-manager'
import { useSettingsStore } from '@/stores/settings'

// Provider-specific TTS functions
import {
  elevenLabsTts,
  elevenLabsTtsStream,
  elevenLabsTtsWithTimestamps,
  hasElevenLabs,
  ProviderError,
  type ElevenLabsTtsOptions,
  type TimestampedWord,
} from '@/lib/elevenlabs'
import { openaiTts, hasOpenAI } from '@/lib/openai'
import { azureTts, hasAzure } from '@/lib/azure'
import { customTts, hasCustom } from '@/lib/custom'
import { googleTts, hasGoogle } from '@/lib/google'
import { getProvider } from '@/lib/providers-registry'

export interface TTSSpeakOptions {
  pronunciationRules?: PronunciationRule[]
  audioTagsEnabled?: boolean
  modelId?: string
  voiceIdOverride?: string
  seed?: number
  outputFormat?: string
  previousText?: string
  nextText?: string
  emotion?: EmotionId | string
  exactFidelity?: boolean
}

export interface TTSEngine {
  name: string
  providerId: string
  speak: (
    text: string,
    voice: Voice,
    settings: SpeechSettings,
    options?: TTSSpeakOptions,
  ) => Promise<Blob>
  speakStream?: (
    text: string,
    voice: Voice,
    settings: SpeechSettings,
    options?: ElevenLabsTtsOptions & TTSSpeakOptions,
    onChunk?: (chunk: Uint8Array, totalBytes: number, ttfbMs: number) => void,
  ) => Promise<{ blob: Blob; ttfbMs: number; bytes: number }>
  speakWithTimestamps?: (
    text: string,
    voice: Voice,
    settings: SpeechSettings,
    options?: ElevenLabsTtsOptions & TTSSpeakOptions,
  ) => Promise<{ blob: Blob; words: TimestampedWord[] }>
  estimateDuration?: (text: string, speed: number) => number
  available: boolean
}

export { defaultSpeechSettings } from '@/lib/tts'

// Curated ElevenLabs premade voice fallbacks mapped from After Flows stock voice IDs
const ELEVENLABS_VOICE_MAP: Record<string, string> = {
  aria: '21m00Tcm4TlvDq8ikWAM', // Rachel
  nova: 'EXAVITQu4vr4xnSDxMaL', // Bella
  juno: 'MF3mGyEYCl7XYWbV9V6O', // Elli
  sol: 'ErXwobaYiN019PkySvjV', // Antoni
  atlas: 'VR6AewLTigWG4xSOukaG', // Arnold
  theo: 'onwK4e9ZLuTAKqWW03F9', // Daniel
  isla: 'ThT5KcBeYPX3keUQqHPh', // Dorothy
}

const OPENAI_VOICE_LIST = [
  'alloy',
  'ash',
  'ballad',
  'coral',
  'echo',
  'fable',
  'onyx',
  'nova',
  'sage',
  'shimmer',
  'verse',
]

export function resolveElevenLabsVoiceId(voice: Voice, override?: string): string {
  if (override?.trim()) return override.trim()
  const anyVoice = voice as Voice & { externalId?: string; baseVoiceId?: string; custom?: boolean }
  if (anyVoice.externalId?.trim()) return anyVoice.externalId.trim()
  if (
    anyVoice.baseVoiceId &&
    !ELEVENLABS_VOICE_MAP[anyVoice.baseVoiceId] &&
    anyVoice.baseVoiceId !== 'clone' &&
    !anyVoice.baseVoiceId.startsWith('clone_')
  ) {
    return anyVoice.baseVoiceId
  }
  const configured = useSettingsStore.getState().customApi.voiceId?.trim()
  if (configured) return configured
  // Never silently substitute a wrong speaker for a cloned voice lacking a remote API voice_id
  if (anyVoice.baseVoiceId === 'clone' || voice.id.startsWith('clone_')) {
    throw new ProviderError(
      `Cloned voice "${voice.name}" has no remote API voice ID. Re-clone it via ElevenLabs API in Voice Cloning Studio.`,
      400,
    )
  }
  return (anyVoice.baseVoiceId && ELEVENLABS_VOICE_MAP[anyVoice.baseVoiceId]) || ELEVENLABS_VOICE_MAP[voice.id] || '21m00Tcm4TlvDq8ikWAM'
}

export function getConnectedTTSEngines(): Array<{ providerId: string; name: string; supportsCloning: boolean }> {
  const list: Array<{ providerId: string; name: string; supportsCloning: boolean }> = []
  if (hasElevenLabs()) list.push({ providerId: 'elevenlabs', name: 'ElevenLabs', supportsCloning: true })
  if (hasOpenAI()) list.push({ providerId: 'openai', name: 'OpenAI', supportsCloning: false })
  if (hasAzure()) list.push({ providerId: 'azure', name: 'Azure Speech', supportsCloning: false })
  if (hasGoogle()) list.push({ providerId: 'google', name: 'Google Gemini TTS', supportsCloning: false })
  if (hasCustom()) list.push({ providerId: 'custom', name: 'Custom API', supportsCloning: true })
  return list
}

export function getConnectedNonTtsProviders(): Array<{ id: string; name: string }> {
  const { connections } = useProviderStore.getState()
  const ttsIds = new Set(['elevenlabs', 'openai', 'azure', 'google', 'custom', 'local'])
  return Object.values(connections)
    .filter((conn) => (conn.isConnected || Boolean(conn.apiKey?.trim())) && !ttsIds.has(conn.providerId))
    .map((conn) => ({
      id: conn.providerId,
      name: getProvider(conn.providerId)?.name || conn.providerId,
    }))
}

function defaultModelForTtsProvider(pid: string): string {
  if (pid === 'elevenlabs') return 'eleven_v3'
  if (pid === 'openai') return 'gpt-4o-mini-tts'
  if (pid === 'google') return 'gemini-2.5-flash-preview-tts'
  if (pid === 'azure') return 'en-US-JennyNeural'
  return 'default'
}

function hasTtsCredentials(pid: string): boolean {
  if (pid === 'elevenlabs') return hasElevenLabs()
  if (pid === 'openai') return hasOpenAI()
  if (pid === 'azure') return hasAzure()
  if (pid === 'google') return hasGoogle()
  if (pid === 'custom') return hasCustom()
  return false
}

function getActiveTTSProvider(providerOverride?: string): { providerId: string; connection: any; modelId: string } | null {
  const state = useProviderStore.getState()
  if (providerOverride) {
    const conn = state.getConnection(providerOverride)
    if (hasTtsCredentials(providerOverride)) {
      return {
        providerId: providerOverride,
        connection: conn || { selectedModels: {} },
        modelId: conn?.selectedModels?.tts || defaultModelForTtsProvider(providerOverride),
      }
    }
  }

  const activeModel = state.getActiveModel('tts')
  if (activeModel && hasTtsCredentials(activeModel.providerId)) {
    const connection = state.getConnection(activeModel.providerId)
    return {
      providerId: activeModel.providerId,
      connection: connection || { selectedModels: {} },
      modelId: activeModel.modelId || defaultModelForTtsProvider(activeModel.providerId),
    }
  }

  // Fallback: check connected/configured TTS providers or settingsStore customApi
  for (const pid of ['elevenlabs', 'openai', 'azure', 'google', 'custom'] as const) {
    if (hasTtsCredentials(pid)) {
      const conn = state.getConnection(pid)
      return {
        providerId: pid,
        connection: conn || { selectedModels: {} },
        modelId: conn?.selectedModels?.tts || defaultModelForTtsProvider(pid),
      }
    }
  }

  const { customApi } = useSettingsStore.getState()
  if (customApi.enabled && (customApi.apiKey.trim() || customApi.baseUrl?.trim())) {
    return {
      providerId: customApi.provider,
      connection: { selectedModels: { tts: customApi.model || '' } },
      modelId: customApi.model || defaultModelForTtsProvider(customApi.provider),
    }
  }
  return null
}

// Provider capability helpers
export function getProviderCapabilities() {
  const state = useProviderStore.getState()
  const connected = state.getConnectedProviders()
  const engines = getConnectedTTSEngines()

  return {
    elevenlabs: hasElevenLabs() || connected.some((c) => c.providerId === 'elevenlabs'),
    openai: hasOpenAI() || connected.some((c) => c.providerId === 'openai'),
    azure: hasAzure() || connected.some((c) => c.providerId === 'azure'),
    google: hasGoogle() || connected.some((c) => c.providerId === 'google'),
    custom: hasCustom() || connected.some((c) => c.providerId === 'custom'),
    activeProvider: engines[0]?.providerId || (connected.length > 0 ? connected[0].providerId : null),
  }
}

// Main function to get the TTS engine based on active provider selection
export function getCustomEngine(providerOverride?: string): TTSEngine | null {
  const active = getActiveTTSProvider(providerOverride)
  if (!active) return null

  const { providerId, connection, modelId } = active

  switch (providerId) {
    case 'elevenlabs':
      return hasElevenLabs()
        ? {
            name: 'ElevenLabs',
            providerId: 'elevenlabs',
            available: true,
            speak: (text, voice, settings, options) => {
              const chosenModel = options?.modelId || modelId || 'eleven_v3'
              const prepared = applyPronunciationRules(text, options?.pronunciationRules, 'alias')
              const emotional = applyEmotionToRequest({
                text: prepared,
                emotionId: options?.emotion,
                providerId: 'elevenlabs',
                modelId: chosenModel,
                settings,
                exactFidelity: options?.exactFidelity !== false,
              })
              const remoteVoiceId = resolveElevenLabsVoiceId(voice, options?.voiceIdOverride)
              const dictId = useSettingsStore.getState().pronunciationDictionaryId
              return elevenLabsTts(emotional.text, remoteVoiceId, {
                modelId: chosenModel,
                stability: emotional.settings.stability,
                similarity: emotional.settings.similarity,
                style: emotional.settings.style,
                speed: emotional.settings.speed,
                useSpeakerBoost: true,
                seed: options?.seed,
                outputFormat: options?.outputFormat || 'mp3_44100_192',
                previousText: options?.previousText,
                nextText: options?.nextText,
                pronunciationDictionaryLocators: dictId
                  ? [{ pronunciation_dictionary_id: dictId, version_id: 'latest' }]
                  : undefined,
              })
            },
            speakStream: (text, voice, settings, options, onChunk) => {
              const chosenModel = options?.modelId || modelId || 'eleven_v3'
              const prepared = applyPronunciationRules(text, options?.pronunciationRules, 'alias')
              const emotional = applyEmotionToRequest({
                text: prepared,
                emotionId: options?.emotion,
                providerId: 'elevenlabs',
                modelId: chosenModel,
                settings,
                exactFidelity: options?.exactFidelity !== false,
              })
              const remoteVoiceId = resolveElevenLabsVoiceId(voice, options?.voiceIdOverride)
              return elevenLabsTtsStream(
                emotional.text,
                remoteVoiceId,
                {
                  modelId: chosenModel,
                  stability: emotional.settings.stability,
                  similarity: emotional.settings.similarity,
                  style: emotional.settings.style,
                  speed: emotional.settings.speed,
                  useSpeakerBoost: true,
                  seed: options?.seed,
                  outputFormat: options?.outputFormat || 'mp3_44100_192',
                },
                onChunk,
              )
            },
            speakWithTimestamps: (text, voice, settings, options) => {
              const chosenModel = options?.modelId || modelId || 'eleven_v3'
              const prepared = applyPronunciationRules(text, options?.pronunciationRules, 'alias')
              const emotional = applyEmotionToRequest({
                text: prepared,
                emotionId: options?.emotion,
                providerId: 'elevenlabs',
                modelId: chosenModel,
                settings,
                exactFidelity: options?.exactFidelity !== false,
              })
              const remoteVoiceId = resolveElevenLabsVoiceId(voice, options?.voiceIdOverride)
              return elevenLabsTtsWithTimestamps(emotional.text, remoteVoiceId, {
                modelId: chosenModel,
                stability: emotional.settings.stability,
                similarity: emotional.settings.similarity,
                style: emotional.settings.style,
                speed: emotional.settings.speed,
                useSpeakerBoost: true,
                seed: options?.seed,
                outputFormat: options?.outputFormat || 'mp3_44100_192',
              })
            },
          }
        : null

    case 'openai':
      return hasOpenAI()
        ? {
            name: 'OpenAI',
            providerId: 'openai',
            available: true,
            speak: (text, voice, settings, options) => {
              const chosenModel = options?.modelId || modelId || 'gpt-4o-mini-tts'
              const prepared = applyPronunciationRules(text, options?.pronunciationRules, 'alias')
              const emotional = applyEmotionToRequest({
                text: prepared,
                emotionId: options?.emotion,
                providerId: 'openai',
                modelId: chosenModel,
                settings,
                exactFidelity: options?.exactFidelity !== false,
              })
              const chosenVoice = OPENAI_VOICE_LIST.includes(voice.id)
                ? voice.id
                : options?.voiceIdOverride && OPENAI_VOICE_LIST.includes(options.voiceIdOverride)
                  ? options.voiceIdOverride
                  : 'alloy'
              return openaiTts(emotional.text, chosenVoice, {
                model: chosenModel,
                speed: emotional.settings.speed,
                responseFormat: options?.outputFormat?.startsWith('pcm') ? 'wav' : 'mp3',
                instructions: emotional.instructions,
              })
            },
          }
        : null

    case 'azure':
      return hasAzure()
        ? {
            name: 'Azure',
            providerId: 'azure',
            available: true,
            speak: (text, voice, settings, options) => {
              const emotional = applyEmotionToRequest({
                text,
                emotionId: options?.emotion,
                providerId: 'azure',
                modelId,
                settings,
                exactFidelity: options?.exactFidelity !== false,
              })
              const ssml =
                options?.pronunciationRules?.length
                  ? textToSSML({
                      text: emotional.text,
                      voice,
                      settings: emotional.settings,
                      pronunciationRules: options?.pronunciationRules,
                      audioTagsEnabled: options?.audioTagsEnabled !== false,
                    })
                  : undefined
              return azureTts(
                emotional.text,
                connection.selectedModels?.tts || 'en-US-JennyNeural',
                {
                  rate: Math.round((emotional.settings.speed - 1) * 100),
                  pitch: Math.round((emotional.settings.tone ?? 0) * 50),
                  emotionStyle: emotional.azureStyle,
                },
                ssml,
              )
            },
          }
        : null

    case 'google':
      return hasGoogle()
        ? {
            name: 'Google Gemini TTS',
            providerId: 'google',
            available: true,
            speak: (text, voice, settings, options) => {
              const chosenModel = options?.modelId || modelId || 'gemini-2.5-flash-preview-tts'
              const prepared = applyPronunciationRules(text, options?.pronunciationRules, 'alias')
              const emotional = applyEmotionToRequest({
                text: prepared,
                emotionId: options?.emotion,
                providerId: 'google',
                modelId: chosenModel,
                settings,
                exactFidelity: options?.exactFidelity !== false,
              })
              return googleTts(emotional.text, {
                voice: options?.voiceIdOverride,
                gender: voice.gender,
                model: chosenModel,
                emotionPrompt: emotional.instructions,
              })
            },
          }
        : null

    case 'custom':
      return hasCustom()
        ? {
            name: 'Custom API',
            providerId: 'custom',
            available: true,
            speak: (text, voice, settings, options) => {
              const prepared = applyPronunciationRules(text, options?.pronunciationRules, 'alias')
              const anyVoice = voice as Voice & { externalId?: string; baseVoiceId?: string }
              return customTts(prepared, {
                voice: options?.voiceIdOverride || anyVoice.externalId || anyVoice.baseVoiceId || voice.id,
                model: options?.modelId || modelId,
                speed: settings.speed,
                pitch: settings.tone ?? 0,
                emotion: options?.emotion,
              })
            },
          }
        : null

    default:
      return null
  }
}

// Re-export all provider functions for advanced use
export { elevenLabsTts, getElevenLabsKey, hasElevenLabs } from '@/lib/elevenlabs'
export { openaiTts, getOpenAIKey, hasOpenAI } from '@/lib/openai'
export { azureTts, getAzureConfig, hasAzure } from '@/lib/azure'
export { googleTts, getGoogleKey, hasGoogle } from '@/lib/google'
export { customTts, hasCustom } from '@/lib/custom'
