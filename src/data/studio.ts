export type StudioToolId =
  | 'tts'
  | 'voice-design'
  | 'voice-cloning'
  | 'sfx'
  | 'music'
  | 'speech-to-speech'
  | 'audio-isolation'
  | 'stt'
  | 'forced-alignment'
  | 'dubbing'
  | 'voices'
  | 'projects'
  | 'workflows'
  | 'agents'
  | 'reader'
  | 'history'

export type StudioTool = {
  id: StudioToolId
  label: string
  shortLabel: string
  description: string
  icon: string
  group: 'create' | 'transform' | 'library'
  accent: string
}

export const studioTools: StudioTool[] = [
  {
    id: 'tts',
    label: 'Text to speech',
    shortLabel: 'Speech',
    description: 'Turn any script into natural, expressive audio.',
    icon: 'audio-lines',
    group: 'create',
    accent: '#c8f560',
  },
  {
    id: 'voice-design',
    label: 'Voice design',
    shortLabel: 'Design',
    description: 'Shape a new voice from a description, not a recording.',
    icon: 'wand-sparkles',
    group: 'create',
    accent: '#ffb38a',
  },
  {
    id: 'voice-cloning',
    label: 'Voice cloning',
    shortLabel: 'Clone',
    description: 'Clone any voice from a short audio sample.',
    icon: 'mic-2',
    group: 'create',
    accent: '#ff6b6b',
  },
  {
    id: 'sfx',
    label: 'Sound effects',
    shortLabel: 'SFX',
    description: 'Synthesize original effects with zero samples.',
    icon: 'sparkles',
    group: 'create',
    accent: '#b8d7ff',
  },
  {
    id: 'music',
    label: 'Music',
    shortLabel: 'Music',
    description: 'Build an original score in seconds.',
    icon: 'music-2',
    group: 'create',
    accent: '#d8c2ff',
  },
  {
    id: 'speech-to-speech',
    label: 'Speech to speech',
    shortLabel: 'STS',
    description: 'Change the voice of any recording while preserving delivery.',
    icon: 'mic-2',
    group: 'transform',
    accent: '#ff9f43',
  },
  {
    id: 'audio-isolation',
    label: 'Audio isolation',
    shortLabel: 'Isolate',
    description: 'Remove background noise, music and reverb from any audio.',
    icon: 'volume-2',
    group: 'transform',
    accent: '#74b9ff',
  },
  {
    id: 'stt',
    label: 'Speech to text',
    shortLabel: 'Transcribe',
    description: 'Transcribe live speech or files with speaker diarization.',
    icon: 'file-audio',
    group: 'transform',
    accent: '#ffd58c',
  },
  {
    id: 'forced-alignment',
    label: 'Forced alignment',
    shortLabel: 'Align',
    description: 'Sync audio and text down to word & character timestamps.',
    icon: 'align-left',
    group: 'transform',
    accent: '#b8d7ff',
  },
  {
    id: 'dubbing',
    label: 'Dubbing',
    shortLabel: 'Dub',
    description: 'Turn a script or media into a multilingual voiceover.',
    icon: 'languages',
    group: 'transform',
    accent: '#a8f0d4',
  },
  {
    id: 'voices',
    label: 'Voice library',
    shortLabel: 'Voices',
    description: 'Explore built-in, custom and community shared voices.',
    icon: 'library',
    group: 'library',
    accent: '#ffc6d9',
  },
  {
    id: 'projects',
    label: 'Projects',
    shortLabel: 'Projects',
    description: 'Create audiobooks, podcasts and multi-chapter content with multiple voices.',
    icon: 'book-open',
    group: 'create',
    accent: '#c8f560',
  },
  {
    id: 'workflows',
    label: 'Workflows mixer',
    shortLabel: 'Mixer',
    description: 'Combine voiceover, SFX and music on one timeline with auto-ducking.',
    icon: 'sliders-horizontal',
    group: 'create',
    accent: '#d8c2ff',
  },
  {
    id: 'agents',
    label: 'Voice agents',
    shortLabel: 'Agents',
    description: 'Build, test and embed real-time conversational voice agents.',
    icon: 'bot',
    group: 'create',
    accent: '#a8f0d4',
  },
  {
    id: 'reader',
    label: 'Reader & Embed',
    shortLabel: 'Reader',
    description: 'Read articles aloud with synced highlights or build Audio Native embeds.',
    icon: 'headphones',
    group: 'create',
    accent: '#ffd58c',
  },
  {
    id: 'history',
    label: 'History',
    shortLabel: 'History',
    description: 'Everything you have made, saved locally or synced.',
    icon: 'folder-clock',
    group: 'library',
    accent: '#d4d4d4',
  },
]

export const getStudioTool = (id: StudioToolId) =>
  studioTools.find((tool) => tool.id === id) ?? studioTools[0]

export type SpeechLanguage = {
  label: string
  locale: string
  flag: string
}

export const speechLanguages: SpeechLanguage[] = [
  { label: 'Auto / browser default', locale: 'auto', flag: '🌐' },
  { label: 'English (US)', locale: 'en-US', flag: '🇺🇸' },
  { label: 'English (UK)', locale: 'en-GB', flag: '🇬🇧' },
  { label: 'English (Australia)', locale: 'en-AU', flag: '🇦🇺' },
  { label: 'English (India)', locale: 'en-IN', flag: '🇮🇳' },
  { label: 'Spanish (Spain)', locale: 'es-ES', flag: '🇪🇸' },
  { label: 'Spanish (Mexico)', locale: 'es-MX', flag: '🇲🇽' },
  { label: 'French', locale: 'fr-FR', flag: '🇫🇷' },
  { label: 'German', locale: 'de-DE', flag: '🇩🇪' },
  { label: 'Italian', locale: 'it-IT', flag: '🇮🇹' },
  { label: 'Portuguese (Brazil)', locale: 'pt-BR', flag: '🇧🇷' },
  { label: 'Japanese', locale: 'ja-JP', flag: '🇯🇵' },
  { label: 'Korean', locale: 'ko-KR', flag: '🇰🇷' },
  { label: 'Mandarin Chinese', locale: 'zh-CN', flag: '🇨🇳' },
  { label: 'Arabic', locale: 'ar-SA', flag: '🇸🇦' },
  { label: 'Hindi', locale: 'hi-IN', flag: '🇮🇳' },
  { label: 'Swedish', locale: 'sv-SE', flag: '🇸🇪' },
  { label: 'Turkish', locale: 'tr-TR', flag: '🇹🇷' },
  { label: 'Polish', locale: 'pl-PL', flag: '🇵🇱' },
  { label: 'Dutch', locale: 'nl-NL', flag: '🇳🇱' },
]

export const studioNavGroups: {
  label: string
  ids: StudioToolId[]
}[] = [
  { label: 'Create', ids: ['tts', 'voice-design', 'voice-cloning', 'projects', 'workflows', 'agents', 'reader', 'sfx', 'music'] },
  { label: 'Transform', ids: ['speech-to-speech', 'audio-isolation', 'stt', 'forced-alignment', 'dubbing'] },
  { label: 'Library', ids: ['voices', 'history'] },
]

export type HistoryTool = StudioToolId

export type HistoryItem = {
  id: string
  tool: HistoryTool
  title: string
  subtitle: string
  createdAt: string
  payload?: {
    text?: string
    voiceId?: string
    engine?: string
    locale?: string
  }
}

export const makeHistoryId = () =>
  `xh_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
