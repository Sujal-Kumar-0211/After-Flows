import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  ArrowUpRight,
  AudioLines,
  Bot,
  ChevronDown,
  Code2,
  FileAudio,
  Headphones,
  KeyRound,
  Languages,
  Library,
  Menu,
  Music2,
  SlidersHorizontal,
  Sparkles,
  Tag,
  WandSparkles,
  X,
} from 'lucide-react'
import { Logo } from '@/components/Logo'

const createLinks = [
  {
    to: '/studio?tool=tts',
    icon: AudioLines,
    label: 'Text to speech',
    description: 'Natural speech, streaming & dialogue.',
  },
  {
    to: '/studio?tool=voice-cloning',
    icon: Sparkles,
    label: 'Voice cloning',
    description: 'Clone a voice from audio with emotions.',
  },
  {
    to: '/studio?tool=voice-design',
    icon: WandSparkles,
    label: 'Voice design & remix',
    description: 'Shape or remix a voice from a prompt.',
  },
  {
    to: '/studio?tool=agents',
    icon: Bot,
    label: 'Voice agents',
    description: 'Build & test real-time voice agents.',
  },
  {
    to: '/studio?tool=workflows',
    icon: SlidersHorizontal,
    label: 'Workflows mixer',
    description: 'Layer voice, SFX and music on one timeline.',
  },
  {
    to: '/studio?tool=reader',
    icon: Headphones,
    label: 'Reader & Audio Native',
    description: 'Read articles aloud or embed players.',
  },
  {
    to: '/studio?tool=sfx',
    icon: Sparkles,
    label: 'Sound effects',
    description: 'Original effects & AI looping SFX.',
  },
  {
    to: '/studio?tool=music',
    icon: Music2,
    label: 'Music',
    description: 'Procedural scores & AI music plans.',
  },
]

const transformLinks = [
  {
    to: '/studio?tool=stt',
    icon: FileAudio,
    label: 'Speech to text',
    description: 'Live mic & Scribe v2 diarization.',
  },
  {
    to: '/studio?tool=forced-alignment',
    icon: FileAudio,
    label: 'Forced alignment',
    description: 'Word-level audio-to-text sync.',
  },
  {
    to: '/studio?tool=dubbing',
    icon: Languages,
    label: 'Dubbing',
    description: 'Multilingual voiceovers & transcript editor.',
  },
  {
    to: '/voices',
    icon: Library,
    label: 'Voice library',
    description: 'Open, custom & community shared voices.',
  },
  {
    to: '/settings',
    icon: KeyRound,
    label: 'API Providers & Keys',
    description: 'Connect 25+ AI providers, API keys & models.',
  },
]

export function Header() {
  const [productsOpen, setProductsOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const location = useLocation()
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setProductsOpen(false)
    setMobileOpen(false)
  }, [location.pathname, location.search])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setProductsOpen(false)
        setMobileOpen(false)
      }
    }
    const onPointerDown = (event: PointerEvent) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(event.target as Node)
      ) {
        setProductsOpen(false)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [])

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [mobileOpen])

  return (
    <>
      <header className={`site-header ${scrolled ? 'is-scrolled' : ''}`.trim()}>
        <div className="container header-inner">
          <Logo />

          <nav className="desktop-nav" aria-label="Primary navigation">
            <div className="nav-dropdown-wrap" ref={menuRef}>
              <button
                type="button"
                className={`nav-link nav-dropdown-trigger ${productsOpen ? 'is-open' : ''}`.trim()}
                aria-expanded={productsOpen}
                aria-controls="product-menu"
                onClick={() => setProductsOpen((open) => !open)}
              >
                Products <ChevronDown size={14} />
              </button>
              <div
                id="product-menu"
                className={`mega-menu ${productsOpen ? 'is-open' : ''}`.trim()}
              >
                <div className="mega-intro">
                  <span className="eyebrow">One studio. Every voice.</span>
                  <h2>Create sound that feels human.</h2>
                  <p>
                    Speech, design, sound and music. All local, all open, all
                    yours.
                  </p>
                  <Link className="text-link" to="/studio">
                    Open the studio <ArrowUpRight size={14} />
                  </Link>
                </div>
                <div className="mega-columns">
                  <div className="mega-column">
                    <p className="mega-label">Create</p>
                    {createLinks.map((item) => (
                      <Link className="mega-link" to={item.to} key={item.label}>
                        <span className="mega-icon">
                          <item.icon size={17} />
                        </span>
                        <span>
                          <strong>{item.label}</strong>
                          <small>{item.description}</small>
                        </span>
                      </Link>
                    ))}
                  </div>
                  <div className="mega-column">
                    <p className="mega-label">Transform & build</p>
                    {transformLinks.map((item) => (
                      <Link className="mega-link" to={item.to} key={item.label}>
                        <span className="mega-icon">
                          <item.icon size={17} />
                        </span>
                        <span>
                          <strong>{item.label}</strong>
                          <small>{item.description}</small>
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            <Link className="nav-link" to="/agents">
              Agents
            </Link>
            <Link className="nav-link" to="/api">
              API
            </Link>
            <Link className="nav-link" to="/pricing">
              Pricing
            </Link>
            <Link className="nav-link" to="/about">
              Company
            </Link>
            <Link className="nav-link" to="/settings">
              Settings
            </Link>
          </nav>

          <div className="header-actions">
            <Link className="button button-small button-dark header-cta" to="/studio">
              Open Studio <ArrowUpRight size={15} />
            </Link>
            <button
              type="button"
              className="mobile-menu-button"
              onClick={() => setMobileOpen((open) => !open)}
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </header>

      <div className={`mobile-menu ${mobileOpen ? 'is-open' : ''}`.trim()}>
        <div className="mobile-menu-inner">
          <p className="mobile-menu-label">Create</p>
          {createLinks.map((item) => (
            <Link className="mobile-menu-link" to={item.to} key={item.label}>
              <span className="mega-icon">
                <item.icon size={18} />
              </span>
              <span>
                <strong>{item.label}</strong>
                <small>{item.description}</small>
              </span>
            </Link>
          ))}
          <p className="mobile-menu-label">Transform & build</p>
          {transformLinks.map((item) => (
            <Link className="mobile-menu-link" to={item.to} key={item.label}>
              <span className="mega-icon">
                <item.icon size={18} />
              </span>
              <span>
                <strong>{item.label}</strong>
                <small>{item.description}</small>
              </span>
            </Link>
          ))}
          <div className="mobile-menu-secondary">
            <Link to="/settings">
              <KeyRound size={15} /> API Keys
            </Link>
            <Link to="/api">
              <Code2 size={15} /> API
            </Link>
            <Link to="/agents">
              <Bot size={15} /> Agents
            </Link>
            <Link to="/pricing">
              <Tag size={15} /> Pricing
            </Link>
          </div>
          <Link className="button button-dark mobile-cta" to="/studio">
            Open Studio <ArrowUpRight size={16} />
          </Link>
          <p className="mobile-menu-note">
            Free forever · No account · MIT licensed
          </p>
        </div>
      </div>
    </>
  )
}
