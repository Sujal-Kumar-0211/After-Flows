import type { ReactNode } from 'react'

type StudioHeaderProps = {
  eyebrow: string
  title: string
  description: string
  badge?: ReactNode
  actions?: ReactNode
}

export function StudioHeader({
  eyebrow,
  title,
  description,
  badge,
  actions,
}: StudioHeaderProps) {
  return (
    <div className="studio-tool-header">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {(badge || actions) && (
        <div className="studio-tool-header-side">
          {badge}
          {actions}
        </div>
      )}
    </div>
  )
}
