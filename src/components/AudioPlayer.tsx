import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
} from 'react'
import { Download, Pause, Play, RotateCcw } from 'lucide-react'
import { formatDuration } from '@/lib/tts'
import { downloadFromUrl } from '@/lib/audio'

type AudioPlayerProps = {
  src: string
  title: string
  subtitle?: string
  downloadName?: string
  durationHint?: number
  accent?: string
  compact?: boolean
  onEnded?: () => void
}

export function AudioPlayer({
  src,
  title,
  subtitle,
  downloadName = 'after-flows-audio.wav',
  durationHint,
  accent = '#c8f560',
  compact = false,
  onEnded,
}: AudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [current, setCurrent] = useState(0)
  const [duration, setDuration] = useState(durationHint ?? 0)

  useEffect(() => {
    setPlaying(false)
    setCurrent(0)
    setDuration(durationHint ?? 0)
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.currentTime = 0
    }
  }, [src, durationHint])

  const bars = useMemo(
    () =>
      Array.from({ length: 58 }, (_, index) => {
        const value =
          Math.abs(Math.sin(index * 1.9 + 1.3)) * 0.55 +
          Math.abs(Math.cos(index * 0.7)) * 0.45
        return Math.round(18 + value * 78)
      }),
    [],
  )

  const progress = duration > 0 ? Math.min(current / duration, 1) : 0

  const toggle = async () => {
    const audio = audioRef.current
    if (!audio) return
    if (playing) {
      audio.pause()
      setPlaying(false)
      return
    }
    try {
      await audio.play()
      setPlaying(true)
    } catch {
      setPlaying(false)
    }
  }

  const restart = () => {
    const audio = audioRef.current
    if (!audio) return
    audio.currentTime = 0
    setCurrent(0)
    void audio.play().then(() => setPlaying(true)).catch(() => setPlaying(false))
  }

  const seek = (event: MouseEvent<HTMLDivElement>) => {
    const audio = audioRef.current
    if (!audio || !duration) return
    const rect = event.currentTarget.getBoundingClientRect()
    const ratio = Math.min(Math.max((event.clientX - rect.left) / rect.width, 0), 1)
    audio.currentTime = ratio * duration
    setCurrent(ratio * duration)
  }

  return (
    <div
      className={`audio-player ${compact ? 'audio-player-compact' : ''}`.trim()}
      style={{ '--player-accent': accent } as CSSProperties}
    >
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onLoadedMetadata={(event) => {
          const nextDuration = event.currentTarget.duration
          if (Number.isFinite(nextDuration) && nextDuration > 0) {
            setDuration(nextDuration)
          }
        }}
        onTimeUpdate={(event) => setCurrent(event.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false)
          setCurrent(0)
          onEnded?.()
        }}
      />

      <button
        className="audio-play"
        type="button"
        onClick={toggle}
        aria-label={playing ? 'Pause audio' : 'Play audio'}
      >
        {playing ? (
          <Pause size={18} fill="currentColor" />
        ) : (
          <Play size={18} fill="currentColor" />
        )}
      </button>

      <div className="audio-main">
        <div className="audio-heading">
          <div>
            <p className="audio-title">{title}</p>
            {subtitle && <p className="audio-subtitle">{subtitle}</p>}
          </div>
          <span className="audio-time">
            {formatDuration(current)} / {formatDuration(duration)}
          </span>
        </div>
        <div
          className="audio-wave"
          role="slider"
          tabIndex={0}
          aria-label="Audio position"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(current)}
          onClick={seek}
          onKeyDown={(event) => {
            const audio = audioRef.current
            if (!audio) return
            if (event.key === 'ArrowRight') {
              audio.currentTime = Math.min(duration, audio.currentTime + 5)
            }
            if (event.key === 'ArrowLeft') {
              audio.currentTime = Math.max(0, audio.currentTime - 5)
            }
            if (event.key === ' ' || event.key === 'Enter') {
              event.preventDefault()
              void toggle()
            }
          }}
        >
          {bars.map((height, index) => {
            const barRatio = (index + 0.5) / bars.length
            return (
              <span
                key={index}
                className={barRatio <= progress ? 'is-played' : ''}
                style={{ '--bar-height': `${height}%` } as CSSProperties}
              />
            )
          })}
        </div>
      </div>

      <div className="audio-actions">
        <button
          type="button"
          className="icon-button"
          onClick={restart}
          aria-label="Restart audio"
        >
          <RotateCcw size={15} />
        </button>
        <a
          className="icon-button"
          href={src}
          download={downloadName}
          aria-label="Download audio"
          onClick={(event) => {
            if (typeof window !== 'undefined' && (window as Window & { AfterFlowsNative?: unknown }).AfterFlowsNative) {
              event.preventDefault()
              void downloadFromUrl(src, downloadName)
            }
          }}
        >
          <Download size={15} />
        </a>
      </div>
    </div>
  )
}
