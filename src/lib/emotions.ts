import type { SpeechSettings } from '@/lib/tts'

export type EmotionId =
  | 'neutral'
  | 'happy'
  | 'cry'
  | 'sad'
  | 'angry'
  | 'excited'
  | 'whisper'
  | 'laughing'
  | 'scared'
  | 'calm'
  | 'dramatic'
  | 'surprised'

export interface EmotionPreset {
  id: EmotionId
  label: string
  tagline: string
  v3Tag: string
  v3OpeningTags: string
  azureStyle?: string
  openaiInstruction: string
  voiceSettings: {
    stability: number
    similarity: number
    style: number
    speed: number
  }
  sampleLine: string
  cloningTip: string
}

export const VOICE_EMOTIONS: EmotionPreset[] = [
  {
    id: 'neutral',
    label: 'Natural',
    tagline: '100% baseline match to original voice',
    v3Tag: '',
    v3OpeningTags: '',
    azureStyle: undefined,
    openaiInstruction: 'Speak naturally, clearly, and evenly in a balanced tone matching the speaker identity.',
    voiceSettings: { stability: 0.5, similarity: 0.96, style: 0, speed: 1 },
    sampleLine: 'Every word stays faithful to the original voice with crisp, natural clarity.',
    cloningTip: 'Record 15–30 seconds of clean conversational speech at normal volume.',
  },
  {
    id: 'happy',
    label: 'Happy',
    tagline: 'Bright, cheerful, smiling warmth',
    v3Tag: '[happy]',
    v3OpeningTags: '[happy]',
    azureStyle: 'cheerful',
    openaiInstruction: 'Speak with genuine happiness, bright warm energy, and an audible smile.',
    voiceSettings: { stability: 0.42, similarity: 0.94, style: 0.35, speed: 1.04 },
    sampleLine: 'I cannot believe this actually worked — this is honestly the best news all week!',
    cloningTip: 'Smile while recording a joyful story so the model captures natural warmth.',
  },
  {
    id: 'cry',
    label: 'Cry',
    tagline: 'Tearful, sobbing, trembling heartbreak',
    v3Tag: '[crying]',
    v3OpeningTags: '[sorrowful] [crying]',
    azureStyle: 'sad',
    openaiInstruction: 'Deliver in a deeply emotional, tearful, crying voice with trembling breath and sorrow.',
    voiceSettings: { stability: 0.32, similarity: 0.94, style: 0.52, speed: 0.91 },
    sampleLine: 'I really tried to hold it together... I just never thought it would end like this.',
    cloningTip: 'Include soft shaky breaths and slow emotional phrasing in your reference clip.',
  },
  {
    id: 'sad',
    label: 'Sad',
    tagline: 'Low, quiet, melancholic reflection',
    v3Tag: '[sad]',
    v3OpeningTags: '[sad]',
    azureStyle: 'sad',
    openaiInstruction: 'Speak softly in a somber, melancholic, low-energy voice filled with regret.',
    voiceSettings: { stability: 0.38, similarity: 0.95, style: 0.34, speed: 0.92 },
    sampleLine: 'The room feels too quiet tonight, and nothing quite sounds the same anymore.',
    cloningTip: 'Lower your pitch slightly and slow down your cadence with soft sighs.',
  },
  {
    id: 'angry',
    label: 'Angry',
    tagline: 'Sharp, intense, forceful frustration',
    v3Tag: '[angry]',
    v3OpeningTags: '[angry]',
    azureStyle: 'angry',
    openaiInstruction: 'Speak in a sharp, stern, intensely frustrated and angry tone with strong emphasis.',
    voiceSettings: { stability: 0.34, similarity: 0.94, style: 0.55, speed: 1.06 },
    sampleLine: 'Stop making excuses right now! We talked about this three times already!',
    cloningTip: 'Record firm, sharp emphasis (without clipping the microphone) for high vocal punch.',
  },
  {
    id: 'excited',
    label: 'Excited',
    tagline: 'High-energy, enthusiastic, fast momentum',
    v3Tag: '[excited]',
    v3OpeningTags: '[excited]',
    azureStyle: 'excited',
    openaiInstruction: 'Speak with infectious excitement, fast dynamic energy, and enthusiastic emphasis.',
    voiceSettings: { stability: 0.35, similarity: 0.94, style: 0.52, speed: 1.09 },
    sampleLine: 'Wait until you hear what just happened — everything changed in thirty seconds flat!',
    cloningTip: 'Raise energy and vary pitch upward when recording your upbeat sample.',
  },
  {
    id: 'whisper',
    label: 'Whisper',
    tagline: 'Hushed, close-mic secret intimacy',
    v3Tag: '[whispers]',
    v3OpeningTags: '[whispers]',
    azureStyle: 'whispering',
    openaiInstruction: 'Whisper softly as if leaning close to share a quiet secret without being overheard.',
    voiceSettings: { stability: 0.48, similarity: 0.95, style: 0.2, speed: 0.94 },
    sampleLine: 'Keep your voice down... nobody else in this building knows what we found yet.',
    cloningTip: 'Record close to the mic in a quiet room using genuine hushed breathy speech.',
  },
  {
    id: 'laughing',
    label: 'Laughing',
    tagline: 'Amused, chuckling, playful humor',
    v3Tag: '[laughs]',
    v3OpeningTags: '[laughs]',
    azureStyle: 'cheerful',
    openaiInstruction: 'Speak while smiling and warmly laughing lightly between words with playful amusement.',
    voiceSettings: { stability: 0.34, similarity: 0.93, style: 0.45, speed: 1.03 },
    sampleLine: 'Wait, wait — are you seriously telling me that actually worked on the very first try?',
    cloningTip: 'Include real natural chuckles before or during a sentence in one sample.',
  },
  {
    id: 'scared',
    label: 'Scared',
    tagline: 'Anxious, breathless, tense urgency',
    v3Tag: '[scared]',
    v3OpeningTags: '[nervous] [scared]',
    azureStyle: 'terrified',
    openaiInstruction: 'Speak in an anxious, breathless, fearful tone with nervous urgency.',
    voiceSettings: { stability: 0.3, similarity: 0.94, style: 0.45, speed: 1.05 },
    sampleLine: 'Did you hear that sound outside the door? Something is moving down the hallway...',
    cloningTip: 'Capture tense, slightly shaky inhalations and quick nervous pacing.',
  },
  {
    id: 'calm',
    label: 'Calm',
    tagline: 'Gentle, reassuring, unhurried stillness',
    v3Tag: '[calm]',
    v3OpeningTags: '[calm]',
    azureStyle: 'calm',
    openaiInstruction: 'Speak in a deeply soothing, calm, unhurried, reassuring tone.',
    voiceSettings: { stability: 0.72, similarity: 0.96, style: 0.08, speed: 0.93 },
    sampleLine: 'Take a slow breath in. Everything is handled, and you have all the time you need.',
    cloningTip: 'Record slow, even, relaxed breathing and smooth steady pacing.',
  },
  {
    id: 'dramatic',
    label: 'Dramatic',
    tagline: 'Cinematic, trailer-grade intensity',
    v3Tag: '[dramatically]',
    v3OpeningTags: '[dramatically]',
    azureStyle: 'shouting',
    openaiInstruction: 'Deliver with cinematic dramatic weight, deliberate pauses, and commanding intensity.',
    voiceSettings: { stability: 0.38, similarity: 0.95, style: 0.56, speed: 0.95 },
    sampleLine: 'In one single night, the entire city realized nothing would ever be the same again.',
    cloningTip: 'Record resonant, slow, emphasized narration with deliberate dramatic pauses.',
  },
  {
    id: 'surprised',
    label: 'Surprised',
    tagline: 'Shocked, wide-eyed disbelief',
    v3Tag: '[surprised]',
    v3OpeningTags: '[gasps] [surprised]',
    azureStyle: 'excited',
    openaiInstruction: 'Speak in genuine astonishment and sudden shocked disbelief.',
    voiceSettings: { stability: 0.34, similarity: 0.94, style: 0.44, speed: 1.04 },
    sampleLine: 'Hold on — you built this entire studio in a single evening?! No way!',
    cloningTip: 'Use quick rising inflection and authentic gasp reactions in a sample clip.',
  },
]

export function getEmotionPreset(emotionId?: string): EmotionPreset {
  return VOICE_EMOTIONS.find((e) => e.id === emotionId) ?? VOICE_EMOTIONS[0]
}

export interface EmotionApplyResult {
  text: string
  instructions?: string
  azureStyle?: string
  settings: SpeechSettings
  emotion: EmotionPreset
}

/**
 * Prepares API text, provider-specific emotion instructions, and calibrated voice settings
 * without corrupting text on non-tag models or drifting away from the target voice identity.
 */
export function applyEmotionToRequest(params: {
  text: string
  emotionId?: string
  providerId?: string
  modelId?: string
  settings: SpeechSettings
  exactFidelity?: boolean
}): EmotionApplyResult {
  const { text, emotionId = 'neutral', providerId, modelId, settings, exactFidelity = true } = params
  const preset = getEmotionPreset(emotionId)

  // Always preserve user's natural neutral text verbatim with zero mutation
  if (preset.id === 'neutral') {
    return {
      text,
      settings: exactFidelity
        ? {
            ...settings,
            similarity: Math.max(settings.similarity, 0.92),
          }
        : settings,
      emotion: preset,
    }
  }

  let outText = text
  let instructions: string | undefined
  let azureStyle: string | undefined

  const effectiveSettings: SpeechSettings = {
    ...settings,
    similarity: exactFidelity
      ? Math.max(settings.similarity, preset.voiceSettings.similarity)
      : settings.similarity,
  }

  // Use preset expressive settings cleanly when user sliders are still near baseline
  if (Math.abs(settings.stability - 0.5) < 0.04) {
    effectiveSettings.stability = preset.voiceSettings.stability
  }
  if (settings.style <= 0.08) {
    effectiveSettings.style = preset.voiceSettings.style
  }
  if (Math.abs(settings.speed - 1) < 0.03) {
    effectiveSettings.speed = preset.voiceSettings.speed
  }

  if (providerId === 'elevenlabs') {
    if (modelId === 'eleven_v3' && preset.v3OpeningTags) {
      const trimmed = text.trimStart()
      // Avoid duplicating if the user already started their line with a bracketed audio tag
      if (!trimmed.startsWith('[')) {
        outText = `${preset.v3OpeningTags} ${text}`
      }
    }
    // Note: For non-v3 models (eleven_multilingual_v2, turbo, flash), never inject [bracket] text
    // because those models read brackets literally; emotion is driven via calibrated voice_settings.
  } else if (providerId === 'openai') {
    if (!modelId || modelId === 'gpt-4o-mini-tts') {
      instructions = preset.openaiInstruction
    }
  } else if (providerId === 'google') {
    instructions = preset.openaiInstruction
  } else if (providerId === 'azure') {
    azureStyle = preset.azureStyle
  }

  return {
    text: outText,
    instructions,
    azureStyle,
    settings: effectiveSettings,
    emotion: preset,
  }
}

export function formatCloneEmotionLabels(params: {
  accent?: string
  gender?: string
  useCase?: string
  primaryEmotion?: EmotionId
  supportedEmotions?: EmotionId[]
}): Record<string, string> {
  const labels: Record<string, string> = {}
  if (params.accent?.trim()) labels.accent = params.accent.trim()
  if (params.gender?.trim()) labels.gender = params.gender.trim()
  if (params.useCase?.trim()) labels.use_case = params.useCase.trim()
  if (params.primaryEmotion && params.primaryEmotion !== 'neutral') {
    labels.emotion = params.primaryEmotion
  }
  const unique = Array.from(new Set(params.supportedEmotions ?? []))
  if (unique.length > 0) {
    labels.emotions = unique.join(', ')
  }
  return labels
}
