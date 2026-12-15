import type { CSSProperties } from 'react'

type RangeFieldProps = {
  label: string
  value: number
  min: number
  max: number
  step: number
  onChange: (value: number) => void
  display?: string
  hint?: string
}

export function RangeField({
  label,
  value,
  min,
  max,
  step,
  onChange,
  display,
  hint,
}: RangeFieldProps) {
  const percent = ((value - min) / (max - min)) * 100
  return (
    <label className="range-field">
      <span className="range-label">
        <span>{label}</span>
        <b>{display ?? value.toFixed(2)}</b>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        style={{ '--range-progress': `${percent}%` } as CSSProperties}
      />
      {hint && <small>{hint}</small>}
    </label>
  )
}
