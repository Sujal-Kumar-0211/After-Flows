declare global {
  interface SpeechRecognitionAlternative {
    transcript: string
    confidence: number
  }

  interface SpeechRecognitionResult {
    isFinal: boolean
    length: number
    [index: number]: SpeechRecognitionAlternative
  }

  interface SpeechRecognitionResultList {
    length: number
    [index: number]: SpeechRecognitionResult
  }

  interface SpeechRecognitionEvent extends Event {
    resultIndex: number
    results: SpeechRecognitionResultList
  }

  interface SpeechRecognitionErrorEvent extends Event {
    error: string
    message: string
  }

  interface SpeechRecognition extends EventTarget {
    continuous: boolean
    interimResults: boolean
    lang: string
    maxAlternatives: number
    start: () => void
    stop: () => void
    abort: () => void
    onresult: ((event: SpeechRecognitionEvent) => void) | null
    onerror: ((event: SpeechRecognitionErrorEvent) => void) | null
    onend: (() => void) | null
    onstart: (() => void) | null
  }

  interface SpeechRecognitionConstructor {
    new (): SpeechRecognition
  }

  interface TranslatorInstance {
    translate: (text: string) => Promise<string>
    destroy?: () => void
  }

  interface TranslatorStatic {
    availability: (options: {
      sourceLanguage: string
      targetLanguage: string
    }) => Promise<'available' | 'downloadable' | 'downloading' | 'unavailable'>
    create: (options: {
      sourceLanguage: string
      targetLanguage: string
      monitor?: (monitor: EventTarget) => void
    }) => Promise<TranslatorInstance>
  }

  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor
    webkitSpeechRecognition?: SpeechRecognitionConstructor
    Translator?: TranslatorStatic
  }
}

export {}
