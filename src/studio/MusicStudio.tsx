import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  Clapperboard,
  Disc3,
  Download,
  ListMusic,
  Lock,
  Moon,
  Music2,
  PartyPopper,
  SlidersHorizontal,
  Sparkles,
  Target,
} from 'lucide-react'
import { StudioHeader } from '@/studio/StudioHeader'
import { RangeField } from '@/studio/RangeField'
import { AudioPlayer } from '@/components/AudioPlayer'
import { Waveform } from '@/components/Waveform'
import { useHistory } from '@/hooks/useHistory'
import { useToast } from '@/components/ToastProvider'
import {
  generateMusic,
  type MusicMood,
} from '@/lib/audio'
import { formatDuration } from '@/lib/tts'
import { generateMusicElevenLabs, generateMusicPlanElevenLabs, hasElevenLabs } from '@/lib/elevenlabs'
import { useProviderStore } from '@/lib/provider-manager'

const moods: {
  id: MusicMood
  label: string
  description: string
  icon: typeof Target
  gradient: string
  accent: string
  tempo: number
}[] = [
  {
    id: 'focus',
    label: 'Focus',
    description: 'Soft pads and a patient pulse.',
    icon: Target,
    gradient: 'linear-gradient(145deg, #d6e6ff, #7e9bc8 55%, #334b70)',
    accent: '#b8d7ff',
    tempo: 82,
  },
  {
    id: 'cinematic',
    label: 'Cinematic',
    description: 'Low strings and a slow reveal.',
    icon: Clapperboard,
    gradient: 'linear-gradient(145deg, #ffd9b0, #c37b4b 55%, #5f2e17)',
    accent: '#ffb38a',
    tempo: 92,
  },
  {
    id: 'playful',
    label: 'Playful',
    description: 'Bright plucks and a moving bass.',
    icon: PartyPopper,
    gradient: 'linear-gradient(145deg, #e3ff9f, #91c449 55%, #3d6518)',
    accent: '#d7ff63',
    tempo: 124,
  },
  {
    id: 'dreamy',
    label: 'Dreamy',
    description: 'Wide chords and a soft landing.',
    icon: Moon,
    gradient: 'linear-gradient(145deg, #e7d4ff, #a27bd4 55%, #4d2d78)',
    accent: '#d8c2ff',
    tempo: 72,
  },
]

const keys = ['C', 'D', 'Eb', 'E', 'F', 'G', 'A', 'Bb']

type GeneratedTrack = {
  url: string
  blob: Blob
  duration: number
}

export function MusicStudio() {
  const connections = useProviderStore((s) => s.connections)
  const elevenAvailable = useMemo(() => {
    void connections
    return hasElevenLabs()
  }, [connections])
  const [mode, setMode] = useState<'local' | 'ai'>(() => (hasElevenLabs() ? 'ai' : 'local'))
  const [aiPrompt, setAiPrompt] = useState('Upbeat lo-fi synthwave beat with warm analog pads and crisp drums')
  const [aiDurationSec, setAiDurationSec] = useState(30)
  const [forceInstrumental, setForceInstrumental] = useState(false)
  const [compositionPlanJson, setCompositionPlanJson] = useState('')
  const [planning, setPlanning] = useState(false)
  const [mood, setMood] = useState<MusicMood>('focus')
  const [tempo, setTempo] = useState(82)
  const [duration, setDuration] = useState(16)
  const [key, setKey] = useState('C')
  const [generating, setGenerating] = useState(false)
  const [result, setResult] = useState<GeneratedTrack | null>(null)
  const [downloadTimestamp, setDownloadTimestamp] = useState<number>(Date.now())
  const urlRef = useRef<string | null>(null)
  const { addHistory } = useHistory()
  const { notify } = useToast()
  const activeMood = moods.find((item) => item.id === mood) ?? moods[0]
  const MoodIcon = activeMood.icon

  useEffect(() => {
    return () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    }
  }, [])

  const chooseMood = (next: (typeof moods)[number]) => {
    setMood(next.id)
    setTempo(next.tempo)
  }

  const buildPlan = async () => {
    if (!aiPrompt.trim()) {
      notify('Enter a music prompt first.', 'error')
      return
    }
    if (!elevenAvailable) {
      notify('Connect ElevenLabs in Settings first.', 'error')
      return
    }
    setPlanning(true)
    try {
      const plan = await generateMusicPlanElevenLabs(aiPrompt.trim(), aiDurationSec * 1000)
      setCompositionPlanJson(JSON.stringify(plan, null, 2))
      notify('Composition plan generated — edit sections or click Generate!')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create composition plan.', 'error')
    } finally {
      setPlanning(false)
    }
  }

  const generate = async () => {
    if (mode === 'ai') {
      if (!aiPrompt.trim() && !compositionPlanJson.trim()) {
        notify('Describe the music track first.', 'error')
        return
      }
      if (!elevenAvailable) {
        notify('Connect an ElevenLabs API key in Settings for Eleven Music.', 'error')
        return
      }
      setGenerating(true)
      const ts = Date.now()
      setDownloadTimestamp(ts)
      try {
        let plan: Record<string, unknown> | undefined
        if (compositionPlanJson.trim()) {
          plan = JSON.parse(compositionPlanJson)
        }
        const blob = await generateMusicElevenLabs(aiPrompt.trim(), aiDurationSec * 1000, 'music_v1', {
          forceInstrumental,
          compositionPlan: plan,
        })
        const url = URL.createObjectURL(blob)
        if (urlRef.current) URL.revokeObjectURL(urlRef.current)
        urlRef.current = url
        setResult({ url, blob, duration: aiDurationSec })
        addHistory({
          tool: 'music',
          title: aiPrompt.slice(0, 50) || 'AI Music Track',
          subtitle: `Eleven Music · ${aiDurationSec}s`,
          payload: { text: aiPrompt, engine: 'elevenlabs' },
        })
        notify('AI Music track generated!')
      } catch (err) {
        notify(err instanceof Error ? err.message : 'AI Music generation failed.', 'error')
      } finally {
        setGenerating(false)
      }
      return
    }

    setGenerating(true)
    const newTimestamp = Date.now()
    setDownloadTimestamp(newTimestamp)
    try {
      const audio = await generateMusic({
        mood,
        tempo,
        duration,
        key,
        seed: Math.floor(Math.random() * 999999),
      })
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
      urlRef.current = audio.url
      setResult(audio)
      addHistory({
        tool: 'music',
        title: `${activeMood.label} in ${key} · ${formatDuration(audio.duration)}`,
        subtitle: `${tempo} BPM · original procedural score`,
        payload: { engine: 'web-audio' },
      })
      notify('Original score generated on your device')
    } catch {
      notify('Could not render that track. Try again.', 'error')
    } finally {
      setGenerating(false)
    }
  }

  return (
    <div className="studio-tool">
      <StudioHeader
        eyebrow="Create · Music"
        title="A score for the feeling."
        description="Choose a mood, tempo and key. After Flows builds an original arrangement from synthesized instruments in your browser, then hands you the WAV."
        badge={
          <span className="studio-badge">
            <Lock size={12} /> Original audio
          </span>
        }
        actions={
          <div className="tool-tabs">
            <button
              type="button"
              className={mode === 'local' ? 'is-active' : ''}
              onClick={() => setMode('local')}
            >
              <Lock size={13} /> Procedural Score
            </button>
            <button
              type="button"
              className={mode === 'ai' ? 'is-active' : ''}
              onClick={() => setMode('ai')}
            >
              <Music2 size={13} /> Eleven Music (AI)
            </button>
          </div>
        }
      />

      {mode === 'ai' ? (
        <div className="music-layout">
          <section className="studio-panel music-mood-panel">
            <div className="studio-panel-head">
              <div>
                <span className="panel-label">Eleven Music Prompt & Composition Plan</span>
                <span className="panel-subtle">Describe genre, vocals/lyrics, instruments and structure.</span>
              </div>
              <button
                type="button"
                className="button button-ghost button-small"
                onClick={() => void buildPlan()}
                disabled={planning || !elevenAvailable}
              >
                <ListMusic size={13} /> {planning ? 'Planning…' : 'Draft Composition Plan'}
              </button>
            </div>
            <textarea
              className="tts-textarea"
              rows={4}
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="Describe the song, mood, vocals or lyrics…"
            />
            {compositionPlanJson && (
              <div style={{ marginTop: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <span className="panel-subtle">Editable Composition Plan JSON</span>
                  <button type="button" className="small-text-button" onClick={() => setCompositionPlanJson('')}>Clear plan</button>
                </div>
                <textarea
                  className="config-input"
                  rows={6}
                  style={{ fontFamily: 'monospace', fontSize: '0.75rem' }}
                  value={compositionPlanJson}
                  onChange={(e) => setCompositionPlanJson(e.target.value)}
                />
              </div>
            )}
          </section>

          <aside className="studio-panel music-controls-panel">
            <RangeField
              label="Length"
              value={aiDurationSec}
              min={10}
              max={180}
              step={5}
              onChange={setAiDurationSec}
              display={`${aiDurationSec}s`}
            />
            <label className="toggle-row">
              <input
                type="checkbox"
                checked={forceInstrumental}
                onChange={(e) => setForceInstrumental(e.target.checked)}
              />
              <span>Force instrumental (no vocals)</span>
            </label>
            <button
              type="button"
              className="button button-dark generate-button"
              onClick={() => void generate()}
              disabled={generating || !elevenAvailable}
            >
              {generating ? <span className="spinner" /> : <Sparkles size={16} />}
              {generating ? 'Composing AI track…' : 'Generate AI Music'}
            </button>
            {!elevenAvailable && (
              <span className="generate-note">Connect ElevenLabs in Settings to generate Eleven Music.</span>
            )}
          </aside>
        </div>
      ) : (
      <div className="music-layout">
        <section className="studio-panel music-mood-panel">
          <div className="studio-panel-head">
            <div>
              <span className="panel-label">Mood</span>
              <span className="panel-subtle">Set the emotional temperature.</span>
            </div>
          </div>
          <div className="mood-grid">
            {moods.map((item) => {
              const Icon = item.icon
              return (
                <button
                  type="button"
                  key={item.id}
                  className={`mood-card ${mood === item.id ? 'is-active' : ''}`.trim()}
                  onClick={() => chooseMood(item)}
                  aria-pressed={mood === item.id}
                  style={{ background: item.gradient }}
                >
                  <span className="mood-icon"><Icon size={18} /></span>
                  <span>
                    <strong>{item.label}</strong>
                    <small>{item.description}</small>
                  </span>
                  {mood === item.id && <span className="mood-dot" />}
                </button>
              )
            })}
          </div>
        </section>

        <aside className="studio-panel music-controls-panel">
          <div className="music-controls-top">
            <span className="sfx-controls-icon" style={{ background: activeMood.accent }}>
              <MoodIcon size={19} />
            </span>
            <div>
              <span className="panel-label">{activeMood.label}</span>
              <span className="panel-subtle">A new original cue, every time.</span>
            </div>
          </div>

          <label className="field-block">
            <span className="field-label">Key</span>
            <select
              className="select"
              value={key}
              onChange={(event) => setKey(event.target.value)}
            >
              {keys.map((item) => (
                <option value={item} key={item}>
                  {item} {mood === 'cinematic' || mood === 'focus' ? 'minor' : 'major'}
                </option>
              ))}
            </select>
          </label>

          <div className="range-stack">
            <RangeField
              label="Tempo"
              value={tempo}
              min={60}
              max={150}
              step={1}
              onChange={setTempo}
              display={`${tempo} BPM`}
            />
            <RangeField
              label="Length"
              value={duration}
              min={8}
              max={30}
              step={2}
              onChange={setDuration}
              display={`${duration}s`}
            />
          </div>

          <button
            type="button"
            className="button button-dark generate-button"
            onClick={() => void generate()}
            disabled={generating}
          >
            {generating ? <span className="spinner" /> : <Sparkles size={16} />}
            {generating ? 'Composing…' : 'Generate score'}
          </button>
          <span className="generate-note">
            Synthesis only. No samples, no copyright checks.
          </span>
        </aside>
      </div>
      )}

      <section className="studio-panel music-output-panel">
        <div className="studio-panel-head">
          <div>
            <span className="panel-label">Now playing</span>
            <span className="panel-subtle">
              {result ? `${activeMood.label} · ${key} · ${tempo} BPM` : 'Compose a track to hear it.'}
            </span>
          </div>
          <span className="studio-badge studio-badge-soft">
            <Disc3 size={12} /> 44.1 kHz
          </span>
        </div>
        <div className="music-output">
          <div
            className={`album-art album-art-${mood}`}
            style={{ background: activeMood.gradient }}
            aria-hidden="true"
          >
            <span className="album-art-ring" />
            <span className="album-art-label">
              <strong>{activeMood.label}</strong>
              <small>AF · {key} {tempo}</small>
            </span>
            <Waveform bars={28} active={Boolean(result)} color="#ffffff" />
          </div>
          <div className="music-output-main">
            {result ? (
              <AudioPlayer
                src={result.url}
                title={`${activeMood.label} · ${key}`}
                subtitle={`${tempo} BPM · ${formatDuration(result.duration)} · generated locally`}
                downloadName={`after-flows-music-${mood}-${downloadTimestamp}.wav`}
                durationHint={result.duration}
                accent={activeMood.accent}
              />
            ) : (
              <div className="output-placeholder music-placeholder">
                <span className="output-placeholder-icon">
                  <Waveform bars={42} color="#b9b7ad" />
                </span>
                <div>
                  <strong>Your cue will appear here.</strong>
                  <span>Pick a mood, set the tempo and generate.</span>
                </div>
                <button
                  type="button"
                  className="small-text-button"
                  onClick={() => void generate()}
                >
                  Generate now <ArrowUpRight size={13} />
                </button>
              </div>
            )}
            <div className="music-output-meta">
              <span><SlidersHorizontal size={13} /> Tempo {tempo} BPM</span>
              <span><Download size={13} /> WAV export</span>
              <span><Lock size={13} /> Local</span>
            </div>
          </div>
        </div>
      </section>

      <div className="studio-bottom-note">
        <span><Lock size={13} /> Synthesized locally</span>
        <span>No samples</span>
        <span>Original by construction</span>
        <span className="studio-bottom-note-link">
          Need an effect? <Link to="/studio?tool=sfx">Open the SFX lab</Link>{' '}
          <ArrowUpRight size={12} />
        </span>
      </div>
    </div>
  )
}
