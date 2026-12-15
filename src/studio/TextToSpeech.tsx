import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowUpRight,
  BookMarked,
  Check,
  Copy,
  Cpu,
  Download,
  FileText,
  Layers,
  Lock,
  MessageSquare,
  Mic,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  Type,
  Zap,
} from 'lucide-react'
import { AUDIO_TAGS, hasAudioTags } from '@/lib/tts'
import {
  applyEmotionToRequest,
  getEmotionPreset,
  VOICE_EMOTIONS,
  type EmotionId,
} from '@/lib/emotions'
import { useSettingsStore } from '@/stores/settings'
import { useProviderStore } from '@/lib/provider-manager'
import { StudioHeader } from '@/studio/StudioHeader'
import { VoicePicker } from '@/studio/VoicePicker'
import { RangeField } from '@/studio/RangeField'
import { AudioPlayer } from '@/components/AudioPlayer'
import { Waveform } from '@/components/Waveform'
import { VoiceAvatar } from '@/components/VoiceAvatar'
import { useCustomVoices } from '@/hooks/useVoices'
import { useSystemVoices } from '@/hooks/useSystemVoices'
import { useHistory } from '@/hooks/useHistory'
import { useToast } from '@/components/ToastProvider'
import { voices, type Voice } from '@/data/voices'
import {
  defaultSpeechSettings,
  estimateSpeechDuration,
  formatDuration,
  generateNeuralAudio,
  isNeuralVoice,
  speakWithDevice,
  stopSpeaking,
  type NeuralProgress,
  type SpeechSettings,
} from '@/lib/tts'
import { getConnectedNonTtsProviders, getConnectedTTSEngines, getCustomEngine, resolveElevenLabsVoiceId } from '@/lib/custom-tts'
import {
  createPronunciationDictionaryFromRules,
  elevenLabsTtsWebSocket,
  hasElevenLabs,
  listElevenLabsVoices,
  textToDialogueElevenLabs,
  type ElevenVoice,
  type TimestampedWord,
} from '@/lib/elevenlabs'
import { concatAudioBlobsToWav, downloadBlob, downloadText, inferAudioExtension, slugify, wordsToSrt, wordsToVtt } from '@/lib/audio'

const starterText =
  'In a world that moves fast, the most powerful thing you can do is slow down and listen. Every idea deserves a voice — and every voice deserves to be heard.'

type GeneratedAudio = {
  url: string
  blob: Blob
  duration: number
  ext?: 'mp3' | 'wav'
  words?: TimestampedWord[]
  ttfbMs?: number
}

type DialogueTurn = {
  id: string
  voiceId: string
  text: string
}

type BatchTake = {
  id: string
  text: string
  url: string
  blob: Blob
}

const ELEVENLABS_MODELS = [
  { id: 'eleven_v3', label: 'Eleven v3 (Emotions: Happy, Cry, Angry, Audio Tags)' },
  { id: 'eleven_multilingual_v2', label: 'Eleven Multilingual v2 (Exact 29-language Clone)' },
  { id: 'eleven_flash_v2_5', label: 'Eleven Flash v2.5 (~75ms ultra-low latency)' },
  { id: 'eleven_turbo_v2_5', label: 'Eleven Turbo v2.5 (Fast, expressive)' },
  { id: 'eleven_monolingual_v1', label: 'Eleven English v1' },
]

const OPENAI_MODELS = [
  { id: 'gpt-4o-mini-tts', label: 'GPT-4o Mini TTS (Emotion Instructions Supported)' },
  { id: 'tts-1-hd', label: 'TTS-1 HD (High Definition)' },
  { id: 'tts-1', label: 'TTS-1 (Low Latency)' },
]

const GOOGLE_MODELS = [
  { id: 'gemini-2.5-flash-preview-tts', label: 'Gemini 2.5 Flash TTS (Expressive Audio)' },
  { id: 'gemini-2.5-pro-preview-tts', label: 'Gemini 2.5 Pro TTS (Studio Quality)' },
]

export function TextToSpeech() {
  const [searchParams] = useSearchParams()
  const { customVoices } = useCustomVoices()
  const { pronunciationRules, pronunciationDictionaryId, setPronunciationDictionaryId } = useSettingsStore()
  const connections = useProviderStore((s) => s.connections)
  const activeModelSelections = useProviderStore((s) => s.activeModelSelections)

  const [remoteVoices, setRemoteVoices] = useState<ElevenVoice[]>([])
  const [selectedRemoteVoiceId, setSelectedRemoteVoiceId] = useState('')

  const allVoices = useMemo<Voice[]>(() => {
    const mappedRemote: Voice[] = remoteVoices
      .filter((rv) => !customVoices.some((cv) => cv.baseVoiceId === rv.voice_id))
      .map((rv) => ({
        id: `el_${rv.voice_id}`,
        name: `${rv.name} (11L)`,
        tagline: rv.category || 'ElevenLabs voice',
        description: rv.description || 'Synced from ElevenLabs',
        gender: (rv.labels?.gender as Voice['gender']) || 'neutral',
        language: rv.labels?.language || 'Multilingual',
        locale: 'en-US',
        flag: '🎙️',
        categories: ['narration'],
        gradient: 'linear-gradient(145deg, #c8f560, #4a7a18)',
        initials: rv.name.slice(0, 2).toUpperCase(),
        sample: 'Hello from ElevenLabs.',
        systemHints: [],
        pitch: 1,
        rate: 1,
        baseVoiceId: rv.voice_id,
      }))
    return [...customVoices, ...mappedRemote, ...voices]
  }, [customVoices, remoteVoices])

  const requestedVoice = searchParams.get('voice')
  const requestedEmotion = searchParams.get('emotion')
  const initialVoice =
    allVoices.find((voice) => voice.id === requestedVoice)?.id ?? 'aria'
  const [voiceId, setVoiceId] = useState(initialVoice)
  const [selectedEmotion, setSelectedEmotion] = useState<EmotionId>(() =>
    VOICE_EMOTIONS.some((e) => e.id === requestedEmotion) ? (requestedEmotion as EmotionId) : 'neutral',
  )
  const [exactFidelity, setExactFidelity] = useState(true)
  const [text, setText] = useState(starterText)
  const [scriptMode, setScriptMode] = useState<'single' | 'dialogue' | 'batch'>('single')
  const [dialogueTurns, setDialogueTurns] = useState<DialogueTurn[]>([
    { id: 't1', voiceId: 'aria', text: 'Have you heard the new expressive tags? [laughs]' },
    { id: 't2', voiceId: 'theo', text: 'Yes! [whispers] Even whispers and crying tones work smoothly. [normal]' },
  ])
  const [batchInput, setBatchInput] = useState(
    'Welcome to After Flows Studio.\nSwitch between connected API providers and high-fidelity downloads.\nExport subtitles in SRT or VTT anytime.',
  )
  const [batchTakes, setBatchTakes] = useState<BatchTake[]>([])

  const [engine, setEngine] = useState<'device' | 'neural' | 'custom'>(() =>
    getConnectedTTSEngines().length > 0 ? 'custom' : 'neural',
  )
  const [providerOverride, setProviderOverride] = useState('')
  const [cloudModel, setCloudModel] = useState('eleven_v3')
  const [deliveryMode, setDeliveryMode] = useState<'standard' | 'stream' | 'websocket' | 'timestamps'>('standard')
  const [outputFormat, setOutputFormat] = useState('mp3_44100_192')
  const [seed, setSeed] = useState('')
  const [previousText, setPreviousText] = useState('')
  const [nextText, setNextText] = useState('')
  const [showAdvancedCloud, setShowAdvancedCloud] = useState(false)
  const [syncingDict, setSyncingDict] = useState(false)

  const [settings, setSettings] = useState<SpeechSettings>({ ...defaultSpeechSettings, similarity: 0.95 })
  const [generating, setGenerating] = useState(false)
  const [progress, setProgress] = useState<NeuralProgress | null>(null)
  const [result, setResult] = useState<GeneratedAudio | null>(null)
  const [devicePlaying, setDevicePlaying] = useState(false)
  const [previewing, setPreviewing] = useState(false)
  const [status, setStatus] = useState('Ready via API Provider.')
  const [copied, setCopied] = useState(false)
  const [showAudioTags, setShowAudioTags] = useState(false)
  const resultUrlRef = useRef<string | null>(null)
  const batchUrlsRef = useRef<string[]>([])
  const previewAudioRef = useRef<HTMLAudioElement | null>(null)
  const { supported } = useSystemVoices()
  const { addHistory, history } = useHistory()
  const { notify } = useToast()

  const connectedTtsEngines = useMemo(() => {
    void connections
    return getConnectedTTSEngines()
  }, [connections])

  const connectedNonTtsProviders = useMemo(() => {
    void connections
    return getConnectedNonTtsProviders()
  }, [connections])

  const customEngine = useMemo(() => {
    void connections
    void activeModelSelections
    return getCustomEngine(providerOverride || undefined)
  }, [connections, activeModelSelections, providerOverride])
  const elevenActive = hasElevenLabs()

  useEffect(() => {
    if (connectedTtsEngines.length > 0 && !customEngine?.available && providerOverride) {
      setProviderOverride('')
    }
  }, [connectedTtsEngines.length, customEngine?.available, providerOverride])

  const activeCloudModel =
    customEngine?.providerId === 'openai' && !cloudModel.startsWith('gpt-') && !cloudModel.startsWith('tts-')
      ? 'gpt-4o-mini-tts'
      : customEngine?.providerId === 'google' && !cloudModel.startsWith('gemini-')
        ? 'gemini-2.5-flash-preview-tts'
        : customEngine?.providerId === 'elevenlabs' && !cloudModel.startsWith('eleven_')
          ? 'eleven_v3'
          : cloudModel

  const activeVoice =
    allVoices.find((voice) => voice.id === voiceId) ?? allVoices[0]
  const neuralAvailable = isNeuralVoice(activeVoice)
  const characterLimit = engine === 'neural' ? 520 : 5000
  const recent = history.filter((item) => item.tool === 'tts').slice(0, 3)
  const hasTags = hasAudioTags(text)
  const activeRules = pronunciationRules.filter((r) =>
    new RegExp(`\\b${r.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(text)
  )

  useEffect(() => {
    if (elevenActive && remoteVoices.length === 0) {
      listElevenLabsVoices()
        .then((list) => setRemoteVoices(list))
        .catch(() => {
          /* keep local voices if offline */
        })
    }
  }, [elevenActive, remoteVoices.length])

  useEffect(() => {
    if (
      requestedVoice &&
      allVoices.some((voice) => voice.id === requestedVoice)
    ) {
      setVoiceId(requestedVoice)
    }
  }, [allVoices, requestedVoice])

  useEffect(() => {
    if (engine === 'neural' && !neuralAvailable) {
      setEngine('device')
      notify('That voice is only available through the device engine.', 'info')
    }
  }, [engine, neuralAvailable, notify])

  useEffect(() => {
    return () => {
      stopSpeaking()
      previewAudioRef.current?.pause()
      if (resultUrlRef.current) {
        URL.revokeObjectURL(resultUrlRef.current)
        resultUrlRef.current = null
      }
      for (const u of batchUrlsRef.current) URL.revokeObjectURL(u)
      batchUrlsRef.current = []
    }
  }, [])

  const setNewResult = (audio: GeneratedAudio) => {
    if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current)
    resultUrlRef.current = audio.url
    setResult(audio)
  }

  const updateSetting = (key: keyof SpeechSettings, value: number) => {
    setSettings((current) => ({ ...current, [key]: value }))
  }

  const copyScript = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      notify('Script copied')
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      notify('Your browser blocked clipboard access', 'error')
    }
  }

  const insertAudioTag = (tag: string) => {
    const textarea = document.querySelector('.tts-textarea') as HTMLTextAreaElement
    if (!textarea) {
      setText((curr) => `${curr} ${tag}`)
      return
    }
    const start = textarea.selectionStart
    const end = textarea.selectionEnd
    const newText = text.slice(0, start) + tag + text.slice(end)
    setText(newText)
    setTimeout(() => {
      textarea.focus()
      textarea.selectionStart = textarea.selectionEnd = start + tag.length
    }, 0)
  }

  const syncPronunciationToElevenLabs = async () => {
    if (!elevenActive) {
      notify('Connect ElevenLabs in Settings first.', 'error')
      return
    }
    if (pronunciationRules.length === 0) {
      notify('Add pronunciation rules in Settings → Pronunciation first.', 'error')
      return
    }
    setSyncingDict(true)
    try {
      const apiRules = pronunciationRules.map((r) =>
        r.type === 'alias' || r.alias
          ? { type: 'alias' as const, string_to_replace: r.word, alias: r.alias || r.phonemes }
          : { type: 'phoneme' as const, string_to_replace: r.word, phoneme: r.phonemes, alphabet: 'ipa' as const },
      )
      const created = await createPronunciationDictionaryFromRules(
        `AfterFlows-${new Date().toISOString().slice(0, 10)}`,
        apiRules,
        'Synced from After Flows Studio',
      )
      setPronunciationDictionaryId(created.id)
      notify(`Synced ${apiRules.length} pronunciation rule(s) to ElevenLabs!`)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to sync pronunciation dictionary.', 'error')
    } finally {
      setSyncingDict(false)
    }
  }

  const previewVoice = async () => {
    if (previewing) {
      stopSpeaking()
      previewAudioRef.current?.pause()
      setPreviewing(false)
      return
    }
    if (customEngine?.available && engine === 'custom') {
      setPreviewing(true)
      try {
        const sample = activeVoice.sample || getEmotionPreset(selectedEmotion).sampleLine
        const blob = await customEngine.speak(sample, activeVoice, settings, {
          pronunciationRules,
          modelId: activeCloudModel,
          voiceIdOverride: selectedRemoteVoiceId || undefined,
          outputFormat,
          emotion: selectedEmotion,
          exactFidelity,
        })
        const url = URL.createObjectURL(blob)
        previewAudioRef.current?.pause()
        const player = new Audio(url)
        previewAudioRef.current = player
        player.onended = () => {
          setPreviewing(false)
          URL.revokeObjectURL(url)
        }
        await player.play()
      } catch (err) {
        setPreviewing(false)
        notify(err instanceof Error ? err.message : 'API preview failed.', 'error')
      }
      return
    }
    if (!supported) {
      notify('Connect an API provider in Settings or enable device speech.', 'error')
      return
    }
    setPreviewing(true)
    await speakWithDevice(activeVoice.sample, activeVoice, settings, {
      onEnd: () => setPreviewing(false),
      onError: (message) => {
        setPreviewing(false)
        notify(message, 'error')
      },
    }, pronunciationRules)
  }

  const generateDialogue = async () => {
    const validTurns = dialogueTurns.filter((t) => t.text.trim())
    if (validTurns.length === 0) {
      notify('Add at least one dialogue line first.', 'error')
      return
    }
    if (engine === 'custom' && !customEngine?.available) {
      notify('Connect an API provider in Settings first to generate dialogue via API.', 'error')
      return
    }
    setGenerating(true)
    setResult(null)
    setStatus('Rendering multi-speaker dialogue…')
    try {
      let finalBlob: Blob
      let duration = 0
      let ext: 'mp3' | 'wav' = 'mp3'

      if (engine === 'custom' && customEngine?.providerId === 'elevenlabs') {
        const inputs = validTurns.map((t) => {
          const v = allVoices.find((item) => item.id === t.voiceId) ?? activeVoice
          const prepared = applyEmotionToRequest({
            text: t.text.trim(),
            emotionId: selectedEmotion,
            providerId: 'elevenlabs',
            modelId: activeCloudModel,
            settings,
            exactFidelity,
          })
          return { text: prepared.text, voice_id: resolveElevenLabsVoiceId(v) }
        })
        finalBlob = await textToDialogueElevenLabs(inputs, {
          modelId: activeCloudModel || 'eleven_v3',
          outputFormat,
          seed: seed.trim() ? Number(seed) : undefined,
        })
        ext = outputFormat.startsWith('pcm') ? 'wav' : 'mp3'
        duration = estimateSpeechDuration(validTurns.map((t) => t.text).join(' '), settings.speed)
      } else {
        const turnBlobs: Blob[] = []
        for (let i = 0; i < validTurns.length; i += 1) {
          const turn = validTurns[i]
          const v = allVoices.find((item) => item.id === turn.voiceId) ?? activeVoice
          setProgress({ label: `Turn ${i + 1}/${validTurns.length} (${v.name})`, percent: Math.round(((i + 1) / validTurns.length) * 90) })
          if (engine === 'custom' && customEngine?.available) {
            turnBlobs.push(await customEngine.speak(turn.text, v, settings, {
              pronunciationRules,
              modelId: activeCloudModel,
              emotion: selectedEmotion,
              exactFidelity,
              outputFormat,
            }))
          } else if (isNeuralVoice(v)) {
            const res = await generateNeuralAudio(turn.text, v, settings, undefined, pronunciationRules)
            turnBlobs.push(res.blob)
          } else {
            throw new Error(`Voice "${v.name}" requires a connected API provider (Settings) or Neural WAV voice.`)
          }
        }
        const merged = await concatAudioBlobsToWav(turnBlobs, 0.25)
        finalBlob = merged.blob
        duration = merged.duration
        ext = 'wav'
      }

      const url = URL.createObjectURL(finalBlob)
      setNewResult({ url, blob: finalBlob, duration, ext })
      addHistory({
        tool: 'tts',
        title: `Dialogue (${validTurns.length} turns)`,
        subtitle: validTurns.map((t) => allVoices.find((v) => v.id === t.voiceId)?.name || t.voiceId).join(' · '),
        payload: { text: validTurns.map((t) => t.text).join('\n'), engine },
      })
      setStatus('Multi-speaker dialogue ready.')
      notify('Dialogue generated!')
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Dialogue generation failed.'
      setStatus(msg)
      notify(msg, 'error')
    } finally {
      setGenerating(false)
      setProgress(null)
    }
  }

  const generateBatch = async () => {
    const lines = batchInput
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
    if (lines.length === 0) {
      notify('Enter at least one line in Batch mode.', 'error')
      return
    }
    if (engine === 'custom' && !customEngine?.available) {
      notify('Connect an API provider in Settings first to run API batch export.', 'error')
      return
    }
    setGenerating(true)
    for (const u of batchUrlsRef.current) URL.revokeObjectURL(u)
    batchUrlsRef.current = []
    setBatchTakes([])
    setStatus(`Batch generating ${lines.length} clips…`)
    const takes: BatchTake[] = []
    try {
      for (let i = 0; i < lines.length; i += 1) {
        const line = lines[i]
        setProgress({ label: `Line ${i + 1}/${lines.length}`, percent: Math.round(((i + 1) / lines.length) * 100) })
        let blob: Blob
        if (engine === 'custom' && customEngine?.available) {
          blob = await customEngine.speak(line, activeVoice, settings, {
            pronunciationRules,
            modelId: activeCloudModel,
            voiceIdOverride: selectedRemoteVoiceId || undefined,
            emotion: selectedEmotion,
            exactFidelity,
            outputFormat,
          })
        } else if (neuralAvailable) {
          const res = await generateNeuralAudio(line, activeVoice, settings, undefined, pronunciationRules)
          blob = res.blob
        } else {
          throw new Error('Batch file export requires a connected API provider (Settings) or Neural WAV voice.')
        }
        const url = URL.createObjectURL(blob)
        batchUrlsRef.current.push(url)
        takes.push({
          id: `batch_${Date.now()}_${i}`,
          text: line,
          blob,
          url,
        })
      }
      setBatchTakes(takes)
      setStatus(`Batch complete: ${takes.length} audio takes ready.`)
      notify(`Generated ${takes.length} batch clips!`)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Batch generation failed.'
      setStatus(msg)
      notify(msg, 'error')
    } finally {
      setGenerating(false)
      setProgress(null)
    }
  }

  const generate = async () => {
    if (scriptMode === 'dialogue') {
      await generateDialogue()
      return
    }
    if (scriptMode === 'batch') {
      await generateBatch()
      return
    }

    if (!text.trim()) {
      notify('Add some words first.', 'error')
      return
    }
    if (text.length > characterLimit) {
      notify(`Keep this generation under ${characterLimit} characters.`, 'error')
      return
    }

    stopSpeaking()
    setPreviewing(false)

    if (engine === 'device') {
      if (!supported) {
        notify('Device speech is not available in this browser.', 'error')
        return
      }
      if (devicePlaying) {
        stopSpeaking()
        setDevicePlaying(false)
        setStatus('Stopped.')
        return
      }
      setDevicePlaying(true)
      setStatus('Playing locally through your device…')
      addHistory({
        tool: 'tts',
        title: text.slice(0, 58) || 'Untitled speech',
        subtitle: `${activeVoice.name} · Device voice`,
        payload: { text, voiceId: activeVoice.id, engine: 'device' },
      })
      await speakWithDevice(text, activeVoice, settings, {
        onStart: () => setStatus('Playing locally through your device…'),
        onEnd: () => {
          setDevicePlaying(false)
          setStatus('Ready on your device.')
        },
        onError: (message) => {
          setDevicePlaying(false)
          setStatus(message)
          notify(message, 'error')
        },
      }, pronunciationRules)
      return
    }

    if (engine === 'custom') {
      if (!customEngine?.available) {
        notify('Connect an API provider key in Settings first to generate voice via API.', 'error')
        return
      }
      setGenerating(true)
      setResult(null)
      const emotionPreset = getEmotionPreset(selectedEmotion)
      setStatus(`Generating via ${customEngine.name} (${activeCloudModel} · ${emotionPreset.label})…`)
      try {
        const parsedSeed = seed.trim() ? Number(seed) : undefined
        let blob: Blob
        let words: TimestampedWord[] | undefined
        let ttfbMs: number | undefined

        if (customEngine.providerId === 'elevenlabs' && deliveryMode === 'stream' && customEngine.speakStream) {
          const res = await customEngine.speakStream(
            text,
            activeVoice,
            settings,
            {
              pronunciationRules,
              modelId: activeCloudModel,
              voiceIdOverride: selectedRemoteVoiceId || undefined,
              seed: parsedSeed,
              outputFormat,
              emotion: selectedEmotion,
              exactFidelity,
            },
            (_chunk, totalBytes, firstMs) => {
              setStatus(`Streaming… ${Math.round(totalBytes / 1024)} KB (TTFB ${firstMs}ms)`)
            },
          )
          blob = res.blob
          ttfbMs = res.ttfbMs
        } else if (customEngine.providerId === 'elevenlabs' && deliveryMode === 'websocket') {
          const remoteId = resolveElevenLabsVoiceId(activeVoice, selectedRemoteVoiceId || undefined)
          const emotional = applyEmotionToRequest({
            text,
            emotionId: selectedEmotion,
            providerId: 'elevenlabs',
            modelId: activeCloudModel,
            settings,
            exactFidelity,
          })
          const wsRes = await elevenLabsTtsWebSocket(emotional.text, remoteId, {
            modelId: activeCloudModel,
            stability: emotional.settings.stability,
            similarity: emotional.settings.similarity,
            style: emotional.settings.style,
            speed: emotional.settings.speed,
            outputFormat,
          })
          blob = wsRes.blob
          words = wsRes.words
          ttfbMs = wsRes.ttfbMs
        } else if (customEngine.providerId === 'elevenlabs' && deliveryMode === 'timestamps' && customEngine.speakWithTimestamps) {
          const tsRes = await customEngine.speakWithTimestamps(text, activeVoice, settings, {
            pronunciationRules,
            modelId: activeCloudModel,
            voiceIdOverride: selectedRemoteVoiceId || undefined,
            seed: parsedSeed,
            outputFormat,
            emotion: selectedEmotion,
            exactFidelity,
          })
          blob = tsRes.blob
          words = tsRes.words
        } else {
          blob = await customEngine.speak(text, activeVoice, settings, {
            pronunciationRules,
            audioTagsEnabled: true,
            modelId: activeCloudModel,
            voiceIdOverride: selectedRemoteVoiceId || undefined,
            seed: parsedSeed,
            outputFormat,
            previousText: previousText.trim() || undefined,
            nextText: nextText.trim() || undefined,
            emotion: selectedEmotion,
            exactFidelity,
          })
        }

        const url = URL.createObjectURL(blob)
        const duration = estimateSpeechDuration(text, settings.speed)
        const ext = inferAudioExtension(blob, outputFormat.startsWith('pcm') ? 'wav' : 'mp3') === 'wav' ? 'wav' : 'mp3'
        setNewResult({ url, blob, duration, ext, words, ttfbMs })
        addHistory({
          tool: 'tts',
          title: text.slice(0, 58) || 'Untitled speech',
          subtitle: `${activeVoice.name} · ${customEngine.name} · ${emotionPreset.label}`,
          payload: { text, voiceId: activeVoice.id, engine: 'custom' },
        })
        setStatus(
          ttfbMs
            ? `Streamed via ${customEngine.name} (TTFB ${ttfbMs}ms). Ready.`
            : words?.length
              ? `Generated with ${words.length} synced word timestamps.`
              : `Generated via ${customEngine.name} (${activeCloudModel}). Ready to download.`,
        )
        notify(`Voice generated via ${customEngine.name}`)
      } catch (error) {
        const message = error instanceof Error ? error.message : 'API generation failed.'
        setStatus(message)
        notify(message, 'error')
      } finally {
        setGenerating(false)
      }
      return
    }

    if (!neuralAvailable) {
      notify('Choose a neural voice to export a WAV.', 'error')
      return
    }

    setGenerating(true)
    setResult(null)
    setStatus('Preparing the on-device model…')
    setProgress({
      label: 'Loading the open voice model',
      percent: 2,
    })
    try {
      const audio = await generateNeuralAudio(
        text,
        activeVoice,
        settings,
        (next) => {
          setProgress(next)
          setStatus(next.label)
        },
        pronunciationRules,
      )
      setNewResult(audio)
      addHistory({
        tool: 'tts',
        title: text.slice(0, 58) || 'Untitled speech',
        subtitle: `${activeVoice.name} · Neural WAV`,
        payload: { text, voiceId: activeVoice.id, engine: 'neural' },
      })
      setStatus('Generated locally. Ready to download.')
      notify('Voice generated on your device')
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'The local model could not finish this generation.'
      setStatus(message)
      notify(message, 'error')
    } finally {
      setGenerating(false)
      setProgress(null)
    }
  }

  const reset = () => {
    stopSpeaking()
    setText('')
    setResult(null)
    setDevicePlaying(false)
    setStatus('Ready on your device.')
    if (resultUrlRef.current) {
      URL.revokeObjectURL(resultUrlRef.current)
      resultUrlRef.current = null
    }
  }

  return (
    <div className="studio-tool">
      <StudioHeader
        eyebrow="Create · Text to speech"
        title="Give your words a pulse."
        description="Generate high-fidelity expressive speech and cloned voices directly through your connected API providers."
        badge={
          <span className="studio-badge">
            <Sparkles size={12} />{' '}
            {engine === 'custom'
              ? customEngine?.available
                ? `${customEngine.name} API`
                : 'API Needed'
              : engine === 'neural'
                ? 'Free Neural WAV'
                : 'Device Speech'}
          </span>
        }
        actions={
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <Link className="studio-text-action" to="/studio?tool=voice-cloning">
              Clone a voice <ArrowUpRight size={14} />
            </Link>
            <Link className="studio-text-action" to="/settings">
              API Keys <ArrowUpRight size={14} />
            </Link>
            <Link className="studio-text-action" to="/voices">
              Browse voices <ArrowUpRight size={14} />
            </Link>
          </div>
        }
      />

      {engine === 'custom' && !customEngine?.available && (
        <div className="api-required-banner">
          <div>
            <strong>
              {connectedNonTtsProviders.length > 0
                ? `${connectedNonTtsProviders.map((p) => p.name).join(', ')} is Chat LLM only — connect a Voice API or use free local speech`
                : 'No Cloud Voice API connected yet — try free Neural WAV right now or add an API key'}
            </strong>
            <p>
              Voice synthesis via Cloud API supports ElevenLabs, OpenAI, Google Gemini, Azure Speech, or a Custom TTS endpoint in Settings.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="button button-ghost button-small"
              onClick={() => setEngine(neuralAvailable ? 'neural' : 'device')}
            >
              Use Free {neuralAvailable ? 'Neural WAV' : 'Device Speech'}
            </button>
            <Link to="/settings" className="button button-dark button-small">
              Connect Voice API <ArrowUpRight size={14} />
            </Link>
          </div>
        </div>
      )}

      <div className="tts-layout">
        <section className="studio-panel editor-panel">
          <div className="studio-panel-head">
            <div>
              <span className="panel-label">Script</span>
              <span className="panel-subtle">Single voice, multi-speaker dialogue, or batch lines.</span>
            </div>
            <div className="tool-tabs">
              <button
                type="button"
                className={scriptMode === 'single' ? 'is-active' : ''}
                onClick={() => setScriptMode('single')}
              >
                <Mic size={13} /> Single
              </button>
              <button
                type="button"
                className={scriptMode === 'dialogue' ? 'is-active' : ''}
                onClick={() => setScriptMode('dialogue')}
              >
                <MessageSquare size={13} /> Dialogue
              </button>
              <button
                type="button"
                className={scriptMode === 'batch' ? 'is-active' : ''}
                onClick={() => setScriptMode('batch')}
              >
                <Layers size={13} /> Batch
              </button>
            </div>
            {scriptMode === 'single' && (
              <span className={`char-count ${text.length > characterLimit ? 'is-over' : ''}`.trim()}>
                {text.length}/{characterLimit}
              </span>
            )}
          </div>

          {scriptMode === 'single' && (
            <>
              <textarea
                className="tts-textarea"
                value={text}
                onChange={(event) => setText(event.target.value.slice(0, 5000))}
                placeholder="Start with a line worth hearing…"
                aria-label="Script to speak"
              />
              <div className="editor-toolbar">
                <div className="editor-toolbar-group">
                  <button type="button" onClick={() => setText(starterText)}>
                    <Type size={14} /> Sample
                  </button>
                  <button type="button" onClick={() => void copyScript()}>
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                  <button type="button" onClick={reset}>
                    <RotateCcw size={14} /> Clear
                  </button>
                </div>
                <span className="editor-hint">
                  <Lock size={12} /> never leaves this page
                </span>
              </div>
            </>
          )}

          {scriptMode === 'dialogue' && (
            <div style={{ display: 'grid', gap: 10 }}>
              {dialogueTurns.map((turn, idx) => (
                <div key={turn.id} style={{ display: 'grid', gap: 6, padding: 10, border: '1px solid var(--line)', borderRadius: 10 }}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                    <span className="panel-subtle">Speaker {idx + 1}</span>
                    <select
                      className="select"
                      style={{ flex: '1 1 160px', minWidth: 0 }}
                      value={turn.voiceId}
                      onChange={(e) =>
                        setDialogueTurns((prev) => prev.map((t) => (t.id === turn.id ? { ...t, voiceId: e.target.value } : t)))
                      }
                    >
                      {allVoices.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name} ({v.language})
                        </option>
                      ))}
                    </select>
                    {dialogueTurns.length > 1 && (
                      <button
                        type="button"
                        className="icon-button danger"
                        onClick={() => setDialogueTurns((prev) => prev.filter((t) => t.id !== turn.id))}
                        aria-label="Remove dialogue turn"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={2}
                    className="config-input"
                    value={turn.text}
                    onChange={(e) =>
                      setDialogueTurns((prev) => prev.map((t) => (t.id === turn.id ? { ...t, text: e.target.value } : t)))
                    }
                    placeholder="Dialogue line (supports [laughs], [whisper], [pause]…)"
                  />
                </div>
              ))}
              <button
                type="button"
                className="button button-ghost button-small"
                onClick={() =>
                  setDialogueTurns((prev) => [
                    ...prev,
                    { id: `t_${Date.now()}`, voiceId: allVoices[prev.length % allVoices.length]?.id || 'aria', text: '' },
                  ])
                }
              >
                <Plus size={13} /> Add speaker turn
              </button>
            </div>
          )}

          {scriptMode === 'batch' && (
            <div style={{ display: 'grid', gap: 8 }}>
              <textarea
                className="tts-textarea"
                rows={7}
                value={batchInput}
                onChange={(e) => setBatchInput(e.target.value)}
                placeholder="One line per audio clip…"
                aria-label="Batch scripts"
              />
              <span className="panel-subtle">
                {batchInput.split('\n').filter((l) => l.trim()).length} clip(s) queued — generates one audio file per non-empty line.
              </span>
            </div>
          )}

          {/* Audio Tags & SSML Toolbar */}
          <div className="audio-tags-toolbar">
            <button
              type="button"
              className={`toolbar-toggle ${showAudioTags ? 'expanded' : ''}`}
              onClick={() => setShowAudioTags(!showAudioTags)}
              aria-expanded={showAudioTags}
              aria-controls="audio-tags-panel"
            >
              <Mic size={14} /> Audio Tags & SSML {showAudioTags ? '▲' : '▼'}
              {hasTags && <span className="tag-indicator">{AUDIO_TAGS.filter(t => new RegExp(t.tag.replace(/[[\]]/g, '\\$&'), 'i').test(text)).length} active</span>}
            </button>
            <div id="audio-tags-panel" className={`audio-tags-panel ${showAudioTags ? 'open' : ''}`}>
              <div className="audio-tags-grid">
                {AUDIO_TAGS.map((tag) => (
                  <button
                    key={tag.tag}
                    type="button"
                    className="audio-tag-btn"
                    onClick={() => insertAudioTag(tag.tag)}
                    title={tag.description}
                  >
                    {tag.tag}
                  </button>
                ))}
                <button
                  type="button"
                  className="audio-tag-btn"
                  onClick={() => insertAudioTag('<break time="500ms"/>')}
                  title="SSML pause tag"
                >
                  &lt;break 500ms/&gt;
                </button>
                <button
                  type="button"
                  className="audio-tag-btn"
                  onClick={() => insertAudioTag('<emphasis level="strong">important</emphasis>')}
                  title="SSML emphasis"
                >
                  &lt;emphasis&gt;
                </button>
              </div>
            </div>
          </div>

          {/* Pronunciation Dictionary Indicator */}
          {(activeRules.length > 0 || (elevenActive && pronunciationRules.length > 0)) && (
            <div className="pronunciation-indicator">
              <span className="indicator-label">
                Pronunciation rules {activeRules.length > 0 ? 'active:' : `saved (${pronunciationRules.length}):`}
              </span>
              <div className="active-rules">
                {activeRules.map((rule) => (
                  <span key={rule.word} className="rule-pill" title={`/${rule.phonemes}/${rule.locale ? ` (${rule.locale})` : ''}`}>
                    {rule.word} → {rule.alias ? `"${rule.alias}"` : `/${rule.phonemes}/`}
                  </span>
                ))}
              </div>
              {elevenActive && pronunciationRules.length > 0 && (
                <button
                  type="button"
                  className="small-text-button"
                  onClick={() => void syncPronunciationToElevenLabs()}
                  disabled={syncingDict}
                >
                  <BookMarked size={12} /> {syncingDict ? 'Syncing…' : pronunciationDictionaryId ? 'Re-sync to 11Labs' : 'Sync to 11Labs'}
                </button>
              )}
              <Link className="small-text-button" to="/settings">
                Manage in Settings
              </Link>
            </div>
          )}

        </section>

        <aside className="studio-panel tts-settings-panel">
          <div className="tts-voice-row">
            <div className="tts-voice-picker-wrap">
              <VoicePicker
                voices={allVoices}
                value={voiceId}
                onChange={(id) => setVoiceId(id)}
              />
            </div>
            <button
              type="button"
              className={`icon-button preview-voice-button ${previewing ? 'is-active' : ''}`.trim()}
              onClick={() => void previewVoice()}
              aria-label={previewing ? 'Stop voice preview' : 'Preview selected voice'}
            >
              {previewing ? (
                <Square size={14} fill="currentColor" />
              ) : (
                <Play size={14} fill="currentColor" />
              )}
            </button>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Link className="small-text-button" to="/studio?tool=voice-cloning">
              <Sparkles size={13} /> Clone your own voice
            </Link>
            <Link className="small-text-button" to="/studio?tool=voice-design">
              Design a voice <ArrowUpRight size={12} />
            </Link>
          </div>

          <div className="engine-field">
            <span className="field-label">Engine</span>
            <div className="segmented-control" role="group" aria-label="Voice engine">
              <button
                type="button"
                className={engine === 'custom' ? 'is-active' : ''}
                onClick={() => setEngine('custom')}
                aria-pressed={engine === 'custom'}
              >
                <Sparkles size={13} /> {customEngine?.available ? `API (${customEngine.name})` : 'API Provider'}
              </button>
              <button
                type="button"
                className={engine === 'neural' ? 'is-active' : ''}
                onClick={() => setEngine('neural')}
                disabled={!neuralAvailable}
                aria-pressed={engine === 'neural'}
              >
                <Cpu size={13} /> Neural WAV
              </button>
              <button
                type="button"
                className={engine === 'device' ? 'is-active' : ''}
                onClick={() => setEngine('device')}
                aria-pressed={engine === 'device'}
              >
                <Zap size={13} /> Device
              </button>
            </div>
            <p className="field-help">
              {engine === 'custom' && !customEngine?.available
                ? 'Connect ElevenLabs, OpenAI, Azure or Custom API in Settings to send real API requests.'
                : engine === 'custom'
                  ? `Sending requests directly to ${customEngine?.name} (${activeCloudModel}).`
                  : neuralAvailable && engine === 'neural'
                    ? 'Runs an 82M local WebAssembly model.'
                    : 'Device speech synthesis fallback.'}
            </p>
          </div>

          <div className="engine-field">
            <span className="field-label">Emotion ({getEmotionPreset(selectedEmotion).label})</span>
            <div className="emotion-chip-grid" role="group" aria-label="Voice emotion">
              {VOICE_EMOTIONS.map((emo) => (
                <button
                  key={emo.id}
                  type="button"
                  className={`emotion-chip ${selectedEmotion === emo.id ? 'is-active' : ''}`}
                  onClick={() => setSelectedEmotion(emo.id)}
                  title={emo.tagline}
                >
                  {emo.label}
                </button>
              ))}
            </div>
          </div>

          {engine === 'custom' && customEngine?.available && (
            <div style={{ display: 'grid', gap: 8, padding: 10, border: '1px solid var(--line)', borderRadius: 10, background: 'var(--paper-warm)' }}>
              {connectedTtsEngines.length > 1 && (
                <label className="field-block">
                  <span className="field-label">Active API Provider</span>
                  <select className="select" value={providerOverride} onChange={(e) => setProviderOverride(e.target.value)}>
                    <option value="">Default ({customEngine.name})</option>
                    {connectedTtsEngines.map((p) => (
                      <option key={p.providerId} value={p.providerId}>{p.name}</option>
                    ))}
                  </select>
                </label>
              )}

              {customEngine.providerId === 'elevenlabs' && (
                <>
                  <label className="field-block">
                    <span className="field-label">ElevenLabs Model</span>
                    <select className="select" value={activeCloudModel} onChange={(e) => setCloudModel(e.target.value)}>
                      {ELEVENLABS_MODELS.map((m) => (
                        <option key={m.id} value={m.id}>{m.label}</option>
                      ))}
                    </select>
                  </label>
                  <label className="field-block">
                    <span className="field-label">Delivery Mode</span>
                    <select className="select" value={deliveryMode} onChange={(e) => setDeliveryMode(e.target.value as typeof deliveryMode)}>
                      <option value="standard">Standard (Full quality)</option>
                      <option value="stream">HTTP Streaming (Chunked TTFB)</option>
                      <option value="websocket">WebSocket Streaming (Real-time)</option>
                      <option value="timestamps">With Word Timestamps (Subtitles)</option>
                    </select>
                  </label>
                  {remoteVoices.length > 0 && (
                    <label className="field-block">
                      <span className="field-label">Override ElevenLabs Voice ID</span>
                      <select className="select" value={selectedRemoteVoiceId} onChange={(e) => setSelectedRemoteVoiceId(e.target.value)}>
                        <option value="">Auto-map from Voice Picker</option>
                        {remoteVoices.map((rv) => (
                          <option key={rv.voice_id} value={rv.voice_id}>
                            {rv.name} ({rv.category || 'voice'})
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </>
              )}

              {customEngine.providerId === 'openai' && (
                <label className="field-block">
                  <span className="field-label">OpenAI TTS Model</span>
                  <select className="select" value={activeCloudModel} onChange={(e) => setCloudModel(e.target.value)}>
                    {OPENAI_MODELS.map((m) => (
                      <option key={m.id} value={m.id}>{m.label}</option>
                    ))}
                  </select>
                </label>
              )}

              {customEngine.providerId === 'google' && (
                <label className="field-block">
                  <span className="field-label">Google Gemini TTS Model</span>
                  <select className="select" value={activeCloudModel} onChange={(e) => setCloudModel(e.target.value)}>
                    {GOOGLE_MODELS.map((m) => (
                      <option key={m.id} value={m.id}>{m.label}</option>
                    ))}
                  </select>
                </label>
              )}

              <label className="toggle-row">
                <input
                  type="checkbox"
                  checked={exactFidelity}
                  onChange={(e) => setExactFidelity(e.target.checked)}
                />
                <span>100% Exact Model &amp; Clone Fidelity Lock</span>
              </label>

              <button
                type="button"
                className="small-text-button"
                onClick={() => setShowAdvancedCloud((v) => !v)}
              >
                {showAdvancedCloud ? 'Hide' : 'Show'} seed, context &amp; output format
              </button>
              {showAdvancedCloud && (
                <div style={{ display: 'grid', gap: 6 }}>
                  <input
                    type="text"
                    className="config-input"
                    value={seed}
                    onChange={(e) => setSeed(e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder="Deterministic seed (optional integer)"
                  />
                  {customEngine.providerId === 'elevenlabs' && (
                    <>
                      <input
                        type="text"
                        className="config-input"
                        value={previousText}
                        onChange={(e) => setPreviousText(e.target.value)}
                        placeholder="Previous text context (seamless continuity)"
                      />
                      <input
                        type="text"
                        className="config-input"
                        value={nextText}
                        onChange={(e) => setNextText(e.target.value)}
                        placeholder="Next text context"
                      />
                    </>
                  )}
                  <select className="select" value={outputFormat} onChange={(e) => setOutputFormat(e.target.value)}>
                    <option value="mp3_44100_192">MP3 44.1kHz 192kbps (Studio Exact)</option>
                    <option value="pcm_44100">PCM 44.1kHz (Lossless WAV Exact)</option>
                    <option value="mp3_44100_128">MP3 44.1kHz 128kbps</option>
                    <option value="ulaw_8000">u-law 8kHz (Telephony)</option>
                  </select>
                </div>
              )}
            </div>
          )}

          <div className="settings-divider" />

          <div className="range-stack">
            <RangeField
              label="Speed"
              value={settings.speed}
              min={0.6}
              max={1.6}
              step={0.05}
              onChange={(value) => updateSetting('speed', value)}
              display={`${settings.speed.toFixed(2)}×`}
            />
            <RangeField
              label="Stability"
              value={settings.stability}
              min={0}
              max={1}
              step={0.01}
              onChange={(value) => updateSetting('stability', value)}
              display={`${Math.round(settings.stability * 100)}%`}
              hint="Lower = more variable, expressive. Higher = more consistent, monotone."
            />
            <RangeField
              label="Similarity"
              value={settings.similarity}
              min={0}
              max={1}
              step={0.01}
              onChange={(value) => updateSetting('similarity', value)}
              display={`${Math.round(settings.similarity * 100)}%`}
              hint="How closely the output matches the original voice. Higher = more accurate."
            />
            <RangeField
              label="Style Exaggeration"
              value={settings.style}
              min={0}
              max={1}
              step={0.01}
              onChange={(value) => updateSetting('style', value)}
              display={`${Math.round(settings.style * 100)}%`}
              hint="Amplifies the voice's personality. Higher = more dramatic delivery."
            />
            <RangeField
              label="Pitch"
              value={settings.tone}
              min={-0.6}
              max={0.6}
              step={0.05}
              onChange={(value) => updateSetting('tone', value)}
              display={`${settings.tone > 0 ? '+' : ''}${settings.tone.toFixed(2)}`}
            />
          </div>

          <div className="generate-wrap">
            <button
              type="button"
              className={`button button-dark generate-button ${devicePlaying ? 'is-playing' : ''}`.trim()}
              onClick={() => void generate()}
              disabled={generating || (scriptMode === 'single' && !text.trim())}
            >
              {generating ? (
                <span className="spinner" aria-hidden="true" />
              ) : devicePlaying ? (
                <Square size={15} fill="currentColor" />
              ) : (
                <Sparkles size={16} />
              )}
              {generating
                ? 'Generating…'
                : scriptMode === 'dialogue'
                  ? 'Generate Dialogue'
                  : scriptMode === 'batch'
                    ? 'Run Batch'
                    : devicePlaying
                      ? 'Stop playback'
                      : engine === 'neural'
                        ? 'Generate WAV'
                        : engine === 'custom'
                          ? 'Generate via API'
                          : 'Generate voice'}
            </button>
            {progress && (
              <div className="generation-progress">
                <div className="progress-label">
                  <span>{progress.label}</span>
                  <span>{Math.round(progress.percent)}%</span>
                </div>
                <div className="progress-track">
                  <span style={{ width: `${progress.percent}%` }} />
                </div>
              </div>
            )}
            <span className="generate-note">
              {engine === 'device'
                ? 'Plays instantly on your device.'
                : engine === 'custom'
                  ? customEngine?.available
                    ? `100% direct ${customEngine.name} API request (${activeCloudModel}).`
                    : 'Connect an API key in Settings to generate.'
                  : 'WAV rendered locally. First run may take a moment.'}
            </span>
          </div>
        </aside>
      </div>

      <section className="studio-panel tts-output-panel">
        <div className="studio-panel-head">
          <div>
            <span className="panel-label">Output</span>
            <span className="panel-subtle">{status}</span>
          </div>
          <div className="output-head-actions">
            <button
              type="button"
              className="small-text-button"
              onClick={() =>
                downloadText(
                  text,
                  `after-flows-${slugify(activeVoice.name)}-script.txt`,
                )
              }
            >
              <FileText size={13} /> Download script
            </button>
            <span className="output-duration">
              ~{formatDuration(estimateSpeechDuration(text, settings.speed))}
            </span>
          </div>
        </div>

        {result ? (
          <>
            <AudioPlayer
              src={result.url}
              title={`${activeVoice.name} · ${getEmotionPreset(selectedEmotion).label}`}
              subtitle={`${engine === 'custom' ? `${customEngine?.name || 'API'} (${activeCloudModel})` : 'Neural WAV'} · ${activeVoice.language}${result.ttfbMs ? ` · TTFB ${result.ttfbMs}ms` : ''}`}
              downloadName={`after-flows-${slugify(activeVoice.name)}-${selectedEmotion}.${result.ext || (engine === 'custom' ? 'mp3' : 'wav')}`}
              durationHint={result.duration}
              accent="#c8f560"
            />
            {result.words && result.words.length > 0 && (
              <div style={{ marginTop: 12, padding: 12, borderRadius: 10, border: '1px solid var(--line)', background: 'var(--paper-warm)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 8, flexWrap: 'wrap' }}>
                  <span className="panel-label">Word Timestamps ({result.words.length} words)</span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="small-text-button"
                      onClick={() => downloadText(wordsToSrt(result.words!), `after-flows-${slugify(activeVoice.name)}.srt`)}
                    >
                      <Download size={12} /> SRT
                    </button>
                    <button
                      type="button"
                      className="small-text-button"
                      onClick={() => downloadText(wordsToVtt(result.words!), `after-flows-${slugify(activeVoice.name)}.vtt`)}
                    >
                      <Download size={12} /> VTT
                    </button>
                  </div>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {result.words.map((w, idx) => (
                    <span
                      key={`${w.word}-${idx}`}
                      className="rule-pill"
                      title={`${w.start.toFixed(2)}s - ${w.end.toFixed(2)}s`}
                    >
                      {w.word} <small style={{ opacity: 0.7 }}>{w.start.toFixed(1)}s</small>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : batchTakes.length > 0 ? (
          <div style={{ display: 'grid', gap: 10 }}>
            {batchTakes.map((take, idx) => (
              <div key={take.id} style={{ display: 'grid', gap: 6, padding: 10, border: '1px solid var(--line)', borderRadius: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong>Clip {idx + 1}: {take.text.slice(0, 60)}</strong>
                  <button
                    type="button"
                    className="button button-small button-dark"
                    onClick={() => downloadBlob(take.blob, `after-flows-batch-${idx + 1}.${inferAudioExtension(take.blob, 'wav')}`)}
                  >
                    <Download size={12} /> Download
                  </button>
                </div>
                <audio controls src={take.url} style={{ width: '100%' }} />
              </div>
            ))}
          </div>
        ) : devicePlaying ? (
          <div className="device-playing">
            <VoiceAvatar voice={activeVoice} size="lg" active />
            <div className="device-playing-main">
              <div className="device-playing-head">
                <div>
                  <strong>Playing from your device</strong>
                  <span>{activeVoice.name} · {activeVoice.language}</span>
                </div>
                <span className="device-live"><span className="status-dot" /> live</span>
              </div>
              <Waveform bars={64} active color="#c8f560" />
            </div>
            <button
              type="button"
              className="button button-small button-dark"
              onClick={() => {
                stopSpeaking()
                setDevicePlaying(false)
                setStatus('Stopped.')
              }}
            >
              <Square size={12} fill="currentColor" /> Stop
            </button>
          </div>
        ) : (
          <div className="output-placeholder">
            <span className="output-placeholder-icon"><Waveform bars={42} color="#b9b7ad" /></span>
            <div>
              <strong>Your voice will land here.</strong>
              <span>
                {customEngine?.available
                  ? `Connected to ${customEngine.name} (${activeCloudModel}). Press Generate via API to hear & download your take.`
                  : 'Connect an API provider key in Settings to generate speech, or choose a fallback engine.'}
              </span>
            </div>
            {!customEngine?.available && (
              <Link className="small-text-button" to="/settings">
                Connect API Provider <ArrowUpRight size={13} />
              </Link>
            )}
          </div>
        )}

        {engine === 'device' && result && (
          <div className="output-tip">
            <Download size={14} />
            <span>
              Want a file? Switch the engine to Neural WAV and generate again.
            </span>
            {neuralAvailable && (
              <button
                type="button"
                className="small-text-button"
                onClick={() => setEngine('neural')}
              >
                Switch engine
              </button>
            )}
            {customEngine?.available && (
              <button
                type="button"
                className="small-text-button"
                onClick={() => setEngine('custom')}
              >
                Or try Custom API
              </button>
            )}
          </div>
        )}
      </section>

      {recent.length > 0 && (
        <section className="studio-recent">
          <div className="studio-recent-head">
            <span className="panel-label">Recent takes</span>
            <Link to="/studio?tool=history" className="small-text-button">
              All history <ArrowUpRight size={13} />
            </Link>
          </div>
          <div className="recent-list">
            {recent.map((item) => (
              <div className="recent-item" key={item.id}>
                <span className="recent-icon"><AudioLinesIcon /></span>
                <div>
                  <strong>{item.title}</strong>
                  <span>{item.subtitle}</span>
                </div>
                <span className="recent-date">
                  {new Date(item.createdAt).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function AudioLinesIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M2 6v4M5 3.5v9M8 5v6M11 2.5v11M14 6v4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  )
}