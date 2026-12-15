import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  Heart,
  Search,
  Sparkles,
  WandSparkles,
  X,
} from 'lucide-react'
import { PageHero } from '@/components/PageHero'
import { VoiceCard } from '@/components/VoiceCard'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useSystemVoices } from '@/hooks/useSystemVoices'
import { useToast } from '@/components/ToastProvider'
import { useCustomVoices, useFavorites } from '@/hooks/useVoices'
import {
  defaultSpeechSettings,
  speakWithDevice,
  stopSpeaking,
} from '@/lib/tts'
import { getCustomEngine } from '@/lib/custom-tts'
import {
  getVoiceCategories,
  voiceCategories,
  voiceCount,
  voiceLanguageCount,
  voices,
  type VoiceCategory,
} from '@/data/voices'

type CategoryFilter = VoiceCategory | 'all'

export function VoiceLibraryPage() {
  useDocumentTitle('Voice library')
  const { supported } = useSystemVoices()
  const { customVoices } = useCustomVoices()
  const { favorites, setFavorites } = useFavorites()
  const { notify } = useToast()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<CategoryFilter>('all')
  const [language, setLanguage] = useState('all')
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [playingId, setPlayingId] = useState<string | null>(null)
  const previewAudioRef = useRef<HTMLAudioElement | null>(null)

  const allVoices = useMemo(
    () => [...customVoices, ...voices],
    [customVoices],
  )
  const languages = useMemo(
    () => Array.from(new Set(allVoices.map((voice) => voice.language))).sort(),
    [allVoices],
  )

  useEffect(() => {
    return () => {
      stopSpeaking()
      previewAudioRef.current?.pause()
    }
  }, [])

  const filteredVoices = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    return allVoices.filter((voice) => {
      const matchesQuery =
        !normalizedQuery ||
        [
          voice.name,
          voice.tagline,
          voice.description,
          voice.language,
          ...getVoiceCategories(voice),
        ]
          .join(' ')
          .toLowerCase()
          .includes(normalizedQuery)
      const matchesCategory =
        category === 'all' || voice.categories.includes(category)
      const matchesLanguage = language === 'all' || voice.language === language
      const matchesFavorite = !favoritesOnly || favorites.includes(voice.id)
      return (
        matchesQuery && matchesCategory && matchesLanguage && matchesFavorite
      )
    })
  }, [allVoices, category, favorites, favoritesOnly, language, query])

  const toggleFavorite = (id: string) => {
    setFavorites((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    )
  }

  const previewVoice = async (voiceId: string) => {
    if (playingId === voiceId) {
      stopSpeaking()
      previewAudioRef.current?.pause()
      setPlayingId(null)
      return
    }
    const voice = allVoices.find((item) => item.id === voiceId)
    if (!voice) return
    const engine = getCustomEngine()
    if (engine?.available) {
      stopSpeaking()
      previewAudioRef.current?.pause()
      setPlayingId(voice.id)
      try {
        const blob = await engine.speak(voice.sample, voice, defaultSpeechSettings, { exactFidelity: true })
        const url = URL.createObjectURL(blob)
        const player = new Audio(url)
        previewAudioRef.current = player
        player.onended = () => {
          setPlayingId(null)
          URL.revokeObjectURL(url)
        }
        await player.play()
        return
      } catch (err) {
        setPlayingId(null)
        notify(err instanceof Error ? err.message : 'API voice preview failed.', 'error')
        return
      }
    }
    if (!supported) {
      notify('Connect an API provider in Settings or use a browser with speech support.', 'error')
      return
    }
    stopSpeaking()
    setPlayingId(voice.id)
    await speakWithDevice(voice.sample, voice, defaultSpeechSettings, {
      onEnd: () => setPlayingId(null),
      onError: (message) => {
        setPlayingId(null)
        notify(message, 'error')
      },
    })
  }

  return (
    <>
      <PageHero
        eyebrow="The open voice library"
        title={
          <>
            Find the voice
            <br />
            <em>that sounds like it.</em>
          </>
        }
        description={`${voiceCount} distinct voices across ${voiceLanguageCount} languages, all free to preview and use. No account, no credits, no hidden watermark. And if none of them fit, design your own.`}
      >
        <Link className="button button-dark" to="/studio?tool=tts">
          Open Studio <ArrowUpRight size={16} />
        </Link>
        <Link className="button button-ghost" to="/studio?tool=voice-design">
          <WandSparkles size={15} /> Design a voice
        </Link>
      </PageHero>

      <section className="section voices-section">
        <div className="container">
          <div className="voice-library-toolbar">
            <label className="search-box" htmlFor="voice-search">
              <Search size={18} />
              <input
                id="voice-search"
                type="search"
                placeholder="Search names, accents, moods…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              {query && (
                <button
                  type="button"
                  className="search-clear"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                >
                  <X size={14} />
                </button>
              )}
            </label>

            <div className="voice-toolbar-actions">
              <label className="select-wrap">
                <span className="sr-only">Filter by language</span>
                <select
                  className="select"
                  value={language}
                  onChange={(event) => setLanguage(event.target.value)}
                >
                  <option value="all">All languages</option>
                  {languages.map((item) => (
                    <option value={item} key={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className={`filter-button ${favoritesOnly ? 'is-active' : ''}`.trim()}
                onClick={() => setFavoritesOnly((value) => !value)}
                aria-pressed={favoritesOnly}
              >
                <Heart size={15} fill={favoritesOnly ? 'currentColor' : 'none'} />
                Favorites
              </button>
            </div>
          </div>

          <div className="category-chips" role="group" aria-label="Voice categories">
            {voiceCategories.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`category-chip ${category === item.id ? 'is-active' : ''}`.trim()}
                onClick={() => setCategory(item.id)}
                aria-pressed={category === item.id}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="library-results-head">
            <p>
              <strong>{filteredVoices.length}</strong>{' '}
              {filteredVoices.length === 1 ? 'voice' : 'voices'}
              {query ? ` matching “${query}”` : ''}
            </p>
            <span>
              <Sparkles size={14} /> Previews use your device. WAV export is in
              the studio.
            </span>
          </div>

          {filteredVoices.length > 0 ? (
            <div className="voice-library-grid">
              {filteredVoices.map((voice, index) => (
                <VoiceCard
                  key={voice.id}
                  voice={voice}
                  index={index}
                  playing={playingId === voice.id}
                  onPreview={() => void previewVoice(voice.id)}
                  favorite={favorites.includes(voice.id)}
                  onFavorite={() => toggleFavorite(voice.id)}
                />
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <span className="empty-icon"><Search size={22} /></span>
              <h2>No voices found</h2>
              <p>Try a different search, language or category.</p>
              <button
                className="button button-dark"
                type="button"
                onClick={() => {
                  setQuery('')
                  setCategory('all')
                  setLanguage('all')
                  setFavoritesOnly(false)
                }}
              >
                Clear filters
              </button>
            </div>
          )}

          {customVoices.length === 0 && (
            <div className="library-design-banner">
              <div className="library-design-icon"><WandSparkles size={22} /></div>
              <div>
                <h2>Want your own voice or a custom design?</h2>
                <p>
                  Clone a voice from a clean audio sample with full emotion controls, or
                  describe a brand-new character voice with Voice Design.
                </p>
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <Link className="button button-dark" to="/studio?tool=voice-cloning">
                  Clone a voice <ArrowUpRight size={15} />
                </Link>
                <Link className="button button-ghost" to="/studio?tool=voice-design">
                  Design a voice <ArrowUpRight size={15} />
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="section voices-note-section">
        <div className="container voices-note">
          <div>
            <span className="eyebrow">A note on voices</span>
            <h2>Open tools, honest limits.</h2>
          </div>
          <div className="voices-note-copy">
            <p>
              Instant previews use your device speech voices or local WebAssembly neural
              synthesis. When you connect an API provider (ElevenLabs, OpenAI, Azure,
              Google Gemini, or a Custom TTS endpoint) in Settings, cloud synthesis runs
              directly between your browser and that provider.
            </p>
            <p>
              <strong>Voice Cloning</strong> lives inside Studio under Create &rarr; Voice
              Cloning and requires a cloning-capable API key (ElevenLabs or Custom Endpoint)
              plus consent for every voice sample you upload.
            </p>
          </div>
        </div>
      </section>
    </>
  )
}
