import { ArrowUpRight, Heart, Play, Square } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Voice } from '@/data/voices'
import { getVoiceCategories } from '@/data/voices'
import { VoiceAvatar } from '@/components/VoiceAvatar'

type VoiceCardProps = {
  voice: Voice
  playing?: boolean
  onPreview?: () => void
  favorite?: boolean
  onFavorite?: () => void
  index?: number
}

export function VoiceCard({
  voice,
  playing = false,
  onPreview,
  favorite = false,
  onFavorite,
  index = 0,
}: VoiceCardProps) {
  const categories = getVoiceCategories(voice)
  const isCustom = 'custom' in voice && Boolean(voice.custom)

  return (
    <article
      className={`voice-card ${playing ? 'is-playing' : ''}`.trim()}
      style={{ animationDelay: `${Math.min(index * 35, 320)}ms` }}
    >
      <div className="voice-card-top">
        <VoiceAvatar voice={voice} size="lg" active={playing} />
        <div className="voice-card-actions">
          {onFavorite && (
            <button
              type="button"
              className={`icon-button voice-favorite ${favorite ? 'is-favorite' : ''}`.trim()}
              onClick={onFavorite}
              aria-label={favorite ? `Remove ${voice.name} from favorites` : `Favorite ${voice.name}`}
              aria-pressed={favorite}
            >
              <Heart size={15} fill={favorite ? 'currentColor' : 'none'} />
            </button>
          )}
          <button
            type="button"
            className={`voice-preview ${playing ? 'is-playing' : ''}`.trim()}
            onClick={onPreview}
            aria-label={playing ? `Stop ${voice.name}` : `Preview ${voice.name}`}
            aria-pressed={playing}
          >
            {playing ? (
              <Square size={13} fill="currentColor" />
            ) : (
              <Play size={13} fill="currentColor" />
            )}
          </button>
        </div>
      </div>

      <div className="voice-card-body">
        <div className="voice-name-row">
          <h3>{voice.name}</h3>
          {isCustom && <span className="mini-badge">Designed</span>}
        </div>
        <p className="voice-tagline">{voice.tagline}</p>
        <div className="voice-meta">
          <span>
            {voice.flag} {voice.language}
          </span>
          <span>{categories[0]}</span>
        </div>
      </div>

      <div className="voice-card-footer">
        <span className="voice-tags">
          {categories.slice(0, 2).map((category) => (
            <span key={category}>{category}</span>
          ))}
        </span>
        <Link
          className="voice-use"
          to={`/studio?tool=tts&voice=${voice.id}`}
          aria-label={`Use ${voice.name} in the studio`}
        >
          Use voice <ArrowUpRight size={14} />
        </Link>
      </div>
    </article>
  )
}
