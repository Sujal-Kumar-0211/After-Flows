import { useCallback, useEffect, useRef, useState } from 'react'

const getRecognition = () => {
  if (typeof window === 'undefined') return null
  return window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null
}

export function useSpeechRecognition() {
  const [supported, setSupported] = useState(false)
  const [listening, setListening] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [interim, setInterim] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const recognitionRef = useRef<SpeechRecognition | null>(null)
  const startedAtRef = useRef<number | null>(null)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    setSupported(Boolean(getRecognition()))
    return () => {
      mountedRef.current = false
      recognitionRef.current?.abort()
      recognitionRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!listening) return
    const timer = window.setInterval(() => {
      if (startedAtRef.current) {
        setElapsed(Math.floor((Date.now() - startedAtRef.current) / 1000))
      }
    }, 500)
    return () => window.clearInterval(timer)
  }, [listening])

  const start = useCallback((lang = 'en-US') => {
    const Recognition = getRecognition()
    if (!Recognition) {
      setError('Live transcription is not supported in this browser.')
      return
    }

    recognitionRef.current?.abort()
    const recognition = new Recognition()
    recognition.continuous = true
    recognition.interimResults = true
    recognition.maxAlternatives = 1
    recognition.lang = lang

    recognition.onstart = () => {
      if (!mountedRef.current) return
      setListening(true)
      setError(null)
      setInterim('')
      startedAtRef.current = Date.now()
      setElapsed(0)
    }

    recognition.onresult = (event) => {
      if (!mountedRef.current) return
      let interimText = ''
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index]
        const text = result[0]?.transcript ?? ''
        if (result.isFinal) {
          setTranscript((current) => `${current} ${text}`.replace(/\s+/g, ' ').trim())
        } else {
          interimText += text
        }
      }
      setInterim(interimText)
    }

    recognition.onerror = (event) => {
      if (!mountedRef.current) return
      const messages: Record<string, string> = {
        'not-allowed': 'Microphone access was blocked. Allow it in your browser and try again.',
        'audio-capture': 'No microphone was found on this device.',
        'no-speech': 'No speech was detected. Try speaking a little closer to the mic.',
        network: 'The speech recognition service is unavailable right now.',
        aborted: '',
      }
      const message = messages[event.error] ?? `Transcription failed (${event.error}).`
      if (message) setError(message)
      setListening(false)
      setInterim('')
    }

    recognition.onend = () => {
      if (!mountedRef.current) return
      setListening(false)
      setInterim('')
      startedAtRef.current = null
    }

    recognitionRef.current = recognition
    try {
      recognition.start()
    } catch {
      setError('Could not start the microphone. Try again in a moment.')
    }
  }, [])

  const stop = useCallback(() => {
    recognitionRef.current?.stop()
    setListening(false)
    setInterim('')
  }, [])

  const reset = useCallback(() => {
    recognitionRef.current?.abort()
    setTranscript('')
    setInterim('')
    setError(null)
    setListening(false)
    setElapsed(0)
    startedAtRef.current = null
  }, [])

  return {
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
    setError,
  }
}
