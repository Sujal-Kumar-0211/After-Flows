import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  Check,
  Info,
  Lock,
  Play,
  Save,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react'
import { StudioHeader } from '@/studio/StudioHeader'
import { VoicePicker } from '@/studio/VoicePicker'
import { RangeField } from '@/studio/RangeField'
import { VoiceAvatar } from '@/components/VoiceAvatar'
import { Waveform } from '@/components/Waveform'
import { AudioPlayer } from '@/components/AudioPlayer'
import { useCustomVoices } from '@/hooks/useVoices'
import { useSystemVoices } from '@/hooks/useSystemVoices'
import { useHistory } from '@/hooks/useHistory'
import { useToast } from '@/components/ToastProvider'
import {
  defaultSpeechSettings,
  speakWithDevice,
  stopSpeaking,
} from '@/lib/tts'
import { slugify } from '@/lib/audio'
import {
  getVoiceCategories,
  voices,
  type CustomVoice,
  type Voice,
} from '@/data/voices'
import {
  base64AudioToBlob,
  designElevenLabsVoice,
  hasElevenLabs,
  listElevenLabsVoices,
  remixElevenLabsVoice,
  saveDesignedVoice,
  type ElevenVoice,
} from '@/lib/elevenlabs'
import { getCustomEngine, resolveElevenLabsVoiceId } from '@/lib/custom-tts'
import { useProviderStore } from '@/lib/provider-manager'

const designSeeds = [
  {
    suffix: 'Ember',
    tagline: 'Warm, close and quietly confident.',
    gradient: 'linear-gradient(145deg, #ffc59a, #d76b47 55%, #6f2614)',
    pitch: 0.03,
    rate: 0.96,
  },
  {
    suffix: 'Lumen',
    tagline: 'Clear, bright and easy to follow.',
    gradient: 'linear-gradient(145deg, #d9ff8e, #7bbd3d 55%, #315a12)',
    pitch: 0.09,
    rate: 1.05,
  },
  {
    suffix: 'Slate',
    tagline: 'Low, measured and cinematic.',
    gradient: 'linear-gradient(145deg, #b9d6ff, #4f82bd 55%, #1e3f66)',
    pitch: -0.08,
    rate: 0.9,
  },
]

const starterPrompt =
  'A warm, unhurried narrator for a late-night documentary. Close to the microphone, curious, never theatrical.'

type AiCandidate = {
  generated_voice_id: string
  audioUrl: string
  durationSecs?: number
  name: string
}

export function VoiceDesign() {
  const { customVoices, setCustomVoices } = useCustomVoices()
  const connections = useProviderStore((s) => s.connections)
  const elevenAvailable = useMemo(() => {
    void connections
    return hasElevenLabs()
  }, [connections])
  const allVoices = useMemo<Voice[]>(
    () => [...customVoices, ...voices],
    [customVoices],
  )
  const [designMode, setDesignMode] = useState<'local' | 'ai-design' | 'remix'>(() =>
    hasElevenLabs() ? 'ai-design' : 'local',
  )
  const [description, setDescription] = useState(starterPrompt)
  const [sampleText, setSampleText] = useState(
    'In a quiet room after midnight, every word carries a little more weight than it did at noon.',
  )
  const [baseVoiceId, setBaseVoiceId] = useState('aria')
  const [age, setAge] = useState(52)
  const [warmth, setWarmth] = useState(0.68)
  const [energy, setEnergy] = useState(0.42)
  const [pace, setPace] = useState(0.5)
  const [guidanceScale, setGuidanceScale] = useState(5)
  const [loudness, setLoudness] = useState(0.5)
  const [promptStrength, setPromptStrength] = useState(0.5)
  const [seed, setSeed] = useState('')
  const [designs, setDesigns] = useState<Voice[]>([])
  const [aiCandidates, setAiCandidates] = useState<AiCandidate[]>([])
  const [remoteVoices, setRemoteVoices] = useState<ElevenVoice[]>([])
  const [remixSourceVoiceId, setRemixSourceVoiceId] = useState('')
  const [generatingAi, setGeneratingAi] = useState(false)
  const [savingAiId, setSavingAiId] = useState<string | null>(null)
  const [playingId, setPlayingId] = useState<string | null>(null)
  const previewAudioRef = useRef<HTMLAudioElement | null>(null)
  const [savedIds, setSavedIds] = useState<string[]>([])
  const { supported } = useSystemVoices()
  const { addHistory } = useHistory()
  const { notify } = useToast()

  const baseVoice =
    allVoices.find((voice) => voice.id === baseVoiceId) ?? allVoices[0]

  useEffect(() => {
    if (elevenAvailable && remoteVoices.length === 0) {
      listElevenLabsVoices()
        .then((list) => {
          setRemoteVoices(list)
          if (list[0]) setRemixSourceVoiceId((prev) => prev || list[0].voice_id)
        })
        .catch(() => {})
    }
  }, [elevenAvailable, remoteVoices.length])

  useEffect(() => {
    return () => {
      stopSpeaking()
      previewAudioRef.current?.pause()
    }
  }, [])

  const generateDesigns = async () => {
    if (!description.trim()) {
      notify('Describe the voice you want first.', 'error')
      return
    }
    if (designMode === 'ai-design' || designMode === 'remix') {
      if (!elevenAvailable) {
        notify('Connect an ElevenLabs API key in Settings to run AI Voice Design / Remix.', 'error')
        return
      }
      setGeneratingAi(true)
      setAiCandidates([])
      try {
        const parsedSeed = seed.trim() ? Number(seed) : undefined
        const previews =
          designMode === 'ai-design'
            ? await designElevenLabsVoice(description.trim(), sampleText.trim() || starterPrompt, {
                loudness,
                guidanceScale,
                seed: parsedSeed,
              })
            : await remixElevenLabsVoice(
                remixSourceVoiceId || resolveElevenLabsVoiceId(baseVoice),
                description.trim(),
                {
                  text: sampleText.trim() || undefined,
                  loudness,
                  guidanceScale,
                  promptStrength,
                  seed: parsedSeed,
                },
              )

        const built: AiCandidate[] = await Promise.all(
          previews.map(async (p, idx) => {
            const blob = await base64AudioToBlob(p.audio_base_64, p.media_type || 'audio/mpeg')
            return {
              generated_voice_id: p.generated_voice_id,
              audioUrl: URL.createObjectURL(blob),
              durationSecs: p.duration_secs,
              name: `${designMode === 'remix' ? 'Remixed' : 'Designed'} Voice ${idx + 1}`,
            }
          }),
        )
        setAiCandidates(built)
        setSavedIds([])
        notify(`Generated ${built.length} AI voice preview(s)`)
      } catch (err) {
        notify(err instanceof Error ? err.message : 'AI voice generation failed.', 'error')
      } finally {
        setGeneratingAi(false)
      }
      return
    }

    const nextDesigns = designSeeds.map((seedItem, index) => {
      const name = `${baseVoice.name} ${seedItem.suffix}`
      const pitch = Math.min(
        Math.max(
          baseVoice.pitch +
            seedItem.pitch +
            (warmth - 0.5) * 0.18 +
            (energy - 0.5) * 0.08 +
            (age - 50) * 0.0016,
          0.55,
        ),
        1.8,
      )
      const rate = Math.min(
        Math.max(
          baseVoice.rate * (0.82 + pace * 0.36) + (energy - 0.5) * 0.08 + seedItem.rate - 1,
          0.55,
        ),
        1.7,
      )
      const voice: Voice = {
        ...baseVoice,
        id: `design-${Date.now()}-${index}`,
        name,
        tagline: seedItem.tagline,
        description: `${description.trim()} Shaped from ${baseVoice.name}.`,
        gradient: seedItem.gradient,
        initials: name
          .split(' ')
          .map((part) => part[0])
          .join('')
          .slice(0, 2)
          .toUpperCase(),
        pitch,
        rate,
        kokoroId: undefined,
        featured: false,
      }
      return voice
    })
    setDesigns(nextDesigns)
    setSavedIds([])
    notify('Three voice directions ready to preview')
  }

  const saveAiCandidate = async (candidate: AiCandidate) => {
    setSavingAiId(candidate.generated_voice_id)
    try {
      const voiceId = await saveDesignedVoice(
        candidate.name,
        description.trim(),
        candidate.generated_voice_id,
      )
      const custom: CustomVoice = {
        ...baseVoice,
        id: `custom-${slugify(candidate.name)}-${Date.now()}`,
        name: candidate.name,
        tagline: designMode === 'remix' ? 'ElevenLabs Voice Remix' : 'ElevenLabs Voice Design',
        description: description.trim(),
        gradient: 'linear-gradient(145deg, #c8f560, #4a7a18)',
        initials: candidate.name.slice(0, 2).toUpperCase(),
        kokoroId: undefined,
        featured: false,
        custom: true,
        baseVoiceId: voiceId,
        design: { warmth, energy, pace },
      }
      setCustomVoices((current) => [custom, ...current])
      setSavedIds((current) => [...current, candidate.generated_voice_id])
      addHistory({
        tool: 'voice-design',
        title: candidate.name,
        subtitle: `ElevenLabs ${designMode === 'remix' ? 'Remix' : 'Design'}`,
        payload: { voiceId: custom.id },
      })
      notify(`${candidate.name} saved to ElevenLabs and your Voice Library!`)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save designed voice.', 'error')
    } finally {
      setSavingAiId(null)
    }
  }

  const preview = async (voice: Voice) => {
    if (playingId === voice.id) {
      stopSpeaking()
      previewAudioRef.current?.pause()
      setPlayingId(null)
      return
    }
    const engine = getCustomEngine()
    if (engine?.available) {
      stopSpeaking()
      previewAudioRef.current?.pause()
      setPlayingId(voice.id)
      try {
        const blob = await engine.speak(voice.sample, voice, defaultSpeechSettings, { exactFidelity: true })
        const url = URL.createObjectURL(blob)
        const player = new Audio(url)
        previewAudioRef.current = player
        player.onended = () => {
          setPlayingId(null)
          URL.revokeObjectURL(url)
        }
        await player.play()
        return
      } catch (err) {
        setPlayingId(null)
        notify(err instanceof Error ? err.message : 'API voice preview failed.', 'error')
        return
      }
    }
    if (!supported) {
      notify('This browser does not support device voices.', 'error')
      return
    }
    stopSpeaking()
    setPlayingId(voice.id)
    await speakWithDevice(voice.sample, voice, defaultSpeechSettings, {
      onEnd: () => setPlayingId(null),
      onError: (message) => {
        setPlayingId(null)
        notify(message, 'error')
      },
    })
  }

  const saveDesign = (voice: Voice) => {
    const custom: CustomVoice = {
      ...voice,
      id: `custom-${slugify(voice.name)}-${Date.now()}`,
      custom: true,
      baseVoiceId: baseVoice.id,
      design: { warmth, energy, pace },
    }
    setCustomVoices((current) => [custom, ...current])
    setSavedIds((current) => [...current, voice.id])
    addHistory({
      tool: 'voice-design',
      title: voice.name,
      subtitle: `Designed from ${baseVoice.name}`,
      payload: { voiceId: custom.id },
    })
    notify(`${voice.name} saved to your voice library`)
  }

  const removeCustom = (id: string) => {
    setCustomVoices((current) => current.filter((voice) => voice.id !== id))
    notify('Designed voice removed', 'info')
  }

  return (
    <div className="studio-tool">
      <StudioHeader
        eyebrow="Create · Voice design"
        title="Describe the voice. Shape the feeling."
        description="Generate synthetic voice directions from a text description — or switch to Voice Cloning if you want to clone from an audio sample."
        badge={
          <span className="studio-badge">
            <Lock size={12} /> Prompt-based design
          </span>
        }
        actions={
          <div className="tool-tabs">
            <button
              type="button"
              className={designMode === 'local' ? 'is-active' : ''}
              onClick={() => setDesignMode('local')}
            >
              <Lock size={13} /> Local Presets
            </button>
            <button
              type="button"
              className={designMode === 'ai-design' ? 'is-active' : ''}
              onClick={() => setDesignMode('ai-design')}
            >
              <Sparkles size={13} /> AI Design
            </button>
            <button
              type="button"
              className={designMode === 'remix' ? 'is-active' : ''}
              onClick={() => setDesignMode('remix')}
            >
              <SlidersHorizontal size={13} /> Voice Remix
            </button>
          </div>
        }
      />

      <div className="voice-design-layout">
        <section className="studio-panel voice-design-form">
          <div className="studio-panel-head">
            <div>
              <span className="panel-label">
                {designMode === 'remix' ? 'Remix Existing Voice' : 'Voice direction'}
              </span>
              <span className="panel-subtle">Describe it like a character, not a spec sheet.</span>
            </div>
          </div>
          <label className="field-block">
            <span className="field-label">
              {designMode === 'remix' ? 'Remix Prompt' : 'Description'}
            </span>
            <textarea
              className="design-textarea"
              value={description}
              onChange={(event) => setDescription(event.target.value.slice(0, 500))}
              rows={4}
              placeholder={
                designMode === 'remix'
                  ? 'Make the voice slightly deeper, warmer, with a calm British cadence…'
                  : 'Warm, unhurried, close to the microphone…'
              }
            />
            <span className="field-count">{description.length}/500</span>
          </label>

          {designMode === 'local' ? (
            <>
              <VoicePicker
                voices={allVoices}
                value={baseVoiceId}
                onChange={setBaseVoiceId}
                label="Start from"
              />

              <div className="range-stack">
                <RangeField
                  label="Age"
                  value={age}
                  min={18}
                  max={80}
                  step={1}
                  onChange={setAge}
                  display={`${age}`}
                  hint="A small influence on pitch and pace."
                />
                <RangeField
                  label="Warmth"
                  value={warmth}
                  min={0}
                  max={1}
                  step={0.05}
                  onChange={setWarmth}
                  display={`${Math.round(warmth * 100)}%`}
                />
                <RangeField
                  label="Energy"
                  value={energy}
                  min={0}
                  max={1}
                  step={0.05}
                  onChange={setEnergy}
                  display={`${Math.round(energy * 100)}%`}
                />
                <RangeField
                  label="Pace"
                  value={pace}
                  min={0}
                  max={1}
                  step={0.05}
                  onChange={setPace}
                  display={`${Math.round(pace * 100)}%`}
                />
              </div>
            </>
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {designMode === 'remix' && (
                <label className="field-block">
                  <span className="field-label">Source Voice to Remix</span>
                  {remoteVoices.length > 0 ? (
                    <select
                      className="select"
                      value={remixSourceVoiceId}
                      onChange={(e) => setRemixSourceVoiceId(e.target.value)}
                    >
                      {remoteVoices.map((rv) => (
                        <option key={rv.voice_id} value={rv.voice_id}>
                          {rv.name} ({rv.category || 'voice'})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <VoicePicker
                      voices={allVoices}
                      value={baseVoiceId}
                      onChange={setBaseVoiceId}
                      label="Base voice"
                    />
                  )}
                </label>
              )}
              <label className="field-block">
                <span className="field-label">Preview Script (100-1000 chars recommended)</span>
                <textarea
                  className="design-textarea"
                  rows={3}
                  value={sampleText}
                  onChange={(e) => setSampleText(e.target.value)}
                />
              </label>
              <RangeField
                label="Guidance Scale"
                value={guidanceScale}
                min={1}
                max={20}
                step={0.5}
                onChange={setGuidanceScale}
                display={`${guidanceScale}`}
              />
              <RangeField
                label="Loudness"
                value={loudness}
                min={-1}
                max={1}
                step={0.1}
                onChange={setLoudness}
                display={loudness.toFixed(1)}
              />
              {designMode === 'remix' && (
                <RangeField
                  label="Prompt Strength"
                  value={promptStrength}
                  min={0}
                  max={1}
                  step={0.05}
                  onChange={setPromptStrength}
                  display={`${Math.round(promptStrength * 100)}%`}
                />
              )}
              <label className="field-block">
                <span className="field-label">Seed (optional)</span>
                <input
                  type="text"
                  className="config-input"
                  value={seed}
                  onChange={(e) => setSeed(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="Random if blank"
                />
              </label>
            </div>
          )}

          <button
            type="button"
            className="button button-dark generate-button"
            onClick={() => void generateDesigns()}
            disabled={generatingAi || (designMode !== 'local' && !elevenAvailable)}
          >
            {generatingAi ? <span className="spinner" /> : <Sparkles size={16} />}
            {generatingAi
              ? 'Generating AI previews…'
              : designMode === 'ai-design'
                ? 'Generate 3 AI Voices'
                : designMode === 'remix'
                  ? 'Remix Voice (3 takes)'
                  : 'Design 3 voices'}
          </button>

          <div className="design-note">
            <Info size={14} />
            <span>
              Voice Design shapes a synthetic voice preset from your text description. Want
              to clone a voice from an audio sample instead?{' '}
              <Link to="/studio?tool=voice-cloning">Open Voice Cloning</Link>.
            </span>
          </div>
        </section>

        <section className="voice-design-results">
          <div className="studio-panel-head voice-results-head">
            <div>
              <span className="panel-label">Directions</span>
              <span className="panel-subtle">
                Preview, then save the one that fits.
              </span>
            </div>
            <span className="result-count">
              {designMode === 'local'
                ? `${designs.length} of 3`
                : `${aiCandidates.length} AI preview${aiCandidates.length === 1 ? '' : 's'}`}
            </span>
          </div>

          {designMode !== 'local' && aiCandidates.length > 0 ? (
            <div className="design-cards">
              {aiCandidates.map((cand) => {
                const isSaved = savedIds.includes(cand.generated_voice_id)
                return (
                  <article className="design-card" key={cand.generated_voice_id}>
                    <div className="design-card-top">
                      <div className="design-card-title">
                        <input
                          type="text"
                          className="config-input"
                          value={cand.name}
                          onChange={(e) =>
                            setAiCandidates((prev) =>
                              prev.map((c) =>
                                c.generated_voice_id === cand.generated_voice_id ? { ...c, name: e.target.value } : c,
                              ),
                            )
                          }
                        />
                        <p>{cand.durationSecs ? `${cand.durationSecs.toFixed(1)}s preview` : 'AI generated candidate'}</p>
                      </div>
                    </div>
                    <AudioPlayer
                      src={cand.audioUrl}
                      title={cand.name}
                      subtitle="ElevenLabs generated preview"
                    />
                    <div className="design-card-actions" style={{ marginTop: 8 }}>
                      <button
                        type="button"
                        className="button button-small button-dark"
                        onClick={() => void saveAiCandidate(cand)}
                        disabled={isSaved || savingAiId === cand.generated_voice_id}
                      >
                        {isSaved ? <Check size={13} /> : <Save size={13} />}
                        {savingAiId === cand.generated_voice_id ? 'Saving…' : isSaved ? 'Saved' : 'Save to Voice Library'}
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          ) : designs.length === 0 ? (
            <div className="design-placeholder">
              <div className="design-placeholder-orb" aria-hidden="true">
                <span />
              </div>
              <div>
                <strong>Your directions will appear here.</strong>
                <p>
                  Describe a feeling, pick a starting voice and generate three
                  interpretations. Each one can be previewed and saved.
                </p>
              </div>
            </div>
          ) : (
            <div className="design-cards">
              {designs.map((voice) => {
                const saved = savedIds.includes(voice.id)
                return (
                  <article className="design-card" key={voice.id}>
                    <div className="design-card-top">
                      <VoiceAvatar voice={voice} size="lg" active={playingId === voice.id} />
                      <div className="design-card-title">
                        <h3>{voice.name}</h3>
                        <p>{voice.tagline}</p>
                      </div>
                      <span className="design-card-index">
                        {designSeeds[designs.indexOf(voice)]?.suffix}
                      </span>
                    </div>
                    <div className="design-card-wave">
                      <Waveform bars={32} active={playingId === voice.id} color="#c8f560" />
                    </div>
                    <div className="design-card-meta">
                      <span>{getVoiceCategories(voice)[0]}</span>
                      <span>{voice.flag} {voice.language}</span>
                    </div>
                    <div className="design-card-actions">
                      <button
                        type="button"
                        className="button button-small button-ghost"
                        onClick={() => void preview(voice)}
                      >
                        {playingId === voice.id ? (
                          <Square size={12} fill="currentColor" />
                        ) : (
                          <Play size={12} fill="currentColor" />
                        )}
                        {playingId === voice.id ? 'Stop' : 'Preview'}
                      </button>
                      <button
                        type="button"
                        className="button button-small button-dark"
                        onClick={() => saveDesign(voice)}
                        disabled={saved}
                      >
                        {saved ? <Check size={13} /> : <Save size={13} />}
                        {saved ? 'Saved' : 'Save voice'}
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          )}

          {customVoices.length > 0 && (
            <div className="designed-voices">
              <div className="studio-panel-head">
                <div>
                  <span className="panel-label">Your designed voices</span>
                  <span className="panel-subtle">Available in the voice picker.</span>
                </div>
                <span className="result-count">{customVoices.length}</span>
              </div>
              <div className="designed-voice-list">
                {customVoices.map((voice) => (
                  <div className="designed-voice-row" key={voice.id}>
                    <VoiceAvatar voice={voice} size="sm" />
                    <div>
                      <strong>{voice.name}</strong>
                      <span>{voice.tagline}</span>
                    </div>
                    <button
                      type="button"
                      className="icon-button"
                      onClick={() => void preview(voice)}
                      aria-label={`Preview ${voice.name}`}
                    >
                      {playingId === voice.id ? (
                        <Square size={13} fill="currentColor" />
                      ) : (
                        <Play size={13} fill="currentColor" />
                      )}
                    </button>
                    <button
                      type="button"
                      className="icon-button danger"
                      onClick={() => removeCustom(voice.id)}
                      aria-label={`Delete ${voice.name}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      <div className="studio-bottom-note">
        <span><Lock size={13} /> Prompt-based voice design</span>
        <span className="studio-bottom-note-link">
          Have a voice sample? <Link to="/studio?tool=voice-cloning">Open Voice Cloning</Link>
        </span>
        <span className="studio-bottom-note-link">
          Use a designed voice in <Link to="/studio?tool=tts">Text to speech</Link>{' '}
          <ArrowUpRight size={12} />
        </span>
      </div>
    </div>
  )
}
