import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowUpRight,
  ChevronRight,
  KeyRound,
  Lock,
  Menu,
  Sparkles,
} from 'lucide-react'
import { Logo } from '@/components/Logo'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import {
  getStudioTool,
  studioTools,
  type StudioToolId,
} from '@/data/studio'
import { StudioSidebar } from '@/studio/StudioSidebar'
import { TextToSpeech } from '@/studio/TextToSpeech'
import { VoiceDesign } from '@/studio/VoiceDesign'
import { VoiceCloningStudio } from '@/studio/VoiceCloningStudio'
import { SpeechToSpeechStudio } from '@/studio/SpeechToSpeechStudio'
import { ProjectsStudio } from '@/studio/ProjectsStudio'
import { SoundEffects } from '@/studio/SoundEffects'
import { MusicStudio } from '@/studio/MusicStudio'
import { SpeechToText } from '@/studio/SpeechToText'
import { ForcedAlignmentStudio } from '@/studio/ForcedAlignmentStudio'
import { DubbingStudio } from '@/studio/DubbingStudio'
import { StudioVoices } from '@/studio/StudioVoices'
import { StudioProjects } from '@/studio/StudioProjects'
import { WorkflowsStudio } from '@/studio/WorkflowsStudio'
import { AgentsStudio } from '@/studio/AgentsStudio'
import { ReaderStudio } from '@/studio/ReaderStudio'

const isStudioTool = (value: string | null): value is StudioToolId =>
  Boolean(value) && studioTools.some((tool) => tool.id === value)

export function StudioPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const rawTool = searchParams.get('tool')
  const activeTool: StudioToolId = isStudioTool(rawTool) ? rawTool : 'tts'
  const tool = getStudioTool(activeTool)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  useDocumentTitle(`${tool.label} · Studio`)

  useEffect(() => {
    setSidebarOpen(false)
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [activeTool])

  useEffect(() => {
    document.body.classList.add('studio-body')
    return () => document.body.classList.remove('studio-body')
  }, [])

  const selectTool = (id: StudioToolId) => {
    setSearchParams({ tool: id })
  }

  return (
    <div className="studio-shell">
      <StudioSidebar
        activeTool={activeTool}
        onSelect={selectTool}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="studio-frame">
        <header className="studio-topbar">
          <div className="studio-topbar-left">
            <button
              type="button"
              className="studio-menu-button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open studio menu"
            >
              <Menu size={19} />
            </button>
            <span className="studio-topbar-mobile-logo">
              <Logo compact />
            </span>
            <div className="studio-breadcrumb">
              <span>Studio</span>
              <ChevronRight size={13} />
              <strong>{tool.label}</strong>
            </div>
          </div>
          <div className="studio-topbar-right">
            <span className="studio-local-pill">
              <Lock size={12} /> Local only
            </span>
            <span className="studio-free-pill">
              <Sparkles size={12} /> Free forever
            </span>
            <Link className="studio-settings-link" to="/settings">
              <KeyRound size={14} /> API Keys
            </Link>
            <Link className="studio-exit-link" to="/">
              Exit <ArrowUpRight size={14} />
            </Link>
          </div>
        </header>

        <nav className="studio-quick-bar" aria-label="Quick studio tool switcher">
          {(
            [
              { id: 'tts', label: 'Text to speech' },
              { id: 'voice-cloning', label: 'Voice cloning' },
              { id: 'voice-design', label: 'Voice design' },
              { id: 'voices', label: 'Voices' },
              { id: 'stt', label: 'Speech to text' },
              { id: 'sfx', label: 'Sound effects' },
              { id: 'dubbing', label: 'Dubbing' },
              { id: 'music', label: 'Music' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              className={`studio-quick-pill ${activeTool === item.id ? 'is-active' : ''}`.trim()}
              onClick={() => selectTool(item.id)}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            className="studio-quick-pill"
            onClick={() => setSidebarOpen(true)}
          >
            All tools...
          </button>
        </nav>

        <main className="studio-main" key={activeTool}>
          {activeTool === 'tts' && <TextToSpeech />}
          {activeTool === 'voice-design' && <VoiceDesign />}
          {activeTool === 'voice-cloning' && <VoiceCloningStudio />}
          {activeTool === 'projects' && <ProjectsStudio />}
          {activeTool === 'workflows' && <WorkflowsStudio />}
          {activeTool === 'agents' && <AgentsStudio />}
          {activeTool === 'reader' && <ReaderStudio />}
          {activeTool === 'speech-to-speech' && <SpeechToSpeechStudio initialMode="speech-to-speech" />}
          {activeTool === 'audio-isolation' && <SpeechToSpeechStudio initialMode="audio-isolation" />}
          {activeTool === 'sfx' && <SoundEffects />}
          {activeTool === 'music' && <MusicStudio />}
          {activeTool === 'stt' && <SpeechToText />}
          {activeTool === 'forced-alignment' && <ForcedAlignmentStudio />}
          {activeTool === 'dubbing' && <DubbingStudio />}
          {activeTool === 'voices' && <StudioVoices />}
          {activeTool === 'history' && <StudioProjects />}
        </main>
      </div>
    </div>
  )
}
