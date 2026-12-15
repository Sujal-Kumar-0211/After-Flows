import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  FolderPlus,
  Globe,
  Heart,
  Play,
  Plus,
  Search,
  Sparkles,
  Square,
  Star,
  Trash2,
  WandSparkles,
  X,
} from 'lucide-react'
import { StudioHeader } from '@/studio/StudioHeader'
import { VoiceCard } from '@/components/VoiceCard'
import { useCustomVoices, useFavorites } from '@/hooks/useVoices'
import { useSystemVoices } from '@/hooks/useSystemVoices'
import { useToast } from '@/components/ToastProvider'
import { defaultSpeechSettings, speakWithDevice, stopSpeaking } from '@/lib/tts'
import { getCustomEngine } from '@/lib/custom-tts'
import {
  getVoiceCategories,
  voiceCategories,
  voices,
  type CustomVoice,
  type VoiceCategory,
} from '@/data/voices'
import { useSettingsStore } from '@/stores/settings'
import { useProviderStore } from '@/lib/provider-manager'
import {
  addSharedVoice,
  hasElevenLabs,
  listElevenLabsVoices,
  listSharedVoices,
  type ElevenVoice,
  type SharedVoice,
} from '@/lib/elevenlabs'

type CategoryFilter = VoiceCategory | 'all'

export function StudioVoices() {
  const { customVoices, setCustomVoices } = useCustomVoices()
  const { favorites, setFavorites } = useFavorites()
  const {
    voiceCollections,
    createVoiceCollection,
    deleteVoiceCollection,
    toggleVoiceInCollection,
    voiceNotes,
    setVoiceNote,
  } = useSettingsStore()
  const connections = useProviderStore((s) => s.connections)
  const elevenAvailable = useMemo(() => hasElevenLabs(), [connections])

  const { supported } = useSystemVoices()
  const { notify } = useToast()
  const [libraryTab, setLibraryTab] = useState<'local' | 'community' | 'collections'>('local')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<CategoryFilter>('all')
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [activeCollectionId, setActiveCollectionId] = useState<string>('all')
  const [playingId, setPlayingId] = useState<string | null>(null)
  const [newCollectionName, setNewCollectionName] = useState('')

  // Community / ElevenLabs Shared Voices state
  const [sharedVoices, setSharedVoices] = useState<SharedVoice[]>([])
  const [accountVoices, setAccountVoices] = useState<ElevenVoice[]>([])
  const [sharedGender, setSharedGender] = useState('all')
  const [sharedLanguage, setSharedLanguage] = useState('all')
  const [sharedFeatured, setSharedFeatured] = useState(false)
  const [loadingCommunity, setLoadingCommunity] = useState(false)
  const [previewAudioUrl, setPreviewAudioUrl] = useState<string | null>(null)
  const previewAudioRef = useRef<HTMLAudioElement | null>(null)

  const allVoices = useMemo(
    () => [...customVoices, ...voices],
    [customVoices],
  )

  const filtered = useMemo(() => {
    const clean = query.trim().toLowerCase()
    const collectionSet =
      activeCollectionId !== 'all'
        ? new Set(voiceCollections.find((c) => c.id === activeCollectionId)?.voiceIds || [])
        : null
    return allVoices.filter((voice) => {
      const matchesQuery =
        !clean ||
        [voice.name, voice.tagline, voice.language, ...getVoiceCategories(voice)]
          .join(' ')
          .toLowerCase()
          .includes(clean)
      const matchesCategory =
        category === 'all' || voice.categories.includes(category)
      const matchesFavorite = !favoritesOnly || favorites.includes(voice.id)
      const matchesCollection = !collectionSet || collectionSet.has(voice.id)
      return matchesQuery && matchesCategory && matchesFavorite && matchesCollection
    })
  }, [activeCollectionId, allVoices, category, favorites, favoritesOnly, query, voiceCollections])

  useEffect(() => {
    return () => {
      stopSpeaking()
      previewAudioRef.current?.pause()
    }
  }, [])

  const fetchCommunityVoices = async () => {
    if (!elevenAvailable) {
      notify('Connect an ElevenLabs API key in Settings to browse Community Shared Voices.', 'error')
      return
    }
    setLoadingCommunity(true)
    try {
      const [sharedRes, acctRes] = await Promise.all([
        listSharedVoices({
          search: query.trim() || undefined,
          gender: sharedGender,
          language: sharedLanguage,
          featured: sharedFeatured,
          pageSize: 30,
        }),
        listElevenLabsVoices(),
      ])
      setSharedVoices(sharedRes.voices || [])
      setAccountVoices(acctRes || [])
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to fetch community voices.', 'error')
    } finally {
      setLoadingCommunity(false)
    }
  }

  const playRemotePreview = (id: string, url?: string) => {
    if (!url) {
      notify('No audio preview URL available for this voice.', 'info')
      return
    }
    if (previewAudioUrl === url) {
      previewAudioRef.current?.pause()
      setPreviewAudioUrl(null)
      setPlayingId(null)
      return
    }
    previewAudioRef.current?.pause()
    const audio = new Audio(url)
    previewAudioRef.current = audio
    setPreviewAudioUrl(url)
    setPlayingId(id)
    audio.onended = () => {
      setPreviewAudioUrl(null)
      setPlayingId(null)
    }
    void audio.play()
  }

  const importSharedVoice = async (sv: SharedVoice) => {
    try {
      const added = await addSharedVoice(sv.public_owner_id, sv.voice_id, sv.name)
      const newVoice: CustomVoice = {
        id: `shared_${added.voice_id}`,
        name: sv.name,
        tagline: sv.use_case || 'Community Voice',
        description: sv.description || 'Added from ElevenLabs Voice Library',
        gender: (sv.gender === 'female' || sv.gender === 'male' ? sv.gender : 'neutral'),
        language: sv.language || 'English',
        locale: 'en-US',
        flag: '🌐',
        categories: ['narration'],
        gradient: 'linear-gradient(145deg, #c8f560, #4a7a18)',
        initials: sv.name.slice(0, 2).toUpperCase(),
        sample: `Hello, I am ${sv.name} from the voice library.`,
        systemHints: [],
        pitch: 1,
        rate: 1,
        custom: true,
        baseVoiceId: added.voice_id,
        design: { warmth: 50, energy: 50, pace: 50 },
      }
      setCustomVoices((curr) => [newVoice, ...curr.filter((c) => c.id !== newVoice.id)])
      notify(`Added "${sv.name}" to your ElevenLabs & local library!`)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to add shared voice.', 'error')
    }
  }

  const preview = async (id: string) => {
    if (playingId === id) {
      stopSpeaking()
      previewAudioRef.current?.pause()
      setPlayingId(null)
      return
    }
    const voice = allVoices.find((item) => item.id === id)
    if (!voice) return
    const engine = getCustomEngine()
    if (engine?.available) {
      stopSpeaking()
      previewAudioRef.current?.pause()
      setPlayingId(id)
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
      notify('Connect an API provider in Settings or use device speech.', 'error')
      return
    }
    stopSpeaking()
    setPlayingId(id)
    await speakWithDevice(voice.sample, voice, defaultSpeechSettings, {
      onEnd: () => setPlayingId(null),
      onError: (message) => {
        setPlayingId(null)
        notify(message, 'error')
      },
    })
  }

  const toggleFavorite = (id: string) => {
    setFavorites((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    )
  }

  const removeCustom = (id: string) => {
    setCustomVoices((current) => current.filter((voice) => voice.id !== id))
    setFavorites((current) => current.filter((item) => item !== id))
    notify('Designed voice removed', 'info')
  }

  return (
    <div className="studio-tool">
      <StudioHeader
        eyebrow="Library · Voices"
        title="A voice for every kind of story."
        description="Preview local voices, organize collections & ratings, or explore ElevenLabs Community Shared Voices."
        badge={
          <span className="studio-badge">
            <Sparkles size={12} /> {allVoices.length} local · {accountVoices.length} synced
          </span>
        }
        actions={
          <div className="tool-tabs">
            <button type="button" className={libraryTab === 'local' ? 'is-active' : ''} onClick={() => setLibraryTab('local')}>
              <Sparkles size={13} /> Open Library
            </button>
            <button
              type="button"
              className={libraryTab === 'community' ? 'is-active' : ''}
              onClick={() => {
                setLibraryTab('community')
                if (sharedVoices.length === 0 && elevenAvailable) void fetchCommunityVoices()
              }}
            >
              <Globe size={13} /> Community Shared
            </button>
            <button type="button" className={libraryTab === 'collections' ? 'is-active' : ''} onClick={() => setLibraryTab('collections')}>
              <FolderPlus size={13} /> Collections ({voiceCollections.length})
            </button>
          </div>
        }
      />

      {libraryTab === 'community' && (
        <div className="studio-panel" style={{ display: 'grid', gap: 12, marginBottom: 18 }}>
          <div className="studio-voice-toolbar" style={{ marginBottom: 0 }}>
            <label className="search-box" htmlFor="community-voice-search">
              <Search size={17} />
              <input
                id="community-voice-search"
                type="search"
                placeholder="Search ElevenLabs Community Voices (accent, tone, name)…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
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
            <select className="select" value={sharedGender} onChange={(e) => setSharedGender(e.target.value)}>
              <option value="all">Any gender</option>
              <option value="female">Female</option>
              <option value="male">Male</option>
              <option value="neutral">Neutral</option>
            </select>
            <select className="select" value={sharedLanguage} onChange={(e) => setSharedLanguage(e.target.value)}>
              <option value="all">All languages</option>
              <option value="en">English</option>
              <option value="hi">Hindi</option>
              <option value="es">Spanish</option>
              <option value="fr">French</option>
              <option value="de">German</option>
              <option value="ja">Japanese</option>
            </select>
            <label className="toggle-row">
              <input type="checkbox" checked={sharedFeatured} onChange={(e) => setSharedFeatured(e.target.checked)} />
              <span>Featured only</span>
            </label>
            <button
              type="button"
              className="button button-dark button-small"
              onClick={() => void fetchCommunityVoices()}
              disabled={loadingCommunity || !elevenAvailable}
            >
              {loadingCommunity ? 'Searching…' : 'Search Community'}
            </button>
          </div>

          {!elevenAvailable ? (
            <div className="empty-state">
              <Globe size={28} />
              <h3>Connect ElevenLabs to explore Community Voices</h3>
              <p>Add your ElevenLabs API key in Settings to browse, preview, and import thousands of shared voices.</p>
              <Link className="button button-dark" to="/settings">Open Settings</Link>
            </div>
          ) : sharedVoices.length === 0 ? (
            <div className="empty-state">
              <Search size={28} />
              <p>Click "Search Community" to load featured & trending shared voices.</p>
            </div>
          ) : (
            <div className="voice-library-grid studio-voice-grid">
              {sharedVoices.map((sv) => (
                <article key={sv.voice_id} className="studio-panel" style={{ display: 'grid', gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong>{sv.name}</strong>
                    <span className="rule-pill">{sv.accent || sv.language || 'global'}</span>
                  </div>
                  <p className="panel-subtle">{sv.description || `${sv.gender || ''} · ${sv.age || ''} · ${sv.use_case || 'general'}`}</p>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span className="panel-subtle">{sv.cloned_by_count ? `${sv.cloned_by_count.toLocaleString()} uses` : ''}</span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="icon-button"
                        onClick={() => playRemotePreview(sv.voice_id, sv.preview_url)}
                        aria-label={`Preview ${sv.name}`}
                      >
                        {playingId === sv.voice_id ? <Square size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" />}
                      </button>
                      <button
                        type="button"
                        className="button button-small button-dark"
                        onClick={() => void importSharedVoice(sv)}
                      >
                        <Plus size={12} /> Add
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {libraryTab === 'collections' && (
        <div className="studio-panel" style={{ display: 'grid', gap: 12, marginBottom: 18 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input
              type="text"
              className="config-input"
              style={{ flex: '1 1 170px', minWidth: 0 }}
              value={newCollectionName}
              onChange={(e) => setNewCollectionName(e.target.value)}
              placeholder="New playlist / collection name (e.g., Documentary Hosts)…"
            />
            <button
              type="button"
              className="button button-dark button-small"
              onClick={() => {
                if (!newCollectionName.trim()) return
                createVoiceCollection(newCollectionName.trim())
                setNewCollectionName('')
                notify('Voice collection created!')
              }}
            >
              <FolderPlus size={13} /> Create Collection
            </button>
          </div>
          <div style={{ display: 'grid', gap: 8 }}>
            {voiceCollections.map((col) => (
              <div key={col.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 10, border: '1px solid var(--line)', borderRadius: 10 }}>
                <div>
                  <strong>{col.name}</strong>
                  <span className="panel-subtle" style={{ marginLeft: 8 }}>{col.voiceIds.length} voice(s)</span>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="button button-small button-ghost"
                    onClick={() => { setActiveCollectionId(col.id); setLibraryTab('local') }}
                  >
                    Filter Library
                  </button>
                  <button type="button" className="icon-button danger" onClick={() => deleteVoiceCollection(col.id)} aria-label="Delete collection">
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {libraryTab === 'local' && (
        <>
          <div className="studio-voice-toolbar">
            <label className="search-box" htmlFor="studio-voice-search">
              <Search size={17} />
              <input
                id="studio-voice-search"
                type="search"
                placeholder="Search the collection…"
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
            <select
              className="select"
              value={activeCollectionId}
              onChange={(e) => setActiveCollectionId(e.target.value)}
              aria-label="Filter by collection"
            >
              <option value="all">All collections</option>
              {voiceCollections.map((col) => (
                <option key={col.id} value={col.id}>{col.name} ({col.voiceIds.length})</option>
              ))}
            </select>
            <button
              type="button"
              className={`filter-button ${favoritesOnly ? 'is-active' : ''}`.trim()}
              onClick={() => setFavoritesOnly((value) => !value)}
              aria-pressed={favoritesOnly}
            >
              <Heart size={14} fill={favoritesOnly ? 'currentColor' : 'none'} />
              Favorites
            </button>
            <Link className="button button-small button-dark" to="/studio?tool=voice-design">
              <WandSparkles size={14} /> Design a voice
            </Link>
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
          <strong>{filtered.length}</strong>{' '}
          {filtered.length === 1 ? 'voice' : 'voices'}
        </p>
        <span>
          <Heart size={13} /> {favorites.length} saved · {customVoices.length}{' '}
          designed
        </span>
      </div>

      {filtered.length > 0 ? (
        <div className="voice-library-grid studio-voice-grid">
          {filtered.map((voice, index) => (
            <div className="studio-voice-item" key={voice.id}>
              <VoiceCard
                voice={voice}
                index={index}
                playing={playingId === voice.id}
                onPreview={() => void preview(voice.id)}
                favorite={favorites.includes(voice.id)}
                onFavorite={() => toggleFavorite(voice.id)}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6, gap: 6, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: 2 }}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setVoiceNote(voice.id, { rating: star })}
                      aria-label={`Rate ${voice.name} ${star} stars`}
                      style={{ border: 'none', background: 'transparent', cursor: 'pointer', padding: 2, color: (voiceNotes[voice.id]?.rating || 0) >= star ? '#eab308' : 'var(--muted)' }}
                    >
                      <Star size={12} fill={(voiceNotes[voice.id]?.rating || 0) >= star ? 'currentColor' : 'none'} />
                    </button>
                  ))}
                </div>
                {voiceCollections.length > 0 && (
                  <select
                    className="select"
                    style={{ fontSize: '0.82rem', padding: '6px 10px', minHeight: 36 }}
                    value=""
                    onChange={(e) => {
                      if (!e.target.value) return
                      toggleVoiceInCollection(e.target.value, voice.id)
                      notify('Updated collection membership')
                    }}
                  >
                    <option value="">+ Collection…</option>
                    {voiceCollections.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.voiceIds.includes(voice.id) ? '✓ ' : ''}{c.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              {'custom' in voice && Boolean(voice.custom) && (
                <button
                  type="button"
                  className="studio-voice-delete"
                  onClick={() => removeCustom(voice.id)}
                  aria-label={`Delete ${voice.name}`}
                >
                  <Trash2 size={13} /> Remove designed voice
                </button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <span className="empty-icon"><Search size={20} /></span>
          <h2>No voices found</h2>
          <p>Try another search or category.</p>
          <button
            type="button"
            className="button button-dark"
            onClick={() => {
              setQuery('')
              setCategory('all')
              setFavoritesOnly(false)
            }}
          >
            Clear filters
          </button>
        </div>
      )}
        </>
      )}

      <div className="studio-bottom-note">
        <span><Heart size={13} /> Favorites save locally</span>
        <span>Designed voices stay on this device</span>
        <span className="studio-bottom-note-link">
          Want a WAV? <Link to="/studio?tool=tts">Use Text to speech</Link>{' '}
          <ArrowUpRight size={12} />
        </span>
      </div>
    </div>
  )
}
