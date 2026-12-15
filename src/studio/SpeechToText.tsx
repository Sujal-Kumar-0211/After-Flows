import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  Check,
  Cloud,
  Copy,
  Download,
  FileText,
  Globe2,
  Lock,
  Mic,
  Save,
  Square,
  Trash2,
  Upload,
} from 'lucide-react'
import { StudioHeader } from '@/studio/StudioHeader'
import { Waveform } from '@/components/Waveform'
import { useSpeechRecognition } from '@/hooks/useSpeechRecognition'
import { useHistory } from '@/hooks/useHistory'
import { useToast } from '@/components/ToastProvider'
import { createSafeMediaRecorder, createSrt, createVtt, downloadText, wordsToSrt, wordsToVtt } from '@/lib/audio'
import { estimateSpeechDuration, formatDuration } from '@/lib/tts'
import { speechLanguages } from '@/data/studio'
import { hasElevenLabs, transcribeElevenLabs, type TranscriptionResult } from '@/lib/elevenlabs'
import { hasOpenAI, openaiTranscribe } from '@/lib/openai'
import { customTranscribe, hasCustom } from '@/lib/custom'
import { useProviderStore } from '@/lib/provider-manager'

export function SpeechToText() {
  const connections = useProviderStore((s) => s.connections)
  const elevenAvailable = useMemo(() => {
    void connections
    return hasElevenLabs()
  }, [connections])
  const openAiAvailable = useMemo(() => {
    void connections
    return hasOpenAI()
  }, [connections])
  const customSttAvailable = useMemo(() => {
    void connections
    return hasCustom()
  }, [connections])
  const [sttMode, setSttMode] = useState<'live' | 'scribe'>(() =>
    hasElevenLabs() || hasOpenAI() || hasCustom() ? 'scribe' : 'live',
  )
  const [language, setLanguage] = useState('en-US')
  const [copied, setCopied] = useState(false)

  // Cloud Scribe / File state
  const [audioFile, setAudioFile] = useState<Blob | null>(null)
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [audioName, setAudioName] = useState('')
  const [scribeModel, setScribeModel] = useState('scribe_v2')
  const [diarize, setDiarize] = useState(true)
  const [tagAudioEvents, setTagAudioEvents] = useState(true)
  const [keytermsText, setKeytermsText] = useState('')
  const [transcribing, setTranscribing] = useState(false)
  const [scribeResult, setScribeResult] = useState<TranscriptionResult | null>(null)
  const [recordingBlob, setRecordingBlob] = useState(false)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null)

  const {
    supported,
    listening,
    transcript,
    interim,
    error,
    elapsed,
    start,
    stop,
    reset,
    setTranscript,
  } = useSpeechRecognition()
  const { addHistory } = useHistory()
  const { notify } = useToast()
  const languageLabel =
    speechLanguages.find((item) => item.locale === language)?.label ?? language
  const estimated = scribeResult?.audio_duration_secs || elapsed || estimateSpeechDuration(transcript)
  const hasText = transcript.trim().length > 0

  const startCloudRecord = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = createSafeMediaRecorder(stream)
      const chunks: Blob[] = []
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data)
      }
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' })
        if (audioUrl) URL.revokeObjectURL(audioUrl)
        setAudioFile(blob)
        setAudioUrl(URL.createObjectURL(blob))
        setAudioName(`mic-recording-${Date.now()}.webm`)
        stream.getTracks().forEach((t) => t.stop())
        notify('Recording ready for Scribe transcription.')
      }
      recorderRef.current = recorder
      recorder.start()
      setRecordingBlob(true)
    } catch {
      notify('Microphone access denied.', 'error')
    }
  }

  const stopCloudRecord = () => {
    recorderRef.current?.stop()
    setRecordingBlob(false)
  }

  const runCloudTranscribe = async () => {
    if (!audioFile) {
      notify('Upload or record audio first.', 'error')
      return
    }
    if (!elevenAvailable && !openAiAvailable && !customSttAvailable) {
      notify('Connect ElevenLabs (Scribe), OpenAI (Whisper), or Custom API in Settings first.', 'error')
      return
    }
    setTranscribing(true)
    try {
      const langCode = language === 'auto' ? undefined : language.split('-')[0]
      if (elevenAvailable) {
        const keyterms = keytermsText
          .split(',')
          .map((k) => k.trim())
          .filter(Boolean)
        const res = await transcribeElevenLabs(audioFile, {
          modelId: scribeModel,
          languageCode: langCode,
          diarize,
          tagAudioEvents,
          timestampsGranularity: 'word',
          keyterms,
        })
        setScribeResult(res)
        setTranscript(res.text || '')
        addHistory({
          tool: 'stt',
          title: (res.text || 'Scribe transcript').slice(0, 58),
          subtitle: `ElevenLabs ${scribeModel} · ${res.words?.length || 0} words`,
          payload: { text: res.text, locale: language },
        })
        notify('Scribe transcription complete!')
      } else if (openAiAvailable) {
        const text = await openaiTranscribe(audioFile, { language: langCode })
        setScribeResult({ text })
        setTranscript(text)
        addHistory({
          tool: 'stt',
          title: text.slice(0, 58),
          subtitle: 'OpenAI Whisper transcription',
          payload: { text, locale: language },
        })
        notify('Transcription complete!')
      } else {
        const text = await customTranscribe(audioFile, { language: langCode })
        setScribeResult({ text })
        setTranscript(text)
        addHistory({
          tool: 'stt',
          title: text.slice(0, 58),
          subtitle: 'Custom API transcription',
          payload: { text, locale: language },
        })
        notify('Custom API transcription complete!')
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Transcription failed.', 'error')
    } finally {
      setTranscribing(false)
    }
  }

  const copy = async () => {
    if (!hasText) {
      notify('There is no transcript to copy yet.', 'error')
      return
    }
    try {
      await navigator.clipboard.writeText(transcript)
      setCopied(true)
      notify('Transcript copied')
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      notify('Your browser blocked clipboard access', 'error')
    }
  }

  const saveProject = () => {
    if (!hasText) {
      notify('Record or type a transcript first.', 'error')
      return
    }
    addHistory({
      tool: 'stt',
      title: transcript.slice(0, 58) || 'Untitled transcript',
      subtitle: `${languageLabel} · ${formatDuration(estimated)}`,
      payload: { text: transcript, locale: language },
    })
    notify('Transcript saved to projects')
  }

  const download = (format: 'txt' | 'srt' | 'vtt' | 'json') => {
    if (!hasText) {
      notify('There is no transcript to download yet.', 'error')
      return
    }
    const base = `after-flows-transcript-${Date.now()}`
    if (format === 'txt') {
      downloadText(transcript, `${base}.txt`)
    } else if (format === 'srt') {
      const content = scribeResult?.words?.length
        ? wordsToSrt(scribeResult.words)
        : createSrt(transcript, estimated)
      downloadText(content, `${base}.srt`)
    } else if (format === 'vtt') {
      const content = scribeResult?.words?.length
        ? wordsToVtt(scribeResult.words)
        : createVtt(transcript, estimated)
      downloadText(content, `${base}.vtt`)
    } else {
      downloadText(JSON.stringify(scribeResult || { text: transcript }, null, 2), `${base}.json`)
    }
  }

  const speakerTurns = useMemo(() => {
    if (!scribeResult?.words?.length) return []
    const turns: { speaker: string; start: number; words: NonNullable<TranscriptionResult['words']> }[] = []
    for (const w of scribeResult.words) {
      const spk = w.speaker_id || 'speaker_0'
      const last = turns[turns.length - 1]
      if (!last || last.speaker !== spk) {
        turns.push({ speaker: spk, start: w.start, words: [w] })
      } else {
        last.words.push(w)
      }
    }
    return turns
  }, [scribeResult])

  return (
    <div className="studio-tool">
      <StudioHeader
        eyebrow="Transform · Speech to text"
        title="Every word, captured."
        description="Record live speech in your browser OR upload audio/video to ElevenLabs Scribe v2 with speaker diarization, audio events and word-level timestamps."
        badge={
          <span className="studio-badge">
            <Globe2 size={12} /> {sttMode === 'live' ? 'Live browser engine' : 'Scribe v2 / Whisper'}
          </span>
        }
        actions={
          <div className="tool-tabs">
            <button
              type="button"
              className={sttMode === 'live' ? 'is-active' : ''}
              onClick={() => setSttMode('live')}
            >
              <Mic size={13} /> Live Mic
            </button>
            <button
              type="button"
              className={sttMode === 'scribe' ? 'is-active' : ''}
              onClick={() => setSttMode('scribe')}
            >
              <Cloud size={13} /> File & Scribe v2
            </button>
          </div>
        }
      />

      {!supported && (
        <div className="studio-alert">
          <AlertCircle size={17} />
          <div>
            <strong>Live transcription is not available in this browser.</strong>
            <span>
              Try Chrome, Edge or Safari. You can still type or paste a transcript
              below and use the export tools.
            </span>
          </div>
        </div>
      )}

      <div className="stt-layout">
        <section className="studio-panel stt-transcript-panel">
          <div className="studio-panel-head">
            <div>
              <span className="panel-label">Transcript</span>
              <span className="panel-subtle">
                {listening ? 'Listening now — speak naturally.' : 'Editable. Yours.'}
              </span>
            </div>
            <div className="stt-status">
              <span className={`recording-dot ${listening ? 'is-live' : ''}`.trim()} />
              {listening ? 'Recording' : hasText ? 'Transcript ready' : 'Idle'}
            </div>
          </div>

          <div className="transcript-stage">
            <textarea
              className="transcript-textarea"
              value={transcript}
              onChange={(event) => setTranscript(event.target.value)}
              placeholder="Your words will appear here. You can also type or paste a transcript…"
              aria-label="Transcript"
            />
            {interim && (
              <div className="interim-line">
                <span className="interim-label">live</span>
                {interim}
              </div>
            )}
            {listening && (
              <div className="transcript-live-wave">
                <Waveform bars={46} active color="#c8f560" />
              </div>
            )}
          </div>

          <div className="stt-toolbar">
            <button type="button" className="small-text-button" onClick={() => void copy()}>
              {copied ? <Check size={13} /> : <Copy size={13} />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            <button type="button" className="small-text-button" onClick={() => download('txt')}>
              <Download size={13} /> TXT
            </button>
            <button type="button" className="small-text-button" onClick={() => download('srt')}>
              <FileText size={13} /> SRT
            </button>
            <button type="button" className="small-text-button" onClick={() => download('vtt')}>
              <FileText size={13} /> VTT
            </button>
            <button type="button" className="small-text-button" onClick={() => download('json')}>
              <FileText size={13} /> JSON
            </button>
            <button type="button" className="small-text-button" onClick={saveProject}>
              <Save size={13} /> Save project
            </button>
            <button
              type="button"
              className="small-text-button small-text-danger"
              onClick={() => { reset(); setScribeResult(null) }}
            >
              <Trash2 size={13} /> Clear
            </button>
          </div>

          {speakerTurns.length > 0 && (
            <div style={{ marginTop: 14, display: 'grid', gap: 8 }}>
              <span className="panel-label">Diarized Speakers & Clickable Timestamps</span>
              {audioUrl && <audio ref={audioPlayerRef} controls src={audioUrl} style={{ width: '100%' }} />}
              <div style={{ display: 'grid', gap: 8, maxHeight: 280, overflowY: 'auto' }}>
                {speakerTurns.map((turn, idx) => (
                  <div key={`${turn.speaker}-${idx}`} style={{ padding: 10, border: '1px solid var(--line)', borderRadius: 10, background: 'var(--paper-warm)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <strong>{turn.speaker}</strong>
                      <span className="panel-subtle">{turn.start.toFixed(2)}s</span>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                      {turn.words.map((w, wIdx) => (
                        <button
                          key={`${w.text}-${wIdx}`}
                          type="button"
                          onClick={() => {
                            if (audioPlayerRef.current) {
                              audioPlayerRef.current.currentTime = w.start
                              void audioPlayerRef.current.play()
                            }
                          }}
                          style={{
                            border: 'none',
                            background: w.type === 'audio_event' ? 'var(--lime)' : 'transparent',
                            padding: '1px 3px',
                            borderRadius: 4,
                            cursor: audioUrl ? 'pointer' : 'default',
                            font: 'inherit',
                            color: 'inherit',
                          }}
                          title={`${w.start.toFixed(2)}s - ${w.end.toFixed(2)}s`}
                        >
                          {w.text}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        <aside className="studio-panel stt-control-panel">
          {sttMode === 'live' ? (
            <>
              <div className="stt-record-orb">
                <div className={`record-orb-core ${listening ? 'is-live' : ''}`.trim()}>
                  {listening ? <Waveform bars={22} active color="#10100e" /> : <Mic size={26} />}
                </div>
                <span className={`record-ring ${listening ? 'is-live' : ''}`.trim()} />
              </div>
              <div className="stt-timer">
                <span>{formatDuration(elapsed)}</span>
                <small>{listening ? 'recording' : 'ready when you are'}</small>
              </div>
            </>
          ) : (
            <div style={{ display: 'grid', gap: 10, width: '100%' }}>
              <div
                className="upload-zone"
                style={{ padding: 18 }}
                onClick={() => document.getElementById('stt-file-input')?.click()}
              >
                <Upload size={24} />
                <p>{audioName || 'Upload audio or video file'}</p>
                <span className="panel-subtle">MP3, WAV, MP4, WebM, M4A</span>
                <input
                  id="stt-file-input"
                  type="file"
                  accept="audio/*,video/*"
                  className="hidden-input"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) {
                      if (audioUrl) URL.revokeObjectURL(audioUrl)
                      setAudioFile(f)
                      setAudioUrl(URL.createObjectURL(f))
                      setAudioName(f.name)
                    }
                  }}
                />
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                {!recordingBlob ? (
                  <button type="button" className="button button-ghost button-small" onClick={() => void startCloudRecord()}>
                    <Mic size={13} /> Record Clip
                  </button>
                ) : (
                  <button type="button" className="button button-danger button-small" onClick={stopCloudRecord}>
                    <Square size={13} /> Stop Clip
                  </button>
                )}
              </div>
              <label className="field-block">
                <span className="field-label">Scribe Model</span>
                <select className="select" value={scribeModel} onChange={(e) => setScribeModel(e.target.value)}>
                  <option value="scribe_v2">Scribe v2 (Latest)</option>
                  <option value="scribe_v1">Scribe v1</option>
                </select>
              </label>
              <label className="toggle-row">
                <input type="checkbox" checked={diarize} onChange={(e) => setDiarize(e.target.checked)} />
                <span>Speaker Diarization</span>
              </label>
              <label className="toggle-row">
                <input type="checkbox" checked={tagAudioEvents} onChange={(e) => setTagAudioEvents(e.target.checked)} />
                <span>Tag audio events (laughter, applause…)</span>
              </label>
              <label className="field-block">
                <span className="field-label">Keyterms (comma-separated)</span>
                <input
                  type="text"
                  className="config-input"
                  value={keytermsText}
                  onChange={(e) => setKeytermsText(e.target.value)}
                  placeholder="After Flows, ElevenLabs, Kokoro"
                />
              </label>
            </div>
          )}

          <label className="field-block">
            <span className="field-label">Language</span>
            <select
              className="select"
              value={language}
              onChange={(event) => setLanguage(event.target.value)}
              disabled={listening}
            >
              {speechLanguages.map((item) => (
                <option value={item.locale} key={item.locale}>
                  {item.flag} {item.label}
                </option>
              ))}
            </select>
          </label>

          {sttMode === 'live' ? (
            <button
              type="button"
              className={`button record-button ${listening ? 'is-recording' : 'button-dark'}`.trim()}
              onClick={() => (listening ? stop() : start(language))}
              disabled={!supported && !listening}
            >
              {listening ? (
                <>
                  <Square size={14} fill="currentColor" /> Stop recording
                </>
              ) : (
                <>
                  <Mic size={15} /> Start recording
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              className="button button-dark generate-button"
              onClick={() => void runCloudTranscribe()}
              disabled={transcribing || !audioFile || (!elevenAvailable && !openAiAvailable && !customSttAvailable)}
            >
              {transcribing ? <span className="spinner" /> : <Cloud size={15} />}
              {transcribing ? 'Transcribing…' : 'Transcribe File'}
            </button>
          )}

          {error && (
            <div className="stt-error">
              <AlertCircle size={14} />
              <span>{error}</span>
            </div>
          )}

          <div className="stt-tips">
            <span className="field-label">Tips</span>
            <p>Speak in complete sentences. Pause naturally between ideas.</p>
            <p>
              The browser may use its vendor&apos;s recognition service. Check
              their privacy terms for sensitive audio.
            </p>
          </div>
        </aside>
      </div>

      <div className="studio-bottom-note">
        <span><Lock size={13} /> Editable transcript</span>
        <span>Local project save</span>
        <span>TXT, SRT, VTT & JSON export</span>
        <span className="studio-bottom-note-link">
          Need to dub it? <Link to="/studio?tool=dubbing">Open dubbing</Link>
        </span>
      </div>
    </div>
  )
}
