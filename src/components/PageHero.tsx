import type { ReactNode } from 'react'

type PageHeroProps = {
  eyebrow: string
  title: ReactNode
  description: string
  children?: ReactNode
  className?: string
}

export function PageHero({
  eyebrow,
  title,
  description,
  children,
  className = '',
}: PageHeroProps) {
  return (
    <section className={`page-hero ${className}`.trim()}>
      <div className="container page-hero-inner">
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>
        {children && <div className="page-hero-actions">{children}</div>}
      </div>
    </section>
  )
}
