declare module 'kokoro-web' {
  export interface KokoroProgress {
    status?: string
    file?: string
    progress?: number
    loaded?: number
    total?: number
  }

  export interface KokoroAudio {
    audio: Float32Array
    sampling_rate: number
    toWav: () => ArrayBuffer
    toBlob: () => Blob
    save: (path: string) => Promise<void>
  }

  export interface KokoroTTSInstance {
    generate: (
      text: string,
      options?: { voice?: string; speed?: number },
    ) => Promise<KokoroAudio>
    stream: (
      text: string,
      options?: { voice?: string; speed?: number },
    ) => AsyncGenerator<{ text: string; phonemes: string; audio: KokoroAudio }>
    voices: Record<string, unknown>
  }

  export const KokoroTTS: {
    from_pretrained: (
      modelId: string,
      options?: {
        dtype?: string
        device?: string
        progress_callback?: (progress: KokoroProgress) => void
      },
    ) => Promise<KokoroTTSInstance>
  }

  export const env: {
    wasmPaths: string
  }
}
