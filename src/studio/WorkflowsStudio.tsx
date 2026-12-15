import { useEffect, useRef, useState } from 'react'
import {
  Download,
  Music2,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'
import { StudioHeader } from '@/studio/StudioHeader'
import { AudioPlayer } from '@/components/AudioPlayer'
import { useToast } from '@/components/ToastProvider'
import { useHistory } from '@/hooks/useHistory'
import {
  downloadBlob,
  generateMusic,
  generateSfx,
  mixTimelineTracks,
} from '@/lib/audio'
import { defaultSpeechSettings, generateNeuralAudio } from '@/lib/tts'
import { getCustomEngine } from '@/lib/custom-tts'
import { voices } from '@/data/voices'

type MixerTrack = {
  id: string
  label: string
  kind: 'voice' | 'sfx' | 'music'
  blob: Blob
  startSeconds: number
  gain: number
  fadeInSeconds: number
  fadeOutSeconds: number
}

export function WorkflowsStudio() {
  const { notify } = useToast()
  const { addHistory } = useHistory()
  const [tracks, setTracks] = useState<MixerTrack[]>([])
  const [autoDuck, setAutoDuck] = useState(true)
  const [rendering, setRendering] = useState(false)
  const [mixResult, setMixResult] = useState<{ url: string; blob: Blob; duration: number } | null>(null)
  const [quickText, setQuickText] = useState('Welcome to After Flows Creative Studio — voice, sound effects and music on one timeline.')
  const [addingQuick, setAddingQuick] = useState(false)
  const resultUrlRef = useRef<string | null>(null)

  useEffect(() => {
    return () => {
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current)
    }
  }, [])

  const addFileTrack = (kind: MixerTrack['kind'], event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    setTracks((prev) => [
      ...prev,
      {
        id: `trk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        label: file.name,
        kind,
        blob: file,
        startSeconds: kind === 'voice' ? 1 : 0,
        gain: kind === 'music' ? 0.5 : 1,
        fadeInSeconds: kind === 'music' ? 1 : 0,
        fadeOutSeconds: kind === 'music' ? 1.5 : 0,
      },
    ])
    notify(`Added ${kind} clip: ${file.name}`)
    event.target.value = ''
  }

  const addQuickVoice = async () => {
    if (!quickText.trim()) return
    setAddingQuick(true)
    try {
      const aria = voices[0]
      const engine = getCustomEngine()
      const blob = engine?.available
        ? await engine.speak(quickText.trim(), aria, defaultSpeechSettings, { exactFidelity: true })
        : (await generateNeuralAudio(quickText.trim(), aria, defaultSpeechSettings)).blob
      setTracks((prev) => [
        ...prev,
        {
          id: `trk_${Date.now()}`,
          label: `Voiceover (${aria.name}${engine?.available ? ` · ${engine.name}` : ''})`,
          kind: 'voice',
          blob,
          startSeconds: 1.5,
          gain: 1,
          fadeInSeconds: 0,
          fadeOutSeconds: 0,
        },
      ])
      notify(engine?.available ? `Voiceover generated via ${engine.name} API!` : 'Voiceover clip synthesized and placed on timeline!')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not synthesize voiceover.', 'error')
    } finally {
      setAddingQuick(false)
    }
  }

  const addQuickBgMusic = async () => {
    setAddingQuick(true)
    try {
      const res = await generateMusic({ mood: 'focus', tempo: 88, duration: 14, key: 'C' })
      setTracks((prev) => [
        ...prev,
        {
          id: `trk_${Date.now()}`,
          label: 'Focus Score (14s)',
          kind: 'music',
          blob: res.blob,
          startSeconds: 0,
          gain: 0.55,
          fadeInSeconds: 1,
          fadeOutSeconds: 1.5,
        },
      ])
      notify('Background music added to timeline!')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not synthesize background music.', 'error')
    } finally {
      setAddingQuick(false)
    }
  }

  const addQuickSfx = async () => {
    setAddingQuick(true)
    try {
      const res = await generateSfx({ type: 'whoosh', duration: 1.8, intensity: 0.7, brightness: 0.6 })
      setTracks((prev) => [
        ...prev,
        {
          id: `trk_${Date.now()}`,
          label: 'Whoosh Intro SFX',
          kind: 'sfx',
          blob: res.blob,
          startSeconds: 0.2,
          gain: 0.85,
          fadeInSeconds: 0,
          fadeOutSeconds: 0.2,
        },
      ])
      notify('SFX added to timeline!')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not synthesize sound effect.', 'error')
    } finally {
      setAddingQuick(false)
    }
  }

  const renderMixdown = async () => {
    if (tracks.length === 0) {
      notify('Add at least one track clip first.', 'error')
      return
    }
    setRendering(true)
    try {
      const mixed = await mixTimelineTracks(tracks, autoDuck)
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current)
      resultUrlRef.current = mixed.url
      setMixResult(mixed)
      addHistory({
        tool: 'workflows',
        title: `Master Mix (${tracks.length} tracks)`,
        subtitle: `${mixed.duration.toFixed(1)}s · ${autoDuck ? 'Auto-ducked' : 'Raw mix'}`,
      })
      notify('Master WAV mixdown rendered!')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Mixdown failed.', 'error')
    } finally {
      setRendering(false)
    }
  }

  return (
    <div className="studio-tool">
      <StudioHeader
        eyebrow="Create · Workflows Mixer"
        title="Voice, SFX & Music on one timeline."
        description="Layer voiceovers, sound effects and music beds on a unified timeline with automatic music ducking and master WAV export."
        badge={
          <span className="studio-badge">
            <SlidersHorizontal size={12} /> Multi-Track Studio
          </span>
        }
      />

      <div className="studio-panel" style={{ display: 'grid', gap: 14 }}>
        <div className="studio-panel-head">
          <div>
            <span className="panel-label">Add Audio Clips</span>
            <span className="panel-subtle">Upload clips or generate them right onto your timeline</span>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <label className="button button-small button-ghost" style={{ cursor: 'pointer' }}>
              <Upload size={12} /> + Voice File
              <input type="file" accept="audio/*" className="hidden-input" onChange={(e) => addFileTrack('voice', e)} />
            </label>
            <label className="button button-small button-ghost" style={{ cursor: 'pointer' }}>
              <Upload size={12} /> + SFX File
              <input type="file" accept="audio/*" className="hidden-input" onChange={(e) => addFileTrack('sfx', e)} />
            </label>
            <label className="button button-small button-ghost" style={{ cursor: 'pointer' }}>
              <Upload size={12} /> + Music File
              <input type="file" accept="audio/*" className="hidden-input" onChange={(e) => addFileTrack('music', e)} />
            </label>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            type="text"
            className="config-input"
            style={{ flex: '1 1 180px', minWidth: 0 }}
            value={quickText}
            onChange={(e) => setQuickText(e.target.value)}
            placeholder="Quick voiceover line…"
          />
          <button type="button" className="button button-small button-dark" onClick={() => void addQuickVoice()} disabled={addingQuick}>
            <Plus size={12} /> Synth Voiceover
          </button>
          <button type="button" className="button button-small button-ghost" onClick={() => void addQuickSfx()} disabled={addingQuick}>
            <Sparkles size={12} /> + Whoosh SFX
          </button>
          <button type="button" className="button button-small button-ghost" onClick={() => void addQuickBgMusic()} disabled={addingQuick}>
            <Music2 size={12} /> + Focus Music
          </button>
        </div>

        {tracks.length === 0 ? (
          <div className="empty-state">
            <SlidersHorizontal size={28} />
            <h3>Timeline is empty</h3>
            <p>Click "Synth Voiceover" + "+ Focus Music" above or upload your own tracks to mix.</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 10 }}>
            {tracks.map((t) => (
              <div key={t.id} style={{ padding: 12, border: '1px solid var(--line)', borderRadius: 10, display: 'grid', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <div style={{ minWidth: 0, flex: '1 1 180px', overflowWrap: 'anywhere' }}>
                    <span className="rule-pill" style={{ marginRight: 8 }}>{t.kind.toUpperCase()}</span>
                    <strong>{t.label}</strong>
                  </div>
                  <button type="button" className="icon-button danger" onClick={() => setTracks((prev) => prev.filter((item) => item.id !== t.id))}>
                    <Trash2 size={13} />
                  </button>
                </div>
                <div className="config-grid">
                  <label className="config-field">
                    <span>Start Offset (sec)</span>
                    <input
                      type="number"
                      min={0}
                      max={120}
                      step={0.1}
                      className="config-input"
                      value={t.startSeconds}
                      onChange={(e) =>
                        setTracks((prev) => prev.map((item) => (item.id === t.id ? { ...item, startSeconds: Number(e.target.value) } : item)))
                      }
                    />
                  </label>
                  <label className="config-field">
                    <span>Volume ({Math.round(t.gain * 100)}%)</span>
                    <input
                      type="range"
                      min={0}
                      max={1.5}
                      step={0.05}
                      value={t.gain}
                      onChange={(e) =>
                        setTracks((prev) => prev.map((item) => (item.id === t.id ? { ...item, gain: Number(e.target.value) } : item)))
                      }
                    />
                  </label>
                  <label className="config-field">
                    <span>Fade In / Out (sec)</span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input
                        type="number"
                        min={0}
                        max={10}
                        step={0.2}
                        className="config-input"
                        value={t.fadeInSeconds}
                        onChange={(e) =>
                          setTracks((prev) => prev.map((item) => (item.id === t.id ? { ...item, fadeInSeconds: Number(e.target.value) } : item)))
                        }
                      />
                      <input
                        type="number"
                        min={0}
                        max={10}
                        step={0.2}
                        className="config-input"
                        value={t.fadeOutSeconds}
                        onChange={(e) =>
                          setTracks((prev) => prev.map((item) => (item.id === t.id ? { ...item, fadeOutSeconds: Number(e.target.value) } : item)))
                        }
                      />
                    </div>
                  </label>
                </div>
              </div>
            ))}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <label className="toggle-row">
            <input type="checkbox" checked={autoDuck} onChange={(e) => setAutoDuck(e.target.checked)} />
            <span>Auto-duck music tracks under speech</span>
          </label>
          <button
            type="button"
            className="button button-dark"
            onClick={() => void renderMixdown()}
            disabled={rendering || tracks.length === 0}
          >
            {rendering ? <span className="spinner" /> : <Sparkles size={15} />}
            {rendering ? 'Mixing Tracks…' : 'Render Master Mix (WAV)'}
          </button>
        </div>

        {mixResult && (
          <div style={{ display: 'grid', gap: 8 }}>
            <AudioPlayer src={mixResult.url} title="Master Mixdown" subtitle={`${mixResult.duration.toFixed(1)}s · 44.1kHz Stereo WAV`} durationHint={mixResult.duration} />
            <button
              type="button"
              className="button button-small button-lime"
              onClick={() => downloadBlob(mixResult.blob, `after-flows-mix-${Date.now()}.wav`)}
            >
              <Download size={13} /> Download Master WAV
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
