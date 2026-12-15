import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlignLeft,
  Download,
  FileText,
  Sparkles,
  Upload,
} from 'lucide-react'
import { StudioHeader } from '@/studio/StudioHeader'
import { useToast } from '@/components/ToastProvider'
import {
  decodeBlobToAudioBuffer,
  downloadText,
  forcedAlignLocal,
  wordsToSrt,
  wordsToVtt,
} from '@/lib/audio'
import { forcedAlignmentElevenLabs, hasElevenLabs } from '@/lib/elevenlabs'
import { useProviderStore } from '@/lib/provider-manager'

type AlignedWord = {
  text: string
  start: number
  end: number
}

export function ForcedAlignmentStudio() {
  const connections = useProviderStore((s) => s.connections)
  const elevenAvailable = useMemo(() => hasElevenLabs(), [connections])
  const { notify } = useToast()

  const [audioFile, setAudioFile] = useState<File | null>(null)
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [transcript, setTranscript] = useState(
    'In a world that moves fast, the most powerful thing you can do is slow down and listen.',
  )
  const [words, setWords] = useState<AlignedWord[]>([])
  const [aligning, setAligning] = useState(false)
  const [modeUsed, setModeUsed] = useState<'elevenlabs' | 'local' | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl)
    }
  }, [audioUrl])

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (audioUrl) URL.revokeObjectURL(audioUrl)
    setAudioFile(file)
    setAudioUrl(URL.createObjectURL(file))
  }

  const runAlignment = async () => {
    if (!audioFile) {
      notify('Upload an audio file first.', 'error')
      return
    }
    if (!transcript.trim()) {
      notify('Paste the matching transcript first.', 'error')
      return
    }

    setAligning(true)
    try {
      if (elevenAvailable) {
        const res = await forcedAlignmentElevenLabs(audioFile, transcript.trim())
        setWords(res.words || [])
        setModeUsed('elevenlabs')
        notify(`Forced alignment complete: ${res.words?.length || 0} words synced!`)
      } else {
        const buf = await decodeBlobToAudioBuffer(audioFile)
        const aligned = forcedAlignLocal(transcript.trim(), buf.duration)
        setWords(aligned)
        setModeUsed('local')
        notify(`Estimated alignment complete (${aligned.length} words). Connect ElevenLabs for neural acoustic alignment.`)
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Alignment failed.', 'error')
    } finally {
      setAligning(false)
    }
  }

  return (
    <div className="studio-tool">
      <StudioHeader
        eyebrow="Transform · Forced alignment"
        title="Sync every word to audio."
        description="Align a known script with any spoken audio file to generate word-level timestamps, karaoke sync, SRT, VTT and JSON."
        badge={
          <span className="studio-badge">
            <AlignLeft size={12} /> {elevenAvailable ? 'ElevenLabs Acoustic Alignment' : 'Local Timing Estimator'}
          </span>
        }
      />

      <div className="tts-layout">
        <section className="studio-panel editor-panel">
          <div className="studio-panel-head">
            <div>
              <span className="panel-label">Transcript to Align</span>
              <span className="panel-subtle">Paste the exact words spoken in the audio</span>
            </div>
          </div>
          <textarea
            className="tts-textarea"
            rows={7}
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Paste spoken script here…"
          />

          {words.length > 0 && (
            <div style={{ marginTop: 14, display: 'grid', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <span className="panel-label">
                  Aligned Words ({words.length}) · {modeUsed === 'elevenlabs' ? 'ElevenLabs' : 'Estimated'}
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="small-text-button" onClick={() => downloadText(wordsToSrt(words), 'aligned.srt')}>
                    <Download size={12} /> SRT
                  </button>
                  <button type="button" className="small-text-button" onClick={() => downloadText(wordsToVtt(words), 'aligned.vtt')}>
                    <FileText size={12} /> VTT
                  </button>
                  <button type="button" className="small-text-button" onClick={() => downloadText(JSON.stringify(words, null, 2), 'aligned.json')}>
                    <FileText size={12} /> JSON
                  </button>
                </div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {words.map((w, idx) => (
                  <button
                    key={`${w.text}-${idx}`}
                    type="button"
                    className="rule-pill"
                    style={{ cursor: audioUrl ? 'pointer' : 'default', border: 'none' }}
                    onClick={() => {
                      if (audioRef.current) {
                        audioRef.current.currentTime = w.start
                        void audioRef.current.play()
                      }
                    }}
                    title={`${w.start.toFixed(2)}s → ${w.end.toFixed(2)}s`}
                  >
                    {w.text} <small style={{ opacity: 0.7 }}>{w.start.toFixed(2)}s</small>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        <aside className="studio-panel tts-settings-panel" style={{ display: 'grid', gap: 12 }}>
          <div className="upload-zone" onClick={() => document.getElementById('align-file')?.click()}>
            <Upload size={28} />
            <p>{audioFile ? audioFile.name : 'Upload Audio File'}</p>
            <span className="panel-subtle">WAV, MP3, M4A, WebM</span>
            <input id="align-file" type="file" accept="audio/*" className="hidden-input" onChange={handleFile} />
          </div>

          {audioUrl && <audio ref={audioRef} controls src={audioUrl} style={{ width: '100%' }} />}

          <button
            type="button"
            className="button button-dark generate-button"
            onClick={() => void runAlignment()}
            disabled={aligning || !audioFile || !transcript.trim()}
          >
            {aligning ? <span className="spinner" /> : <Sparkles size={15} />}
            {aligning ? 'Aligning…' : 'Run Forced Alignment'}
          </button>
        </aside>
      </div>
    </div>
  )
}
