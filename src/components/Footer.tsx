import { Link } from 'react-router-dom'
import { ArrowUpRight, Download, Heart, Scale } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { APP_VERSION, getApkDownloadUrl, isNativeAndroid } from '@/lib/release'

const footerColumns = [
  {
    title: 'Create',
    links: [
      { label: 'Text to speech', to: '/studio?tool=tts' },
      { label: 'Voice cloning', to: '/studio?tool=voice-cloning' },
      { label: 'Voice design', to: '/studio?tool=voice-design' },
      { label: 'Sound effects', to: '/studio?tool=sfx' },
      { label: 'Music', to: '/studio?tool=music' },
    ],
  },
  {
    title: 'Transform',
    links: [
      { label: 'Speech to text', to: '/studio?tool=stt' },
      { label: 'Dubbing', to: '/studio?tool=dubbing' },
      { label: 'Voice library', to: '/voices' },
      { label: 'API Keys & Settings', to: '/settings' },
      { label: 'Browser API', to: '/api' },
    ],
  },
  {
    title: 'Project',
    links: [
      { label: 'About After Flows', to: '/about' },
      { label: 'Pricing', to: '/pricing' },
      { label: 'Agents', to: '/agents' },
      { label: 'License', to: '/license' },
    ],
  },
  {
    title: 'Small print',
    links: [
      { label: 'Privacy', to: '/privacy' },
      { label: 'Terms', to: '/terms' },
      { label: 'Open source', to: '/about#open-source' },
      { label: 'Credits', to: '/about#credits' },
    ],
  },
]

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-top">
          <div className="footer-brand">
            <Logo />
            <p>
              A voice studio for everyone. Open source, local-first and free
              forever.
            </p>
            <div className="footer-badges">
              <span>
                <Scale size={14} /> MIT licensed
              </span>
              <span>
                <Heart size={14} /> Built in the open
              </span>
            </div>
          </div>
          <div className="footer-grid">
            {footerColumns.map((column) => (
              <div className="footer-column" key={column.title}>
                <h3>{column.title}</h3>
                {column.links.map((link) => (
                  <Link to={link.to} key={link.label}>
                    {link.label}
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </div>

        <div className="footer-cta-row">
          <div>
            <p className="footer-kicker">Your next idea is already speaking.</p>
            <h2>Make something worth hearing.</h2>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {!isNativeAndroid() && (
              <a
                className="button button-outline"
                href={getApkDownloadUrl()}
                target="_blank"
                rel="noreferrer"
                style={{ borderColor: 'rgba(255,253,247,0.28)', color: 'var(--white)' }}
              >
                <Download size={15} /> Download APK ({APP_VERSION})
              </a>
            )}
            <Link className="button button-light" to="/studio">
              Open Studio <ArrowUpRight size={16} />
            </Link>
          </div>
        </div>

        <div className="footer-bottom">
          <p>© 2026 After Flows. The open voice platform.</p>
          <p>
            Independent open-source project. Not affiliated with or endorsed by
            ElevenLabs.
          </p>
          <p>Built with React, Web Audio and the open web.</p>
        </div>
      </div>
    </footer>
  )
}
