import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  Check,
  Code2,
  Heart,
  Infinity as InfinityIcon,
  Lock,
  Scale,
  Server,
  Sparkles,
} from 'lucide-react'
import { PageHero } from '@/components/PageHero'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { voiceCount, voiceLanguageCount } from '@/data/voices'

const included = [
  'Text to speech with downloadable WAV',
  `All ${voiceCount} open voices across ${voiceLanguageCount} languages`,
  'Voice design presets',
  'Sound effect synthesis',
  'Original music generation',
  'Live speech to text',
  'Script-based dubbing studio',
  'Local project history',
  'No account, credits or usage meter',
  'MIT-licensed source code',
]

const pricingFaqs = [
  {
    q: 'Why is it free?',
    a: 'Because the heavy lifting happens on your device. There is no inference bill for us to pass on, no account database to maintain and no growth target to satisfy. The project is open source, so the free version is the whole version.',
  },
  {
    q: 'What happens if I self-host?',
    a: 'You get the same app. Host it on any static host, point a domain at it and you are done. The only cost is the hosting you choose. The MIT license lets you modify it, rebrand it and build on it.',
  },
  {
    q: 'Are there limits?',
    a: 'The browser and your device are the limits. The instant voice engine has no character counter. The open neural engine works best under 520 characters per generation because it runs locally. Sound effects and music are generated in real time.',
  },
  {
    q: 'Will there ever be a paid tier?',
    a: 'The core studio is designed to stay free and open. If the project grows, any optional hosted services would be clearly separate and never required to use the open studio.',
  },
]

export function PricingPage() {
  useDocumentTitle('Pricing')

  return (
    <>
      <PageHero
        eyebrow="Simple pricing"
        title={
          <>
            Free forever.
            <br />
            <em>No asterisk.</em>
          </>
        }
        description="One plan. Every tool. No account, no credit card, no trial clock. The open voice studio is yours to use, fork and share."
      >
        <Link className="button button-dark" to="/studio">
          Start creating <ArrowUpRight size={16} />
        </Link>
        <Link className="button button-ghost" to="/about">
          <Scale size={15} /> Read the license
        </Link>
      </PageHero>

      <section className="section pricing-section">
        <div className="container">
          <div className="pricing-grid">
            <div className="price-card price-card-main">
              <div className="price-card-top">
                <span className="price-badge"><Sparkles size={13} /> The whole studio</span>
                <span className="price-local"><Lock size={12} /> local-first</span>
              </div>
              <h2>Open Studio</h2>
              <div className="price-amount">
                <span>$</span>0
                <small>forever</small>
              </div>
              <p className="price-description">
                Everything After Flows can do, available immediately in your browser.
              </p>
              <Link className="button button-lime price-cta" to="/studio">
                Open Studio <ArrowUpRight size={16} />
              </Link>
              <span className="price-note">No sign-up required.</span>
              <div className="price-includes">
                <span className="price-includes-label">Included</span>
                {included.map((item) => (
                  <span className="price-check" key={item}>
                    <Check size={14} /> {item}
                  </span>
                ))}
              </div>
            </div>

            <div className="price-side-stack">
              <div className="price-side-card">
                <div className="price-side-icon"><Server size={20} /></div>
                <h3>Self-host</h3>
                <div className="price-side-amount">$0 <span>+ your hosting</span></div>
                <p>
                  Clone the repo, run one command and put the studio on your own
                  domain. No license fees. No seat limits.
                </p>
                <Link className="text-link" to="/about#self-host">
                  See the setup <ArrowUpRight size={14} />
                </Link>
              </div>
              <div className="price-side-card price-side-lime">
                <div className="price-side-icon"><InfinityIcon size={20} /></div>
                <h3>No usage meter</h3>
                <p>
                  Your device does the work. There are no characters to count,
                  credits to buy or invoices waiting at the end of the month.
                </p>
                <span className="price-side-stamp"><Heart size={13} /> open by design</span>
              </div>
            </div>
          </div>

          <div className="pricing-values">
            <div><Lock size={18} /><strong>Private</strong><span>Audio is processed locally, not uploaded to a queue.</span></div>
            <div><Scale size={18} /><strong>MIT licensed</strong><span>Read, modify and self-host the code without permission.</span></div>
            <div><Code2 size={18} /><strong>No lock-in</strong><span>Take your audio, your projects and the code with you.</span></div>
            <div><Heart size={18} /><strong>Free is a feature</strong><span>Not a trial, not a teaser, not a funnel.</span></div>
          </div>
        </div>
      </section>

      <section className="section pricing-faq-section">
        <div className="container faq-layout">
          <div className="faq-copy">
            <span className="eyebrow">Pricing questions</span>
            <h2>
              The economics of
              <br />
              <em>open tools.</em>
            </h2>
            <p>
              No dark patterns, no surprise renewal, no “contact sales” maze. If
              you understand the browser, you understand the business model.
            </p>
            <Link className="text-link" to="/about">
              Why we built it this way <ArrowUpRight size={14} />
            </Link>
          </div>
          <div className="faq-list">
            {pricingFaqs.map((faq) => (
              <details className="faq-item" key={faq.q}>
                <summary>
                  {faq.q}
                  <span className="faq-plus">+</span>
                </summary>
                <p>{faq.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="section final-cta-section">
        <div className="container">
          <div className="final-cta final-cta-small">
            <span className="eyebrow">Still zero</span>
            <h2>
              The price is not
              <br />
              <em>going up.</em>
            </h2>
            <p>Open the studio and make something worth hearing.</p>
            <Link className="button button-dark button-large" to="/studio">
              Open Studio <ArrowUpRight size={17} />
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}
