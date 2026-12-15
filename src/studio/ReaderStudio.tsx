import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Bookmark,
  Check,
  Code,
  Copy,
  Headphones,
  Play,
  Sparkles,
  Square,
  Upload,
} from 'lucide-react'
import { StudioHeader } from '@/studio/StudioHeader'
import { VoicePicker } from '@/studio/VoicePicker'
import { RangeField } from '@/studio/RangeField'
import { AudioPlayer } from '@/components/AudioPlayer'
import { useToast } from '@/components/ToastProvider'
import { useCustomVoices } from '@/hooks/useVoices'
import { voices } from '@/data/voices'
import { defaultSpeechSettings, speakWithDevice, stopSpeaking } from '@/lib/tts'
import { getCustomEngine, resolveElevenLabsVoiceId } from '@/lib/custom-tts'
import { createAudioNativeProject, hasElevenLabs } from '@/lib/elevenlabs'
import { useProviderStore } from '@/lib/provider-manager'

export function ReaderStudio() {
  const { customVoices } = useCustomVoices()
  const allVoices = useMemo(() => [...customVoices, ...voices], [customVoices])
  const connections = useProviderStore((s) => s.connections)
  const elevenAvailable = useMemo(() => hasElevenLabs(), [connections])
  const { notify } = useToast()

  const [mode, setMode] = useState<'reader' | 'audio-native'>('reader')
  const [articleText, setArticleText] = useState(
    'Voice interfaces are moving closer to the people who use them. In ElevenReader mode, paste any long article, book chapter or Markdown file to listen sentence-by-sentence with live highlighting.\n\nSwitch to the Audio Native tab to generate an embeddable audio article player for blogs, docs and newsletters.',
  )
  const [voiceId, setVoiceId] = useState('aria')
  const [speed, setSpeed] = useState(1)
  const [reading, setReading] = useState(false)
  const readingRef = useRef(false)
  const [activeSentenceIdx, setActiveSentenceIdx] = useState<number>(-1)
  const [bookmarkIdx, setBookmarkIdx] = useState<number | null>(null)
  const [cloudUrl, setCloudUrl] = useState<string | null>(null)
  const [generatingCloud, setGeneratingCloud] = useState(false)

  // Audio Native embed state
  const [embedTitle, setEmbedTitle] = useState('How Local-First Voice AI Works')
  const [embedAuthor, setEmbedAuthor] = useState('After Flows Editorial')
  const [embedBg, setEmbedBg] = useState('#f4f2ea')
  const [embedTextColor, setEmbedTextColor] = useState('#141413')
  const [nativeSnippet, setNativeSnippet] = useState('')
  const [creatingNative, setCreatingNative] = useState(false)
  const [copiedEmbed, setCopiedEmbed] = useState(false)

  const sentences = useMemo(
    () =>
      articleText
        .split(/(?<=[.!?])\s+|\n+/)
        .map((s) => s.trim())
        .filter(Boolean),
    [articleText],
  )
  const activeVoice = allVoices.find((v) => v.id === voiceId) ?? allVoices[0]

  useEffect(() => {
    return () => {
      readingRef.current = false
      stopSpeaking()
    }
  }, [])

  useEffect(() => {
    return () => {
      if (cloudUrl) URL.revokeObjectURL(cloudUrl)
    }
  }, [cloudUrl])

  const readFromSentence = async (startIdx: number) => {
    stopSpeaking()
    readingRef.current = true
    setReading(true)
    for (let i = startIdx; i < sentences.length; i += 1) {
      if (!readingRef.current) break
      setActiveSentenceIdx(i)
      await new Promise<void>((resolve) => {
        void speakWithDevice(sentences[i], activeVoice, { ...defaultSpeechSettings, speed }, {
          onEnd: resolve,
          onError: () => resolve(),
        })
      })
    }
    readingRef.current = false
    setReading(false)
    setActiveSentenceIdx(-1)
  }

  const stopReader = () => {
    readingRef.current = false
    stopSpeaking()
    setReading(false)
    setActiveSentenceIdx(-1)
  }

  const renderFullArticleAudio = async () => {
    const engine = getCustomEngine()
    if (!engine?.available) {
      notify('Connect an API provider in Settings for full MP3 article rendering.', 'error')
      return
    }
    setGeneratingCloud(true)
    try {
      const blob = await engine.speak(articleText.slice(0, 4500), activeVoice, { ...defaultSpeechSettings, speed })
      if (cloudUrl) URL.revokeObjectURL(cloudUrl)
      setCloudUrl(URL.createObjectURL(blob))
      notify('Article audio generated!')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Article rendering failed.', 'error')
    } finally {
      setGeneratingCloud(false)
    }
  }

  const localEmbedCode = `<div data-after-flows-audio-native data-title="${embedTitle}" data-author="${embedAuthor}" data-voice="${voiceId}" data-bg="${embedBg}" data-color="${embedTextColor}"></div>\n<script src="https://www.afterflows.app/sdk/after-flows.js"></script>`

  const createCloudAudioNative = async () => {
    if (!elevenAvailable) {
      notify('Connect ElevenLabs in Settings to create a hosted Audio Native project.', 'error')
      return
    }
    setCreatingNative(true)
    try {
      const res = await createAudioNativeProject({
        name: embedTitle || 'After Flows Article',
        title: embedTitle,
        author: embedAuthor,
        voiceId: resolveElevenLabsVoiceId(activeVoice),
        backgroundColor: embedBg,
        textColor: embedTextColor,
      })
      setNativeSnippet(res.html_snippet || localEmbedCode)
      notify(`Audio Native project created (ID: ${res.project_id})!`)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Audio Native creation failed.', 'error')
    } finally {
      setCreatingNative(false)
    }
  }

  return (
    <div className="studio-tool">
      <StudioHeader
        eyebrow="Create · Reader & Audio Native"
        title="Listen to anything. Embed anywhere."
        description="Read articles and books aloud with sentence highlighting (ElevenReader), or generate an Audio Native player snippet for your website."
        badge={
          <span className="studio-badge">
            <Headphones size={12} /> {mode === 'reader' ? 'Reader Mode' : 'Audio Native'}
          </span>
        }
        actions={
          <div className="tool-tabs">
            <button type="button" className={mode === 'reader' ? 'is-active' : ''} onClick={() => setMode('reader')}>
              <Headphones size={13} /> Reader
            </button>
            <button type="button" className={mode === 'audio-native' ? 'is-active' : ''} onClick={() => setMode('audio-native')}>
              <Code size={13} /> Audio Native Embed
            </button>
          </div>
        }
      />

      {mode === 'reader' ? (
        <div className="tts-layout">
          <section className="studio-panel" style={{ display: 'grid', gap: 12 }}>
            <div className="studio-panel-head">
              <div>
                <span className="panel-label">Article / Book Content</span>
                <span className="panel-subtle">{sentences.length} sentences</span>
              </div>
              <label className="button button-ghost button-small" style={{ cursor: 'pointer' }}>
                <Upload size={12} /> Load .txt/.md
                <input
                  type="file"
                  accept=".txt,.md,.html"
                  className="hidden-input"
                  onChange={async (e) => {
                    const f = e.target.files?.[0]
                    if (f) {
                      setArticleText(await f.text())
                      notify(`Loaded ${f.name}`)
                    }
                  }}
                />
              </label>
            </div>
            <textarea
              className="tts-textarea"
              rows={5}
              value={articleText}
              onChange={(e) => setArticleText(e.target.value)}
            />
            <div style={{ padding: 12, border: '1px solid var(--line)', borderRadius: 10, background: 'var(--paper-warm)', display: 'grid', gap: 6 }}>
              <span className="panel-label">Interactive Read-Along View (click any sentence to play or bookmark)</span>
              <div style={{ lineHeight: 1.7 }}>
                {sentences.map((sent, idx) => (
                  <span
                    key={idx}
                    onClick={() => void readFromSentence(idx)}
                    style={{
                      cursor: 'pointer',
                      padding: '2px 4px',
                      borderRadius: 4,
                      background:
                        activeSentenceIdx === idx
                          ? 'var(--lime)'
                          : bookmarkIdx === idx
                            ? 'rgba(200, 245, 96, 0.35)'
                            : 'transparent',
                      marginRight: 4,
                    }}
                  >
                    {sent}
                  </span>
                ))}
              </div>
            </div>
            {cloudUrl && <AudioPlayer src={cloudUrl} title="Narrated Article" />}
          </section>

          <aside className="studio-panel tts-settings-panel" style={{ display: 'grid', gap: 12 }}>
            <VoicePicker voices={allVoices} value={voiceId} onChange={setVoiceId} label="Reader Voice" />
            <RangeField label="Reading Speed" value={speed} min={0.75} max={2} step={0.05} onChange={setSpeed} display={`${speed.toFixed(2)}×`} />
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="button button-dark"
                style={{ flex: 1 }}
                onClick={() => (reading ? stopReader() : void readFromSentence(bookmarkIdx ?? 0))}
              >
                {reading ? <Square size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
                {reading ? 'Stop Reading' : bookmarkIdx !== null ? `Resume #${bookmarkIdx + 1}` : 'Read Aloud'}
              </button>
              <button
                type="button"
                className="icon-button"
                onClick={() => {
                  const nextIdx = activeSentenceIdx >= 0 ? activeSentenceIdx : 0
                  setBookmarkIdx(nextIdx)
                  notify(`Bookmarked sentence #${nextIdx + 1}`)
                }}
                aria-label="Bookmark current position"
              >
                <Bookmark size={14} />
              </button>
            </div>
            <button
              type="button"
              className="button button-ghost"
              onClick={() => void renderFullArticleAudio()}
              disabled={generatingCloud}
            >
              <Sparkles size={14} /> {generatingCloud ? 'Rendering…' : 'Render Audio File (Cloud API)'}
            </button>
          </aside>
        </div>
      ) : (
        <div className="studio-panel" style={{ display: 'grid', gap: 14 }}>
          <div className="config-grid">
            <label className="config-field">
              <span>Player Title</span>
              <input type="text" className="config-input" value={embedTitle} onChange={(e) => setEmbedTitle(e.target.value)} />
            </label>
            <label className="config-field">
              <span>Author / Publication</span>
              <input type="text" className="config-input" value={embedAuthor} onChange={(e) => setEmbedAuthor(e.target.value)} />
            </label>
            <label className="config-field">
              <span>Background Color</span>
              <input type="color" value={embedBg} onChange={(e) => setEmbedBg(e.target.value)} />
            </label>
            <label className="config-field">
              <span>Text Color</span>
              <input type="color" value={embedTextColor} onChange={(e) => setEmbedTextColor(e.target.value)} />
            </label>
          </div>
          <VoicePicker voices={allVoices} value={voiceId} onChange={setVoiceId} label="Default Narration Voice" />

          <div style={{ padding: 16, borderRadius: 12, background: embedBg, color: embedTextColor, border: '1px solid var(--line)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div style={{ minWidth: 0, flex: '1 1 180px' }}>
              <div style={{ fontSize: '0.82rem', opacity: 0.75 }}>{embedAuthor}</div>
              <strong>{embedTitle}</strong>
            </div>
            <button type="button" className="button button-small button-dark" onClick={() => void readFromSentence(0)}>
              <Play size={12} fill="currentColor" /> Listen to article
            </button>
          </div>

          <div className="code-block">
            <div className="code-header">
              <span>embed.html</span>
              <button
                type="button"
                className="icon-button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(nativeSnippet || localEmbedCode)
                    setCopiedEmbed(true)
                    notify('Audio Native snippet copied!')
                    setTimeout(() => setCopiedEmbed(false), 1500)
                  } catch {
                    notify('Could not access clipboard.', 'error')
                  }
                }}
              >
                {copiedEmbed ? <Check size={13} /> : <Copy size={13} />}
              </button>
            </div>
            <pre><code>{nativeSnippet || localEmbedCode}</code></pre>
          </div>

          {elevenAvailable && (
            <button type="button" className="button button-dark" onClick={() => void createCloudAudioNative()} disabled={creatingNative}>
              <Sparkles size={14} /> {creatingNative ? 'Creating Project…' : 'Create Hosted ElevenLabs Audio Native Project'}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
