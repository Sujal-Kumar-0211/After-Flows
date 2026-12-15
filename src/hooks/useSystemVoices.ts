import { useEffect, useState } from 'react'

export function useSystemVoices() {
  const [systemVoices, setSystemVoices] = useState<SpeechSynthesisVoice[]>([])
  const supported =
    typeof window !== 'undefined' && 'speechSynthesis' in window

  useEffect(() => {
    if (!supported) return

    const synth = window.speechSynthesis
    let cancelled = false
    let attempts = 0

    const load = () => {
      if (cancelled) return
      const next = synth.getVoices()
      if (next.length > 0) {
        setSystemVoices(next)
      }
      if (next.length === 0 && attempts < 12) {
        attempts += 1
        window.setTimeout(load, 250)
      }
    }

    load()
    synth.addEventListener?.('voiceschanged', load)

    return () => {
      cancelled = true
      synth.removeEventListener?.('voiceschanged', load)
    }
  }, [supported])

  return { systemVoices, supported }
}
