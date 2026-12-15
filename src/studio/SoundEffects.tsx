import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowUpRight,
  CloudRain,
  Drum,
  Lock,
  Repeat,
  Sparkles,
  TrendingUp,
  WandSparkles,
  Wind,
  Zap,
} from 'lucide-react'
import { StudioHeader } from '@/studio/StudioHeader'
import { RangeField } from '@/studio/RangeField'
import { AudioPlayer } from '@/components/AudioPlayer'
import { Waveform } from '@/components/Waveform'
import { useHistory } from '@/hooks/useHistory'
import { useToast } from '@/components/ToastProvider'
import {
  generateSfx,
  type SfxType,
} from '@/lib/audio'
import { formatDuration } from '@/lib/tts'
import { generateSfxElevenLabs, hasElevenLabs } from '@/lib/elevenlabs'
import { useProviderStore } from '@/lib/provider-manager'

const presets: {
  id: SfxType
  label: string
  description: string
  icon: typeof Wind
  accent: string
}[] = [
  {
    id: 'whoosh',
    label: 'Whoosh',
    description: 'A fast pass-by with a soft stereo tail.',
    icon: Wind,
    accent: '#b8d7ff',
  },
  {
    id: 'impact',
    label: 'Impact',
    description: 'A low hit for titles, trailers and reveals.',
    icon: Drum,
    accent: '#ffb38a',
  },
  {
    id: 'riser',
    label: 'Riser',
    description: 'Tension that climbs into the next moment.',
    icon: TrendingUp,
    accent: '#ffd58c',
  },
  {
    id: 'rain',
    label: 'Rain',
    description: 'Soft weather with scattered droplets.',
    icon: CloudRain,
    accent: '#a8d8f0',
  },
  {
    id: 'pulse',
    label: 'Pulse',
    description: 'A rhythmic signal for interfaces and loops.',
    icon: Activity,
    accent: '#d8c2ff',
  },
  {
    id: 'sparkle',
    label: 'Sparkle',
    description: 'A bright shimmer with a short reverb tail.',
    icon: Sparkles,
    accent: '#d7ff63',
  },
]

type GeneratedSfx = {
  url: string
  blob: Blob
  duration: number
}

export function SoundEffects() {
  const connections = useProviderStore((s) => s.connections)
  const elevenAvailable = useMemo(() => {
    void connections
    return hasElevenLabs()
  }, [connections])
  const [mode, setMode] = useState<'local' | 'ai'>(() => (hasElevenLabs() ? 'ai' : 'local'))
  const [aiPrompt, setAiPrompt] = useState('Heavy wooden dungeon door creaking open during a thunderstorm, cinematic foley')
  const [aiDuration, setAiDuration] = useState(4)
  const [promptInfluence, setPromptInfluence] = useState(0.4)
  const [loopEnabled, setLoopEnabled] = useState(false)
  const [selected, setSelected] = useState<SfxType>('whoosh')
  const [duration, setDuration] = useState(2.2)
  const [intensity, setIntensity] = useState(0.72)
  const [brightness, setBrightness] = useState(0.58)
  const [generating, setGenerating] = useState(false)
  const [result, setResult] = useState<GeneratedSfx | null>(null)
  const [downloadTimestamp, setDownloadTimestamp] = useState<number>(Date.now())
  const urlRef = useRef<string | null>(null)
  const { addHistory } = useHistory()
  const { notify } = useToast()
  const preset = presets.find((item) => item.id === selected) ?? presets[0]
  const PresetIcon = preset.icon

  useEffect(() => {
    return () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    }
  }, [])

  const generate = async () => {
    if (mode === 'ai') {
      if (!aiPrompt.trim()) {
        notify('Describe the sound effect first.', 'error')
        return
      }
      if (!elevenAvailable) {
        notify('Connect an ElevenLabs API key in Settings for Text-to-SFX.', 'error')
        return
      }
      setGenerating(true)
      const ts = Date.now()
      setDownloadTimestamp(ts)
      try {
        const blob = await generateSfxElevenLabs(aiPrompt.trim(), aiDuration, promptInfluence, {
          loop: loopEnabled,
          modelId: 'eleven_text_to_sound_v2',
        })
        const url = URL.createObjectURL(blob)
        if (urlRef.current) URL.revokeObjectURL(urlRef.current)
        urlRef.current = url
        setResult({ url, blob, duration: aiDuration })
        addHistory({
          tool: 'sfx',
          title: aiPrompt.slice(0, 50),
          subtitle: `ElevenLabs SFX · ${aiDuration}s${loopEnabled ? ' · loop' : ''}`,
          payload: { text: aiPrompt, engine: 'elevenlabs' },
        })
        notify('AI Sound effect generated')
      } catch (err) {
        notify(err instanceof Error ? err.message : 'AI SFX generation failed.', 'error')
      } finally {
        setGenerating(false)
      }
      return
    }

    setGenerating(true)
    const newTimestamp = Date.now()
    setDownloadTimestamp(newTimestamp)
    try {
      const audio = await generateSfx({
        type: selected,
        duration,
        intensity,
        brightness,
        seed: Math.floor(Math.random() * 999999),
      })
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
      urlRef.current = audio.url
      setResult(audio)
      addHistory({
        tool: 'sfx',
        title: `${preset.label} · ${formatDuration(audio.duration)}`,
        subtitle: `Synthesized effect · ${Math.round(intensity * 100)}% energy`,
        payload: { engine: 'web-audio' },
      })
      notify('Original sound effect generated')
    } catch {
      notify('Could not render that sound. Try again.', 'error')
    } finally {
      setGenerating(false)
    }
  }

  return (
    <div className="studio-tool">
      <StudioHeader
        eyebrow="Create · Sound effects"
        title="Build a sound from nothing."
        description="Every effect is synthesized from raw oscillators and noise with the Web Audio API. No sample packs, no licensing questions, no downloads to manage."
        badge={
          <span className="studio-badge">
            <Lock size={12} /> Web Audio
          </span>
        }
        actions={
          <div className="tool-tabs">
            <button
              type="button"
              className={mode === 'local' ? 'is-active' : ''}
              onClick={() => setMode('local')}
            >
              <Lock size={13} /> Web Audio Presets
            </button>
            <button
              type="button"
              className={mode === 'ai' ? 'is-active' : ''}
              onClick={() => setMode('ai')}
            >
              <WandSparkles size={13} /> Text-to-SFX (AI)
            </button>
          </div>
        }
      />

      {mode === 'ai' ? (
        <div className="sfx-layout">
          <section className="studio-panel sfx-presets-panel">
            <div className="studio-panel-head">
              <div>
                <span className="panel-label">Text-to-Sound Effects</span>
                <span className="panel-subtle">Describe any foley, ambience, UI click or cinematic hit.</span>
              </div>
            </div>
            <textarea
              className="tts-textarea"
              rows={5}
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="e.g., Rain tapping on a glass window with distant thunder, seamless loop"
            />
          </section>

          <aside className="studio-panel sfx-controls-panel">
            <div className="range-stack">
              <RangeField
                label="Duration"
                value={aiDuration}
                min={0.5}
                max={22}
                step={0.5}
                onChange={setAiDuration}
                display={`${aiDuration.toFixed(1)}s`}
              />
              <RangeField
                label="Prompt Influence"
                value={promptInfluence}
                min={0}
                max={1}
                step={0.05}
                onChange={setPromptInfluence}
                display={`${Math.round(promptInfluence * 100)}%`}
              />
            </div>
            <label className="toggle-row">
              <input
                type="checkbox"
                checked={loopEnabled}
                onChange={(e) => setLoopEnabled(e.target.checked)}
              />
              <span><Repeat size={13} /> Seamless Looping SFX (v2)</span>
            </label>
            <button
              type="button"
              className="button button-dark generate-button"
              onClick={() => void generate()}
              disabled={generating || !elevenAvailable}
            >
              {generating ? <span className="spinner" /> : <Sparkles size={16} />}
              {generating ? 'Generating AI SFX…' : 'Generate AI Sound'}
            </button>
            {!elevenAvailable && (
              <span className="generate-note">Connect ElevenLabs in Settings to use Text-to-SFX.</span>
            )}
          </aside>
        </div>
      ) : (
      <div className="sfx-layout">
        <section className="studio-panel sfx-presets-panel">
          <div className="studio-panel-head">
            <div>
              <span className="panel-label">Sound palette</span>
              <span className="panel-subtle">Pick a starting point.</span>
            </div>
          </div>
          <div className="sfx-preset-grid">
            {presets.map((item) => {
              const Icon = item.icon
              return (
                <button
                  type="button"
                  key={item.id}
                  className={`sfx-preset ${selected === item.id ? 'is-active' : ''}`.trim()}
                  onClick={() => setSelected(item.id)}
                  aria-pressed={selected === item.id}
                >
                  <span
                    className="sfx-preset-icon"
                    style={{ background: item.accent }}
                  >
                    <Icon size={18} />
                  </span>
                  <span>
                    <strong>{item.label}</strong>
                    <small>{item.description}</small>
                  </span>
                  {selected === item.id && (
                    <span className="sfx-preset-dot" aria-hidden="true" />
                  )}
                </button>
              )
            })}
          </div>
        </section>

        <aside className="studio-panel sfx-controls-panel">
          <div className="sfx-controls-head">
            <span
              className="sfx-controls-icon"
              style={{ background: preset.accent }}
            >
              <PresetIcon size={19} />
            </span>
            <div>
              <span className="panel-label">{preset.label}</span>
              <span className="panel-subtle">{preset.description}</span>
            </div>
          </div>

          <div className="range-stack">
            <RangeField
              label="Duration"
              value={duration}
              min={0.8}
              max={8}
              step={0.1}
              onChange={setDuration}
              display={`${duration.toFixed(1)}s`}
            />
            <RangeField
              label="Intensity"
              value={intensity}
              min={0.1}
              max={1}
              step={0.05}
              onChange={setIntensity}
              display={`${Math.round(intensity * 100)}%`}
            />
            <RangeField
              label="Brightness"
              value={brightness}
              min={0}
              max={1}
              step={0.05}
              onChange={setBrightness}
              display={`${Math.round(brightness * 100)}%`}
            />
          </div>

          <button
            type="button"
            className="button button-dark generate-button"
            onClick={() => void generate()}
            disabled={generating}
          >
            {generating ? <span className="spinner" /> : <Sparkles size={16} />}
            {generating ? 'Synthesizing…' : 'Generate sound'}
          </button>
          <span className="generate-note">
            Rendered locally in a fraction of a second.
          </span>
        </aside>
      </div>
      )}

      <section className="studio-panel sfx-output-panel">
        <div className="studio-panel-head">
          <div>
            <span className="panel-label">Output</span>
            <span className="panel-subtle">
              {result
                ? `${preset.label} · ${formatDuration(result.duration)} · WAV`
                : 'Generate a sound to see it here.'}
            </span>
          </div>
          <span className="studio-badge studio-badge-soft">
            <Zap size={12} /> 44.1 kHz
          </span>
        </div>
        {result ? (
          <AudioPlayer
            src={result.url}
            title={`${preset.label} · take 01`}
            subtitle={`Synthesized on-device · ${formatDuration(result.duration)}`}
            downloadName={`after-flows-sfx-${preset.id}-${downloadTimestamp}.wav`}
            durationHint={result.duration}
            accent={preset.accent}
          />
        ) : (
          <div className="output-placeholder">
            <span className="output-placeholder-icon">
              <Waveform bars={42} color="#b9b7ad" />
            </span>
            <div>
              <strong>Nothing here yet.</strong>
              <span>Choose a sound, adjust the feel and generate.</span>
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
      </section>

      <div className="studio-bottom-note">
        <span><Lock size={13} /> No samples</span>
        <span>Royalty-free by construction</span>
        <span>WAV export</span>
        <span className="studio-bottom-note-link">
          Need music? <Link to="/studio?tool=music">Open the music lab</Link>{' '}
          <ArrowUpRight size={12} />
        </span>
      </div>
    </div>
  )
}
