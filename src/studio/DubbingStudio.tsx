import { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import {
  Check,
  Download,
  Edit,
  Globe,
  Languages,
  Lock,
  Play,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react'
import { StudioHeader } from '@/studio/StudioHeader'
import { AudioPlayer } from '@/components/AudioPlayer'
import { useToast } from '@/components/ToastProvider'
import { downloadBlob } from '@/lib/audio'
import {
  createDubbing,
  deleteDubbing,
  downloadDubbing,
  dubSegments,
  getDubbing,
  getDubbingTranscript,
  hasElevenLabs,
  listDubbingProjects,
  updateDubbingTranscript,
  type DubbingJob,
  type DubbingTranscriptSegment,
} from '@/lib/elevenlabs'
import { useProviderStore } from '@/lib/provider-manager'
import { getCustomEngine } from '@/lib/custom-tts'
import { voices } from '@/data/voices'
import { defaultSpeechSettings, generateNeuralAudio, isNeuralVoice, speakWithDevice } from '@/lib/tts'

const TARGET_LANGUAGES = [
  { code: 'ar', label: 'Arabic', flag: '🇸🇦' },
  { code: 'bg', label: 'Bulgarian', flag: '🇧🇬' },
  { code: 'cs', label: 'Czech', flag: '🇨🇿' },
  { code: 'da', label: 'Danish', flag: '🇩🇰' },
  { code: 'de', label: 'German', flag: '🇩🇪' },
  { code: 'el', label: 'Greek', flag: '🇬🇷' },
  { code: 'en', label: 'English', flag: '🇺🇸' },
  { code: 'es', label: 'Spanish', flag: '🇪🇸' },
  { code: 'fi', label: 'Finnish', flag: '🇫🇮' },
  { code: 'fr', label: 'French', flag: '🇫🇷' },
  { code: 'hi', label: 'Hindi', flag: '🇮🇳' },
  { code: 'id', label: 'Indonesian', flag: '🇮🇩' },
  { code: 'it', label: 'Italian', flag: '🇮🇹' },
  { code: 'ja', label: 'Japanese', flag: '🇯🇵' },
  { code: 'ko', label: 'Korean', flag: '🇰🇷' },
  { code: 'ms', label: 'Malay', flag: '🇲🇾' },
  { code: 'nl', label: 'Dutch', flag: '🇳🇱' },
  { code: 'pl', label: 'Polish', flag: '🇵🇱' },
  { code: 'pt', label: 'Portuguese', flag: '🇧🇷' },
  { code: 'ro', label: 'Romanian', flag: '🇷🇴' },
  { code: 'ru', label: 'Russian', flag: '🇷🇺' },
  { code: 'sk', label: 'Slovak', flag: '🇸🇰' },
  { code: 'sv', label: 'Swedish', flag: '🇸🇪' },
  { code: 'ta', label: 'Tamil', flag: '🇮🇳' },
  { code: 'th', label: 'Thai', flag: '🇹🇭' },
  { code: 'tr', label: 'Turkish', flag: '🇹🇷' },
  { code: 'uk', label: 'Ukrainian', flag: '🇺🇦' },
  { code: 'vi', label: 'Vietnamese', flag: '🇻🇳' },
  { code: 'zh', label: 'Chinese', flag: '🇨🇳' },
]

const SOURCE_LANGUAGES = [
  { code: 'auto', label: 'Auto-detect', flag: '🌐' },
  ...TARGET_LANGUAGES,
]

type LocalJobEntry = DubbingJob & { requestedTargetLang?: string }

export function DubbingStudio() {
  const connections = useProviderStore((s) => s.connections)
  const elevenAvailable = useMemo(() => hasElevenLabs(), [connections])
  const { notify } = useToast()

  const [dubMode, setDubMode] = useState<'media' | 'script'>('media')
  const [sourceAudio, setSourceAudio] = useState<Blob | null>(null)
  const [sourceUrl, setSourceUrl] = useState<string | null>(null)
  const [sourceLanguage, setSourceLanguage] = useState('auto')
  const [targetLanguage, setTargetLanguage] = useState('es')
  const [numSpeakers, setNumSpeakers] = useState(1)
  const [watermark, setWatermark] = useState(false)
  const [dropBackgroundAudio, setDropBackgroundAudio] = useState(false)
  const [highestResolution, setHighestResolution] = useState(true)
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [dubbingName, setDubbingName] = useState('')

  const [jobs, setJobs] = useState<Map<string, LocalJobEntry>>(new Map())
  const [polling, setPolling] = useState(false)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Dubbing Transcript Editor state
  const [editingJobId, setEditingJobId] = useState<string | null>(null)
  const [editingLang, setEditingLang] = useState('es')
  const [segments, setSegments] = useState<DubbingTranscriptSegment[]>([])
  const [savingTranscript, setSavingTranscript] = useState(false)

  // Local Script Dubbing state
  const [localScripts, setLocalScripts] = useState<Record<string, { text: string; voiceId: string; audioUrl?: string }>>({
    en: { text: 'Welcome to After Flows. One studio for every voice.', voiceId: 'aria' },
    es: { text: 'Bienvenidos a After Flows. Un estudio para cada voz.', voiceId: 'lucia' },
    fr: { text: 'Bienvenue sur After Flows. Un studio pour chaque voix.', voiceId: 'camille' },
  })

  const handleFileSelect = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      setSourceAudio(file)
      setSourceUrl(URL.createObjectURL(file))
      notify('File loaded.')
    }
  }, [notify])

  const loadExistingJobs = async () => {
    if (!elevenAvailable) return
    try {
      const { dubs } = await listDubbingProjects()
      setJobs((prev) => {
        const next = new Map(prev)
        dubs.slice(0, 12).forEach((d) => next.set(d.dubbing_id, d))
        return next
      })
      notify(`Loaded ${dubs.length} dubbing project(s)`)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to list dubbing projects.', 'error')
    }
  }

  const startDubbing = useCallback(async () => {
    if (!sourceAudio) {
      notify('Upload a video or audio file first.', 'error')
      return
    }
    if (!elevenAvailable) {
      notify('ElevenLabs API key required. Add it in Settings or switch to Local Script Dubbing.', 'error')
      return
    }

    setPolling(true)
    notify('Creating dubbing job…')

    try {
      const job = await createDubbing(sourceAudio, targetLanguage, {
        sourceLanguage: sourceLanguage === 'auto' ? undefined : sourceLanguage,
        numSpeakers: numSpeakers > 0 ? numSpeakers : undefined,
        watermark,
        name: dubbingName || undefined,
        dropBackgroundAudio,
        highestResolution,
        startTime: startTime.trim() ? Number(startTime) : undefined,
        endTime: endTime.trim() ? Number(endTime) : undefined,
      })

      setJobs((prev) => new Map(prev).set(job.dubbing_id, { ...job, requestedTargetLang: targetLanguage }))
      notify('Job created. Polling status automatically…')
    } catch (error) {
      setPolling(false)
      notify(error instanceof Error ? error.message : 'Failed to create job.', 'error')
    }
  }, [sourceAudio, targetLanguage, sourceLanguage, numSpeakers, watermark, dubbingName, dropBackgroundAudio, highestResolution, startTime, endTime, elevenAvailable, notify])

  const pollJob = useCallback(
    async (dubbingId: string) => {
      try {
        const job = await getDubbing(dubbingId)
        setJobs((prev) => {
          const existing = prev.get(dubbingId)
          return new Map(prev).set(dubbingId, { ...existing, ...job })
        })
        if (job.status === 'dubbed' || job.status === 'completed') {
          notify(`${job.dubbing_id} completed!`)
        } else if (job.status === 'error' || job.error) {
          notify(`Job failed: ${job.error || job.status}`, 'error')
        }
      } catch (error) {
        console.error('Poll error:', error)
      }
    },
    [notify],
  )

  useEffect(() => {
    const activeIds = Array.from(jobs.entries())
      .filter(([, job]) => job.status !== 'dubbed' && job.status !== 'completed' && job.status !== 'error')
      .map(([id]) => id)

    if (activeIds.length === 0) {
      setPolling(false)
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
        intervalRef.current = null
      }
      return
    }

    setPolling(true)
    if (intervalRef.current) clearInterval(intervalRef.current)
    intervalRef.current = setInterval(() => {
      activeIds.forEach((id) => void pollJob(id))
    }, 8000)

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
        intervalRef.current = null
      }
    }
  }, [jobs, pollJob])

  const openTranscriptEditor = async (dubbingId: string, lang: string) => {
    setEditingJobId(dubbingId)
    setEditingLang(lang)
    try {
      const res = await getDubbingTranscript(dubbingId, lang)
      setSegments(res.segments || [])
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not fetch dubbing transcript.', 'error')
      setSegments([])
    }
  }

  const saveAndRedubTranscript = async () => {
    if (!editingJobId) return
    setSavingTranscript(true)
    try {
      await updateDubbingTranscript(editingJobId, editingLang, segments)
      const segIds = segments.map((s) => s.id).filter(Boolean) as string[]
      if (segIds.length > 0) {
        await dubSegments(editingJobId, segIds, [editingLang])
      }
      notify('Transcript updated & re-dubbing queued!')
      setEditingJobId(null)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update dubbing transcript.', 'error')
    } finally {
      setSavingTranscript(false)
    }
  }

  const downloadResult = async (dubbingId: string, language: string) => {
    try {
      const blob = await downloadDubbing(dubbingId, language)
      downloadBlob(blob, `dubbed-${dubbingId}-${language}.mp3`)
      notify('Downloaded.')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Download failed.', 'error')
    }
  }

  const previewLocalScript = async (langCode: string) => {
    const entry = localScripts[langCode]
    if (!entry?.text.trim()) return
    const voice = voices.find((v) => v.id === entry.voiceId) ?? voices[0]
    try {
      const apiEngine = getCustomEngine()
      if (apiEngine?.available) {
        const blob = await apiEngine.speak(entry.text, voice, defaultSpeechSettings)
        const url = URL.createObjectURL(blob)
        setLocalScripts((prev) => ({ ...prev, [langCode]: { ...prev[langCode], audioUrl: url } }))
      } else if (isNeuralVoice(voice)) {
        const res = await generateNeuralAudio(entry.text, voice, defaultSpeechSettings)
        setLocalScripts((prev) => ({ ...prev, [langCode]: { ...prev[langCode], audioUrl: res.url } }))
      } else {
        await speakWithDevice(entry.text, voice, defaultSpeechSettings)
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Preview playback failed.', 'error')
    }
  }

  useEffect(() => {
    return () => {
      if (sourceUrl) URL.revokeObjectURL(sourceUrl)
    }
  }, [sourceUrl])

  return (
    <div className="studio-tool">
      <StudioHeader
        eyebrow="Transform · Dubbing"
        title="Automatic video & script dubbing"
        description="Translate and re-voice video/audio into 29 languages with ElevenLabs Dubbing + Transcript Editor, or build multilingual voiceovers locally."
        badge={
          <span className="studio-badge">
            <Languages size={12} /> {dubMode === 'media' ? '29 languages' : 'Local script dubbing'}
          </span>
        }
        actions={
          <div className="tool-tabs">
            <button type="button" className={dubMode === 'media' ? 'is-active' : ''} onClick={() => setDubMode('media')}>
              <Globe size={13} /> Media Dubbing (AI)
            </button>
            <button type="button" className={dubMode === 'script' ? 'is-active' : ''} onClick={() => setDubMode('script')}>
              <Lock size={13} /> Local Script Dubbing
            </button>
          </div>
        }
      />

      {dubMode === 'script' ? (
        <div className="studio-panel" style={{ display: 'grid', gap: 12 }}>
          <div className="studio-panel-head">
            <div>
              <span className="panel-label">Multilingual Script Dubbing (Offline)</span>
              <span className="panel-subtle">Write or paste localized scripts and preview each take with a native voice.</span>
            </div>
          </div>
          {Object.entries(localScripts).map(([langCode, item]) => {
            const langInfo = TARGET_LANGUAGES.find((l) => l.code === langCode)
            return (
              <div key={langCode} style={{ padding: 12, border: '1px solid var(--line)', borderRadius: 10, display: 'grid', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <strong>{langInfo?.flag} {langInfo?.label || langCode}</strong>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <select
                      className="select"
                      value={item.voiceId}
                      onChange={(e) => setLocalScripts((prev) => ({ ...prev, [langCode]: { ...prev[langCode], voiceId: e.target.value } }))}
                    >
                      {voices.map((v) => (
                        <option key={v.id} value={v.id}>{v.name} ({v.language})</option>
                      ))}
                    </select>
                    <button type="button" className="button button-small button-dark" onClick={() => void previewLocalScript(langCode)}>
                      <Play size={12} /> Preview
                    </button>
                  </div>
                </div>
                <textarea
                  rows={2}
                  className="config-input"
                  value={item.text}
                  onChange={(e) => setLocalScripts((prev) => ({ ...prev, [langCode]: { ...prev[langCode], text: e.target.value } }))}
                />
                {item.audioUrl && <AudioPlayer src={item.audioUrl} title={`${langInfo?.label || langCode} take`} />}
              </div>
            )
          })}
        </div>
      ) : (
      <div className="dubbing-layout">
        <div className="studio-panel source-panel">
          <div className="studio-panel-head">
            <div>
              <span className="panel-label">Source Media</span>
              <span className="panel-subtle">Upload a video or audio file to dub</span>
            </div>
          </div>

          <div className="source-input">
            {!sourceAudio ? (
              <div className="upload-zone" onClick={() => document.getElementById('dub-file')?.click()}>
                <Upload size={32} />
                <p>Click to upload video or audio</p>
                <span className="panel-subtle">MP4, MOV, WAV, MP3, WebM · Max 500MB</span>
                <input
                  id="dub-file"
                  type="file"
                  accept="video/*,audio/*"
                  onChange={handleFileSelect}
                  className="hidden-input"
                />
              </div>
            ) : (
              <div className="source-loaded">
                <div className="source-info">
                  <span className="file-name">{(sourceAudio as any).name || 'audio'} · {(sourceAudio.size / 1e6).toFixed(1)} MB</span>
                  {sourceUrl && sourceAudio.type.startsWith('video/') && (
                    <video src={sourceUrl} controls style={{ width: '100%', maxHeight: 200, borderRadius: 8 }} />
                  )}
                  {sourceUrl && sourceAudio.type.startsWith('audio/') && (
                    <AudioPlayer src={sourceUrl} title="Source audio" onEnded={() => {}} />
                  )}
                  <button
                    type="button"
                    className="icon-button danger"
                    onClick={() => {
                      if (sourceUrl) URL.revokeObjectURL(sourceUrl)
                      setSourceAudio(null)
                      setSourceUrl(null)
                    }}
                    aria-label="Remove file"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="studio-panel config-panel">
          <div className="studio-panel-head">
            <div>
              <span className="panel-label">Languages</span>
              <span className="panel-subtle">Choose source and target languages</span>
            </div>
          </div>

          <div className="config-grid">
            <div className="config-field">
              <label htmlFor="source-lang">Source Language</label>
              <select
                id="source-lang"
                value={sourceLanguage}
                onChange={(e) => setSourceLanguage(e.target.value)}
                className="select"
              >
                {SOURCE_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.flag} {lang.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="config-field">
              <label htmlFor="target-lang">Target Language</label>
              <select
                id="target-lang"
                value={targetLanguage}
                onChange={(e) => setTargetLanguage(e.target.value)}
                className="select"
              >
                {TARGET_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.flag} {lang.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="config-field">
              <label htmlFor="num-speakers">Number of Speakers (optional)</label>
              <input
                id="num-speakers"
                type="number"
                min={0}
                max={10}
                value={numSpeakers}
                onChange={(e) => setNumSpeakers(Number(e.target.value))}
                className="config-input"
                placeholder="Auto-detect"
              />
            </div>

            <div className="config-field">
              <label htmlFor="dub-name">Job Name (optional)</label>
              <input
                id="dub-name"
                type="text"
                value={dubbingName}
                onChange={(e) => setDubbingName(e.target.value)}
                className="config-input"
                placeholder="My dubbing project"
              />
            </div>

            <div className="config-field">
              <label htmlFor="start-time">Start Time (sec, optional)</label>
              <input
                id="start-time"
                type="number"
                min={0}
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="config-input"
                placeholder="0"
              />
            </div>

            <div className="config-field">
              <label htmlFor="end-time">End Time (sec, optional)</label>
              <input
                id="end-time"
                type="number"
                min={0}
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="config-input"
                placeholder="Full length"
              />
            </div>

            <label className="toggle-row">
              <input
                type="checkbox"
                checked={watermark}
                onChange={(e) => setWatermark(e.target.checked)}
                id="watermark"
              />
              <span>Add watermark (free tier)</span>
            </label>
            <label className="toggle-row">
              <input
                type="checkbox"
                checked={dropBackgroundAudio}
                onChange={(e) => setDropBackgroundAudio(e.target.checked)}
              />
              <span>Drop background audio (clean dub)</span>
            </label>
            <label className="toggle-row">
              <input
                type="checkbox"
                checked={highestResolution}
                onChange={(e) => setHighestResolution(e.target.checked)}
              />
              <span>Highest output resolution</span>
            </label>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="button button-dark generate-button"
              onClick={startDubbing}
              disabled={polling || !sourceAudio || !elevenAvailable}
            >
              {polling ? (
                <>
                  <span className="spinner" aria-hidden="true" />
                  Processing…
                </>
              ) : (
                <>
                  <Globe size={16} /> Start Dubbing
                </>
              )}
            </button>
            {elevenAvailable && (
              <button type="button" className="button button-ghost" onClick={() => void loadExistingJobs()}>
                <RotateCcw size={14} /> Sync History Jobs
              </button>
            )}
          </div>
        </div>

        {jobs.size > 0 && (
          <div className="studio-panel jobs-panel">
            <div className="studio-panel-head">
              <div>
                <span className="panel-label">Dubbing Jobs</span>
                <span className="panel-subtle">{jobs.size} job(s)</span>
              </div>
            </div>

            <div className="jobs-list">
              {Array.from(jobs.entries()).map(([id, job]) => {
                const displayLang = job.target_languages?.[0] || job.requestedTargetLang || targetLanguage
                return (
                <div key={id} className="job-card">
                  <div className="job-info">
                    <div className="job-header">
                      <strong>{job.name || job.dubbing_id}</strong>
                      <span className={`status-badge status-${job.status}`}>
                        {job.status}
                      </span>
                    </div>
                    <div className="job-meta">
                      <span>Target: {TARGET_LANGUAGES.find((l) => l.code === displayLang)?.label || displayLang}</span>
                      {job.target_languages &&
                        job.target_languages.length > 0 && (
                          <span>Languages: {job.target_languages.join(', ')}</span>
                        )}
                      {job.error && <span className="job-error">Error: {job.error}</span>}
                    </div>
                  </div>
                  <div className="job-actions">
                    {job.status === 'dubbed' || job.status === 'completed' ? (
                      (job.target_languages || [displayLang]).map((langCode) => {
                        const lang = TARGET_LANGUAGES.find((l) => l.code === langCode)
                        return (
                          <div key={langCode} style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="button button-small button-dark"
                              onClick={() => downloadResult(id, langCode)}
                            >
                              <Download size={12} /> {lang?.flag || '🌐'} {lang?.label || langCode}
                            </button>
                            <button
                              type="button"
                              className="button button-small button-ghost"
                              onClick={() => void openTranscriptEditor(id, langCode)}
                            >
                              <Edit size={12} /> Edit Transcript
                            </button>
                          </div>
                        )
                      })
                    ) : (
                      <span className="panel-subtle">Waiting for completion…</span>
                    )}
                    <button
                      type="button"
                      className="icon-button"
                      onClick={() => pollJob(id)}
                      aria-label="Refresh status"
                    >
                      <RotateCcw size={14} />
                    </button>
                    <button
                      type="button"
                      className="icon-button danger"
                      onClick={async () => {
                        try {
                          await deleteDubbing(id)
                          setJobs((prev) => {
                            const next = new Map(prev)
                            next.delete(id)
                            return next
                          })
                          notify('Dubbing job deleted')
                        } catch (err) {
                          notify(err instanceof Error ? err.message : 'Delete failed', 'error')
                        }
                      }}
                      aria-label="Delete dubbing job"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
                )
              })}
            </div>

            {editingJobId && (
              <div style={{ marginTop: 14, padding: 12, border: '1px solid var(--line)', borderRadius: 10, display: 'grid', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <strong>Dubbing Transcript Editor ({editingLang})</strong>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button type="button" className="button button-small button-dark" onClick={() => void saveAndRedubTranscript()} disabled={savingTranscript}>
                      <Check size={12} /> {savingTranscript ? 'Re-dubbing…' : 'Save & Re-dub'}
                    </button>
                    <button type="button" className="button button-small button-ghost" onClick={() => setEditingJobId(null)}>Close</button>
                  </div>
                </div>
                {segments.length === 0 ? (
                  <p className="panel-subtle">No editable segments returned for this job.</p>
                ) : (
                  segments.map((seg, idx) => (
                    <div key={seg.id || idx} style={{ display: 'grid', gap: 4 }}>
                      <span className="panel-subtle">{seg.speaker || 'Speaker'} · {seg.start_s?.toFixed(1)}s - {seg.end_s?.toFixed(1)}s</span>
                      <input
                        type="text"
                        className="config-input"
                        value={seg.text}
                        onChange={(e) =>
                          setSegments((prev) => prev.map((item, i) => (i === idx ? { ...item, text: e.target.value } : item)))
                        }
                      />
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </div>
      )}
    </div>
  )
}