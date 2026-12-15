import { Link } from 'react-router-dom'

type LogoProps = {
  compact?: boolean
  className?: string
  to?: string
}

export function LogoMark({ className = '' }: { className?: string }) {
  return (
    <img
      src={`${import.meta.env.BASE_URL}AfterFlows.png`}
      alt="After Flows logo"
      className={`logo-mark ${className}`.trim()}
      width="40"
      height="40"
      loading="eager"
      decoding="async"
    />
  )
}

export function Logo({ compact = false, className = '', to = '/' }: LogoProps) {
  return (
    <Link
      to={to}
      className={`logo ${className}`.trim()}
      aria-label="After Flows home"
    >
      <LogoMark />
      {!compact && (
        <span className="logo-type">
          <span className="logo-word">After Flows</span>
        </span>
      )}
    </Link>
  )
}