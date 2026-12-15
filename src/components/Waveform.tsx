import type { CSSProperties } from 'react'

type WaveformProps = {
  bars?: number
  active?: boolean
  className?: string
  color?: string
  muted?: boolean
  seed?: number
}

export function Waveform({
  bars = 48,
  active = false,
  className = '',
  color,
  muted = false,
  seed = 3,
}: WaveformProps) {
  const heights = Array.from({ length: bars }, (_, index) => {
    const value =
      Math.abs(Math.sin((index + 1) * 1.37 + seed)) * 0.55 +
      Math.abs(Math.cos((index + 1) * 0.73 + seed * 2)) * 0.45
    return Math.round(14 + value * 78)
  })

  return (
    <div
      className={`waveform ${active ? 'is-active' : ''} ${muted ? 'is-muted' : ''} ${className}`.trim()}
      aria-hidden="true"
      style={color ? ({ '--wave-color': color } as CSSProperties) : undefined}
    >
      {heights.map((height, index) => (
        <span
          key={index}
          style={
            {
              '--bar-height': `${height}%`,
              '--bar-delay': `${(index % 11) * 42}ms`,
              '--bar-duration': `${760 + (index % 7) * 110}ms`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}
