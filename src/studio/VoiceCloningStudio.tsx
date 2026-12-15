import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  Check,
  Cpu,
  Download,
  Edit,
  Heart,
  Mic,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react'
import { StudioHeader } from '@/studio/StudioHeader'
import { VoiceAvatar } from '@/components/VoiceAvatar'
import { AudioPlayer } from '@/components/AudioPlayer'
import { useCustomVoices } from '@/hooks/useVoices'
import { useToast } from '@/components/ToastProvider'
import { voices, type CustomVoice, type Voice } from '@/data/voices'
import { createSafeMediaRecorder, inferAudioExtension } from '@/lib/audio'
import { defaultSpeechSettings } from '@/lib/tts'
import { getCustomEngine } from '@/lib/custom-tts'
import { customCloneVoice, hasCustom } from '@/lib/custom'
import {
  applyEmotionToRequest,
  formatCloneEmotionLabels,
  getEmotionPreset,
  VOICE_EMOTIONS,
  type EmotionId,
} from '@/lib/emotions'
import {
  cloneElevenLabsVoice,
  createPvcVoice,
  deleteElevenLabsVoice,
  editElevenLabsVoice,
  elevenLabsTts,
  hasElevenLabs,
  listElevenLabsVoices,
  startPvcTraining,
  uploadPvcSamples,
} from '@/lib/elevenlabs'
import { downloadText, slugify } from '@/lib/audio'
import { useProviderStore } from '@/lib/provider-manager'

type ClonedVoice = {
  id: string
  name: string
  samples: Blob[]
  createdAt: string
  provider: 'elevenlabs' | 'custom' | 'local' | 'openai' | 'azure'
  externalId?: string
  primaryEmotion?: EmotionId
  emotions?: EmotionId[]
}

const CLONE_MODELS = [
  { id: 'eleven_v3', label: 'Eleven v3 (Emotions: Happy, Cry, Angry, Whisper)' },
  { id: 'eleven_multilingual_v2', label: 'Eleven Multilingual v2 (100% Clone Match · 29 langs)' },
  { id: 'eleven_turbo_v2_5', label: 'Eleven Turbo v2.5 (Fast expressive)' },
  { id: 'eleven_flash_v2_5', label: 'Eleven Flash v2.5 (Ultra-low latency)' },
]

export function VoiceCloningStudio() {
  const { customVoices, addCustomVoice, removeCustomVoice, renameCustomVoice } = useCustomVoices()
  const allVoices = useMemo<Voice[]>(
    () => [...customVoices, ...voices],
    [customVoices],
  )
  const { notify } = useToast()

  const connections = useProviderStore((s) => s.connections)
  const elevenAvailable = useMemo(() => hasElevenLabs(), [connections])
  const customCloneAvailable = useMemo(() => hasCustom(), [connections])
  const apiCloningReady = elevenAvailable || customCloneAvailable

  // Voice cloning state
  const [cloningMode, setCloningMode] = useState<'instant' | 'professional'>('instant')
  const [recording, setRecording] = useState(false)
  const [audioChunks, setAudioChunks] = useState<Blob[]>([])
  const [sampleNames, setSampleNames] = useState<string[]>([])
  const [sampleEmotions, setSampleEmotions] = useState<EmotionId[]>([])
  const [activeRecordEmotion, setActiveRecordEmotion] = useState<EmotionId>('neutral')
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null)
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null)
  const [clonedVoices, setClonedVoices] = useState<ClonedVoice[]>([])
  const [cloning, setCloning] = useState(false)
  const [cloneProgress, setCloneProgress] = useState<{ label: string; percent: number } | null>(null)
  const [voiceName, setVoiceName] = useState('')
  const [voiceDescription, setVoiceDescription] = useState('')
  const [accentLabel, setAccentLabel] = useState('neutral')
  const [genderLabel, setGenderLabel] = useState('neutral')
  const [useCaseLabel, setUseCaseLabel] = useState('narration')
  const [primaryEmotion, setPrimaryEmotion] = useState<EmotionId>('neutral')
  const [selectedEmotions, setSelectedEmotions] = useState<EmotionId[]>(['neutral', 'happy', 'cry', 'sad', 'angry'])
  const [removeNoise, setRemoveNoise] = useState(false)
  const [previewingClone, setPreviewingClone] = useState<string | null>(null)
  const [syncingAccount, setSyncingAccount] = useState(false)

  // PVC state
  const [pvcFiles, setPvcFiles] = useState<File[]>([])
  const [pvcLanguage, setPvcLanguage] = useState('en')
  const [pvcModelId, setPvcModelId] = useState('eleven_multilingual_v2')

  // Rename / manage state
  const [editingCloneId, setEditingCloneId] = useState<string | null>(null)
  const [editCloneName, setEditCloneName] = useState('')

  // Cloned Voice Emotional Generator state
  const [testCloneId, setTestCloneId] = useState('')
  const [testEmotion, setTestEmotion] = useState<EmotionId>('happy')
  const [testModelId, setTestModelId] = useState('eleven_v3')
  const [testOutputFormat, setTestOutputFormat] = useState('mp3_44100_192')
  const [testSeed, setTestSeed] = useState('')
  const [testSimilarity, setTestSimilarity] = useState(0.95)
  const [testScriptEdited, setTestScriptEdited] = useState(false)
  const [testText, setTestText] = useState(getEmotionPreset('happy').sampleLine)
  const [generatingCloneAudio, setGeneratingCloneAudio] = useState(false)
  const [cloneAudioResult, setCloneAudioResult] = useState<{
    url: string
    blob: Blob
    voiceName: string
    emotionLabel: string
    modelId: string
  } | null>(null)

  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [playingSample, setPlayingSample] = useState(false)

  // Load saved cloned voices from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('after-flows-cloned-voices')
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as ClonedVoice[]
        setClonedVoices(parsed)
        if (parsed.length > 0) {
          setTestCloneId(parsed[0].id)
          if (parsed[0].primaryEmotion) {
            setTestEmotion(parsed[0].primaryEmotion)
          }
        }
      } catch {
        /* ignore parsing errors */
      }
    }
  }, [])

  useEffect(() => {
    return () => {
      audioRef.current?.pause()
      if (cloneAudioResult?.url) URL.revokeObjectURL(cloneAudioResult.url)
    }
  }, [cloneAudioResult?.url])

  const saveClonedVoices = useCallback((nextVoices: ClonedVoice[]) => {
    setClonedVoices(nextVoices)
    localStorage.setItem('after-flows-cloned-voices', JSON.stringify(nextVoices))
  }, [])

  const toggleEmotionSupport = (id: EmotionId) => {
    setSelectedEmotions((prev) => {
      if (prev.includes(id)) {
        if (prev.length === 1) return prev
        return prev.filter((e) => e !== id)
      }
      return [...prev, id]
    })
  }

  const pickTestEmotion = (emotionId: EmotionId) => {
    setTestEmotion(emotionId)
    if (!testScriptEdited) {
      setTestText(getEmotionPreset(emotionId).sampleLine)
    }
  }

  const syncAccountClones = async () => {
    if (!elevenAvailable) {
      notify('Connect ElevenLabs API key in Settings first.', 'error')
      return
    }
    setSyncingAccount(true)
    try {
      const remote = await listElevenLabsVoices()
      const remoteClones = remote.filter((v) => v.category === 'cloned' || v.category === 'generated')
      const existingExtIds = new Set(clonedVoices.map((c) => c.externalId).filter(Boolean))
      const imported: ClonedVoice[] = []
      for (const rv of remoteClones) {
        if (existingExtIds.has(rv.voice_id)) continue
        const emotionList = (rv.labels?.emotions || '')
          .split(',')
          .map((s) => s.trim() as EmotionId)
          .filter((e) => VOICE_EMOTIONS.some((p) => p.id === e))
        const entry: ClonedVoice = {
          id: `clone_el_${rv.voice_id}`,
          name: rv.name,
          samples: [],
          createdAt: new Date().toISOString(),
          provider: 'elevenlabs',
          externalId: rv.voice_id,
          primaryEmotion: (rv.labels?.emotion as EmotionId) || 'neutral',
          emotions: emotionList.length > 0 ? emotionList : ['neutral', 'happy', 'cry'],
        }
        imported.push(entry)
        addCustomVoice({
          id: entry.id,
          name: entry.name,
          tagline: 'ElevenLabs Cloud Clone',
          description: rv.description || 'Synced from your ElevenLabs account.',
          gender: (rv.labels?.gender as Voice['gender']) || 'neutral',
          language: rv.labels?.language || 'Multilingual',
          locale: 'en-US',
          flag: '🎙️',
          categories: ['narration'],
          gradient: 'linear-gradient(145deg, #d7ff63, #a7d32f)',
          initials: entry.name.slice(0, 2).toUpperCase(),
          sample: getEmotionPreset(entry.primaryEmotion).sampleLine,
          systemHints: [],
          pitch: 1,
          rate: 1,
          custom: true,
          baseVoiceId: rv.voice_id,
          design: { warmth: 50, energy: 50, pace: 50 },
        })
      }
      if (imported.length > 0) {
        const merged = [...imported, ...clonedVoices]
        saveClonedVoices(merged)
        if (!testCloneId) setTestCloneId(merged[0].id)
        notify(`Synced ${imported.length} cloned voice(s) from ElevenLabs!`)
      } else {
        notify(`Account checked (${remoteClones.length} remote clone(s) already synced).`)
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to sync ElevenLabs clones.', 'error')
    } finally {
      setSyncingAccount(false)
    }
  }

  // Recording handlers
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = createSafeMediaRecorder(stream)
      const chunks: Blob[] = []

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data)
      }

      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' })
        setRecordedBlob(blob)
        stream.getTracks().forEach((t) => t.stop())
      }

      setMediaRecorder(recorder)
      recorder.start()
      setRecording(true)
      notify(`Recording (${getEmotionPreset(activeRecordEmotion).label} emotion). Speak 10–30s cleanly.`)
    } catch {
      notify('Microphone access denied.', 'error')
    }
  }

  const stopRecording = () => {
    if (mediaRecorder && recording) {
      mediaRecorder.stop()
      setRecording(false)
      notify('Recording captured! Click "Add Sample" to queue it.')
    }
  }

  const playSample = () => {
    if (recordedBlob && !playingSample) {
      const url = URL.createObjectURL(recordedBlob)
      audioRef.current?.pause()
      audioRef.current = new Audio(url)
      void audioRef.current.play()
      setPlayingSample(true)
      audioRef.current.onended = () => {
        setPlayingSample(false)
        URL.revokeObjectURL(url)
      }
    } else if (playingSample && audioRef.current) {
      audioRef.current.pause()
      setPlayingSample(false)
    }
  }

  const addSample = () => {
    if (!recordedBlob) {
      notify('Record a sample first.', 'error')
      return
    }
    const emo = getEmotionPreset(activeRecordEmotion)
    setAudioChunks((prev) => [...prev, recordedBlob])
    setSampleNames((prev) => [
      ...prev,
      `Mic #${prev.length + 1} (${Math.round(recordedBlob.size / 1024)} KB)`,
    ])
    setSampleEmotions((prev) => [...prev, activeRecordEmotion])
    if (!selectedEmotions.includes(activeRecordEmotion)) {
      setSelectedEmotions((prev) => [...prev, activeRecordEmotion])
    }
    notify(`${emo.label} sample added to upload queue.`)
    setRecordedBlob(null)
  }

  const handleSampleUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || [])
    if (!files.length) return
    setAudioChunks((prev) => [...prev, ...files])
    setSampleNames((prev) => [
      ...prev,
      ...files.map((f) => `${f.name} (${Math.round(f.size / 1024)} KB)`),
    ])
    setSampleEmotions((prev) => [...prev, ...files.map(() => activeRecordEmotion)])
    if (!selectedEmotions.includes(activeRecordEmotion)) {
      setSelectedEmotions((prev) => [...prev, activeRecordEmotion])
    }
    notify(`Added ${files.length} audio file(s) tagged as ${getEmotionPreset(activeRecordEmotion).label}.`)
    event.target.value = ''
  }

  const removeSampleAt = (idx: number) => {
    setAudioChunks((prev) => prev.filter((_, i) => i !== idx))
    setSampleNames((prev) => prev.filter((_, i) => i !== idx))
    setSampleEmotions((prev) => prev.filter((_, i) => i !== idx))
  }

  const createInstantVoice = async () => {
    if (!voiceName.trim()) {
      notify('Give your voice a name.', 'error')
      return
    }
    if (audioChunks.length === 0) {
      notify('Record or upload at least one audio sample first.', 'error')
      return
    }
    if (!apiCloningReady) {
      notify('Connect an ElevenLabs or Custom Voice Cloning API key in Settings first.', 'error')
      return
    }

    setCloning(true)
    setCloneProgress({
      label: elevenAvailable
        ? 'Uploading emotional voice samples to ElevenLabs…'
        : 'Uploading emotional voice samples to Custom Cloning API…',
      percent: 15,
    })

    try {
      const combinedEmotions = Array.from(
        new Set<EmotionId>([primaryEmotion, ...selectedEmotions, ...sampleEmotions]),
      )
      const labels = formatCloneEmotionLabels({
        accent: accentLabel,
        gender: genderLabel,
        useCase: useCaseLabel,
        primaryEmotion,
        supportedEmotions: combinedEmotions,
      })
      const emotionSummary = `Emotions: ${combinedEmotions.map((id) => getEmotionPreset(id).label).join(', ')}.`
      const fullDescription = [voiceDescription.trim(), emotionSummary].filter(Boolean).join(' ')

      let externalId: string
      let provider: ClonedVoice['provider']

      if (elevenAvailable) {
        setCloneProgress({ label: 'Cloning exact voice profile on ElevenLabs…', percent: 55 })
        // Rename samples with emotion tags so reference acoustics are well-indexed
        const taggedSamples = audioChunks.map((blob, idx) => {
          const emo = sampleEmotions[idx] || primaryEmotion
          const ext = blob.type.includes('wav')
            ? 'wav'
            : blob.type.includes('mp4')
              ? 'm4a'
              : blob.type.includes('mpeg') || blob.type.includes('mp3')
                ? 'mp3'
                : 'webm'
          return new File([blob], `sample-${idx + 1}-${emo}.${ext}`, { type: blob.type || 'audio/webm' })
        })
        externalId = await cloneElevenLabsVoice(
          voiceName.trim(),
          fullDescription,
          taggedSamples,
          labels,
          removeNoise,
        )
        provider = 'elevenlabs'
      } else {
        setCloneProgress({ label: 'Cloning voice on Custom API endpoint…', percent: 55 })
        externalId = await customCloneVoice(
          voiceName.trim(),
          fullDescription,
          audioChunks,
          labels,
        )
        provider = 'custom'
      }

      setCloneProgress({ label: 'Voice cloned via API!', percent: 100 })

      const newVoice: ClonedVoice = {
        id: `clone_${Date.now()}`,
        name: voiceName.trim(),
        samples: [],
        createdAt: new Date().toISOString(),
        provider,
        externalId,
        primaryEmotion,
        emotions: combinedEmotions,
      }

      const nextList = [newVoice, ...clonedVoices]
      saveClonedVoices(nextList)
      setTestCloneId(newVoice.id)
      setTestEmotion(primaryEmotion)
      setTestText(getEmotionPreset(primaryEmotion).sampleLine)
      setTestScriptEdited(false)

      const voiceForTTS: CustomVoice = {
        id: newVoice.id,
        name: voiceName.trim(),
        tagline: `${provider === 'elevenlabs' ? 'ElevenLabs' : 'Custom API'} clone · ${getEmotionPreset(primaryEmotion).label}`,
        description: fullDescription,
        gender: genderLabel === 'female' || genderLabel === 'male' ? genderLabel : 'neutral',
        language: 'Multilingual',
        locale: 'en-US',
        flag: '🎙️',
        categories: ['characters'],
        gradient: 'linear-gradient(145deg, #d7ff63, #a7d32f)',
        initials: voiceName.trim().slice(0, 2).toUpperCase(),
        sample: getEmotionPreset(primaryEmotion).sampleLine,
        systemHints: [],
        pitch: 1,
        rate: 1,
        custom: true,
        baseVoiceId: externalId,
        design: { warmth: 50, energy: 50, pace: 50 },
      }

      addCustomVoice(voiceForTTS)
      notify(`"${voiceName.trim()}" cloned via ${provider === 'elevenlabs' ? 'ElevenLabs' : 'Custom'} API! Test any emotion below.`)
      setVoiceName('')
      setVoiceDescription('')
      setAudioChunks([])
      setSampleNames([])
      setSampleEmotions([])
      setRecordedBlob(null)
    } catch (error) {
      notify(error instanceof Error ? error.message : 'API voice cloning failed.', 'error')
    } finally {
      setCloning(false)
      setCloneProgress(null)
    }
  }

  const createProfessionalVoice = async () => {
    if (!voiceName.trim()) {
      notify('Enter a voice name first.', 'error')
      return
    }
    if (pvcFiles.length === 0) {
      notify('Upload training audio files first.', 'error')
      return
    }
    if (!elevenAvailable) {
      notify('Connect an ElevenLabs API key in Settings for Professional Voice Cloning.', 'error')
      return
    }
    setCloning(true)
    setCloneProgress({ label: 'Creating PVC profile on ElevenLabs…', percent: 20 })
    try {
      const labels = formatCloneEmotionLabels({
        accent: accentLabel,
        gender: genderLabel,
        useCase: useCaseLabel,
        primaryEmotion,
        supportedEmotions: selectedEmotions,
      })
      const { voice_id } = await createPvcVoice(voiceName.trim(), pvcLanguage, voiceDescription.trim(), labels)
      setCloneProgress({ label: `Uploading ${pvcFiles.length} training file(s)…`, percent: 55 })
      await uploadPvcSamples(voice_id, pvcFiles, removeNoise)
      setCloneProgress({ label: 'Starting ElevenLabs PVC training…', percent: 85 })
      await startPvcTraining(voice_id, pvcModelId)

      const newVoice: ClonedVoice = {
        id: `clone_pvc_${Date.now()}`,
        name: `${voiceName.trim()} (PVC)`,
        samples: [],
        createdAt: new Date().toISOString(),
        provider: 'elevenlabs',
        externalId: voice_id,
        primaryEmotion,
        emotions: selectedEmotions,
      }
      const nextList = [newVoice, ...clonedVoices]
      saveClonedVoices(nextList)
      setTestCloneId(newVoice.id)
      addCustomVoice({
        id: newVoice.id,
        name: newVoice.name,
        tagline: 'ElevenLabs Professional Clone',
        description: voiceDescription || 'Professional Voice Clone',
        gender: genderLabel === 'female' || genderLabel === 'male' ? genderLabel : 'neutral',
        language: pvcLanguage,
        locale: 'en-US',
        flag: '🎙️',
        categories: ['narration'],
        gradient: 'linear-gradient(145deg, #ffb38a, #d76b47)',
        initials: voiceName.trim().slice(0, 2).toUpperCase(),
        sample: getEmotionPreset(primaryEmotion).sampleLine,
        systemHints: [],
        pitch: 1,
        rate: 1,
        custom: true,
        baseVoiceId: voice_id,
        design: { warmth: 55, energy: 50, pace: 50 },
      })
      setPvcFiles([])
      setVoiceName('')
      setVoiceDescription('')
      notify('Professional Voice Clone submitted & training started on ElevenLabs!')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'PVC creation failed.', 'error')
    } finally {
      setCloning(false)
      setCloneProgress(null)
    }
  }

  const saveCloneRename = async (cv: ClonedVoice) => {
    const clean = editCloneName.trim()
    if (!clean) return
    if (cv.provider === 'elevenlabs' && cv.externalId && elevenAvailable) {
      try {
        await editElevenLabsVoice(cv.externalId, clean)
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to update name on ElevenLabs.', 'error')
      }
    }
    saveClonedVoices(clonedVoices.map((v) => (v.id === cv.id ? { ...v, name: clean } : v)))
    renameCustomVoice(cv.id, clean)
    setEditingCloneId(null)
    notify('Cloned voice updated.')
  }

  const deleteClonedVoice = async (id: string) => {
    const voice = clonedVoices.find((v) => v.id === id)
    if (voice?.provider === 'elevenlabs' && voice.externalId && elevenAvailable) {
      try {
        await deleteElevenLabsVoice(voice.externalId)
      } catch (error) {
        notify(error instanceof Error ? error.message : 'Failed to delete from ElevenLabs.', 'error')
      }
    }
    removeCustomVoice(id)
    const remaining = clonedVoices.filter((v) => v.id !== id)
    saveClonedVoices(remaining)
    if (testCloneId === id) {
      setTestCloneId(remaining[0]?.id || '')
    }
    notify('Voice deleted.')
  }

  const previewClonedVoice = async (voiceId: string) => {
    if (previewingClone === voiceId) {
      audioRef.current?.pause()
      setPreviewingClone(null)
      return
    }
    const cv = clonedVoices.find((v) => v.id === voiceId)
    const voice = allVoices.find((v) => v.id === voiceId)
    if (!cv?.externalId) {
      notify('This entry has no remote API voice ID. Re-clone it with an API provider in Settings.', 'error')
      return
    }
    if (!apiCloningReady) {
      notify('Connect your API provider key in Settings to preview cloned voices via API.', 'error')
      return
    }

    setPreviewingClone(voiceId)
    try {
      const emotionId = cv.primaryEmotion || 'neutral'
      const sampleText = voice?.sample || getEmotionPreset(emotionId).sampleLine
      let blob: Blob

      if (cv.provider === 'elevenlabs' && elevenAvailable) {
        const emotional = applyEmotionToRequest({
          text: sampleText,
          emotionId,
          providerId: 'elevenlabs',
          modelId: 'eleven_v3',
          settings: defaultSpeechSettings,
          exactFidelity: true,
        })
        blob = await elevenLabsTts(emotional.text, cv.externalId, {
          modelId: 'eleven_v3',
          stability: emotional.settings.stability,
          similarity: emotional.settings.similarity,
          style: emotional.settings.style,
          speed: emotional.settings.speed,
          useSpeakerBoost: true,
          outputFormat: 'mp3_44100_192',
        })
      } else {
        const engine = getCustomEngine(cv.provider === 'custom' ? 'custom' : undefined)
        if (!engine?.available || !voice) {
          throw new Error('Matching API provider is not connected.')
        }
        blob = await engine.speak(sampleText, voice, defaultSpeechSettings, {
          voiceIdOverride: cv.externalId,
          emotion: emotionId,
          exactFidelity: true,
        })
      }

      const url = URL.createObjectURL(blob)
      audioRef.current?.pause()
      const player = new Audio(url)
      audioRef.current = player
      player.onended = () => {
        setPreviewingClone(null)
        URL.revokeObjectURL(url)
      }
      await player.play()
    } catch (err) {
      setPreviewingClone(null)
      notify(err instanceof Error ? err.message : 'API voice preview failed.', 'error')
    }
  }

  const generateWithClonedEmotion = async () => {
    const cv = clonedVoices.find((v) => v.id === testCloneId)
    if (!cv || !cv.externalId) {
      notify('Select a valid API-cloned voice first.', 'error')
      return
    }
    if (!testText.trim()) {
      notify('Enter a script to speak in this cloned voice.', 'error')
      return
    }
    if (!apiCloningReady) {
      notify('Connect an ElevenLabs or Custom Voice API key in Settings.', 'error')
      return
    }

    setGeneratingCloneAudio(true)
    if (cloneAudioResult?.url) URL.revokeObjectURL(cloneAudioResult.url)
    setCloneAudioResult(null)

    try {
      const emotionPreset = getEmotionPreset(testEmotion)
      const parsedSeed = testSeed.trim() ? Number(testSeed) : undefined
      let blob: Blob

      if (cv.provider === 'elevenlabs' && elevenAvailable) {
        const emotional = applyEmotionToRequest({
          text: testText.trim(),
          emotionId: testEmotion,
          providerId: 'elevenlabs',
          modelId: testModelId,
          settings: { ...defaultSpeechSettings, similarity: testSimilarity },
          exactFidelity: true,
        })
        blob = await elevenLabsTts(emotional.text, cv.externalId, {
          modelId: testModelId,
          stability: emotional.settings.stability,
          similarity: Math.max(testSimilarity, emotional.settings.similarity),
          style: emotional.settings.style,
          speed: emotional.settings.speed,
          useSpeakerBoost: true,
          outputFormat: testOutputFormat,
          seed: parsedSeed,
        })
      } else {
        const engine = getCustomEngine('custom')
        if (!engine?.available) {
          throw new Error('Connect Custom API or ElevenLabs in Settings first.')
        }
        const dummyVoice =
          allVoices.find((v) => v.id === cv.id) ||
          ({ ...voices[0], id: cv.id, name: cv.name, externalId: cv.externalId, baseVoiceId: cv.externalId } as Voice)
        blob = await engine.speak(testText.trim(), dummyVoice, { ...defaultSpeechSettings, similarity: testSimilarity }, {
          voiceIdOverride: cv.externalId,
          modelId: testModelId,
          emotion: testEmotion,
          exactFidelity: true,
          seed: parsedSeed,
          outputFormat: testOutputFormat,
        })
      }

      const url = URL.createObjectURL(blob)
      setCloneAudioResult({
        url,
        blob,
        voiceName: cv.name,
        emotionLabel: emotionPreset.label,
        modelId: testModelId,
      })
      notify(`Generated "${cv.name}" (${emotionPreset.label}) via API!`)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Emotional generation failed.', 'error')
    } finally {
      setGeneratingCloneAudio(false)
    }
  }

  const activeCoachingPreset = getEmotionPreset(activeRecordEmotion)
  const activeTestClone = clonedVoices.find((v) => v.id === testCloneId)

  return (
    <div className="studio-tool">
      <StudioHeader
        eyebrow="Create · API Voice cloning"
        title="Clone any voice with exact emotions."
        description="Voice cloning and emotional synthesis run directly through your connected API provider so cloned speech stays 100% faithful across Happy, Cry, Angry, Whisper, Sad & more."
        badge={
          <span className="studio-badge">
            <ShieldCheck size={12} /> {elevenAvailable ? 'ElevenLabs API Ready' : customCloneAvailable ? 'Custom API Ready' : 'API Key Required'}
          </span>
        }
        actions={
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            {elevenAvailable && (
              <button
                type="button"
                className="button button-ghost button-small"
                onClick={() => void syncAccountClones()}
                disabled={syncingAccount}
              >
                <RefreshCw size={13} /> {syncingAccount ? 'Syncing…' : 'Sync 11L Clones'}
              </button>
            )}
            <Link className="studio-text-action" to="/settings">
              Configure API <ArrowUpRight size={14} />
            </Link>
          </div>
        }
      />

      {!apiCloningReady && (
        <div className="api-required-banner">
          <div>
            <strong>Connect an API Provider to Clone &amp; Generate Emotional Voices</strong>
            <p>
              Browser-only JS cannot clone voices with authentic crying, happy, or angry emotion. Add an ElevenLabs or Custom Cloning API key in Settings.
            </p>
          </div>
          <Link to="/settings" className="button button-dark button-small">
            Connect API Provider <ArrowUpRight size={14} />
          </Link>
        </div>
      )}

      <div className="cloning-layout">
        {/* Left: Instant / PVC Cloning Form */}
        <section className="studio-panel cloning-panel">
          <div className="studio-panel-head">
            <div>
              <span className="panel-label">Voice Cloning Studio</span>
              <span className="panel-subtle">
                Multi-emotion reference upload · zero local spoofing
              </span>
            </div>
          </div>

          <div className="cloning-mode-tabs">
            <button
              type="button"
              className={cloningMode === 'instant' ? 'is-active' : ''}
              onClick={() => setCloningMode('instant')}
            >
              <Zap size={14} /> Instant (10–30s)
            </button>
            <button
              type="button"
              className={cloningMode === 'professional' ? 'is-active' : ''}
              onClick={() => setCloningMode('professional')}
            >
              <Cpu size={14} /> Professional (30min+)
            </button>
          </div>

          {cloningMode === 'instant' && (
            <div className="instant-cloning-form">
              <div className="form-field">
                <label htmlFor="voice-name">Voice Name</label>
                <input
                  id="voice-name"
                  type="text"
                  value={voiceName}
                  onChange={(e) => setVoiceName(e.target.value)}
                  placeholder="e.g. Aarav Emotional Narrator"
                  className="form-input"
                />
              </div>

              <div className="form-field">
                <label htmlFor="voice-desc">Character &amp; Acoustic Notes (optional)</label>
                <textarea
                  id="voice-desc"
                  value={voiceDescription}
                  onChange={(e) => setVoiceDescription(e.target.value)}
                  placeholder="Warm studio tone with expressive happy, crying and calm delivery…"
                  rows={2}
                  className="form-input"
                />
              </div>

              <div className="config-grid">
                <div className="config-field">
                  <label htmlFor="clone-gender">Gender</label>
                  <select id="clone-gender" className="select" value={genderLabel} onChange={(e) => setGenderLabel(e.target.value)}>
                    <option value="neutral">Neutral</option>
                    <option value="female">Female</option>
                    <option value="male">Male</option>
                  </select>
                </div>
                <div className="config-field">
                  <label htmlFor="clone-accent">Accent</label>
                  <input id="clone-accent" type="text" className="config-input" value={accentLabel} onChange={(e) => setAccentLabel(e.target.value)} placeholder="e.g. indian, american, british" />
                </div>
                <div className="config-field">
                  <label htmlFor="clone-usecase">Use Case</label>
                  <select id="clone-usecase" className="select" value={useCaseLabel} onChange={(e) => setUseCaseLabel(e.target.value)}>
                    <option value="narration">Narration</option>
                    <option value="conversational">Conversational</option>
                    <option value="characters">Characters</option>
                    <option value="social_media">Social Media</option>
                  </select>
                </div>
              </div>

              {/* Emotions Supported on this Cloned Voice */}
              <div className="form-field">
                <label>Emotions to Feature on This Clone ({selectedEmotions.length} selected)</label>
                <div className="emotion-chip-grid" role="group" aria-label="Clone emotions">
                  {VOICE_EMOTIONS.map((emo) => {
                    const active = selectedEmotions.includes(emo.id)
                    return (
                      <button
                        key={emo.id}
                        type="button"
                        className={`emotion-chip ${active ? 'is-active' : ''}`}
                        onClick={() => toggleEmotionSupport(emo.id)}
                        title={emo.tagline}
                      >
                        <Heart size={11} />
                        {emo.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="config-grid">
                <div className="config-field">
                  <label htmlFor="primary-emotion">Default Voice Emotion</label>
                  <select
                    id="primary-emotion"
                    className="select"
                    value={primaryEmotion}
                    onChange={(e) => setPrimaryEmotion(e.target.value as EmotionId)}
                  >
                    {VOICE_EMOTIONS.map((emo) => (
                      <option key={emo.id} value={emo.id}>
                        {emo.label} — {emo.tagline}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="config-field">
                  <label htmlFor="sample-emotion">Tag Next Sample As</label>
                  <select
                    id="sample-emotion"
                    className="select"
                    value={activeRecordEmotion}
                    onChange={(e) => setActiveRecordEmotion(e.target.value as EmotionId)}
                  >
                    {VOICE_EMOTIONS.map((emo) => (
                      <option key={emo.id} value={emo.id}>
                        {emo.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="toggle-row">
                <input type="checkbox" checked={removeNoise} onChange={(e) => setRemoveNoise(e.target.checked)} />
                <span>Remove background noise (keep OFF for clean mic &amp; 100% raw acoustics)</span>
              </label>

              <div className="sample-recorder">
                <h4>Record or Upload Emotional Samples ({activeCoachingPreset.label})</h4>
                <p className="panel-subtle">{activeCoachingPreset.cloningTip}</p>

                <div className="recorder-controls" style={{ flexWrap: 'wrap', gap: 8 }}>
                  {!recording && !recordedBlob ? (
                    <>
                      <button
                        type="button"
                        className="button button-dark button-large"
                        onClick={startRecording}
                      >
                        <Mic size={16} /> Record ({activeCoachingPreset.label})
                      </button>
                      <label className="button button-ghost" style={{ cursor: 'pointer' }}>
                        <Upload size={14} /> Upload Audio Files
                        <input
                          type="file"
                          accept="audio/*"
                          multiple
                          onChange={handleSampleUpload}
                          className="hidden-input"
                        />
                      </label>
                    </>
                  ) : recording ? (
                    <button
                      type="button"
                      className="button button-danger button-large is-recording"
                      onClick={stopRecording}
                    >
                      <Square size={16} fill="currentColor" /> Stop Recording
                    </button>
                  ) : (
                    <div className="recorded-sample">
                      <button
                        type="button"
                        className={`button ${playingSample ? 'button-dark' : 'button-ghost'}`}
                        onClick={playSample}
                      >
                        {playingSample ? <VolumeX size={14} /> : <Volume2 size={14} />}
                        Play Sample
                      </button>
                      <button
                        type="button"
                        className="button button-ghost"
                        onClick={() => setRecordedBlob(null)}
                      >
                        <Trash2 size={14} /> Discard
                      </button>
                      <button
                        type="button"
                        className="button button-dark"
                        onClick={addSample}
                      >
                        <Check size={14} /> Add as {activeCoachingPreset.label}
                      </button>
                    </div>
                  )}
                </div>

                {audioChunks.length > 0 && (
                  <div style={{ display: 'grid', gap: 6, marginTop: 10 }}>
                    <div className="samples-count">
                      {audioChunks.length} emotional sample(s) ready for API upload
                    </div>
                    {sampleNames.map((sname, idx) => (
                      <div key={`${sname}-${idx}`} className="sample-emotion-row">
                        <span className="panel-subtle" style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {sname}
                        </span>
                        <select
                          aria-label={`Emotion tag for ${sname}`}
                          className="select"
                          value={sampleEmotions[idx] || 'neutral'}
                          onChange={(e) => {
                            const nextEmo = e.target.value as EmotionId
                            setSampleEmotions((prev) => prev.map((item, i) => (i === idx ? nextEmo : item)))
                          }}
                        >
                          {VOICE_EMOTIONS.map((emo) => (
                            <option key={emo.id} value={emo.id}>
                              {emo.label}
                            </option>
                          ))}
                        </select>
                        <button type="button" className="icon-button danger" onClick={() => removeSampleAt(idx)} aria-label="Remove sample">
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                className="button button-dark generate-button"
                onClick={createInstantVoice}
                disabled={cloning || !voiceName.trim() || audioChunks.length === 0 || !apiCloningReady}
              >
                {cloning ? (
                  <>
                    <span className="spinner" aria-hidden="true" />
                    {cloneProgress?.label || 'Cloning via API…'}
                  </>
                ) : (
                  <>
                    <Sparkles size={16} /> Clone Voice via API
                  </>
                )}
              </button>

              {cloneProgress && (
                <div className="generation-progress">
                  <div className="progress-label">
                    <span>{cloneProgress.label}</span>
                    <span>{Math.round(cloneProgress.percent)}%</span>
                  </div>
                  <div className="progress-track">
                    <span style={{ width: `${cloneProgress.percent}%` }} />
                  </div>
                </div>
              )}
            </div>
          )}

          {cloningMode === 'professional' && (
            <div className="professional-cloning" style={{ display: 'grid', gap: 12 }}>
              <h4>Professional Voice Cloning (PVC)</h4>
              <p className="panel-subtle">
                Upload 30+ minutes of high-quality studio audio for a production-grade ElevenLabs clone with fine-tuned training.
              </p>
              <div className="form-field">
                <label htmlFor="pvc-voice-name">Voice Name</label>
                <input
                  id="pvc-voice-name"
                  type="text"
                  value={voiceName}
                  onChange={(e) => setVoiceName(e.target.value)}
                  placeholder="e.g. Studio Narrator Pro"
                  className="form-input"
                />
              </div>
              <div className="config-grid">
                <div className="config-field">
                  <label htmlFor="pvc-lang">Language Code</label>
                  <input
                    id="pvc-lang"
                    type="text"
                    value={pvcLanguage}
                    onChange={(e) => setPvcLanguage(e.target.value)}
                    placeholder="en, hi, es, fr…"
                    className="config-input"
                  />
                </div>
                <div className="config-field">
                  <label htmlFor="pvc-model">Training Base Model</label>
                  <select id="pvc-model" className="select" value={pvcModelId} onChange={(e) => setPvcModelId(e.target.value)}>
                    <option value="eleven_multilingual_v2">Eleven Multilingual v2</option>
                    <option value="eleven_turbo_v2_5">Eleven Turbo v2.5</option>
                  </select>
                </div>
              </div>
              <div className="upload-zone" onClick={() => document.getElementById('pvc-files-input')?.click()}>
                <Upload size={32} />
                <p>Click to select training audio files ({pvcFiles.length} selected)</p>
                <span className="panel-subtle">WAV, MP3, FLAC · Clean single-speaker speech</span>
                <input
                  id="pvc-files-input"
                  type="file"
                  accept="audio/*"
                  multiple
                  className="hidden-input"
                  onChange={(e) => {
                    const files = Array.from(e.target.files || [])
                    if (files.length) setPvcFiles((prev) => [...prev, ...files])
                  }}
                />
              </div>
              {pvcFiles.length > 0 && (
                <div style={{ display: 'grid', gap: 4 }}>
                  {pvcFiles.map((f, idx) => (
                    <div key={`${f.name}-${idx}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className="panel-subtle">{f.name} ({(f.size / 1e6).toFixed(1)} MB)</span>
                      <button type="button" className="icon-button danger" onClick={() => setPvcFiles((prev) => prev.filter((_, i) => i !== idx))}>
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <button
                type="button"
                className="button button-dark generate-button"
                onClick={() => void createProfessionalVoice()}
                disabled={cloning || !voiceName.trim() || pvcFiles.length === 0 || !elevenAvailable}
              >
                {cloning ? <span className="spinner" /> : <Cpu size={16} />}
                {cloning ? cloneProgress?.label || 'Training PVC…' : 'Create & Train PVC'}
              </button>
              {!elevenAvailable && (
                <Link to="/settings" className="button button-ghost">
                  <ArrowUpRight size={14} /> Configure ElevenLabs API in Settings
                </Link>
              )}
            </div>
          )}
        </section>

        {/* Right: Cloned Voices + Emotional Generation Tester */}
        <section className="studio-panel cloned-voices-panel">
          <div className="studio-panel-head">
            <div>
              <span className="panel-label">Your Cloned Voices</span>
              <span className="panel-subtle">{clonedVoices.length} voice(s)</span>
            </div>
          </div>

          {clonedVoices.length === 0 ? (
            <div className="empty-state">
              <Sparkles size={32} />
              <h3>No cloned voices yet</h3>
              <p>Connect your API key in Settings and clone a voice using the form on the left.</p>
            </div>
          ) : (
            <>
              <div className="cloned-voice-grid">
                {clonedVoices.map((cv) => {
                  const voice = allVoices.find((v) => v.id === cv.id)
                  const missingRemote = !cv.externalId
                  return (
                    <div key={cv.id} className="cloned-voice-card">
                      <VoiceAvatar
                        voice={voice || { initials: cv.name.slice(0, 2), gradient: '#c8f560' } as Voice}
                        size="lg"
                      />
                      <div className="cloned-voice-info">
                        {editingCloneId === cv.id ? (
                          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                            <input
                              type="text"
                              className="config-input"
                              value={editCloneName}
                              onChange={(e) => setEditCloneName(e.target.value)}
                            />
                            <button type="button" className="icon-button" onClick={() => void saveCloneRename(cv)} aria-label="Save name">
                              <Check size={13} />
                            </button>
                          </div>
                        ) : (
                          <strong>{cv.name}</strong>
                        )}
                        <span>
                          {cv.provider}
                          {cv.externalId ? ` · ${cv.externalId.slice(0, 8)}…` : ' · needs API re-clone'}
                          {cv.primaryEmotion && cv.primaryEmotion !== 'neutral'
                            ? ` · ${getEmotionPreset(cv.primaryEmotion).label}`
                            : ''}
                        </span>
                        {cv.emotions && cv.emotions.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 3 }}>
                            {cv.emotions.slice(0, 5).map((eId) => (
                              <span key={eId} className="emotion-pill-tag">
                                {getEmotionPreset(eId).label}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="cloned-voice-actions">
                        <button
                          type="button"
                          className={`icon-button ${previewingClone === cv.id ? 'is-active' : ''}`}
                          onClick={() => void previewClonedVoice(cv.id)}
                          disabled={missingRemote}
                          aria-label={previewingClone === cv.id ? 'Stop preview' : 'Preview voice via API'}
                          title={missingRemote ? 'Re-clone with API to preview' : 'Preview via API'}
                        >
                          {previewingClone === cv.id ? (
                            <Square size={14} fill="currentColor" />
                          ) : (
                            <Play size={14} fill="currentColor" />
                          )}
                        </button>
                        <button
                          type="button"
                          className="icon-button"
                          onClick={() => { setEditingCloneId(cv.id); setEditCloneName(cv.name) }}
                          aria-label="Rename clone"
                        >
                          <Edit size={13} />
                        </button>
                        <button
                          type="button"
                          className="icon-button"
                          onClick={() => {
                            downloadText(JSON.stringify(cv, null, 2), `${slugify(cv.name)}-clone.json`)
                            notify('Clone profile exported')
                          }}
                          aria-label="Export clone profile"
                        >
                          <Download size={13} />
                        </button>
                        <Link
                          to={`/studio?tool=tts&voice=${cv.id}&emotion=${cv.primaryEmotion || testEmotion}`}
                          className="button button-small button-dark"
                        >
                          Use in TTS
                        </Link>
                        <button
                          type="button"
                          className="icon-button danger"
                          onClick={() => deleteClonedVoice(cv.id)}
                          aria-label="Delete voice"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Generate Emotional Voice directly inside Cloning Studio */}
              <div className="clone-test-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <div>
                    <span className="panel-label">Generate with Emotion (API)</span>
                    <span className="panel-subtle" style={{ display: 'block' }}>
                      Pick Happy, Cry, Sad, Angry or any emotion — locked to 100% cloned voice ID.
                    </span>
                  </div>
                </div>

                <div className="config-grid">
                  <div className="config-field">
                    <label htmlFor="clone-gen-voice">Cloned Voice</label>
                    <select
                      id="clone-gen-voice"
                      className="select"
                      value={testCloneId}
                      onChange={(e) => setTestCloneId(e.target.value)}
                    >
                      {clonedVoices.map((cv) => (
                        <option key={cv.id} value={cv.id}>
                          {cv.name} {cv.externalId ? '(API Ready)' : '(Needs Re-clone)'}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="config-field">
                    <label htmlFor="clone-gen-model">API Model (Exact Output)</label>
                    <select
                      id="clone-gen-model"
                      className="select"
                      value={testModelId}
                      onChange={(e) => setTestModelId(e.target.value)}
                    >
                      {CLONE_MODELS.map((m) => (
                        <option key={m.id} value={m.id}>{m.label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="form-field">
                  <label>Select Emotion ({getEmotionPreset(testEmotion).label})</label>
                  <div className="emotion-chip-grid" role="group" aria-label="Emotion selector">
                    {VOICE_EMOTIONS.map((emo) => (
                      <button
                        key={emo.id}
                        type="button"
                        className={`emotion-chip ${testEmotion === emo.id ? 'is-active' : ''}`}
                        onClick={() => pickTestEmotion(emo.id)}
                        title={emo.tagline}
                      >
                        {emo.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="form-field">
                  <label htmlFor="clone-gen-text">Script for Cloned Voice</label>
                  <textarea
                    id="clone-gen-text"
                    rows={3}
                    className="form-input"
                    value={testText}
                    onChange={(e) => {
                      setTestText(e.target.value)
                      setTestScriptEdited(true)
                    }}
                    placeholder="Type anything to generate in your cloned voice with this emotion…"
                  />
                </div>

                <div className="config-grid">
                  <div className="config-field">
                    <label htmlFor="clone-gen-format">Audio Format</label>
                    <select
                      id="clone-gen-format"
                      className="select"
                      value={testOutputFormat}
                      onChange={(e) => setTestOutputFormat(e.target.value)}
                    >
                      <option value="mp3_44100_192">MP3 44.1kHz 192kbps (Studio)</option>
                      <option value="pcm_44100">PCM 44.1kHz (Uncompressed Exact)</option>
                      <option value="mp3_44100_128">MP3 44.1kHz 128kbps</option>
                    </select>
                  </div>
                  <div className="config-field">
                    <label htmlFor="clone-gen-sim">Voice Match Lock ({Math.round(testSimilarity * 100)}%)</label>
                    <select
                      id="clone-gen-sim"
                      className="select"
                      value={String(testSimilarity)}
                      onChange={(e) => setTestSimilarity(Number(e.target.value))}
                    >
                      <option value="0.98">98% Maximum Exact Clone</option>
                      <option value="0.95">95% High Fidelity Lock</option>
                      <option value="0.85">85% Balanced Expressive</option>
                    </select>
                  </div>
                  <div className="config-field">
                    <label htmlFor="clone-gen-seed">Exact Seed (optional)</label>
                    <input
                      id="clone-gen-seed"
                      type="text"
                      className="config-input"
                      value={testSeed}
                      onChange={(e) => setTestSeed(e.target.value.replace(/[^0-9]/g, ''))}
                      placeholder="e.g. 42100 (repeatable)"
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <button
                    type="button"
                    className="button button-dark"
                    style={{ flex: '1 1 170px', minWidth: 0 }}
                    disabled={generatingCloneAudio || !activeTestClone?.externalId || !apiCloningReady}
                    onClick={() => void generateWithClonedEmotion()}
                  >
                    {generatingCloneAudio ? (
                      <>
                        <span className="spinner" aria-hidden="true" /> Calling API…
                      </>
                    ) : (
                      <>
                        <Sparkles size={15} /> Generate {getEmotionPreset(testEmotion).label} Voice
                      </>
                    )}
                  </button>
                  {activeTestClone && (
                    <Link
                      to={`/studio?tool=tts&voice=${activeTestClone.id}&emotion=${testEmotion}`}
                      className="button button-ghost button-small"
                    >
                      Open in TTS <ArrowUpRight size={13} />
                    </Link>
                  )}
                </div>

                {cloneAudioResult && (
                  <AudioPlayer
                    src={cloneAudioResult.url}
                    title={`${cloneAudioResult.voiceName} · ${cloneAudioResult.emotionLabel}`}
                    subtitle={`API Model: ${cloneAudioResult.modelId}`}
                    downloadName={`clone-${slugify(cloneAudioResult.voiceName)}-${slugify(cloneAudioResult.emotionLabel)}.${inferAudioExtension(cloneAudioResult.blob, testOutputFormat.startsWith('pcm') ? 'wav' : 'mp3')}`}
                  />
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
