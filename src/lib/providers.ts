// After Flows Providers Index
// Re-exports all supported TTS/STT/voice providers

export {
  elevenLabsTts,
  listElevenLabsVoices,
  cloneElevenLabsVoice,
  deleteElevenLabsVoice,
  designElevenLabsVoice,
  saveDesignedVoice,
  speechToSpeechElevenLabs,
  isolateAudioElevenLabs,
  generateSfxElevenLabs,
  generateMusicElevenLabs,
  transcribeElevenLabs,
  createDubbing,
  getDubbing,
  downloadDubbing,
  listElevenLabsModels,
  getElevenLabsSubscription,
  hasElevenLabs,
  getElevenLabsKey,
  base64AudioToBlob,
  fileToBase64,
} from './elevenlabs'

export {
  openaiTts,
  openaiTranscribe,
  openaiTranslate,
  openaiGenerateSfx,
  hasOpenAI,
  getOpenAIKey,
} from './openai'

export {
  azureTts,
  azureTranscribe,
  hasAzure,
  getAzureConfig,
} from './azure'

export {
  customTts,
  customTranscribe,
  hasCustom,
  getCustomConfig,
} from './custom'

// Unified provider interface for the UI
export interface Provider {
  id: string
  name: string
  description: string
  requiresApiKey: boolean
  features: ProviderFeature[]
}

export type ProviderFeature =
  | 'tts'
  | 'voice-cloning'
  | 'voice-design'
  | 'speech-to-speech'
  | 'audio-isolation'
  | 'sfx'
  | 'music'
  | 'transcription'
  | 'dubbing'
  | 'models'

export const PROVIDERS: Provider[] = [
  {
    id: 'elevenlabs',
    name: 'ElevenLabs',
    description:
      'Industry-leading multilingual TTS, voice cloning, voice design, speech-to-speech, dubbing, SFX, music and transcription.',
    requiresApiKey: true,
    features: [
      'tts',
      'voice-cloning',
      'voice-design',
      'speech-to-speech',
      'audio-isolation',
      'sfx',
      'music',
      'transcription',
      'dubbing',
      'models',
    ],
  },
  {
    id: 'openai',
    name: 'OpenAI',
    description: 'OpenAI TTS (6 voices), Whisper transcription, and audio translation.',
    requiresApiKey: true,
    features: ['tts', 'transcription'],
  },
  {
    id: 'azure',
    name: 'Azure Speech',
    description: 'Microsoft Azure Cognitive Services with neural voices, real-time TTS, and batch transcription.',
    requiresApiKey: true,
    features: ['tts', 'transcription'],
  },
  {
    id: 'custom',
    name: 'Custom Endpoint',
    description: 'Any OpenAI-compatible TTS/STT endpoint (local, self-hosted, LiteLLM, vLLM, etc.).',
    requiresApiKey: false,
    features: ['tts', 'transcription'],
  },
  {
    id: 'device',
    name: 'Device Voices',
    description: 'Your browser and OS built-in voices. Free, offline, no API key.',
    requiresApiKey: false,
    features: ['tts'],
  },
  {
    id: 'neural',
    name: 'Local Neural (Kokoro)',
    description: 'Open-source on-device neural TTS running in WebAssembly. English voices only.',
    requiresApiKey: false,
    features: ['tts'],
  },
]

export function getProvider(id: string): Provider | undefined {
  return PROVIDERS.find((p) => p.id === id)
}

export async function getAvailableProviders(): Promise<Provider[]> {
  // This is a synchronous check; actual key validation happens at request time
  // Using dynamic import to avoid circular dependency
  let customApi: any = { apiKey: '' }
  try {
    const { useSettingsStore } = await import('@/stores/settings')
    const store = useSettingsStore.getState()
    customApi = store.customApi
  } catch {
    // ignore
  }

  return PROVIDERS.map((provider) => {
    if (provider.id === 'custom') {
      return {
        ...provider,
        requiresApiKey: Boolean(customApi.apiKey),
      }
    }
    return provider
  })
}