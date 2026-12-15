import type { Voice } from '@/data/voices'
import { concatAudioBlobsToWav, createSilenceWav } from '@/lib/audio'

export interface SpeechSettings {
  speed: number
  stability: number
  similarity: number
  style: number
  tone: number
}

export interface AudioTag {
  tag: string
  description: string
  ssml?: string // SSML equivalent for providers that support it
}

export interface PronunciationRule {
  word: string
  phonemes: string
  alias?: string
  type?: 'phoneme' | 'alias'
  locale?: string
}

export interface SSMLOptions {
  text: string
  voice?: Voice
  settings?: SpeechSettings
  pronunciationRules?: PronunciationRule[]
  audioTagsEnabled?: boolean
}

export function applyPronunciationRules(
  text: string,
  rules: PronunciationRule[] = [],
  mode: 'alias' | 'phonetic' = 'alias',
): string {
  if (!rules || rules.length === 0) return text
  let out = text
  for (const rule of rules) {
    const escaped = rule.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    if (!escaped) continue
    const regex = new RegExp(`\\b${escaped}\\b`, 'gi')
    if (mode === 'alias') {
      const replacement = rule.alias?.trim() || (rule.type === 'alias' ? rule.phonemes : '')
      if (replacement) {
        out = out.replace(regex, replacement)
      }
    } else if (rule.alias?.trim()) {
      out = out.replace(regex, rule.alias.trim())
    }
  }
  return out
}

export const AUDIO_TAGS: AudioTag[] = [
  { tag: '[laugh]', description: 'Light laughter', ssml: '<break time="300ms"/><prosody pitch="+10%" rate="110%">haha</prosody><break time="200ms"/>' },
  { tag: '[laughs]', description: 'Continued laughter', ssml: '<break time="300ms"/><prosody pitch="+15%" rate="115%">hahaha</prosody><break time="300ms"/>' },
  { tag: '[happy]', description: 'Happy, bright smiling delivery (Eleven v3)', ssml: '<prosody pitch="+8%" rate="104%">' },
  { tag: '[crying]', description: 'Tearful crying emotion (Eleven v3)', ssml: '<prosody pitch="-6%" rate="88%">' },
  { tag: '[sorrowful]', description: 'Deep sorrowful emotion (Eleven v3)', ssml: '<prosody pitch="-8%" rate="88%">' },
  { tag: '[sad]', description: 'Sad, somber tone (Eleven v3)', ssml: '<prosody pitch="-6%" rate="90%">' },
  { tag: '[angry]', description: 'Angry, sharp forceful tone (Eleven v3)', ssml: '<prosody pitch="+10%" rate="108%">' },
  { tag: '[scared]', description: 'Scared, nervous tension (Eleven v3)', ssml: '<prosody pitch="+12%" rate="106%">' },
  { tag: '[calm]', description: 'Calm, gentle soothing tone (Eleven v3)', ssml: '<prosody pitch="-4%" rate="92%">' },
  { tag: '[surprised]', description: 'Surprised, astonished tone (Eleven v3)', ssml: '<prosody pitch="+14%" rate="106%">' },
  { tag: '[dramatically]', description: 'Dramatic cinematic delivery (Eleven v3)', ssml: '<prosody pitch="-4%" rate="94%">' },
  { tag: '[whispers]', description: 'Whispered intimacy (Eleven v3)', ssml: '<prosody volume="x-soft" rate="90%">' },
  { tag: '[sigh]', description: 'Exhale/sigh', ssml: '<break time="400ms"/><prosody pitch="-20%" rate="80%">hhh</prosody><break time="300ms"/>' },
  { tag: '[cough]', description: 'Cough', ssml: '<break time="200ms"/><prosody pitch="-30%" rate="60%">cough</prosody><break time="300ms"/>' },
  { tag: '[sniff]', description: 'Sniff', ssml: '<break time="150ms"/><prosody pitch="+20%" rate="130%">sniff</prosody><break time="150ms"/>' },
  { tag: '[gasp]', description: 'Sharp intake of breath', ssml: '<break time="200ms"/><prosody pitch="+30%" rate="140%">gasp</prosody><break time="200ms"/>' },
  { tag: '[pause]', description: 'Brief pause', ssml: '<break time="500ms"/>' },
  { tag: '[longpause]', description: 'Long pause', ssml: '<break time="1000ms"/>' },
  { tag: '[hesitation]', description: 'Hesitation sound', ssml: '<break time="300ms"/><prosody rate="70%">um</prosody><break time="200ms"/>' },
  { tag: '[whisper]', description: 'Whispered speech (until [normal])', ssml: '<prosody volume="x-soft" rate="90%">' },
  { tag: '[normal]', description: 'Return to normal voice', ssml: '</prosody>' },
  { tag: '[shout]', description: 'Shouted speech (until [normal])', ssml: '<prosody volume="x-loud" pitch="+20%" rate="110%">' },
  { tag: '[sing]', description: 'Singing style (until [normal])', ssml: '<prosody pitch="+10%" rate="90%"><emphasis level="moderate">' },
  { tag: '[sarcastically]', description: 'Sarcastic tone (Eleven v3)', ssml: '<prosody pitch="-5%" rate="94%">' },
  { tag: '[excited]', description: 'Excited tone (Eleven v3)', ssml: '<prosody pitch="+14%" rate="112%">' },
]

export const AUDIO_TAG_PAIRS = [
  { open: '[whisper]', close: '[normal]' },
  { open: '[shout]', close: '[normal]' },
  { open: '[sing]', close: '[normal]' },
]

export function applyAudioTags(text: string): string {
  let result = text
  for (const tag of AUDIO_TAGS) {
    const regex = new RegExp(tag.tag.replace(/[[\]]/g, '\\$&'), 'gi')
    result = result.replace(regex, '')
  }
  return result
}

export function hasAudioTags(text: string): boolean {
  return AUDIO_TAGS.some((tag) => new RegExp(tag.tag.replace(/[[\]]/g, '\\$&'), 'i').test(text))
}

export function textToSSML(options: SSMLOptions): string {
  const { text, voice, settings, pronunciationRules = [], audioTagsEnabled = true } = options
  let processedText = text

  // Apply pronunciation rules
  if (pronunciationRules.length > 0) {
    for (const rule of pronunciationRules) {
      const regex = new RegExp(`\\b${rule.word.replace(/[.*+?^${}()|[\\]\\]/g, '\\$&')}\\b`, 'gi')
      const phonemeTag = `<phoneme alphabet="ipa" ph="${rule.phonemes}">${rule.word}</phoneme>`
      processedText = processedText.replace(regex, phonemeTag)
    }
  }

  // Process audio tags to SSML
  if (audioTagsEnabled && hasAudioTags(processedText)) {
    processedText = processAudioTagsToSSML(processedText)
  }

  // Escape XML special characters (but preserve our SSML tags)
  processedText = escapeForSSML(processedText)

  const rate = settings?.speed ?? 1
  const pitch = settings?.tone ?? 0
  const volume = 1

  // Build SSML
  const lang = voice?.locale ?? 'en-US'
  const voiceName = voice?.name ?? 'default'

  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${lang}">
  <voice name="${voiceName}">
    <prosody rate="${(rate - 1) * 100}%" pitch="${pitch * 50}%" volume="${volume}">
      ${processedText}
    </prosody>
  </voice>
</speak>`
}

function processAudioTagsToSSML(text: string): string {
  let result = text

  // Handle paired tags first (whisper, shout, sing)
  for (const pair of AUDIO_TAG_PAIRS) {
    const openRegex = new RegExp(pair.open.replace(/[[\]]/g, '\\$&'), 'gi')
    const closeRegex = new RegExp(pair.close.replace(/[[\]]/g, '\\$&'), 'gi')

    const openTag = AUDIO_TAGS.find(t => t.tag === pair.open)?.ssml || ''
    const closeTag = AUDIO_TAGS.find(t => t.tag === pair.close)?.ssml || ''

    if (openTag && closeTag) {
      // Replace open tag
      result = result.replace(openRegex, openTag)
      // Replace close tag
      result = result.replace(closeRegex, closeTag)
    }
  }

  // Handle standalone tags
  for (const tag of AUDIO_TAGS) {
    if (AUDIO_TAG_PAIRS.some(p => p.open === tag.tag || p.close === tag.tag)) continue
    if (!tag.ssml) continue
    const regex = new RegExp(tag.tag.replace(/[[\]]/g, '\\$&'), 'gi')
    result = result.replace(regex, tag.ssml)
  }

  return result
}

function escapeForSSML(text: string): string {
  // Protect existing SSML tags
  const protectedTags: string[] = []
  let protectedText = text.replace(/<[^>]+>/g, (match) => {
    protectedTags.push(match)
    return `__SSML_TAG_${protectedTags.length - 1}__`
  })

  // Escape XML special chars
  protectedText = protectedText
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')

  // Restore SSML tags
  protectedTags.forEach((tag, index) => {
    protectedText = protectedText.replace(`__SSML_TAG_${index}__`, tag)
  })

  return protectedText
}

export const defaultSpeechSettings: SpeechSettings = {
  speed: 1,
  stability: 0.55,
  similarity: 0.75,
  style: 0.35,
  tone: 0,
}

export type SpeakHandlers = {
  onStart?: () => void
  onBoundary?: (charIndex: number) => void
  onEnd?: () => void
  onError?: (message: string) => void
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max)

export function pickSystemVoice(
  voices: SpeechSynthesisVoice[],
  voice: Voice,
): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null

  const targetLocale = voice.locale.toLowerCase().replace('_', '-')
  const targetLanguage = targetLocale.split('-')[0]
  const exact = voices.filter(
    (item) => item.lang.toLowerCase().replace('_', '-') === targetLocale,
  )
  const languageMatches = voices.filter((item) =>
    item.lang.toLowerCase().replace('_', '-').startsWith(targetLanguage),
  )
  const pool = exact.length > 0 ? exact : languageMatches
  const hinted = pool.find((item) =>
    voice.systemHints.some((hint) =>
      item.name.toLowerCase().includes(hint.toLowerCase()),
    ),
  )

  return hinted ?? pool[0] ?? voices[0] ?? null
}

export interface SpeechSegment {
  type: 'speech' | 'pause'
  text?: string
  pauseMs?: number
  rateMult?: number
  pitchDelta?: number
  volume?: number
}

export function parseAudioTagSegments(text: string): SpeechSegment[] {
  const tokenRegex =
    /(\[laugh\]|\[laughs\]|\[sigh\]|\[cough\]|\[sniff\]|\[gasp\]|\[pause\]|\[longpause\]|\[hesitation\]|\[whisper\]|\[normal\]|\[shout\]|\[sing\]|\[sarcastically\]|\[excited\]|<break\s+time=["'](\d+)(ms|s)["']\s*\/?>)/gi
  const segments: SpeechSegment[] = []
  let lastIndex = 0
  let mode: 'normal' | 'whisper' | 'shout' | 'sing' | 'sarcastically' | 'excited' = 'normal'

  const getStyle = () => {
    switch (mode) {
      case 'whisper':
        return { rateMult: 0.9, pitchDelta: -0.08, volume: 0.45 }
      case 'shout':
        return { rateMult: 1.08, pitchDelta: 0.18, volume: 1 }
      case 'sing':
        return { rateMult: 0.88, pitchDelta: 0.12, volume: 0.95 }
      case 'sarcastically':
        return { rateMult: 0.93, pitchDelta: -0.05, volume: 0.9 }
      case 'excited':
        return { rateMult: 1.12, pitchDelta: 0.14, volume: 1 }
      default:
        return { rateMult: 1, pitchDelta: 0, volume: 1 }
    }
  }

  let match: RegExpExecArray | null
  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      const chunk = text.slice(lastIndex, match.index).replace(/<[^>]+>/g, '').trim()
      if (chunk) {
        segments.push({ type: 'speech', text: chunk, ...getStyle() })
      }
    }
    const raw = match[0].toLowerCase()
    if (raw === '[pause]') segments.push({ type: 'pause', pauseMs: 500 })
    else if (raw === '[longpause]') segments.push({ type: 'pause', pauseMs: 1100 })
    else if (raw.startsWith('<break')) {
      const val = Number(match[2] || 400)
      const unit = (match[3] || 'ms').toLowerCase()
      segments.push({ type: 'pause', pauseMs: unit === 's' ? val * 1000 : val })
    } else if (raw === '[whisper]') mode = 'whisper'
    else if (raw === '[shout]') mode = 'shout'
    else if (raw === '[sing]') mode = 'sing'
    else if (raw === '[sarcastically]') mode = 'sarcastically'
    else if (raw === '[excited]') mode = 'excited'
    else if (raw === '[normal]') mode = 'normal'
    else if (raw === '[laugh]') segments.push({ type: 'speech', text: 'haha', rateMult: 1.12, pitchDelta: 0.1, volume: 0.9 })
    else if (raw === '[laughs]') segments.push({ type: 'speech', text: 'ha ha ha', rateMult: 1.15, pitchDelta: 0.14, volume: 0.9 })
    else if (raw === '[hesitation]') segments.push({ type: 'speech', text: 'um...', rateMult: 0.78, pitchDelta: -0.05, volume: 0.85 })
    else if (raw === '[sigh]') segments.push({ type: 'pause', pauseMs: 420 })
    else if (raw === '[gasp]') segments.push({ type: 'pause', pauseMs: 250 })
    lastIndex = match.index + match[0].length
  }

  if (lastIndex < text.length) {
    const tail = text.slice(lastIndex).replace(/<[^>]+>/g, '').trim()
    if (tail) {
      segments.push({ type: 'speech', text: tail, ...getStyle() })
    }
  }
  return segments
}

export function speakWithDevice(
  text: string,
  voice: Voice,
  settings: SpeechSettings,
  handlers: SpeakHandlers = {},
  pronunciationRules: PronunciationRule[] = [],
): Promise<void> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    const message = 'This browser does not support the Web Speech API.'
    handlers.onError?.(message)
    return Promise.reject(new Error(message))
  }

  const normalized = applyPronunciationRules(text.trim(), pronunciationRules, 'alias')
  const segments = hasAudioTags(normalized) || /<break\s/i.test(normalized)
    ? parseAudioTagSegments(normalized)
    : [{ type: 'speech' as const, text: applyAudioTags(normalized), rateMult: 1, pitchDelta: 0, volume: 1 }]

  const hasSpoken = segments.some((s) => s.type === 'speech' && s.text)
  if (!hasSpoken) {
    const message = 'Add some text first.'
    handlers.onError?.(message)
    return Promise.reject(new Error(message))
  }

  const synth = window.speechSynthesis
  synth.cancel()
  const systemVoice = pickSystemVoice(synth.getVoices(), voice)

  return new Promise((resolve) => {
    let idx = 0
    let finished = false

    const finishAll = () => {
      if (finished) return
      finished = true
      handlers.onEnd?.()
      resolve()
    }

    const next = () => {
      if (finished) return
      if (idx >= segments.length) {
        finishAll()
        return
      }
      const seg = segments[idx++]
      if (seg.type === 'pause') {
        window.setTimeout(next, seg.pauseMs || 450)
        return
      }
      if (!seg.text) {
        next()
        return
      }
      const utterance = new SpeechSynthesisUtterance(seg.text)
      if (systemVoice) utterance.voice = systemVoice
      utterance.lang = voice.locale
      utterance.rate = clamp(
        voice.rate * settings.speed * (seg.rateMult ?? 1) * (1 + (settings.style - 0.5) * 0.06),
        0.5,
        2,
      )
      utterance.pitch = clamp(
        voice.pitch + settings.tone * 0.25 + (seg.pitchDelta ?? 0) + (settings.style - 0.5) * 0.08,
        0.5,
        2,
      )
      utterance.volume = clamp(seg.volume ?? 1, 0.1, 1)

      if (idx === 1) utterance.onstart = () => handlers.onStart?.()
      utterance.onboundary = (event) => handlers.onBoundary?.(event.charIndex)
      utterance.onend = () => next()
      utterance.onerror = (event) => {
        if (event.error === 'canceled' || event.error === 'interrupted') {
          finishAll()
          return
        }
        const message =
          event.error === 'not-allowed'
            ? 'Your browser blocked audio. Click the page and try again.'
            : `Speech playback failed (${event.error || 'unknown error'}).`
        handlers.onError?.(message)
        finishAll()
      }
      synth.speak(utterance)
    }

    next()
  })
}

export function stopSpeaking() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel()
  }
}

export function isNeuralVoice(voice: Voice) {
  return Boolean(voice.kokoroId) && voice.locale.startsWith('en')
}

let neuralEngine: Promise<import('kokoro-web').KokoroTTSInstance> | null = null

export type NeuralProgress = {
  label: string
  percent: number
}

export async function loadNeuralEngine(
  onProgress?: (progress: NeuralProgress) => void,
) {
  if (neuralEngine) {
    onProgress?.({ label: 'Using the local model already in memory', percent: 100 })
    return neuralEngine
  }

  onProgress?.({ label: 'Downloading the open voice model', percent: 4 })

  const module = await import('kokoro-web')
  const loadPromise = module.KokoroTTS.from_pretrained(
    'onnx-community/Kokoro-82M-v1.0-ONNX',
    {
      dtype: 'q8',
      device: 'wasm',
      progress_callback: (event) => {
        const progress = Math.round((event.progress ?? 0) * 100)
        const file = event.file?.split('/').pop()
        onProgress?.({
          label: file
            ? `Fetching ${file}`
            : 'Preparing the on-device model',
          percent: Math.max(4, Math.min(96, progress)),
        })
      },
    },
  )

  neuralEngine = loadPromise.catch((error) => {
    neuralEngine = null
    throw error
  })

  return neuralEngine
}

export async function generateNeuralAudio(
  text: string,
  voice: Voice,
  settings: SpeechSettings,
  onProgress?: (progress: NeuralProgress) => void,
  pronunciationRules: PronunciationRule[] = [],
) {
  if (!voice.kokoroId) {
    throw new Error('This voice is only available through your device engine.')
  }
  if (text.trim().length === 0) {
    throw new Error('Add some text first.')
  }
  if (text.length > 520) {
    throw new Error('The local neural model works best under 520 characters.')
  }

  const normalized = applyPronunciationRules(text.trim(), pronunciationRules, 'alias')
  const engine = await loadNeuralEngine(onProgress)
  const useSegments = hasAudioTags(normalized) || /<break\s/i.test(normalized)

  if (!useSegments) {
    const cleanText = applyAudioTags(normalized)
    onProgress?.({ label: 'Generating your voice', percent: 97 })
    const audio = await engine.generate(cleanText, {
      voice: voice.kokoroId,
      speed: settings.speed,
    })
    onProgress?.({ label: 'Ready', percent: 100 })
    const blob = audio.toBlob()
    return {
      blob,
      url: URL.createObjectURL(blob),
      duration: audio.audio.length / audio.sampling_rate,
    }
  }

  const segments = parseAudioTagSegments(normalized)
  const blobs: Blob[] = []
  let totalDuration = 0
  onProgress?.({ label: 'Synthesizing tagged segments', percent: 94 })

  for (const seg of segments) {
    if (seg.type === 'pause') {
      const sec = (seg.pauseMs ?? 450) / 1000
      blobs.push(createSilenceWav(sec))
      totalDuration += sec
    } else if (seg.text) {
      const audio = await engine.generate(seg.text, {
        voice: voice.kokoroId,
        speed: clamp(settings.speed * (seg.rateMult ?? 1), 0.5, 1.8),
      })
      blobs.push(audio.toBlob())
      totalDuration += audio.audio.length / audio.sampling_rate
    }
  }

  const merged = await concatAudioBlobsToWav(blobs, 0.04)
  onProgress?.({ label: 'Ready', percent: 100 })
  return {
    blob: merged.blob,
    url: URL.createObjectURL(merged.blob),
    duration: merged.duration || totalDuration,
  }
}

export function estimateSpeechDuration(text: string, speed = 1) {
  const words = text.trim().split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.round((words / 2.7) / speed))
}

export function formatDuration(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const whole = Math.floor(seconds)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

// SSML to provider-specific format converters
export function ssmlToElevenLabs(ssml: string): { text: string; voice_settings?: any } {
  // Extract text from SSML for ElevenLabs (they use voice_settings instead of SSML)
  const textMatch = ssml.match(/<speak[^>]*>([\s\S]*?)<\/speak>/)
  const text = textMatch ? textMatch[1].replace(/<[^>]+>/g, '').trim() : ssml

  const stabilityMatch = ssml.match(/stability["\s:=]+([0-9.]+)/)
  const similarityMatch = ssml.match(/similarity["\s:=]+([0-9.]+)/)
  const styleMatch = ssml.match(/style["\s:=]+([0-9.]+)/)

  return {
    text,
    voice_settings: {
      stability: stabilityMatch ? parseFloat(stabilityMatch[1]) : 0.5,
      similarity_boost: similarityMatch ? parseFloat(similarityMatch[1]) : 0.75,
      style: styleMatch ? parseFloat(styleMatch[1]) : 0,
      use_speaker_boost: true,
    },
  }
}

export function ssmlToOpenAI(ssml: string): { input: string; voice?: string } {
  const textMatch = ssml.match(/<speak[^>]*>([\s\S]*?)<\/speak>/)
  const text = textMatch ? textMatch[1].replace(/<[^>]+>/g, '').trim() : ssml
  return { input: text }
}

export function ssmlToAzure(ssml: string): string {
  // Azure accepts SSML directly
  return ssml
}

export function ssmlToCustom(ssml: string): { text: string; ssml?: string } {
  const textMatch = ssml.match(/<speak[^>]*>([\s\S]*?)<\/speak>/)
  const text = textMatch ? textMatch[1].replace(/<[^>]+>/g, '').trim() : ssml
  return { text, ssml }
}