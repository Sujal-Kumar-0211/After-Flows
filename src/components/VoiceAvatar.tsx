import type { CSSProperties } from 'react'
import type { Voice } from '@/data/voices'

type VoiceAvatarProps = {
  voice: Voice
  size?: 'sm' | 'md' | 'lg' | 'xl'
  active?: boolean
  className?: string
}

export function VoiceAvatar({
  voice,
  size = 'md',
  active = false,
  className = '',
}: VoiceAvatarProps) {
  return (
    <span
      className={`voice-avatar voice-avatar-${size} ${active ? 'is-active' : ''} ${className}`.trim()}
      style={{ '--avatar-gradient': voice.gradient } as CSSProperties}
      aria-hidden="true"
    >
      <span className="voice-avatar-initials">{voice.initials}</span>
      <span className="voice-avatar-wave">
        <i />
        <i />
        <i />
      </span>
    </span>
  )
}
