import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowUpRight, Lock, Scale, Settings, Sparkles, X } from 'lucide-react'
import { Logo } from '@/components/Logo'
import {
  getStudioTool,
  studioNavGroups,
  type StudioToolId,
} from '@/data/studio'
import { studioIconMap } from '@/studio/icons'
import { useSettingsStore } from '@/stores/settings'

type StudioSidebarProps = {
  activeTool: StudioToolId
  onSelect: (id: StudioToolId) => void
  open: boolean
  onClose: () => void
}

export function StudioSidebar({
  activeTool,
  onSelect,
  open,
  onClose,
}: StudioSidebarProps) {
  const { workspaces, activeWorkspaceId } = useSettingsStore()
  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0]

  return (
    <>
      <div
        className={`studio-sidebar-scrim ${open ? 'is-open' : ''}`.trim()}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className={`studio-sidebar ${open ? 'is-open' : ''}`.trim()}>
        <div className="studio-sidebar-top">
          <Logo />
          <button
            type="button"
            className="studio-sidebar-close"
            onClick={onClose}
            aria-label="Close studio menu"
          >
            <X size={18} />
          </button>
        </div>

        <Link className="studio-workspace" to="/settings" title="Switch or manage workspaces">
          <span className="studio-workspace-icon"><Lock size={14} /></span>
          <div>
            <strong>{activeWorkspace?.name || 'Local workspace'}</strong>
            <span>{activeWorkspace?.description || 'Saved in this browser'}</span>
          </div>
          <span className="status-dot" />
        </Link>

        <nav className="studio-nav" aria-label="Studio tools">
          {studioNavGroups.map((group) => (
            <div className="studio-nav-group" key={group.label}>
              <span className="studio-nav-label">{group.label}</span>
              {group.ids.map((id) => {
                const tool = getStudioTool(id)
                const Icon = studioIconMap[tool.icon]
                return (
                  <button
                    type="button"
                    key={id}
                    className={`studio-nav-item ${activeTool === id ? 'is-active' : ''}`.trim()}
                    onClick={() => onSelect(id)}
                    aria-current={activeTool === id ? 'page' : undefined}
                  >
                    <span className="studio-nav-icon">
                      <Icon size={16} />
                    </span>
                    <span>{tool.label}</span>
                    {activeTool === id && <span className="studio-nav-active-dot" />}
                  </button>
                )
              })}
            </div>
          ))}
        </nav>

        <div className="studio-sidebar-bottom">
          <div className="studio-sidebar-promo">
            <span className="studio-sidebar-promo-icon"><Sparkles size={15} /></span>
            <div>
              <strong>Free forever</strong>
              <span>No account. No credits.</span>
            </div>
          </div>
          <Link className="studio-sidebar-link" to="/">
            <ArrowLeft size={14} /> Back to After Flows
          </Link>
          <Link className="studio-sidebar-link" to="/license">
            <Scale size={14} /> MIT license <ArrowUpRight size={12} />
          </Link>
          <Link className="studio-sidebar-link" to="/settings">
            <Settings size={14} /> Settings <ArrowUpRight size={12} />
          </Link>
        </div>
      </aside>
    </>
  )
}
