import { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  Cloud,
  Download,
  Edit,
  FileText,
  FolderPlus,
  History,
  Play,
  Plus,
  RotateCcw,
  Share2,
  Trash2,
  Upload,
  Users,
  Volume2,
  X,
} from 'lucide-react'
import { StudioHeader } from '@/studio/StudioHeader'
import { VoiceAvatar } from '@/components/VoiceAvatar'
import { useToast } from '@/components/ToastProvider'
import { useCustomVoices } from '@/hooks/useVoices'
import { voices, type Voice } from '@/data/voices'
import { concatAudioBlobsToWav, downloadBlob, downloadText, inferAudioExtension, slugify } from '@/lib/audio'
import { getCustomEngine, resolveElevenLabsVoiceId } from '@/lib/custom-tts'
import { defaultSpeechSettings, generateNeuralAudio, isNeuralVoice, speakWithDevice } from '@/lib/tts'
import { useSettingsStore } from '@/stores/settings'
import { useProviderStore } from '@/lib/provider-manager'
import {
  createStudioProject,
  hasElevenLabs,
  listStudioProjects,
  type ElevenStudioProject,
} from '@/lib/elevenlabs'

type ChapterBlock = {
  id: string
  voiceId: string
  text: string
}

type Chapter = {
  id: string
  title: string
  text: string
  voiceId: string
  blocks?: ChapterBlock[]
  audioUrl?: string
  audioBlob?: Blob
  duration?: number
  order: number
}

type ProjectSnapshot = {
  id: string
  label: string
  createdAt: string
  chapters: { title: string; text: string; voiceId: string }[]
}

type Project = {
  id: string
  name: string
  template?: 'audiobook' | 'podcast' | 'course' | 'blank'
  chapters: Chapter[]
  snapshots?: ProjectSnapshot[]
  createdAt: string
  updatedAt: string
}

const STORAGE_KEY = 'after-flows-projects'

const TEMPLATE_CHAPTERS: Record<NonNullable<Project['template']>, { title: string; text: string; voiceId: string }[]> = {
  blank: [],
  audiobook: [
    { title: 'Prologue', text: 'Every journey begins with a single quiet sentence.', voiceId: 'aria' },
    { title: 'Chapter 1 · The Signal', text: 'At the edge of the map, the lights began to hum.', voiceId: 'theo' },
  ],
  podcast: [
    { title: 'Intro & Hook', text: 'Welcome back to the show! Today we are exploring local-first voice AI.', voiceId: 'juno' },
    { title: 'Main Discussion', text: 'Let us break down how creators design expressive narration.', voiceId: 'sol' },
    { title: 'Outro', text: 'Thanks for listening — subscribe and share your thoughts.', voiceId: 'juno' },
  ],
  course: [
    { title: 'Module 1 · Overview', text: 'In this lesson you will learn the fundamentals step by step.', voiceId: 'nova' },
    { title: 'Module 2 · Practice', text: 'Pause here and try applying the technique on your own script.', voiceId: 'nova' },
  ],
}

export function ProjectsStudio() {
  const { customVoices } = useCustomVoices()
  const { pronunciationRules } = useSettingsStore()
  const connections = useProviderStore((s) => s.connections)
  const elevenAvailable = useMemo(() => hasElevenLabs(), [connections])
  const allVoices = useMemo(() => [...customVoices, ...voices], [customVoices])
  const { notify } = useToast()

  const [projects, setProjects] = useState<Project[]>([])
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [newProjectName, setNewProjectName] = useState('')
  const [newProjectTemplate, setNewProjectTemplate] = useState<NonNullable<Project['template']>>('audiobook')
  const [editingChapterId, setEditingChapterId] = useState<string | null>(null)
  const [chapterText, setChapterText] = useState('')
  const [chapterTitle, setChapterTitle] = useState('')
  const [chapterVoiceId, setChapterVoiceId] = useState('aria')
  const [chapterBlocks, setChapterBlocks] = useState<ChapterBlock[]>([])
  const [useMultiVoiceBlocks, setUseMultiVoiceBlocks] = useState(false)
  const [chapterGap, setChapterGap] = useState(0.4)
  const [generatingChapterId, setGeneratingChapterId] = useState<string | null>(null)
  const [playingChapterId, setPlayingChapterId] = useState<string | null>(null)
  const [cloudProjects, setCloudProjects] = useState<ElevenStudioProject[]>([])
  const [syncingCloud, setSyncingCloud] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  // Load projects from localStorage
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved) {
      try {
        const parsed = JSON.parse(saved)
        setProjects(
          parsed.map((p: Project) => ({
            ...p,
            chapters: (p.chapters || []).map((c) => ({
              ...c,
              audioBlob: undefined,
              audioUrl: undefined,
            })),
          })),
        )
      } catch {
        /* ignore malformed projects */
      }
    }
  }, [])

  const saveProjects = useCallback((updated: Project[]) => {
    setProjects(updated)
    // Strip non-serializable Blob / object URLs before saving to localStorage
    const serializable = updated.map((p) => ({
      ...p,
      chapters: p.chapters.map(({ audioBlob: _b, audioUrl: _u, ...rest }) => rest),
    }))
    localStorage.setItem(STORAGE_KEY, JSON.stringify(serializable))
  }, [])

  const createProject = () => {
    if (!newProjectName.trim()) return
    const seedChapters: Chapter[] = TEMPLATE_CHAPTERS[newProjectTemplate].map((tpl, idx) => ({
      id: `chapter_${Date.now()}_${idx}`,
      title: tpl.title,
      text: tpl.text,
      voiceId: tpl.voiceId,
      order: idx,
    }))
    const project: Project = {
      id: `project_${Date.now()}`,
      name: newProjectName.trim(),
      template: newProjectTemplate,
      chapters: seedChapters,
      snapshots: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    saveProjects([...projects, project])
    setActiveProjectId(project.id)
    setNewProjectName('')
    setShowCreateModal(false)
    notify(`Project created (${newProjectTemplate} template).`)
  }

  const deleteProject = (id: string) => {
    saveProjects(projects.filter((p) => p.id !== id))
    if (activeProjectId === id) setActiveProjectId(null)
    notify('Project deleted.')
  }

  const addChapter = (projectId: string) => {
    const project = projects.find((p) => p.id === projectId)
    if (!project) return
    const chapter: Chapter = {
      id: `chapter_${Date.now()}`,
      title: `Chapter ${project.chapters.length + 1}`,
      text: '',
      voiceId: 'aria',
      order: project.chapters.length,
    }
    const updated = projects.map((p) =>
      p.id === projectId ? { ...p, chapters: [...p.chapters, chapter], updatedAt: new Date().toISOString() } : p
    )
    saveProjects(updated)
    setEditingChapterId(chapter.id)
    setChapterTitle(chapter.title)
    setChapterText('')
    setChapterVoiceId(chapter.voiceId)
    setChapterBlocks([])
    setUseMultiVoiceBlocks(false)
  }

  const updateChapter = (projectId: string, chapterId: string, updates: Partial<Chapter>) => {
    const updated = projects.map((p) =>
      p.id === projectId
        ? {
            ...p,
            chapters: p.chapters.map((c) =>
              c.id === chapterId ? { ...c, ...updates } : c
            ),
            updatedAt: new Date().toISOString(),
          }
        : p
    )
    saveProjects(updated)
  }

  const moveChapter = (projectId: string, chapterId: string, dir: -1 | 1) => {
    const updated = projects.map((p) => {
      if (p.id !== projectId) return p
      const idx = p.chapters.findIndex((c) => c.id === chapterId)
      const target = idx + dir
      if (idx < 0 || target < 0 || target >= p.chapters.length) return p
      const next = [...p.chapters]
      const [item] = next.splice(idx, 1)
      next.splice(target, 0, item)
      return { ...p, chapters: next.map((c, i) => ({ ...c, order: i })), updatedAt: new Date().toISOString() }
    })
    saveProjects(updated)
  }

  const deleteChapter = (projectId: string, chapterId: string) => {
    const updated = projects.map((p) =>
      p.id === projectId
        ? { ...p, chapters: p.chapters.filter((c) => c.id !== chapterId), updatedAt: new Date().toISOString() }
        : p
    )
    saveProjects(updated)
  }

  const saveSnapshot = (projectId: string) => {
    const updated = projects.map((p) => {
      if (p.id !== projectId) return p
      const snap: ProjectSnapshot = {
        id: `snap_${Date.now()}`,
        label: `Snapshot ${(p.snapshots?.length || 0) + 1}`,
        createdAt: new Date().toISOString(),
        chapters: p.chapters.map((c) => ({ title: c.title, text: c.text, voiceId: c.voiceId })),
      }
      return { ...p, snapshots: [snap, ...(p.snapshots || [])].slice(0, 10) }
    })
    saveProjects(updated)
    notify('Project snapshot saved!')
  }

  const importScriptFile = async (projectId: string, event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    const content = await file.text()
    const sections = content.split(/\n(?=#{1,2}\s+|Chapter\s+\d+)/i).map((s) => s.trim()).filter(Boolean)
    const newChapters: Chapter[] = (sections.length ? sections : [content]).map((sec, idx) => {
      const lines = sec.split('\n')
      const firstLine = lines[0].replace(/^#+\s*/, '').trim()
      const hasHeading = lines.length > 1 && (/^#/.test(lines[0]) || /^chapter\s+/i.test(lines[0]))
      return {
        id: `chapter_${Date.now()}_${idx}`,
        title: hasHeading ? firstLine : `Imported Section ${idx + 1}`,
        text: (hasHeading ? lines.slice(1).join('\n') : sec).trim(),
        voiceId: 'aria',
        order: idx,
      }
    })
    const updated = projects.map((p) =>
      p.id === projectId ? { ...p, chapters: [...p.chapters, ...newChapters], updatedAt: new Date().toISOString() } : p,
    )
    saveProjects(updated)
    notify(`Imported ${newChapters.length} chapter(s) from ${file.name}`)
    event.target.value = ''
  }

  const generateChapterAudio = async (projectId: string, chapterId: string) => {
    const project = projects.find((p) => p.id === projectId)
    const chapter = project?.chapters.find((c) => c.id === chapterId)
    if (!project || !chapter) return

    const blocksToRender: { voiceId: string; text: string }[] =
      chapter.blocks && chapter.blocks.length > 0
        ? chapter.blocks.filter((b) => b.text.trim())
        : [{ voiceId: chapter.voiceId, text: chapter.text }]

    if (blocksToRender.length === 0 || !blocksToRender.some((b) => b.text.trim())) {
      notify('Add text first.', 'error')
      return
    }

    const customEngine = getCustomEngine()
    setGeneratingChapterId(chapterId)
    notify('Generating chapter audio…')

    try {
      const blobs: Blob[] = []
      let totalDuration = 0

      for (const blk of blocksToRender) {
        const voice = allVoices.find((v) => v.id === blk.voiceId) ?? allVoices[0]
        if (customEngine?.available) {
          const b = await customEngine.speak(blk.text, voice, defaultSpeechSettings, { pronunciationRules })
          blobs.push(b)
          totalDuration += b.size / 16000
        } else if (isNeuralVoice(voice)) {
          const res = await generateNeuralAudio(blk.text, voice, defaultSpeechSettings, undefined, pronunciationRules)
          blobs.push(res.blob)
          totalDuration += res.duration
        } else {
          await speakWithDevice(blk.text, voice, defaultSpeechSettings, {}, pronunciationRules)
          throw new Error(`Played "${voice.name}" via device speaker. Select a Neural WAV voice (e.g., Aria, Theo, Isla) or connect an API key to export downloadable chapter audio.`)
        }
      }

      const finalResult =
        blobs.length === 1
          ? { blob: blobs[0], url: URL.createObjectURL(blobs[0]), duration: totalDuration }
          : await concatAudioBlobsToWav(blobs, 0.25)

      updateChapter(projectId, chapterId, {
        audioUrl: finalResult.url,
        audioBlob: finalResult.blob,
        duration: finalResult.duration,
      })
      notify('Chapter generated!')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Generation failed.', 'error')
    } finally {
      setGeneratingChapterId(null)
    }
  }

  const playChapter = (url: string, chapterId: string) => {
    if (playingChapterId === chapterId) {
      audioRef.current?.pause()
      setPlayingChapterId(null)
      return
    }
    audioRef.current?.pause()
    setPlayingChapterId(chapterId)
    const audio = new Audio(url)
    audioRef.current = audio
    void audio.play()
    audio.onended = () => setPlayingChapterId(null)
  }

  const exportProject = async (project: Project) => {
    const chaptersWithAudio = project.chapters.filter((c) => c.audioBlob)
    if (chaptersWithAudio.length === 0) {
      notify('Generate audio for at least one chapter first.', 'error')
      return
    }
    try {
      const merged = await concatAudioBlobsToWav(
        chaptersWithAudio.map((c) => c.audioBlob!),
        chapterGap,
      )
      downloadBlob(merged.blob, `${slugify(project.name)}-complete.wav`)
      notify(`Project exported as single WAV (${merged.duration.toFixed(1)}s)!`)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to concatenate chapter audio.', 'error')
    }
  }

  const exportShareableBundle = (project: Project) => {
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${project.name}</title><style>body{font-family:system-ui,sans-serif;max-width:740px;margin:40px auto;padding:0 20px;line-height:1.65;color:#111}article{margin:24px 0;padding:18px;border:1px solid #ddd;border-radius:12px}</style></head><body><h1>${project.name}</h1><p>Exported from After Flows Studio · ${project.chapters.length} chapters</p>${project.chapters.map((c) => `<article><h2>${c.title}</h2><p>${c.text.replace(/\n/g, '<br/>')}</p></article>`).join('')}</body></html>`
    downloadText(html, `${slugify(project.name)}-share.html`)
    notify('Read-only shareable HTML project downloaded!')
  }

  const syncWithElevenLabsProjects = async (active?: Project) => {
    if (!elevenAvailable) {
      notify('Connect ElevenLabs in Settings to sync Studio Projects.', 'error')
      return
    }
    setSyncingCloud(true)
    try {
      if (active && active.chapters.length > 0) {
        const defaultVoice = resolveElevenLabsVoiceId(allVoices[0])
        await createStudioProject({
          name: active.name,
          defaultTitleVoiceId: defaultVoice,
          defaultParagraphVoiceId: defaultVoice,
          fromContentJson: JSON.stringify(
            active.chapters.map((c) => ({
              name: c.title,
              blocks: (c.blocks?.length ? c.blocks : [{ text: c.text, voiceId: c.voiceId }]).map((b) => ({
                text: b.text,
              })),
            })),
          ),
        })
        notify(`Uploaded "${active.name}" to ElevenLabs Studio!`)
      }
      const { projects: remote } = await listStudioProjects()
      setCloudProjects(remote || [])
      notify(`Synced ${remote?.length || 0} ElevenLabs Studio project(s).`)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'ElevenLabs Studio sync failed.', 'error')
    } finally {
      setSyncingCloud(false)
    }
  }

  const activeProject = projects.find((p) => p.id === activeProjectId)

  return (
    <div className="studio-tool">
      <StudioHeader
        eyebrow="Library · Projects"
        title="Long-form content studio"
        description="Create audiobooks, podcasts and multi-chapter projects. Assign different voices per chapter. Export as a single file."
        actions={
          <button
            type="button"
            className="button button-dark"
            onClick={() => setShowCreateModal(true)}
          >
            <FolderPlus size={14} /> New Project
          </button>
        }
      />

      <div className="projects-layout">
        {/* Sidebar - Project List */}
        <aside className="projects-sidebar studio-panel">
          <div className="studio-panel-head">
            <div>
              <span className="panel-label">Projects</span>
              <span className="panel-subtle">{projects.length} project(s)</span>
            </div>
            <button
              type="button"
              className="button button-ghost button-small"
              onClick={() => setShowCreateModal(true)}
            >
              <Plus size={12} />
            </button>
          </div>

          {projects.length === 0 ? (
            <div className="empty-state">
              <BookOpen size={32} />
              <h3>No projects yet</h3>
              <p>Create a project to start building long-form content.</p>
              <button type="button" className="button button-dark" onClick={() => setShowCreateModal(true)}>
                <Plus size={14} /> Create Project
              </button>
            </div>
          ) : (
            <ul className="project-list">
              {projects.map((project) => (
                <li
                  key={project.id}
                  className={`project-item ${activeProjectId === project.id ? 'active' : ''}`}
                  onClick={() => setActiveProjectId(project.id)}
                >
                  <div className="project-info">
                    <VoiceAvatar voice={{ initials: project.name.slice(0, 2), gradient: '#c8f560' } as Voice} size="sm" />
                    <div>
                      <strong>{project.name}</strong>
                      <span>{project.chapters.length} chapter(s) · {new Date(project.updatedAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                  <div className="project-actions">
                    <button
                      type="button"
                      className="icon-button"
                      onClick={(e) => { e.stopPropagation(); exportProject(project) }}
                      aria-label="Export project"
                      disabled={!project.chapters.some((c) => c.audioBlob)}
                    >
                      <Download size={14} />
                    </button>
                    <button
                      type="button"
                      className="icon-button danger"
                      onClick={(e) => { e.stopPropagation(); deleteProject(project.id) }}
                      aria-label="Delete project"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </aside>

        {/* Main - Chapter Editor */}
        <main className="projects-main" style={{ flex: 1, minWidth: 0 }}>
          {activeProject ? (
            <div className="project-editor">
              <div className="project-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <h2>{activeProject.name}</h2>
                  <div className="project-meta">
                    <span>{activeProject.chapters.length} chapters</span>
                    <span>·</span>
                    <span>Updated {new Date(activeProject.updatedAt).toLocaleString()}</span>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <label className="button button-ghost button-small" style={{ cursor: 'pointer' }}>
                    <Upload size={13} /> Import TXT/MD
                    <input
                      type="file"
                      accept=".txt,.md,.markdown"
                      className="hidden-input"
                      onChange={(e) => void importScriptFile(activeProject.id, e)}
                    />
                  </label>
                  <button type="button" className="button button-ghost button-small" onClick={() => saveSnapshot(activeProject.id)}>
                    <History size={13} /> Save Snapshot ({activeProject.snapshots?.length || 0})
                  </button>
                  <button type="button" className="button button-ghost button-small" onClick={() => exportShareableBundle(activeProject)}>
                    <Share2 size={13} /> Share HTML
                  </button>
                  {elevenAvailable && (
                    <button type="button" className="button button-ghost button-small" onClick={() => void syncWithElevenLabsProjects(activeProject)} disabled={syncingCloud}>
                      <Cloud size={13} /> {syncingCloud ? 'Syncing…' : 'Push to 11Labs'}
                    </button>
                  )}
                </div>
              </div>

              <div className="chapters-list">
                {activeProject.chapters.length === 0 ? (
                  <div className="empty-state" style={{ padding: 40, textAlign: 'center' }}>
                    <FileText size={32} />
                    <h3>No chapters yet</h3>
                    <p>Add chapters or import a TXT/Markdown manuscript to build your project.</p>
                    <button type="button" className="button button-dark" onClick={() => addChapter(activeProject.id)}>
                      <Plus size={14} /> Add Chapter
                    </button>
                  </div>
                ) : (
                  activeProject.chapters.map((chapter, idx) => (
                    <div key={chapter.id} className={`chapter-card ${editingChapterId === chapter.id ? 'editing' : ''}`}>
                      <div className="chapter-header">
                        <input
                          type="text"
                          value={editingChapterId === chapter.id ? chapterTitle : chapter.title}
                          onChange={(e) => {
                            if (editingChapterId === chapter.id) setChapterTitle(e.target.value)
                          }}
                          onBlur={() => {
                            if (editingChapterId === chapter.id) {
                              updateChapter(activeProject.id, chapter.id, { title: chapterTitle })
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && editingChapterId === chapter.id) {
                              updateChapter(activeProject.id, chapter.id, { title: chapterTitle })
                            }
                          }}
                          className="chapter-title-input"
                          disabled={editingChapterId !== chapter.id}
                        />
                        <div className="chapter-actions">
                          {editingChapterId === chapter.id ? (
                            <>
                              <button
                                type="button"
                                className="icon-button"
                                onClick={() => {
                                  const finalText = useMultiVoiceBlocks
                                    ? chapterBlocks.map((b) => b.text).join('\n\n')
                                    : chapterText
                                  updateChapter(activeProject.id, chapter.id, {
                                    title: chapterTitle,
                                    text: finalText,
                                    voiceId: chapterVoiceId,
                                    blocks: useMultiVoiceBlocks ? chapterBlocks : undefined,
                                  })
                                  setEditingChapterId(null)
                                }}
                                aria-label="Save"
                              >
                                <Check size={14} />
                              </button>
                              <button type="button" className="icon-button" onClick={() => setEditingChapterId(null)} aria-label="Cancel">
                                <X size={14} />
                              </button>
                            </>
                          ) : (
                            <>
                              <button type="button" className="icon-button" onClick={() => moveChapter(activeProject.id, chapter.id, -1)} disabled={idx === 0} aria-label="Move chapter up">
                                <ArrowUp size={13} />
                              </button>
                              <button type="button" className="icon-button" onClick={() => moveChapter(activeProject.id, chapter.id, 1)} disabled={idx === activeProject.chapters.length - 1} aria-label="Move chapter down">
                                <ArrowDown size={13} />
                              </button>
                              <button
                                type="button"
                                className="icon-button"
                                onClick={() => {
                                  setEditingChapterId(chapter.id)
                                  setChapterTitle(chapter.title)
                                  setChapterText(chapter.text)
                                  setChapterVoiceId(chapter.voiceId)
                                  setChapterBlocks(chapter.blocks?.length ? chapter.blocks : [{ id: `blk_${Date.now()}`, voiceId: chapter.voiceId, text: chapter.text }])
                                  setUseMultiVoiceBlocks(Boolean(chapter.blocks?.length))
                                }}
                                aria-label="Edit"
                              >
                                <Edit size={14} />
                              </button>
                              <button type="button" className="icon-button danger" onClick={() => deleteChapter(activeProject.id, chapter.id)} aria-label="Delete">
                                <Trash2 size={14} />
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {editingChapterId === chapter.id && (
                        <div className="chapter-editor">
                          <div className="editor-toolbar" style={{ flexWrap: 'wrap', gap: 8 }}>
                            <select
                              value={chapterVoiceId}
                              onChange={(e) => setChapterVoiceId(e.target.value)}
                              className="select"
                              style={{ flex: '1 1 160px', minWidth: 0, maxWidth: '100%' }}
                            >
                              {allVoices.map((voice) => (
                                <option key={voice.id} value={voice.id}>{voice.name} ({voice.language})</option>
                              ))}
                            </select>
                            <button
                              type="button"
                              className={`button button-small ${useMultiVoiceBlocks ? 'button-dark' : 'button-ghost'}`}
                              onClick={() => {
                                if (!useMultiVoiceBlocks && chapterBlocks.length === 0) {
                                  setChapterBlocks([{ id: `blk_${Date.now()}`, voiceId: chapterVoiceId, text: chapterText }])
                                }
                                setUseMultiVoiceBlocks((v) => !v)
                              }}
                            >
                              <Users size={13} /> {useMultiVoiceBlocks ? 'Multi-Speaker Blocks ON' : 'Assign Voice Per Paragraph'}
                            </button>
                          </div>

                          {useMultiVoiceBlocks ? (
                            <div style={{ display: 'grid', gap: 8 }}>
                              {chapterBlocks.map((blk, bIdx) => (
                                <div key={blk.id} style={{ padding: 10, border: '1px solid var(--line)', borderRadius: 8, display: 'grid', gap: 6 }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                                    <span className="panel-subtle">Paragraph {bIdx + 1}</span>
                                    <select
                                      className="select"
                                      value={blk.voiceId}
                                      onChange={(e) =>
                                        setChapterBlocks((prev) => prev.map((b) => (b.id === blk.id ? { ...b, voiceId: e.target.value } : b)))
                                      }
                                    >
                                      {allVoices.map((v) => (
                                        <option key={v.id} value={v.id}>{v.name} ({v.language})</option>
                                      ))}
                                    </select>
                                    {chapterBlocks.length > 1 && (
                                      <button type="button" className="icon-button danger" onClick={() => setChapterBlocks((prev) => prev.filter((b) => b.id !== blk.id))}>
                                        <Trash2 size={12} />
                                      </button>
                                    )}
                                  </div>
                                  <textarea
                                    rows={3}
                                    className="chapter-textarea"
                                    value={blk.text}
                                    onChange={(e) =>
                                      setChapterBlocks((prev) => prev.map((b) => (b.id === blk.id ? { ...b, text: e.target.value } : b)))
                                    }
                                    placeholder="Paragraph speech…"
                                  />
                                </div>
                              ))}
                              <button
                                type="button"
                                className="button button-ghost button-small"
                                onClick={() => setChapterBlocks((prev) => [...prev, { id: `blk_${Date.now()}`, voiceId: chapterVoiceId, text: '' }])}
                              >
                                <Plus size={12} /> Add Paragraph Block
                              </button>
                            </div>
                          ) : (
                            <textarea
                              value={chapterText}
                              onChange={(e) => setChapterText(e.target.value)}
                              placeholder="Write your chapter content here…"
                              rows={8}
                              className="chapter-textarea"
                            />
                          )}

                          <div className="editor-actions">
                            <button
                              type="button"
                              className="button button-dark"
                              onClick={() => {
                                const finalText = useMultiVoiceBlocks
                                  ? chapterBlocks.map((b) => b.text).join('\n\n')
                                  : chapterText
                                updateChapter(activeProject.id, chapter.id, {
                                  title: chapterTitle,
                                  text: finalText,
                                  voiceId: chapterVoiceId,
                                  blocks: useMultiVoiceBlocks ? chapterBlocks : undefined,
                                })
                                setEditingChapterId(null)
                              }}
                            >
                              <Check size={14} /> Save Chapter
                            </button>
                            <button
                              type="button"
                              className="button button-ghost"
                              onClick={() => setEditingChapterId(null)}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}

                      {!editingChapterId && chapter.text && (
                        <div className="chapter-preview">
                          <p>{chapter.text.slice(0, 200)}{chapter.text.length > 200 ? '…' : ''}</p>
                          <div className="preview-actions">
                            {chapter.audioBlob ? (
                              <>
                                <button
                                  type="button"
                                  className="button button-small"
                                  onClick={() => playChapter(chapter.audioUrl!, chapter.id)}
                                  disabled={generatingChapterId === chapter.id}
                                >
                                  {playingChapterId === chapter.id ? <RotateCcw size={12} className="spinner" /> : <Play size={12} />}
                                  {playingChapterId === chapter.id ? 'Playing…' : 'Play'}
                                </button>
                                <button
                                  type="button"
                                  className="button button-small button-dark"
                                  onClick={() => downloadBlob(chapter.audioBlob!, `${slugify(activeProject.name)}-${slugify(chapter.title)}.${inferAudioExtension(chapter.audioBlob, 'mp3')}`)}
                                >
                                  <Download size={12} /> Download
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                className="button button-dark"
                                onClick={() => generateChapterAudio(activeProject.id, chapter.id)}
                                disabled={generatingChapterId === chapter.id || !chapter.text.trim()}
                              >
                                {generatingChapterId === chapter.id ? (
                                  <>
                                    <span className="spinner" aria-hidden="true" />
                                    Generating…
                                  </>
                                ) : (
                                  <>
                                    <Volume2 size={12} /> Generate Audio
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ))
                )}
                <button type="button" className="button button-ghost add-chapter-btn" onClick={() => addChapter(activeProject.id)}>
                  <Plus size={14} /> Add Chapter
                </button>
              </div>

              {activeProject.chapters.some((c) => c.audioBlob) && (
                <div className="project-export" style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span className="panel-subtle">Chapter gap (sec):</span>
                    <input
                      type="number"
                      min={0}
                      max={3}
                      step={0.1}
                      value={chapterGap}
                      onChange={(e) => setChapterGap(Number(e.target.value))}
                      className="config-input"
                      style={{ width: 70 }}
                    />
                  </label>
                  <button
                    type="button"
                    className="button button-lime"
                    onClick={() => void exportProject(activeProject)}
                  >
                    <Download size={14} /> Export Full Project (Single WAV)
                  </button>
                </div>
              )}

              {cloudProjects.length > 0 && (
                <div style={{ marginTop: 14, padding: 12, border: '1px solid var(--line)', borderRadius: 10 }}>
                  <span className="panel-label">ElevenLabs Cloud Studio Projects ({cloudProjects.length})</span>
                  <div style={{ display: 'grid', gap: 6, marginTop: 8 }}>
                    {cloudProjects.map((cp) => (
                      <div key={cp.project_id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong>{cp.name}</strong>
                        <span className="panel-subtle">{cp.state || 'ready'} · {cp.default_model_id}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="empty-state" style={{ height: '100%', minHeight: 400 }}>
              <BookOpen size={48} />
              <h3>Select or create a project</h3>
              <p>Choose a project from the sidebar or create a new one from a template (Audiobook, Podcast, Course).</p>
            </div>
          )}
        </main>
      </div>

      {/* Create Project Modal */}
      {showCreateModal && (
        <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Create New Project</h3>
            <input
              type="text"
              value={newProjectName}
              onChange={(e) => setNewProjectName(e.target.value)}
              placeholder="Project name (e.g., My Audiobook)"
              autoFocus
              className="modal-input"
              onKeyDown={(e) => e.key === 'Enter' && createProject()}
            />
            <div style={{ marginTop: 10 }}>
              <span className="panel-subtle">Project Template</span>
              <select
                className="select"
                style={{ width: '100%', marginTop: 4 }}
                value={newProjectTemplate}
                onChange={(e) => setNewProjectTemplate(e.target.value as NonNullable<Project['template']>)}
              >
                <option value="audiobook">Audiobook (Prologue + Chapter 1)</option>
                <option value="podcast">Podcast Episode (Intro, Discussion, Outro)</option>
                <option value="course">Course Lesson (Modules)</option>
                <option value="blank">Blank Project</option>
              </select>
            </div>
            <div className="modal-actions">
              <button type="button" className="button button-ghost" onClick={() => setShowCreateModal(false)}>Cancel</button>
              <button type="button" className="button button-dark" onClick={createProject} disabled={!newProjectName.trim()}>Create</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}