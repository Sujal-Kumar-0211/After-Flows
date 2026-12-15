import { useEffect, useMemo, useState, useCallback } from 'react'
import {
  Mic,
  Square,
  Trash2,
  Upload,
  Volume2,
  Zap,
} from 'lucide-react'
import { StudioHeader } from '@/studio/StudioHeader'
import { AudioPlayer } from '@/components/AudioPlayer'
import { useHistory } from '@/hooks/useHistory'
import { useToast } from '@/components/ToastProvider'
import { useCustomVoices } from '@/hooks/useVoices'
import { voices } from '@/data/voices'
import { createSafeMediaRecorder, downloadBlob, localNoiseCleanWav, slugify } from '@/lib/audio'
import {
  speechToSpeechElevenLabs,
  isolateAudioElevenLabs,
  hasElevenLabs,
  listElevenLabsVoices,
  type ElevenVoice,
} from '@/lib/elevenlabs'
import { resolveElevenLabsVoiceId } from '@/lib/custom-tts'
import { useProviderStore } from '@/lib/provider-manager'

type TransformTool = 'speech-to-speech' | 'audio-isolation'

export function SpeechToSpeechStudio({ initialMode = 'speech-to-speech' }: { initialMode?: TransformTool }) {
  const { customVoices } = useCustomVoices()
  const allVoices = useMemo(() => [...customVoices, ...voices], [customVoices])
  const connections = useProviderStore((s) => s.connections)
  const elevenAvailable = useMemo(() => hasElevenLabs(), [connections])
  const { addHistory } = useHistory()
  const { notify } = useToast()

  const [tool, setTool] = useState<TransformTool>(initialMode)
  const [sourceAudio, setSourceAudio] = useState<Blob | null>(null)
  const [sourceUrl, setSourceUrl] = useState<string | null>(null)
  const [recording, setRecording] = useState(false)
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null)
  const [targetVoiceId, setTargetVoiceId] = useState('aria')
  const [remoteVoices, setRemoteVoices] = useState<ElevenVoice[]>([])
  const [selectedRemoteId, setSelectedRemoteId] = useState('')
  const [modelId, setModelId] = useState('eleven_multilingual_sts_v2')
  const [removeNoise, setRemoveNoise] = useState(true)
  const [streamSts, setStreamSts] = useState(false)
  const [seed, setSeed] = useState('')
  const [processing, setProcessing] = useState(false)
  const [result, setResult] = useState<{ url: string; blob: Blob; ext: string } | null>(null)

  useEffect(() => {
    setTool(initialMode)
  }, [initialMode])

  useEffect(() => {
    return () => {
      if (sourceUrl) URL.revokeObjectURL(sourceUrl)
    }
  }, [sourceUrl])

  useEffect(() => {
    return () => {
      if (result?.url) URL.revokeObjectURL(result.url)
    }
  }, [result?.url])

  useEffect(() => {
    if (elevenAvailable && remoteVoices.length === 0) {
      listElevenLabsVoices()
        .then((list) => setRemoteVoices(list))
        .catch(() => {})
    }
  }, [elevenAvailable, remoteVoices.length])

  const activeVoice = allVoices.find((v) => v.id === targetVoiceId) ?? allVoices[0]

  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = createSafeMediaRecorder(stream)
      const chunks: Blob[] = []

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data)
      }
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' })
        setSourceAudio(blob)
        setSourceUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev)
          return URL.createObjectURL(blob)
        })
        stream.getTracks().forEach((t) => t.stop())
        notify('Recording captured. Choose a target voice and transform.')
      }

      setMediaRecorder(recorder)
      recorder.start()
      setRecording(true)
      notify('Recording started. Speak clearly.')
    } catch {
      notify('Microphone access denied.', 'error')
    }
  }, [notify])

  const stopRecording = useCallback(() => {
    if (mediaRecorder && recording) {
      mediaRecorder.stop()
      setRecording(false)
    }
  }, [mediaRecorder, recording])

  const handleFileSelect = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      setSourceAudio(file)
      setSourceUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev)
        return URL.createObjectURL(file)
      })
      notify('File loaded.')
    }
  }, [notify])

  const process = useCallback(async () => {
    if (!sourceAudio) {
      notify('Record or upload audio first.', 'error')
      return
    }
    if (tool === 'speech-to-speech' && !elevenAvailable) {
      notify('ElevenLabs API key required for Speech-to-Speech. Add it in Settings.', 'error')
      return
    }

    setProcessing(true)
    notify(`${tool === 'speech-to-speech' ? 'Transforming voice…' : 'Isolating audio…'}`)

    try {
      let blob: Blob
      let ext = 'mp3'
      if (tool === 'speech-to-speech') {
        const remoteId = selectedRemoteId || resolveElevenLabsVoiceId(activeVoice)
        blob = await speechToSpeechElevenLabs(sourceAudio, remoteId, {
          modelId,
          removeBackgroundNoise: removeNoise,
          stream: streamSts,
          seed: seed.trim() ? Number(seed) : undefined,
        })
      } else if (elevenAvailable) {
        blob = await isolateAudioElevenLabs(sourceAudio)
      } else {
        const cleaned = await localNoiseCleanWav(sourceAudio)
        blob = cleaned.blob
        ext = 'wav'
        notify('Processed with local Web Audio voice filter (connect ElevenLabs for studio AI isolation).', 'info')
      }

      const url = URL.createObjectURL(blob)
      setResult({ url, blob, ext })

      addHistory({
        tool,
        title: tool === 'speech-to-speech' ? 'Speech-to-Speech' : 'Audio Isolation',
        subtitle: tool === 'speech-to-speech' ? activeVoice.name : elevenAvailable ? 'ElevenLabs AI Isolation' : 'Local filter',
        payload: { voiceId: targetVoiceId },
      })
      notify('Done!')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Processing failed.', 'error')
    } finally {
      setProcessing(false)
    }
  }, [sourceAudio, targetVoiceId, selectedRemoteId, modelId, removeNoise, streamSts, seed, tool, activeVoice, elevenAvailable, addHistory, notify])

  useEffect(() => {
    return () => {
      if (sourceUrl) URL.revokeObjectURL(sourceUrl)
      if (result?.url) URL.revokeObjectURL(result.url)
    }
  }, [sourceUrl, result?.url])

  return (
    <div className="studio-tool">
      <StudioHeader
        eyebrow="Transform"
        title={tool === 'speech-to-speech' ? 'Speech-to-Speech' : 'Audio Isolation'}
        description={
          tool === 'speech-to-speech'
            ? 'Change the voice of any recording while preserving timing, emotion and delivery. Requires ElevenLabs.'
            : 'Remove background noise, music and reverb from any audio file. Requires ElevenLabs.'
        }
        badge={
          <span className="studio-badge">
            <Zap size={12} /> ElevenLabs required
          </span>
        }
        actions={
          <div className="tool-tabs">
            <button
              type="button"
              className={tool === 'speech-to-speech' ? 'is-active' : ''}
              onClick={() => setTool('speech-to-speech')}
            >
              <Mic size={14} /> Speech-to-Speech
            </button>
            <button
              type="button"
              className={tool === 'audio-isolation' ? 'is-active' : ''}
              onClick={() => setTool('audio-isolation')}
            >
              <Volume2 size={14} /> Audio Isolation
            </button>
          </div>
        }
      />

      <div className="studio-layout">
        <div className="studio-panel source-panel">
          <div className="studio-panel-head">
            <div>
              <span className="panel-label">Source Audio</span>
              <span className="panel-subtle">
                Record or upload audio to {tool === 'speech-to-speech' ? 're-voice' : 'clean up'}
              </span>
            </div>
          </div>

          <div className="source-input">
            {!sourceAudio ? (
              <div className="upload-zone" onClick={() => document.getElementById('source-file')?.click()}>
                <Upload size={32} />
                <p>Click to upload or record</p>
                <span className="panel-subtle">WAV, MP3, MP4, MOV, MKV, WebM · Max 500MB</span>
                <input
                  id="source-file"
                  type="file"
                  accept="audio/*,video/*"
                  onChange={handleFileSelect}
                  className="hidden-input"
                />
              </div>
            ) : (
              <div className="source-loaded">
                <div className="source-info">
                  <AudioPlayer src={sourceUrl!} title="Source audio" onEnded={() => {}} />
                  <button
                    type="button"
                    className="icon-button danger"
                    onClick={() => {
                      if (sourceUrl) URL.revokeObjectURL(sourceUrl)
                      setSourceAudio(null)
                      setSourceUrl(null)
                    }}
                    aria-label="Remove audio"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            )}

            {!sourceAudio && (
              <div className="recorder-controls">
                {!recording ? (
                  <button
                    type="button"
                    className="button button-dark button-large"
                    onClick={startRecording}
                  >
                    <Mic size={16} /> Start Recording
                  </button>
                ) : (
                  <button
                    type="button"
                    className="button button-danger button-large is-recording"
                    onClick={stopRecording}
                  >
                    <Square size={16} fill="currentColor" /> Stop Recording
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {tool === 'speech-to-speech' && (
          <div className="studio-panel target-panel">
            <div className="studio-panel-head">
              <div>
                <span className="panel-label">Target Voice</span>
                <span className="panel-subtle">Choose the voice to re-speak your audio</span>
              </div>
            </div>
            <div className="target-voice-select" style={{ display: 'grid', gap: 10 }}>
              <select
                value={targetVoiceId}
                onChange={(e) => setTargetVoiceId(e.target.value)}
                className="select"
              >
                {allVoices.map((voice) => (
                  <option key={voice.id} value={voice.id}>
                    {voice.name} ({voice.language})
                  </option>
                ))}
              </select>
              {remoteVoices.length > 0 && (
                <div>
                  <span className="panel-subtle">Or select ElevenLabs Voice directly:</span>
                  <select
                    value={selectedRemoteId}
                    onChange={(e) => setSelectedRemoteId(e.target.value)}
                    className="select"
                    style={{ marginTop: 4 }}
                  >
                    <option value="">Auto-map from voice above</option>
                    {remoteVoices.map((rv) => (
                      <option key={rv.voice_id} value={rv.voice_id}>
                        {rv.name} ({rv.category || 'voice'})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="panel-subtle">
                <strong>Model:</strong>{' '}
                <select value={modelId} onChange={(e) => setModelId(e.target.value)} className="select">
                  <option value="eleven_multilingual_sts_v2">Multilingual STS v2</option>
                  <option value="eleven_english_sts_v2">English STS v2</option>
                </select>
              </div>
              <input
                type="text"
                className="config-input"
                value={seed}
                onChange={(e) => setSeed(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="Seed (optional)"
              />
              <label className="toggle-row">
                <input
                  type="checkbox"
                  checked={removeNoise}
                  onChange={(e) => setRemoveNoise(e.target.checked)}
                />
                <span>Remove background noise</span>
              </label>
              <label className="toggle-row">
                <input
                  type="checkbox"
                  checked={streamSts}
                  onChange={(e) => setStreamSts(e.target.checked)}
                />
                <span>Use streaming Voice Changer endpoint</span>
              </label>
            </div>
          </div>
        )}

        <div className="studio-panel generate-panel">
          <div className="studio-panel-head">
            <div>
              <span className="panel-label">Generate</span>
              <span className="panel-subtle">Process and preview the result</span>
            </div>
          </div>

          <button
            type="button"
            className="button button-dark generate-button"
            onClick={process}
            disabled={processing || !sourceAudio || (tool === 'speech-to-speech' && !elevenAvailable)}
          >
            {processing ? (
              <>
                <span className="spinner" aria-hidden="true" />
                {tool === 'speech-to-speech' ? 'Transforming…' : 'Isolating…'}
              </>
            ) : (
              <>
                <Zap size={16} />
                {tool === 'speech-to-speech' ? 'Transform Voice' : 'Isolate Audio'}
              </>
            )}
          </button>

          {tool === 'speech-to-speech' && !elevenAvailable && (
            <p className="field-help" style={{ marginTop: 8 }}>
              Connect ElevenLabs in Settings to run Speech-to-Speech, or switch to Audio Isolation for free local cleanup.
            </p>
          )}

          {result && (
            <div className="result-preview">
              <AudioPlayer src={result.url} title="Result" onEnded={() => {}} />
              <button
                type="button"
                className="button button-small button-dark"
                onClick={() => downloadBlob(result.blob, `${slugify(tool)}-${Date.now()}.${result.ext}`)}
              >
                Download {result.ext.toUpperCase()}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}