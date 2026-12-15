import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  Cloud,
  Download,
  FolderClock,
  HardDrive,
  Play,
  RotateCcw,
  Search,
  Square,
  Trash2,
  X,
} from 'lucide-react'
import { StudioHeader } from '@/studio/StudioHeader'
import { useHistory } from '@/hooks/useHistory'
import { useToast } from '@/components/ToastProvider'
import { studioTools, type HistoryTool } from '@/data/studio'
import { downloadBlob, downloadText } from '@/lib/audio'
import { useProviderStore } from '@/lib/provider-manager'
import {
  deleteElevenLabsHistoryItem,
  getElevenLabsHistoryAudio,
  hasElevenLabs,
  listElevenLabsHistory,
  type ElevenHistoryItem,
} from '@/lib/elevenlabs'

const toolLinks: Record<HistoryTool, string> = {
  tts: '/studio?tool=tts',
  'voice-design': '/studio?tool=voice-design',
  'voice-cloning': '/studio?tool=voice-cloning',
  'speech-to-speech': '/studio?tool=speech-to-speech',
  'audio-isolation': '/studio?tool=audio-isolation',
  sfx: '/studio?tool=sfx',
  music: '/studio?tool=music',
  stt: '/studio?tool=stt',
  'forced-alignment': '/studio?tool=forced-alignment',
  dubbing: '/studio?tool=dubbing',
  voices: '/studio?tool=voices',
  projects: '/studio?tool=projects',
  workflows: '/studio?tool=workflows',
  agents: '/studio?tool=agents',
  reader: '/studio?tool=reader',
  history: '/studio?tool=history',
}

export function StudioProjects() {
  const { history, removeHistory, clearHistory } = useHistory()
  const { notify } = useToast()
  const connections = useProviderStore((s) => s.connections)
  const elevenAvailable = useMemo(() => hasElevenLabs(), [connections])
  const [historyTab, setHistoryTab] = useState<'local' | 'cloud'>('local')
  const [cloudItems, setCloudItems] = useState<ElevenHistoryItem[]>([])
  const [loadingCloud, setLoadingCloud] = useState(false)
  const [playingCloudId, setPlayingCloudId] = useState<string | null>(null)
  const cloudAudioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    return () => {
      cloudAudioRef.current?.pause()
    }
  }, [])
  const [filter, setFilter] = useState<HistoryTool | 'all'>('all')
  const [query, setQuery] = useState('')

  const syncCloudHistory = async () => {
    if (!elevenAvailable) {
      notify('Connect ElevenLabs in Settings to sync Cloud History.', 'error')
      return
    }
    setLoadingCloud(true)
    try {
      const res = await listElevenLabsHistory(40)
      setCloudItems(res.history || [])
      notify(`Loaded ${res.history?.length || 0} cloud history item(s)`)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load ElevenLabs history.', 'error')
    } finally {
      setLoadingCloud(false)
    }
  }

  const playCloudItem = async (id: string) => {
    if (playingCloudId === id) {
      cloudAudioRef.current?.pause()
      setPlayingCloudId(null)
      return
    }
    try {
      const blob = await getElevenLabsHistoryAudio(id)
      const url = URL.createObjectURL(blob)
      cloudAudioRef.current?.pause()
      const audio = new Audio(url)
      cloudAudioRef.current = audio
      setPlayingCloudId(id)
      audio.onended = () => {
        setPlayingCloudId(null)
        URL.revokeObjectURL(url)
      }
      await audio.play()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Playback failed.', 'error')
    }
  }

  const filtered = useMemo(() => {
    const clean = query.trim().toLowerCase()
    return history.filter((item) => {
      const matchesTool = filter === 'all' || item.tool === filter
      const matchesQuery =
        !clean ||
        `${item.title} ${item.subtitle}`.toLowerCase().includes(clean)
      return matchesTool && matchesQuery
    })
  }, [filter, history, query])

  const counts = useMemo(() => {
    const map = new Map<HistoryTool, number>()
    history.forEach((item) => {
      map.set(item.tool, (map.get(item.tool) ?? 0) + 1)
    })
    return map
  }, [history])

  const clearAll = () => {
    if (history.length === 0) return
    const confirmed = window.confirm(
      'Delete every project saved in this browser? This cannot be undone.',
    )
    if (!confirmed) return
    clearHistory()
    notify('All local projects cleared', 'info')
  }

  const exportAll = () => {
    if (history.length === 0) {
      notify('There are no projects to export yet.', 'error')
      return
    }
    downloadText(
      JSON.stringify(
        {
          app: 'After Flows',
          exportedAt: new Date().toISOString(),
          projects: history,
        },
        null,
        2,
      ),
      `after-flows-projects-${new Date().toISOString().slice(0, 10)}.json`,
    )
    notify('Project index downloaded')
  }

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    })

  return (
    <div className="studio-tool">
      <StudioHeader
        eyebrow="Library · History"
        title="Everything you made, still here."
        description="Browse local browser history or sync past generations directly from your ElevenLabs account."
        badge={
          <span className="studio-badge">
            <HardDrive size={12} /> {historyTab === 'local' ? 'Local storage' : 'ElevenLabs Cloud'}
          </span>
        }
        actions={
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <div className="tool-tabs">
              <button type="button" className={historyTab === 'local' ? 'is-active' : ''} onClick={() => setHistoryTab('local')}>
                <HardDrive size={13} /> Local ({history.length})
              </button>
              <button
                type="button"
                className={historyTab === 'cloud' ? 'is-active' : ''}
                onClick={() => {
                  setHistoryTab('cloud')
                  if (cloudItems.length === 0 && elevenAvailable) void syncCloudHistory()
                }}
              >
                <Cloud size={13} /> ElevenLabs History
              </button>
            </div>
            <button type="button" className="studio-text-action" onClick={exportAll}>
              Export index <Download size={14} />
            </button>
          </div>
        }
      />

      {historyTab === 'cloud' ? (
        <div className="studio-panel" style={{ display: 'grid', gap: 12 }}>
          <div className="studio-panel-head">
            <div>
              <span className="panel-label">ElevenLabs Account History</span>
              <span className="panel-subtle">{cloudItems.length} item(s)</span>
            </div>
            <button
              type="button"
              className="button button-small button-dark"
              onClick={() => void syncCloudHistory()}
              disabled={loadingCloud || !elevenAvailable}
            >
              <RotateCcw size={13} /> {loadingCloud ? 'Syncing…' : 'Refresh'}
            </button>
          </div>
          {!elevenAvailable ? (
            <div className="empty-state">
              <Cloud size={28} />
              <h3>Connect ElevenLabs in Settings</h3>
              <p>Add your ElevenLabs key to play, download, or manage cloud generation history.</p>
              <Link className="button button-dark" to="/settings">Open Settings</Link>
            </div>
          ) : cloudItems.length === 0 ? (
            <div className="empty-state">
              <FolderClock size={28} />
              <p>No cloud history items loaded yet. Click Refresh to sync.</p>
            </div>
          ) : (
            <div className="projects-list">
              {cloudItems.map((item) => (
                <article className="project-row" key={item.history_item_id}>
                  <span className="project-row-icon" style={{ background: '#c8f560' }}>
                    <Cloud size={16} />
                  </span>
                  <div className="project-row-main">
                    <div className="project-row-title">
                      <strong>{item.text.slice(0, 70)}</strong>
                      <span className="project-row-tool">{item.voice_name}</span>
                    </div>
                    <span>{item.model_id || 'TTS'} · {new Date(item.date_unix * 1000).toLocaleString()}</span>
                  </div>
                  <div className="project-row-actions">
                    <button
                      type="button"
                      className="icon-button"
                      onClick={() => void playCloudItem(item.history_item_id)}
                      aria-label="Play cloud audio"
                    >
                      {playingCloudId === item.history_item_id ? <Square size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" />}
                    </button>
                    <button
                      type="button"
                      className="icon-button"
                      onClick={async () => {
                        try {
                          const blob = await getElevenLabsHistoryAudio(item.history_item_id)
                          downloadBlob(blob, `elevenlabs-${item.history_item_id}.mp3`)
                        } catch (err) {
                          notify(err instanceof Error ? err.message : 'Download failed.', 'error')
                        }
                      }}
                      aria-label="Download cloud audio"
                    >
                      <Download size={13} />
                    </button>
                    <button
                      type="button"
                      className="icon-button danger"
                      onClick={async () => {
                        try {
                          await deleteElevenLabsHistoryItem(item.history_item_id)
                          setCloudItems((prev) => prev.filter((c) => c.history_item_id !== item.history_item_id))
                          notify('Deleted from ElevenLabs history')
                        } catch (err) {
                          notify(err instanceof Error ? err.message : 'Delete failed.', 'error')
                        }
                      }}
                      aria-label="Delete cloud history item"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      ) : (
      <>

      <div className="projects-stats">
        <div className="project-stat">
          <span className="project-stat-icon"><FolderClock size={18} /></span>
          <div><strong>{history.length}</strong><span>saved projects</span></div>
        </div>
        {studioTools
          .filter((tool) => (counts.get(tool.id) ?? 0) > 0)
          .slice(0, 4)
          .map((tool) => (
            <div className="project-stat project-stat-small" key={tool.id}>
              <div>
                <strong>{counts.get(tool.id)}</strong>
                <span>{tool.label}</span>
              </div>
            </div>
          ))}
        <div className="project-stat project-stat-note">
          <span>Only on this device</span>
          <span className="status-dot" />
        </div>
      </div>

      <div className="projects-toolbar">
        <label className="search-box" htmlFor="project-search">
          <Search size={17} />
          <input
            id="project-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search projects…"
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
        <div className="projects-filter">
          <button
            type="button"
            className={filter === 'all' ? 'is-active' : ''}
            onClick={() => setFilter('all')}
          >
            All
          </button>
          {studioTools
            .filter((tool) => (counts.get(tool.id) ?? 0) > 0)
            .map((tool) => (
              <button
                type="button"
                key={tool.id}
                className={filter === tool.id ? 'is-active' : ''}
                onClick={() => setFilter(tool.id)}
              >
                {tool.shortLabel}
              </button>
            ))}
        </div>
        <button
          type="button"
          className="small-text-button small-text-danger"
          onClick={clearAll}
          disabled={history.length === 0}
        >
          <Trash2 size={13} /> Clear all
        </button>
      </div>

      {filtered.length > 0 ? (
        <div className="projects-list">
          {filtered.map((item) => {
            const tool = studioTools.find((entry) => entry.id === item.tool)
            return (
              <article className="project-row" key={item.id}>
                <span
                  className="project-row-icon"
                  style={{ background: tool?.accent ?? '#e5e3db' }}
                >
                  <FolderClock size={16} />
                </span>
                <div className="project-row-main">
                  <div className="project-row-title">
                    <strong>{item.title}</strong>
                    <span className="project-row-tool">{tool?.label ?? item.tool}</span>
                  </div>
                  <span>{item.subtitle}</span>
                </div>
                <span className="project-row-date">{formatDate(item.createdAt)}</span>
                <div className="project-row-actions">
                  <Link
                    className="icon-button"
                    to={`${toolLinks[item.tool]}${item.payload?.voiceId ? `&voice=${encodeURIComponent(item.payload.voiceId)}` : ''}`}
                    aria-label={`Reopen ${item.title}`}
                  >
                    <ArrowUpRight size={14} />
                  </Link>
                  <button
                    type="button"
                    className="icon-button danger"
                    onClick={() => {
                      removeHistory(item.id)
                      notify('Project removed', 'info')
                    }}
                    aria-label={`Delete ${item.title}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      ) : (
        <div className="empty-state projects-empty">
          <span className="empty-icon"><FolderClock size={22} /></span>
          <h2>{history.length === 0 ? 'No projects yet' : 'Nothing matches'}</h2>
          <p>
            {history.length === 0
              ? 'Generate a voice, design a preset or make a sound. It will appear here automatically.'
              : 'Try a different search or tool filter.'}
          </p>
          {history.length === 0 ? (
            <Link className="button button-dark" to="/studio?tool=tts">
              Make your first project <ArrowUpRight size={14} />
            </Link>
          ) : (
            <button
              type="button"
              className="button button-dark"
              onClick={() => {
                setFilter('all')
                setQuery('')
              }}
            >
              Clear filters
            </button>
          )}
        </div>
      )}
      </>
      )}

      <div className="studio-bottom-note">
        <span><HardDrive size={13} /> Browser storage</span>
        <span>No sync</span>
        <span>No account</span>
        <span className="studio-bottom-note-link">
          Clearing browser data removes these projects.
        </span>
      </div>
    </div>
  )
}
