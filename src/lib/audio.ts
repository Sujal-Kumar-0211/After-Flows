export type SfxType =
  | 'whoosh'
  | 'impact'
  | 'riser'
  | 'rain'
  | 'pulse'
  | 'sparkle'

export type SfxOptions = {
  type: SfxType
  duration: number
  intensity: number
  brightness: number
  seed?: number
}

export type MusicMood = 'focus' | 'cinematic' | 'playful' | 'dreamy'

export type MusicOptions = {
  mood: MusicMood
  tempo: number
  duration: number
  key: string
  seed?: number
}

const SAMPLE_RATE = 44100

function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

function makeNoiseBuffer(
  context: OfflineAudioContext,
  seconds: number,
  random: () => number,
  channels = 2,
) {
  const length = Math.max(1, Math.floor(context.sampleRate * seconds))
  const buffer = context.createBuffer(channels, length, context.sampleRate)
  for (let channel = 0; channel < channels; channel += 1) {
    const data = buffer.getChannelData(channel)
    for (let index = 0; index < length; index += 1) {
      data[index] = random() * 2 - 1
    }
  }
  return buffer
}

function makeImpulse(
  context: OfflineAudioContext,
  seconds: number,
  random: () => number,
) {
  const length = Math.max(1, Math.floor(context.sampleRate * seconds))
  const impulse = context.createBuffer(2, length, context.sampleRate)
  for (let channel = 0; channel < 2; channel += 1) {
    const data = impulse.getChannelData(channel)
    for (let index = 0; index < length; index += 1) {
      const decay = Math.pow(1 - index / length, 2.6)
      data[index] = (random() * 2 - 1) * decay
    }
  }
  return impulse
}

function createWavHeader(dataSize: number, channels: number, sampleRate: number): ArrayBuffer {
  const bytesPerSample = 2
  const blockAlign = channels * bytesPerSample
  const header = new ArrayBuffer(44)
  const view = new DataView(header)

  const writeString = (offset: number, value: string) => {
    for (let index = 0; index < value.length; index += 1) {
      view.setUint8(offset + index, value.charCodeAt(index))
    }
  }

  writeString(0, 'RIFF')
  view.setUint32(4, 36 + dataSize, true)
  writeString(8, 'WAVE')
  writeString(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, channels, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * blockAlign, true)
  view.setUint16(32, blockAlign, true)
  view.setUint16(34, 16, true)
  writeString(36, 'data')
  view.setUint32(40, dataSize, true)
  return header
}

export function pcm16ToWavBlob(pcmBuffer: ArrayBuffer, sampleRate = 44100, channels = 1): Blob {
  const header = createWavHeader(pcmBuffer.byteLength, channels, sampleRate)
  return new Blob([header, pcmBuffer], { type: 'audio/wav' })
}

export function audioBufferToWav(buffer: AudioBuffer): Blob {
  const channels = buffer.numberOfChannels
  const sampleRate = buffer.sampleRate
  const frames = buffer.length
  const bytesPerSample = 2
  const blockAlign = channels * bytesPerSample
  const dataSize = frames * blockAlign
  const output = new ArrayBuffer(44 + dataSize)
  new Uint8Array(output, 0, 44).set(new Uint8Array(createWavHeader(dataSize, channels, sampleRate)))
  const view = new DataView(output)

  const channelData = Array.from({ length: channels }, (_, channel) =>
    buffer.getChannelData(channel),
  )

  let offset = 44
  for (let frame = 0; frame < frames; frame += 1) {
    for (let channel = 0; channel < channels; channel += 1) {
      const sample = clamp(channelData[channel][frame], -1, 1)
      view.setInt16(
        offset,
        sample < 0 ? sample * 0x8000 : sample * 0x7fff,
        true,
      )
      offset += 2
    }
  }

  return new Blob([output], { type: 'audio/wav' })
}

function createReverb(
  context: OfflineAudioContext,
  random: () => number,
  seconds = 1.8,
) {
  const convolver = context.createConvolver()
  convolver.buffer = makeImpulse(context, seconds, random)
  return convolver
}

function createMaster(context: OfflineAudioContext) {
  const compressor = context.createDynamicsCompressor()
  compressor.threshold.value = -18
  compressor.knee.value = 18
  compressor.ratio.value = 4
  compressor.attack.value = 0.005
  compressor.release.value = 0.24

  const master = context.createGain()
  master.gain.value = 0.72
  master.connect(compressor)
  compressor.connect(context.destination)
  return master
}

function scheduleWhoosh(
  context: OfflineAudioContext,
  master: AudioNode,
  options: SfxOptions,
  random: () => number,
) {
  const { duration, intensity, brightness } = options
  const noise = context.createBufferSource()
  noise.buffer = makeNoiseBuffer(context, duration, random)
  const filter = context.createBiquadFilter()
  filter.type = 'bandpass'
  filter.Q.value = 1.4
  filter.frequency.setValueAtTime(180, 0)
  filter.frequency.exponentialRampToValueAtTime(
    900 + brightness * 3600,
    duration * 0.36,
  )
  filter.frequency.exponentialRampToValueAtTime(220, duration)
  const gain = context.createGain()
  gain.gain.setValueAtTime(0.0001, 0)
  gain.gain.exponentialRampToValueAtTime(0.45 * intensity + 0.05, duration * 0.34)
  gain.gain.exponentialRampToValueAtTime(0.0001, duration)
  const pan = context.createStereoPanner()
  pan.pan.setValueAtTime(-0.75, 0)
  pan.pan.linearRampToValueAtTime(0.75, duration)
  noise.connect(filter).connect(gain).connect(pan).connect(master)
  noise.start(0)
  noise.stop(duration)
}

function scheduleImpact(
  context: OfflineAudioContext,
  master: AudioNode,
  options: SfxOptions,
  random: () => number,
) {
  const { duration, intensity, brightness } = options
  const body = context.createOscillator()
  body.type = 'sine'
  body.frequency.setValueAtTime(130, 0)
  body.frequency.exponentialRampToValueAtTime(32, duration * 0.7)
  const bodyGain = context.createGain()
  bodyGain.gain.setValueAtTime(0.0001, 0)
  bodyGain.gain.exponentialRampToValueAtTime(0.9 * intensity + 0.08, 0.008)
  bodyGain.gain.exponentialRampToValueAtTime(0.0001, duration * 0.8)
  body.connect(bodyGain).connect(master)
  body.start(0)
  body.stop(duration)

  const noise = context.createBufferSource()
  noise.buffer = makeNoiseBuffer(context, duration * 0.5, random)
  const filter = context.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 500 + brightness * 1800
  const noiseGain = context.createGain()
  noiseGain.gain.setValueAtTime(0.28 * intensity, 0)
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, duration * 0.5)
  noise.connect(filter).connect(noiseGain).connect(master)
  noise.start(0)
  noise.stop(duration * 0.5)

  const click = context.createOscillator()
  click.type = 'square'
  click.frequency.value = 1600
  const clickGain = context.createGain()
  clickGain.gain.setValueAtTime(0.06 * intensity, 0)
  clickGain.gain.exponentialRampToValueAtTime(0.0001, 0.04)
  click.connect(clickGain).connect(master)
  click.start(0)
  click.stop(0.04)
}

function scheduleRiser(
  context: OfflineAudioContext,
  master: AudioNode,
  options: SfxOptions,
  random: () => number,
) {
  const { duration, intensity, brightness } = options
  const osc = context.createOscillator()
  osc.type = 'sawtooth'
  osc.frequency.setValueAtTime(70, 0)
  osc.frequency.exponentialRampToValueAtTime(700 + brightness * 1300, duration)
  const filter = context.createBiquadFilter()
  filter.type = 'lowpass'
  filter.Q.value = 3
  filter.frequency.setValueAtTime(300, 0)
  filter.frequency.exponentialRampToValueAtTime(3600, duration)
  const gain = context.createGain()
  gain.gain.setValueAtTime(0.0001, 0)
  gain.gain.exponentialRampToValueAtTime(0.16 * intensity + 0.03, duration * 0.92)
  gain.gain.exponentialRampToValueAtTime(0.0001, duration)
  osc.connect(filter).connect(gain).connect(master)
  osc.start(0)
  osc.stop(duration)

  const noise = context.createBufferSource()
  noise.buffer = makeNoiseBuffer(context, duration, random)
  const noiseFilter = context.createBiquadFilter()
  noiseFilter.type = 'highpass'
  noiseFilter.frequency.value = 700
  const noiseGain = context.createGain()
  noiseGain.gain.setValueAtTime(0.0001, 0)
  noiseGain.gain.exponentialRampToValueAtTime(
    0.08 * intensity + 0.01,
    duration * 0.92,
  )
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, duration)
  noise.connect(noiseFilter).connect(noiseGain).connect(master)
  noise.start(0)
  noise.stop(duration)
}

function scheduleRain(
  context: OfflineAudioContext,
  master: AudioNode,
  options: SfxOptions,
  random: () => number,
) {
  const { duration, intensity, brightness } = options
  const noise = context.createBufferSource()
  noise.buffer = makeNoiseBuffer(context, duration, random)
  const highpass = context.createBiquadFilter()
  highpass.type = 'highpass'
  highpass.frequency.value = 450
  const lowpass = context.createBiquadFilter()
  lowpass.type = 'lowpass'
  lowpass.frequency.value = 1600 + brightness * 3800
  const gain = context.createGain()
  gain.gain.setValueAtTime(0.0001, 0)
  gain.gain.linearRampToValueAtTime(0.15 * intensity + 0.02, 0.4)
  gain.gain.setValueAtTime(0.15 * intensity + 0.02, Math.max(0.5, duration - 0.5))
  gain.gain.linearRampToValueAtTime(0.0001, duration)
  noise.connect(highpass).connect(lowpass).connect(gain).connect(master)
  noise.start(0)
  noise.stop(duration)

  const droplets = Math.floor(16 + intensity * 30)
  for (let index = 0; index < droplets; index += 1) {
    const start = random() * Math.max(0.1, duration - 0.2)
    const drop = context.createOscillator()
    drop.type = 'sine'
    drop.frequency.value = 900 + random() * (1800 + brightness * 2600)
    const dropGain = context.createGain()
    const level = (0.008 + random() * 0.025) * (0.5 + intensity)
    dropGain.gain.setValueAtTime(0.0001, start)
    dropGain.gain.exponentialRampToValueAtTime(level, start + 0.006)
    dropGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.08)
    drop.connect(dropGain).connect(master)
    drop.start(start)
    drop.stop(start + 0.09)
  }
}

function schedulePulse(
  context: OfflineAudioContext,
  master: AudioNode,
  options: SfxOptions,
) {
  const { duration, intensity } = options
  const count = Math.max(3, Math.round(duration * 4))
  const spacing = duration / count
  for (let index = 0; index < count; index += 1) {
    const start = index * spacing
    const osc = context.createOscillator()
    osc.type = index % 2 === 0 ? 'sine' : 'triangle'
    osc.frequency.setValueAtTime(120, start)
    osc.frequency.exponentialRampToValueAtTime(
      index % 4 === 3 ? 70 : 190,
      start + 0.08,
    )
    const gain = context.createGain()
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(
      0.22 * intensity + 0.02,
      start + 0.01,
    )
    gain.gain.exponentialRampToValueAtTime(0.0001, start + spacing * 0.8)
    osc.connect(gain).connect(master)
    osc.start(start)
    osc.stop(Math.min(duration, start + spacing))
  }
}

function scheduleSparkle(
  context: OfflineAudioContext,
  master: AudioNode,
  options: SfxOptions,
  random: () => number,
) {
  const { duration, intensity, brightness } = options
  const reverb = createReverb(context, random, 1.1)
  const wet = context.createGain()
  wet.gain.value = 0.2
  reverb.connect(wet).connect(master)
  const count = Math.round(8 + intensity * 18)
  for (let index = 0; index < count; index += 1) {
    const start = random() * Math.max(0.1, duration - 0.3)
    const osc = context.createOscillator()
    osc.type = 'sine'
    osc.frequency.value = 700 + random() * (1200 + brightness * 4200)
    const gain = context.createGain()
    const level = 0.035 + random() * 0.075
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(level, start + 0.005)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.25 + random() * 0.5)
    osc.connect(gain)
    gain.connect(master)
    gain.connect(reverb)
    osc.start(start)
    osc.stop(Math.min(duration, start + 0.9))
  }
}

export async function generateSfx(options: SfxOptions) {
  const duration = clamp(options.duration, 0.6, 8)
  const context = new OfflineAudioContext(
    2,
    Math.floor(SAMPLE_RATE * duration),
    SAMPLE_RATE,
  )
  const random = mulberry32(
    options.seed ?? Math.floor(Math.random() * 0xffffffff),
  )
  const master = createMaster(context)

  if (options.type === 'whoosh') scheduleWhoosh(context, master, options, random)
  if (options.type === 'impact') scheduleImpact(context, master, options, random)
  if (options.type === 'riser') scheduleRiser(context, master, options, random)
  if (options.type === 'rain') scheduleRain(context, master, options, random)
  if (options.type === 'pulse') schedulePulse(context, master, options)
  if (options.type === 'sparkle') scheduleSparkle(context, master, options, random)

  const buffer = await context.startRendering()
  const blob = audioBufferToWav(buffer)
  return {
    blob,
    url: URL.createObjectURL(blob),
    duration: buffer.duration,
  }
}

const KEY_OFFSETS: Record<string, number> = {
  C: 0,
  'C#': 1,
  D: 2,
  Eb: 3,
  E: 4,
  F: 5,
  'F#': 6,
  G: 7,
  Ab: 8,
  A: 9,
  Bb: 10,
  B: 11,
}

const MOOD_SETTINGS: Record<
  MusicMood,
  {
    progression: number[]
    minor: boolean
    arp: number[]
    drums: boolean
    padCutoff: number
    bassOctave: number
  }
> = {
  focus: {
    progression: [0, 5, 3, 7],
    minor: true,
    arp: [0, 1, 2, 1, 3, 2, 1, 0],
    drums: false,
    padCutoff: 900,
    bassOctave: -12,
  },
  cinematic: {
    progression: [0, 8, 5, 7],
    minor: true,
    arp: [0, 2, 3, 2, 0, 3, 2, 1],
    drums: true,
    padCutoff: 1300,
    bassOctave: -24,
  },
  playful: {
    progression: [0, 7, 9, 5],
    minor: false,
    arp: [0, 1, 2, 3, 2, 1, 2, 3],
    drums: true,
    padCutoff: 2200,
    bassOctave: -12,
  },
  dreamy: {
    progression: [0, 5, 9, 7],
    minor: false,
    arp: [0, 2, 1, 3, 2, 1, 3, 2],
    drums: false,
    padCutoff: 700,
    bassOctave: -12,
  },
}

function midiToFrequency(midi: number) {
  return 440 * Math.pow(2, (midi - 69) / 12)
}

function schedulePad(
  context: OfflineAudioContext,
  destination: AudioNode,
  start: number,
  duration: number,
  notes: number[],
  cutoff: number,
  random: () => number,
) {
  const filter = context.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = cutoff
  filter.Q.value = 0.7
  filter.connect(destination)

  const gain = context.createGain()
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.linearRampToValueAtTime(0.055, start + Math.min(0.7, duration * 0.25))
  gain.gain.setValueAtTime(0.055, start + duration * 0.7)
  gain.gain.linearRampToValueAtTime(0.0001, start + duration)
  gain.connect(filter)

  notes.forEach((note, index) => {
    const osc = context.createOscillator()
    osc.type = index % 2 === 0 ? 'triangle' : 'sine'
    osc.frequency.value = midiToFrequency(note)
    osc.detune.value = (random() - 0.5) * 8
    const noteGain = context.createGain()
    noteGain.gain.value = 0.28 / Math.max(2, notes.length)
    osc.connect(noteGain).connect(gain)
    osc.start(start)
    osc.stop(start + duration + 0.05)
  })
}

function scheduleBass(
  context: OfflineAudioContext,
  destination: AudioNode,
  start: number,
  duration: number,
  midi: number,
  velocity: number,
) {
  const osc = context.createOscillator()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(midiToFrequency(midi), start)
  const gain = context.createGain()
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.linearRampToValueAtTime(velocity, start + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  osc.connect(gain).connect(destination)
  osc.start(start)
  osc.stop(start + duration + 0.02)
}

function schedulePluck(
  context: OfflineAudioContext,
  destination: AudioNode,
  start: number,
  midi: number,
  velocity: number,
  bright: boolean,
) {
  const osc = context.createOscillator()
  osc.type = bright ? 'triangle' : 'sine'
  osc.frequency.value = midiToFrequency(midi)
  const filter = context.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = bright ? 4800 : 2400
  const gain = context.createGain()
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.linearRampToValueAtTime(velocity, start + 0.008)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.32)
  osc.connect(filter).connect(gain).connect(destination)
  osc.start(start)
  osc.stop(start + 0.36)
}

function scheduleKick(
  context: OfflineAudioContext,
  destination: AudioNode,
  start: number,
  level: number,
) {
  const osc = context.createOscillator()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(110, start)
  osc.frequency.exponentialRampToValueAtTime(38, start + 0.16)
  const gain = context.createGain()
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(level, start + 0.006)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.36)
  osc.connect(gain).connect(destination)
  osc.start(start)
  osc.stop(start + 0.4)
}

function scheduleNoiseHit(
  context: OfflineAudioContext,
  destination: AudioNode,
  noiseBuffer: AudioBuffer,
  start: number,
  level: number,
  type: 'snare' | 'hat',
) {
  const source = context.createBufferSource()
  source.buffer = noiseBuffer
  const filter = context.createBiquadFilter()
  filter.type = type === 'snare' ? 'bandpass' : 'highpass'
  filter.frequency.value = type === 'snare' ? 1900 : 7500
  filter.Q.value = type === 'snare' ? 0.9 : 1.1
  const gain = context.createGain()
  const length = type === 'snare' ? 0.18 : 0.06
  gain.gain.setValueAtTime(level, start)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length)
  source.connect(filter).connect(gain).connect(destination)
  source.start(start)
  source.stop(start + length)
}

export async function generateMusic(options: MusicOptions) {
  const duration = clamp(options.duration, 6, 32)
  const tempo = clamp(options.tempo, 60, 150)
  const mood = MOOD_SETTINGS[options.mood]
  const keyOffset = KEY_OFFSETS[options.key] ?? 0
  const random = mulberry32(
    options.seed ?? Math.floor(Math.random() * 0xffffffff),
  )
  const context = new OfflineAudioContext(
    2,
    Math.floor(SAMPLE_RATE * duration),
    SAMPLE_RATE,
  )
  const master = createMaster(context)
  const musicBus = context.createGain()
  musicBus.gain.value = 0.95
  musicBus.connect(master)
  const reverb = createReverb(context, random, 2.2)
  const reverbGain = context.createGain()
  reverbGain.gain.value = 0.16
  reverb.connect(reverbGain).connect(master)

  const beat = 60 / tempo
  const bar = beat * 4
  const bars = Math.ceil(duration / bar) + 1
  const chordRoot = 48 + keyOffset
  const chordIntervals = mood.minor ? [0, 3, 7, 10] : [0, 4, 7, 11]
  const noiseBuffer = makeNoiseBuffer(context, 1.2, random, 1)

  for (let barIndex = 0; barIndex < bars; barIndex += 1) {
    const start = barIndex * bar
    if (start >= duration - 0.2) break
    const chordOffset =
      mood.progression[barIndex % mood.progression.length] + chordRoot
    const chordNotes = chordIntervals.map((interval) => chordOffset + interval)
    const barDuration = Math.min(bar, duration - start)
    schedulePad(
      context,
      musicBus,
      start,
      barDuration,
      chordNotes,
      mood.padCutoff,
      random,
    )

    const bassMidi = chordOffset + mood.bassOctave
    scheduleBass(
      context,
      musicBus,
      start,
      Math.min(barDuration, beat * 2),
      bassMidi,
      0.12,
    )
    if (barDuration > beat * 3) {
      scheduleBass(
        context,
        musicBus,
        start + beat * 2,
        Math.min(beat * 2, barDuration - beat * 2),
        bassMidi,
        0.09,
      )
    }

    const arpNotes = mood.arp.map((step) => {
      const note = chordNotes[step % chordNotes.length] + 12
      return note
    })
    for (let step = 0; step < 8; step += 1) {
      const noteStart = start + step * (beat / 2)
      if (noteStart >= duration - 0.1) break
      if (random() < 0.12) continue
      const note = arpNotes[step]
      schedulePluck(
        context,
        musicBus,
        noteStart,
        note,
        0.055 + random() * 0.025,
        options.mood === 'playful',
      )
    }

    if (mood.drums) {
      for (let step = 0; step < 8; step += 1) {
        const noteStart = start + step * (beat / 2)
        if (noteStart >= duration - 0.1) break
        if (step % 4 === 0) {
          scheduleKick(context, musicBus, noteStart, 0.28)
        }
        if (step === 2 || step === 6) {
          scheduleNoiseHit(
            context,
            musicBus,
            noiseBuffer,
            noteStart,
            0.12,
            'snare',
          )
        }
        scheduleNoiseHit(
          context,
          musicBus,
          noiseBuffer,
          noteStart,
          step % 2 === 0 ? 0.035 : 0.02,
          'hat',
        )
      }
    }
  }

  const buffer = await context.startRendering()
  const blob = audioBufferToWav(buffer)
  return {
    blob,
    url: URL.createObjectURL(blob),
    duration: buffer.duration,
  }
}

type NativeDownloadBridge = {
  saveFile?: (base64Data: string, filename: string, mimeType: string) => boolean
}

function saveViaAndroidBridge(blob: Blob, filename: string): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false)
  const bridge = (window as Window & { AfterFlowsNative?: NativeDownloadBridge }).AfterFlowsNative
  if (!bridge?.saveFile) return Promise.resolve(false)

  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : ''
      const commaIdx = result.indexOf(',')
      const base64 = commaIdx >= 0 ? result.slice(commaIdx + 1) : result
      if (!base64) {
        resolve(false)
        return
      }
      try {
        resolve(Boolean(bridge.saveFile?.(base64, filename, blob.type || 'application/octet-stream')))
      } catch {
        resolve(false)
      }
    }
    reader.onerror = () => resolve(false)
    reader.readAsDataURL(blob)
  })
}

export function downloadBlob(blob: Blob, filename: string) {
  void saveViaAndroidBridge(blob, filename).then((savedNatively) => {
    if (savedNatively) return
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = filename
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  })
}

export async function downloadFromUrl(url: string, filename: string) {
  try {
    const response = await fetch(url)
    const blob = await response.blob()
    downloadBlob(blob, filename)
  } catch {
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = filename
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
  }
}

export function downloadText(text: string, filename: string) {
  downloadBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), filename)
}

export function createSrt(text: string, duration: number) {
  const end = new Date(duration * 1000).toISOString().slice(11, 23).replace('.', ',')
  const start = '00:00:00,000'
  return `1\n${start} --> ${end}\n${text.trim()}\n`
}

function fmtTimestamp(seconds: number, separator: ',' | '.'): string {
  const safe = Math.max(0, seconds)
  const hrs = Math.floor(safe / 3600)
  const mins = Math.floor((safe % 3600) / 60)
  const secs = Math.floor(safe % 60)
  const ms = Math.round((safe - Math.floor(safe)) * 1000) % 1000
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}${separator}${String(ms).padStart(3, '0')}`
}

export function createVtt(text: string, duration: number) {
  return `WEBVTT\n\n00:00:00.000 --> ${fmtTimestamp(duration, '.')}\n${text.trim()}\n`
}

export function wordsToSrt(words: { word?: string; text?: string; start: number; end: number }[], wordsPerCue = 8): string {
  if (!words.length) return ''
  const lines: string[] = []
  let idx = 1
  for (let i = 0; i < words.length; i += wordsPerCue) {
    const slice = words.slice(i, i + wordsPerCue)
    const start = slice[0].start
    const end = slice[slice.length - 1].end
    const body = slice.map((w) => w.word ?? w.text ?? '').join(' ').replace(/\s+/g, ' ').trim()
    if (body) {
      lines.push(`${idx++}\n${fmtTimestamp(start, ',')} --> ${fmtTimestamp(end, ',')}\n${body}\n`)
    }
  }
  return lines.join('\n')
}

export function wordsToVtt(words: { word?: string; text?: string; start: number; end: number }[], wordsPerCue = 8): string {
  if (!words.length) return 'WEBVTT\n\n'
  const lines: string[] = ['WEBVTT\n']
  for (let i = 0; i < words.length; i += wordsPerCue) {
    const slice = words.slice(i, i + wordsPerCue)
    const start = slice[0].start
    const end = slice[slice.length - 1].end
    const body = slice.map((w) => w.word ?? w.text ?? '').join(' ').replace(/\s+/g, ' ').trim()
    if (body) {
      lines.push(`${fmtTimestamp(start, '.')} --> ${fmtTimestamp(end, '.')}\n${body}\n`)
    }
  }
  return lines.join('\n')
}

export function forcedAlignLocal(text: string, durationSeconds: number): { text: string; start: number; end: number }[] {
  const tokens = text.trim().split(/\s+/).filter(Boolean)
  if (tokens.length === 0) return []
  const weights = tokens.map((t) => Math.max(1, t.replace(/[^a-z0-9]/gi, '').length))
  const totalWeight = weights.reduce((a, b) => a + b, 0)
  let cursor = 0
  return tokens.map((token, idx) => {
    const sliceDur = (weights[idx] / totalWeight) * Math.max(0.5, durationSeconds)
    const item = {
      text: token,
      start: Number(cursor.toFixed(3)),
      end: Number((cursor + sliceDur).toFixed(3)),
    }
    cursor += sliceDur
    return item
  })
}

export function createSilenceWav(seconds: number, sampleRate = 24000): Blob {
  const frames = Math.max(1, Math.floor(seconds * sampleRate))
  const output = new ArrayBuffer(44 + frames * 2)
  const view = new DataView(output)
  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i += 1) view.setUint8(off + i, s.charCodeAt(i))
  }
  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + frames * 2, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  writeStr(36, 'data')
  view.setUint32(40, frames * 2, true)
  return new Blob([output], { type: 'audio/wav' })
}

export async function decodeBlobToAudioBuffer(blob: Blob): Promise<AudioBuffer> {
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  const ctx = new AudioCtx()
  try {
    const arrayBuffer = await blob.arrayBuffer()
    return await ctx.decodeAudioData(arrayBuffer)
  } finally {
    await ctx.close().catch(() => {})
  }
}

export async function concatAudioBlobsToWav(
  blobs: Blob[],
  gapSeconds = 0.25,
): Promise<{ blob: Blob; url: string; duration: number }> {
  if (blobs.length === 0) throw new Error('No audio clips to concatenate.')
  const buffers = await Promise.all(blobs.map((b) => decodeBlobToAudioBuffer(b)))
  const sampleRate = buffers[0].sampleRate || SAMPLE_RATE
  const channels = Math.max(...buffers.map((b) => b.numberOfChannels), 1)
  const totalSeconds =
    buffers.reduce((acc, b) => acc + b.duration, 0) + Math.max(0, buffers.length - 1) * gapSeconds
  const offline = new OfflineAudioContext(channels, Math.max(1, Math.ceil(totalSeconds * sampleRate)), sampleRate)

  let cursor = 0
  for (const buf of buffers) {
    const src = offline.createBufferSource()
    src.buffer = buf
    src.connect(offline.destination)
    src.start(cursor)
    cursor += buf.duration + gapSeconds
  }

  const rendered = await offline.startRendering()
  const blob = audioBufferToWav(rendered)
  return {
    blob,
    url: URL.createObjectURL(blob),
    duration: rendered.duration,
  }
}

export type TimelineClipInput = {
  blob: Blob
  kind: 'voice' | 'sfx' | 'music'
  startSeconds: number
  gain: number
  fadeInSeconds?: number
  fadeOutSeconds?: number
}

export async function mixTimelineTracks(
  clips: TimelineClipInput[],
  autoDuckMusic = true,
): Promise<{ blob: Blob; url: string; duration: number }> {
  if (clips.length === 0) throw new Error('Add at least one track clip first.')
  const decoded = await Promise.all(clips.map(async (c) => ({ ...c, buffer: await decodeBlobToAudioBuffer(c.blob) })))
  const sampleRate = SAMPLE_RATE
  const totalDuration = Math.max(
    1,
    ...decoded.map((c) => Math.max(0, c.startSeconds) + c.buffer.duration),
  )
  const offline = new OfflineAudioContext(2, Math.ceil(totalDuration * sampleRate), sampleRate)
  const voiceWindows = decoded
    .filter((c) => c.kind === 'voice')
    .map((c) => ({ start: Math.max(0, c.startSeconds), end: Math.max(0, c.startSeconds) + c.buffer.duration }))

  for (const clip of decoded) {
    const src = offline.createBufferSource()
    src.buffer = clip.buffer
    const gainNode = offline.createGain()
    const start = Math.max(0, clip.startSeconds)
    const end = start + clip.buffer.duration
    const baseGain = clamp(clip.gain, 0, 1.5)
    gainNode.gain.setValueAtTime(clip.fadeInSeconds ? 0.0001 : baseGain, start)
    if (clip.fadeInSeconds && clip.fadeInSeconds > 0) {
      gainNode.gain.linearRampToValueAtTime(baseGain, Math.min(end, start + clip.fadeInSeconds))
    }
    if (autoDuckMusic && clip.kind === 'music') {
      for (const win of voiceWindows) {
        if (win.end > start && win.start < end) {
          const duckStart = Math.max(start, win.start)
          const duckEnd = Math.min(end, win.end)
          gainNode.gain.setValueAtTime(baseGain, Math.max(start, duckStart - 0.12))
          gainNode.gain.linearRampToValueAtTime(baseGain * 0.32, duckStart + 0.08)
          gainNode.gain.setValueAtTime(baseGain * 0.32, Math.max(duckStart + 0.08, duckEnd - 0.12))
          gainNode.gain.linearRampToValueAtTime(baseGain, duckEnd + 0.15)
        }
      }
    }
    if (clip.fadeOutSeconds && clip.fadeOutSeconds > 0) {
      const fadeStart = Math.max(start, end - clip.fadeOutSeconds)
      gainNode.gain.setValueAtTime(baseGain, fadeStart)
      gainNode.gain.linearRampToValueAtTime(0.0001, end)
    }
    src.connect(gainNode).connect(offline.destination)
    src.start(start)
  }

  const rendered = await offline.startRendering()
  const blob = audioBufferToWav(rendered)
  return {
    blob,
    url: URL.createObjectURL(blob),
    duration: rendered.duration,
  }
}

export async function localNoiseCleanWav(
  inputBlob: Blob,
): Promise<{ blob: Blob; url: string; duration: number }> {
  const buffer = await decodeBlobToAudioBuffer(inputBlob)
  const offline = new OfflineAudioContext(buffer.numberOfChannels, buffer.length, buffer.sampleRate)
  const src = offline.createBufferSource()
  src.buffer = buffer
  const highpass = offline.createBiquadFilter()
  highpass.type = 'highpass'
  highpass.frequency.value = 110
  const lowpass = offline.createBiquadFilter()
  lowpass.type = 'lowpass'
  lowpass.frequency.value = 7800
  const compressor = offline.createDynamicsCompressor()
  compressor.threshold.value = -24
  compressor.ratio.value = 4
  src.connect(highpass).connect(lowpass).connect(compressor).connect(offline.destination)
  src.start(0)
  const rendered = await offline.startRendering()
  const blob = audioBufferToWav(rendered)
  return {
    blob,
    url: URL.createObjectURL(blob),
    duration: rendered.duration,
  }
}

export function inferAudioExtension(blobOrMime?: Blob | string | null, fallback = 'wav'): string {
  const mime = (typeof blobOrMime === 'string' ? blobOrMime : blobOrMime?.type || '').toLowerCase()
  if (mime.includes('mpeg') || mime.includes('mp3')) return 'mp3'
  if (mime.includes('wav') || mime.includes('wave')) return 'wav'
  if (mime.includes('webm')) return 'webm'
  if (mime.includes('mp4') || mime.includes('m4a') || mime.includes('aac')) return 'm4a'
  if (mime.includes('ogg') || mime.includes('opus')) return 'ogg'
  if (mime.includes('flac')) return 'flac'
  return fallback
}

export function pickSupportedAudioMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ]
  for (const type of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(type)) return type
    } catch {
      // Ignore MIME probe errors in restricted WebViews
    }
  }
  return undefined
}

export function createSafeMediaRecorder(stream: MediaStream): MediaRecorder {
  const mimeType = pickSupportedAudioMimeType()
  if (mimeType) {
    try {
      return new MediaRecorder(stream, { mimeType })
    } catch {
      // Fallback to browser default container if constrained MIME fails at instantiation
    }
  }
  return new MediaRecorder(stream)
}

export function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60)
}
