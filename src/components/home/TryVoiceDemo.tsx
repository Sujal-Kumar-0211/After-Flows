import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Play, Square } from 'lucide-react'
import { Waveform } from '@/components/Waveform'
import { VoiceAvatar } from '@/components/VoiceAvatar'
import { useSystemVoices } from '@/hooks/useSystemVoices'
import {
  speakWithDevice,
  stopSpeaking,
  defaultSpeechSettings,
} from '@/lib/tts'
import { getCustomEngine } from '@/lib/custom-tts'
import { useProviderStore } from '@/lib/provider-manager'
import { useSettingsStore } from '@/stores/settings'
import { voices, getVoiceById } from '@/data/voices'

const starterText =
  "The future of voice isn't locked behind a login. Connect your API or test instant speech right here."

export function TryVoiceDemo() {
  const [text, setText] = useState(starterText)
  const [voiceId, setVoiceId] = useState('aria')
  const [playing, setPlaying] = useState(false)
  const [status, setStatus] = useState('Ready when you are.')
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const audioUrlRef = useRef<string | null>(null)
  const { systemVoices, supported } = useSystemVoices()
  const connections = useProviderStore((s) => s.connections)
  const activeModelSelections = useProviderStore((s) => s.activeModelSelections)
  const customApi = useSettingsStore((s) => s.customApi)
  const activeVoice = getVoiceById(voiceId) ?? voices[0]
  const apiEngine = useMemo(() => {
    void connections
    void activeModelSelections
    void customApi
    return getCustomEngine()
  }, [connections, activeModelSelections, customApi])

  useEffect(() => {
    return () => {
      stopSpeaking()
      audioRef.current?.pause()
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current)
    }
  }, [])

  const handlePlay = async () => {
    if (playing) {
      stopSpeaking()
      audioRef.current?.pause()
      setPlaying(false)
      setStatus('Stopped.')
      return
    }
    if (!text.trim()) {
      setStatus('Add a few words first.')
      return
    }
    if (apiEngine?.available) {
      setStatus(`Generating via ${apiEngine.name} API…`)
      setPlaying(true)
      try {
        const blob = await apiEngine.speak(text, activeVoice, defaultSpeechSettings, { exactFidelity: true })
        if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current)
        const url = URL.createObjectURL(blob)
        audioUrlRef.current = url
        audioRef.current?.pause()
        const player = new Audio(url)
        audioRef.current = player
        setStatus(`Playing from ${apiEngine.name} API…`)
        player.onended = () => {
          setPlaying(false)
          setStatus('Ready when you are.')
        }
        player.onerror = () => {
          setPlaying(false)
          setStatus('Audio playback failed.')
        }
        await player.play()
      } catch (err) {
        setPlaying(false)
        setStatus(err instanceof Error ? err.message : 'API playback failed.')
      }
      return
    }
    setStatus('Speaking locally…')
    setPlaying(true)
    await speakWithDevice(text, activeVoice, defaultSpeechSettings, {
      onStart: () => setStatus('Speaking locally…'),
      onEnd: () => {
        setPlaying(false)
        setStatus('Ready when you are.')
      },
      onError: (message) => {
        setPlaying(false)
        setStatus(message)
      },
    })
  }

  return (
    <section className="section try-section" id="try">
      <div className="container">
        <div className="try-panel">
          <div className="try-copy">
            <span className="eyebrow">
              <span className="eyebrow-dot" /> Try it now
            </span>
            <h2>
              Type something.
              <br />
              <em>Hear it come alive.</em>
            </h2>
            <p>
              No sign-up. No credits. No upload. This demo uses the voices
              already installed on your device, so every word stays exactly
              where it belongs.
            </p>
            <div className="try-meta">
              <span>
                <span className="status-dot" /> {apiEngine?.available ? `${apiEngine.name} API` : 'Local engine'}
              </span>
              <span>{systemVoices.length || 0} device voices found</span>
            </div>
            <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
              <Link className="text-link" to="/studio?tool=tts">
                Go deeper in the studio <ArrowUpRight size={14} />
              </Link>
              <Link className="text-link" to="/studio?tool=voice-cloning">
                Voice Cloning <ArrowUpRight size={14} />
              </Link>
            </div>
          </div>

          <div className="try-console">
            <div className="console-top">
              <span className="console-live">
                <span className="status-dot" /> After Flows flash
              </span>
              <label className="sr-only" htmlFor="demo-voice">
                Demo voice
              </label>
              <select
                id="demo-voice"
                className="select select-small"
                value={voiceId}
                onChange={(event) => setVoiceId(event.target.value)}
              >
                {voices.slice(0, 12).map((voice) => (
                  <option value={voice.id} key={voice.id}>
                    {voice.name} · {voice.language}
                  </option>
                ))}
              </select>
            </div>
            <label className="sr-only" htmlFor="demo-text">
              Text to speak
            </label>
            <textarea
              id="demo-text"
              className="demo-textarea"
              value={text}
              onChange={(event) => setText(event.target.value.slice(0, 320))}
              rows={4}
              maxLength={320}
            />
            <div className="demo-controls">
              <button
                className={`button button-lime ${playing ? 'is-playing' : ''}`.trim()}
                type="button"
                onClick={handlePlay}
                disabled={!supported && !apiEngine?.available}
              >
                {playing ? (
                  <Square size={14} fill="currentColor" />
                ) : (
                  <Play size={15} fill="currentColor" />
                )}
                {playing ? 'Stop' : 'Generate voice'}
              </button>
              <span className="demo-count">{text.length}/320</span>
            </div>
            <div className="demo-output">
              <VoiceAvatar voice={activeVoice} size="md" active={playing} />
              <div className="demo-output-main">
                <div className="demo-output-head">
                  <span>
                    {activeVoice.name} <span>· {activeVoice.language}</span>
                  </span>
                  <span>{status}</span>
                </div>
                <Waveform bars={54} active={playing} />
              </div>
            </div>
            {!supported && !apiEngine?.available && (
              <p className="inline-note">
                This browser does not expose the Web Speech API. Connect an API key in{' '}
                <Link to="/settings">Settings</Link> or open the full studio for offline neural voices.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
