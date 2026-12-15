import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import { Check, ChevronDown, Search, Sparkles } from 'lucide-react'
import type { Voice } from '@/data/voices'
import { getVoiceCategories } from '@/data/voices'
import { VoiceAvatar } from '@/components/VoiceAvatar'

type VoicePickerProps = {
  voices: Voice[]
  value: string
  onChange: (voiceId: string) => void
  label?: string
}

export function VoicePicker({
  voices,
  value,
  onChange,
  label = 'Voice',
}: VoicePickerProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const wrapperRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const listId = useId()
  const activeVoice = voices.find((voice) => voice.id === value) ?? voices[0]

  useEffect(() => {
    if (!open) return
    const handlePointer = (event: PointerEvent) => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(event.target as Node)
      ) {
        setOpen(false)
      }
    }
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', handlePointer)
    document.addEventListener('keydown', handleKey)
    window.setTimeout(() => searchRef.current?.focus(), 30)
    return () => {
      document.removeEventListener('pointerdown', handlePointer)
      document.removeEventListener('keydown', handleKey)
    }
  }, [open])

  const filtered = useMemo(() => {
    const clean = query.trim().toLowerCase()
    if (!clean) return voices
    return voices.filter((voice) =>
      [voice.name, voice.language, voice.tagline, ...getVoiceCategories(voice)]
        .join(' ')
        .toLowerCase()
        .includes(clean),
    )
  }, [query, voices])

  if (!activeVoice) return null

  return (
    <div className="voice-picker" ref={wrapperRef}>
      <span className="field-label">{label}</span>
      <button
        type="button"
        className={`voice-picker-trigger ${open ? 'is-open' : ''}`.trim()}
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
      >
        <VoiceAvatar voice={activeVoice} size="sm" />
        <span className="voice-picker-trigger-copy">
          <strong>{activeVoice.name}</strong>
          <small>
            {activeVoice.flag} {activeVoice.language} · {getVoiceCategories(activeVoice)[0]}
          </small>
        </span>
        <ChevronDown size={16} className="voice-picker-chevron" />
      </button>

      {open && (
        <div className="voice-picker-popover">
          <div className="voice-picker-search">
            <Search size={15} />
            <input
              ref={searchRef}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search voices…"
              aria-label="Search voices"
            />
          </div>
          <div
            className="voice-picker-list"
            id={listId}
            role="listbox"
            aria-label="Choose a voice"
          >
            {filtered.length > 0 ? (
              filtered.map((voice) => {
                const selected = voice.id === value
                const custom = 'custom' in voice && Boolean(voice.custom)
                return (
                  <button
                    type="button"
                    role="option"
                    aria-selected={selected}
                    className={`voice-picker-option ${selected ? 'is-selected' : ''}`.trim()}
                    key={voice.id}
                    onClick={() => {
                      onChange(voice.id)
                      setOpen(false)
                      setQuery('')
                    }}
                  >
                    <VoiceAvatar voice={voice} size="sm" />
                    <span>
                      <strong>
                        {voice.name}
                        {custom && <em className="picker-custom-badge">Designed</em>}
                      </strong>
                      <small>
                        {voice.flag} {voice.language} · {voice.tagline}
                      </small>
                    </span>
                    {voice.kokoroId && (
                      <span className="picker-neural" title="Neural WAV available">
                        <Sparkles size={10} /> neural
                      </span>
                    )}
                    {selected && <Check size={15} className="picker-check" />}
                  </button>
                )
              })
            ) : (
              <p className="voice-picker-empty">No voices match that search.</p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
