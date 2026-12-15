import { useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  AudioLines,
  BookOpen,
  Check,
  Code2,
  Copy,
  Gamepad2,
  Headphones,
  Heart,
  Languages,
  Lock,
  Megaphone,
  Mic2,
  Play,
  Scale,
  ShieldCheck,
  Sparkles,
  GraduationCap,
  Users,
  WandSparkles,
  Zap,
} from 'lucide-react'
import { Reveal } from '@/components/Reveal'
import { Waveform } from '@/components/Waveform'
import { TryVoiceDemo } from '@/components/home/TryVoiceDemo'
import { ProductShowcase } from '@/components/home/ProductShowcase'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useToast } from '@/components/ToastProvider'
import {
  featuredVoices,
  voiceCount,
  voiceLanguageCount,
} from '@/data/voices'
import { VoiceAvatar } from '@/components/VoiceAvatar'

const tickerItems = [
  'Text to speech',
  'Voice cloning',
  'Voice design',
  'Sound effects',
  'Music',
  'Dubbing',
  'Speech to text',
  'Voice library',
  'Browser API',
]

const useCases = [
  {
    icon: BookOpen,
    title: 'Audiobooks',
    copy: 'Give every chapter a voice that keeps people listening.',
    to: '/studio?tool=tts',
    className: 'use-case-book',
  },
  {
    icon: Megaphone,
    title: 'Campaigns',
    copy: 'Turn a headline into a spot people remember.',
    to: '/studio?tool=tts',
    className: 'use-case-ad',
  },
  {
    icon: Gamepad2,
    title: 'Characters',
    copy: 'Build a cast of voices for games and animation.',
    to: '/studio?tool=voice-design',
    className: 'use-case-game',
  },
  {
    icon: GraduationCap,
    title: 'Learning',
    copy: 'Make lessons clearer, warmer and easier to follow.',
    to: '/studio?tool=stt',
    className: 'use-case-learn',
  },
  {
    icon: Headphones,
    title: 'Podcasts',
    copy: 'Polish interviews, intros and trailers in one place.',
    to: '/studio?tool=music',
    className: 'use-case-podcast',
  },
  {
    icon: Users,
    title: 'Accessibility',
    copy: 'Give written ideas a voice more people can hear.',
    to: '/studio?tool=tts',
    className: 'use-case-access',
  },
]

const faqs = [
  {
    question: 'Is After Flows really free?',
    answer:
      'Yes. The studio is free to use, the code is MIT licensed, and there is no account, credit card or usage meter. If you self-host it, the only cost is your own hosting.',
  },
  {
    question: 'Do I need to sign up?',
    answer:
      'No. There is no login page, no email capture and no waitlist. Open the studio and start creating. Your work is saved in your browser, not on our server.',
  },
  {
    question: 'Where is my audio processed?',
    answer:
      'The instant voices run through your browser and operating system. The neural voice model runs on your device with WebAssembly. Sound effects and music are synthesized locally with the Web Audio API. Nothing is uploaded.',
  },
  {
    question: 'How does the free neural engine work?',
    answer:
      'After Flows uses the open-source Kokoro 82M model through Transformers.js. The first time you choose a neural voice, your browser downloads the model once and caches it. Everything after that runs locally.',
  },
  {
    question: 'Can I use the audio commercially?',
    answer:
      'Audio you synthesize with the open tools in After Flows is yours to use. Some device voices have their own operating-system or browser terms, so check those if you are using a platform voice in a commercial project. The open-source code is MIT licensed.',
  },
  {
    question: 'Is this an official ElevenLabs product?',
    answer:
      'No. After Flows is an independent open-source project inspired by the direction of modern voice tools. It is not affiliated with, endorsed by or connected to ElevenLabs. All branding, copy and code here are original.',
  },
]

const browserSnippet = `const line = new SpeechSynthesisUtterance(
  "The future sounds open."
);

line.rate = 1.05;
line.pitch = 1;
speechSynthesis.speak(line);`

const sdkSnippet = `import { speak } from "/sdk/after-flows.esm.js";

await speak("The future sounds open.", {
  voice: "aria",
  speed: 1.05,
  local: true
});`

const htmlSnippet = `<script type="module">
  import { speak } from "/sdk/after-flows.esm.js";

  await speak("Hello from the open web.", {
    voice: "nova",
    speed: 1,
    local: true
  });
</script>`

const codeSamples = [
  { id: 'browser', label: 'Browser API', code: browserSnippet },
  { id: 'sdk', label: 'After Flows SDK', code: sdkSnippet },
  { id: 'html', label: 'Script tag', code: htmlSnippet },
] as const

export function HomePage() {
  useDocumentTitle('The open voice studio')
  const { notify } = useToast()
  const [activeCode, setActiveCode] = useState<'browser' | 'sdk' | 'html'>(
    'browser',
  )
  const [copied, setCopied] = useState(false)

  const activeSample = codeSamples.find((sample) => sample.id === activeCode)!

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(activeSample.code)
      setCopied(true)
      notify('Code copied to clipboard')
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      notify('Your browser blocked clipboard access', 'error')
    }
  }

  return (
    <>
      <section className="hero">
        <div className="hero-glow hero-glow-one" aria-hidden="true" />
        <div className="hero-glow hero-glow-two" aria-hidden="true" />
        <div className="container hero-grid">
          <div className="hero-copy">
            <div className="hero-pill">
              <span className="hero-pill-dot" />
              The open voice platform
              <ArrowUpRight size={13} />
            </div>
            <h1>
              Every idea
              <br />
              deserves a <em>voice.</em>
            </h1>
            <p className="hero-lede">
              Create lifelike speech, design new voices, make original sound
              and transcribe the world around you. Free, local and open to
              everyone.
            </p>
            <div className="hero-actions">
              <Link className="button button-dark button-large" to="/studio">
                Open Studio <ArrowUpRight size={17} />
              </Link>
              <Link className="button button-ghost button-large" to="/studio?tool=voice-cloning">
                <span className="button-play">
                  <Sparkles size={13} />
                </span>
                Voice cloning
              </Link>
              <Link className="button button-ghost button-large" to="/voices">
                <span className="button-play">
                  <Play size={13} fill="currentColor" />
                </span>
                Explore voices
              </Link>
            </div>
            <div className="hero-checks">
              <span><Check size={14} /> No account</span>
              <span><Check size={14} /> MIT licensed</span>
            </div>
          </div>

          <div className="hero-art" aria-label="An abstract visualization of a voice in motion">
            <div className="hero-stage">
              <div className="hero-stage-top">
                <span className="stage-label">
                  <span className="status-dot" /> Live local preview
                </span>
                <span className="stage-icon"><AudioLines size={17} /></span>
              </div>
              <div className="orb-scene">
                <div className="orb-halo orb-halo-one" />
                <div className="orb-halo orb-halo-two" />
                <div className="orb-ring orb-ring-one" />
                <div className="orb-ring orb-ring-two" />
                <div className="orb-core">
                  <div className="orb-core-inner">
                    <Waveform bars={22} active color="#10100e" />
                  </div>
                </div>
                <span className="orb-chip orb-chip-one">
                  <Sparkles size={13} /> Expressive
                </span>
                <span className="orb-chip orb-chip-two">
                  <Lock size={13} /> On-device
                </span>
                <span className="orb-chip orb-chip-three">
                  <Languages size={13} /> {voiceLanguageCount} languages
                </span>
              </div>
              <div className="hero-stage-bottom">
                <div className="hero-mini-track">
                  <span className="hero-mini-avatar">AR</span>
                  <div>
                    <strong>Aria</strong>
                    <span>Warm narration · 0:12</span>
                  </div>
                </div>
                <div className="hero-mini-wave">
                  <Waveform bars={28} active color="#d7ff63" />
                </div>
                <span className="hero-mini-play"><Play size={12} fill="currentColor" /></span>
              </div>
            </div>
            <div className="floating-note floating-note-top">
              <span className="floating-icon"><WandSparkles size={15} /></span>
              <span><strong>Design a voice</strong><small>from a description</small></span>
            </div>
            <div className="floating-note floating-note-bottom">
              <span className="floating-icon floating-icon-lime"><Scale size={15} /></span>
              <span><strong>Free forever</strong><small>MIT licensed</small></span>
            </div>
          </div>
        </div>

        <div className="container hero-stats-wrap">
          <div className="hero-stats">
            <div><strong>{voiceCount}</strong><span>open voices</span></div>
            <div><strong>{voiceLanguageCount}</strong><span>languages</span></div>
            <div><strong>0</strong><span>accounts needed</span></div>
            <div><strong>100%</strong><span>local processing</span></div>
            <div className="hero-stats-note">
              <span className="status-dot" />
              Everything here is already yours.
            </div>
          </div>
        </div>
      </section>

      <div className="ticker" aria-hidden="true">
        <div className="ticker-track">
          {[...tickerItems, ...tickerItems].map((item, index) => (
            <span key={`${item}-${index}`}>
              {item} <i>✦</i>
            </span>
          ))}
        </div>
      </div>

      <TryVoiceDemo />

      <Reveal>
        <ProductShowcase />
      </Reveal>

      <section className="section studio-preview-section">
        <div className="container">
          <div className="section-heading section-heading-split">
            <div>
              <span className="eyebrow">Inside the studio</span>
              <h2>
                A whole audio workspace.
                <br />
                <em>No learning curve.</em>
              </h2>
            </div>
            <p>
              Write, direct, listen and export. Every tool lives in one calm
              workspace, with your projects saved locally and no account wall
              in sight.
            </p>
          </div>

          <Reveal>
            <div className="studio-mock-wrap">
              <div className="studio-mock">
                <div className="mock-topbar">
                  <div className="mock-dots"><i /><i /><i /></div>
                  <span className="mock-breadcrumb">Studio / Text to speech</span>
                  <span className="mock-local"><Lock size={11} /> local workspace</span>
                </div>
                <div className="mock-body">
                  <aside className="mock-sidebar">
                    <div className="mock-brand">
                      <span className="mock-brand-mark">AF</span>
                      <span>After Flows</span>
                    </div>
                    <span className="mock-side-label">Create</span>
                    <span className="mock-side-item is-active"><AudioLines size={13} /> Text to speech</span>
                    <span className="mock-side-item"><WandSparkles size={13} /> Voice design</span>
                    <span className="mock-side-item"><Sparkles size={13} /> Sound effects</span>
                    <span className="mock-side-item"><Mic2 size={13} /> Music</span>
                    <span className="mock-side-label">Transform</span>
                    <span className="mock-side-item"><FileTextIcon /> Speech to text</span>
                    <span className="mock-side-item"><Languages size={13} /> Dubbing</span>
                  </aside>
                  <div className="mock-main">
                    <div className="mock-main-head">
                      <div>
                        <span className="mock-eyebrow">Text to speech</span>
                        <strong>Untitled voiceover</strong>
                      </div>
                      <span className="mock-save">Saved locally <Check size={11} /></span>
                    </div>
                    <div className="mock-editor">
                      <p>
                        Some stories are heard before they are understood.
                        <br />
                        <span>This one starts with a voice.</span>
                      </p>
                      <div className="mock-cursor" />
                    </div>
                    <div className="mock-toolbar">
                      <span><strong>B</strong></span>
                      <span><em>I</em></span>
                      <span>U</span>
                      <span className="mock-divider" />
                      <span><Sparkles size={12} /> Add expression</span>
                    </div>
                    <div className="mock-player">
                      <button type="button" aria-label="Preview mock voiceover"><Play size={13} fill="currentColor" /></button>
                      <div className="mock-player-wave">
                        <Waveform bars={52} active color="#10100e" />
                      </div>
                      <span>0:12</span>
                    </div>
                  </div>
                  <aside className="mock-panel">
                    <span className="mock-panel-label">Voice</span>
                    <div className="mock-voice">
                      <span className="mock-voice-avatar">AR</span>
                      <div><strong>Aria</strong><span>Warm narration</span></div>
                      <span className="mock-voice-chevron">⌄</span>
                    </div>
                    <div className="mock-slider-group">
                      <span>Speed <b>1.0×</b></span>
                      <div className="mock-slider"><i style={{ width: '50%' }} /></div>
                    </div>
                    <div className="mock-slider-group">
                      <span>Stability <b>62%</b></span>
                      <div className="mock-slider"><i style={{ width: '62%' }} /></div>
                    </div>
                    <div className="mock-slider-group">
                      <span>Expression <b>84%</b></span>
                      <div className="mock-slider"><i style={{ width: '84%' }} /></div>
                    </div>
                    <button type="button" className="mock-generate"><Sparkles size={13} /> Generate</button>
                    <span className="mock-hint">Runs on your device</span>
                  </aside>
                </div>
              </div>
              <div className="studio-mock-glow" aria-hidden="true" />
              <div className="mock-floating-card mock-floating-one">
                <span className="mock-floating-icon"><Lock size={14} /></span>
                <span><strong>Private by default</strong><small>Your script never leaves the page</small></span>
              </div>
              <div className="mock-floating-card mock-floating-two">
                <span className="mock-floating-icon mock-floating-lime"><Zap size={14} /></span>
                <span><strong>Ready in a click</strong><small>No account. No waitlist.</small></span>
              </div>
            </div>
          </Reveal>
          <div className="section-cta">
            <Link className="button button-dark" to="/studio">
              Open the real studio <ArrowUpRight size={16} />
            </Link>
            <span>It is already running in this browser.</span>
          </div>
        </div>
      </section>

      <section className="section feature-section">
        <div className="container">
          <div className="section-heading">
            <span className="eyebrow">The open advantage</span>
            <h2>
              Less friction.
              <br />
              <em>More feeling.</em>
            </h2>
          </div>
          <div className="bento-grid">
            <Reveal className="bento-card bento-voices">
              <div className="bento-copy">
                <span className="card-kicker">Voices</span>
                <h3>{voiceCount} voices. {voiceLanguageCount} languages. One click.</h3>
                <p>
                  Find the right tone for a story, a product or a character. Then
                  make it yours.
                </p>
                <Link className="text-link" to="/voices">
                  Browse the library <ArrowUpRight size={14} />
                </Link>
              </div>
              <div className="bento-voice-stack">
                {featuredVoices.slice(0, 4).map((voice, index) => (
                  <div className="bento-voice" key={voice.id} style={{ '--stack': index } as CSSProperties}>
                    <VoiceAvatar voice={voice} size="md" />
                    <span><strong>{voice.name}</strong><small>{voice.tagline}</small></span>
                  </div>
                ))}
              </div>
            </Reveal>

            <Reveal className="bento-card bento-local" delay={60}>
              <div className="bento-local-icon"><ShieldCheck size={22} /></div>
              <span className="card-kicker">Local-first</span>
              <h3>Your words stay yours.</h3>
              <p>
                No uploads. No analytics on your script. The page works with the
                audio engine already on your device.
              </p>
              <div className="privacy-visual" aria-hidden="true">
                <span className="privacy-ring privacy-ring-one" />
                <span className="privacy-ring privacy-ring-two" />
                <span className="privacy-lock"><Lock size={18} /></span>
                <span className="privacy-pill">on-device</span>
              </div>
            </Reveal>

            <Reveal className="bento-card bento-export" delay={120}>
              <div className="bento-copy">
                <span className="card-kicker">Export</span>
                <h3>Press play. Then take it with you.</h3>
                <p>
                  Generate a downloadable WAV with the open neural engine, or
                  synthesize original sound effects and music with the Web Audio
                  API.
                </p>
              </div>
              <div className="export-file">
                <span className="export-icon"><AudioLines size={18} /></span>
                <div><strong>aria-take-01.wav</strong><span>24 kHz · 0:12</span></div>
                <span className="export-check"><Check size={13} /></span>
              </div>
              <div className="export-wave">
                <Waveform bars={54} color="#10100e" />
              </div>
            </Reveal>

            <Reveal className="bento-card bento-open" delay={180}>
              <span className="card-kicker">Open source</span>
              <h3>Free is a feature.</h3>
              <p>
                Read every line, fork every screen, self-host the whole thing.
                No lock-in dressed up as a subscription.
              </p>
              <div className="open-badges">
                <span><Scale size={14} /> MIT license</span>
                <span><Code2 size={14} /> Forkable</span>
                <span><Heart size={14} /> Yours</span>
              </div>
              <Link className="text-link" to="/about#open-source">
                Read the story <ArrowUpRight size={14} />
              </Link>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="section use-case-section">
        <div className="container">
          <div className="section-heading section-heading-split">
            <div>
              <span className="eyebrow">Made for every kind of story</span>
              <h2>
                What will you
                <br />
                <em>make people feel?</em>
              </h2>
            </div>
            <p>
              A voiceover is never just a voiceover. It is a welcome, a punchline,
              a lesson, a world. Start with a use case and make it yours.
            </p>
          </div>
          <div className="use-case-grid">
            {useCases.map((useCase, index) => (
              <Reveal key={useCase.title} delay={index * 45}>
                <Link className={`use-case-card ${useCase.className}`} to={useCase.to}>
                  <span className="use-case-icon"><useCase.icon size={20} /></span>
                  <div>
                    <h3>{useCase.title}</h3>
                    <p>{useCase.copy}</p>
                  </div>
                  <ArrowUpRight size={17} className="use-case-arrow" />
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section open-source-section" id="open-source">
        <div className="container">
          <Reveal>
            <div className="open-source-panel">
              <div className="open-source-copy">
                <span className="eyebrow eyebrow-dark">The open-source promise</span>
                <h2>
                  No accounts.
                  <br />
                  No paywall.
                  <br />
                  <em>No catch.</em>
                </h2>
                <p>
                  After Flows is a real, working voice studio built with open tools.
                  Use it in your browser, host it yourself, or take the code
                  apart and build the next thing. The only thing we ask is that
                  you make something worth hearing.
                </p>
                <div className="open-source-actions">
                  <Link className="button button-dark" to="/about#open-source">
                    How it is built <ArrowUpRight size={15} />
                  </Link>
                  <Link className="button button-outline-dark" to="/license">
                    View the license
                  </Link>
                </div>
              </div>
              <div className="open-source-visual">
                <div className="license-stamp">
                  <span className="license-stamp-top">MIT</span>
                  <span className="license-stamp-line" />
                  <span>open source</span>
                  <span>forever</span>
                </div>
                <div className="terminal-card">
                  <div className="terminal-top"><i /><i /><i /><span>~/after-flows</span></div>
                  <pre>
                    <code>
                      <span>$ git clone after-flows</span>{'\n'}
                      <span>$ npm install</span>{'\n'}
                      <span>$ npm run dev</span>{'\n\n'}
                      <span className="terminal-green">ready in 412ms</span>{'\n'}
                      <span className="terminal-muted">no sign-in required_</span>
                    </code>
                  </pre>
                </div>
                <div className="open-source-note">
                  <Lock size={14} />
                  <span>No tracking. No hidden cloud.</span>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="section api-section">
        <div className="container">
          <div className="api-layout">
            <div className="api-copy">
              <span className="eyebrow">For builders</span>
              <h2>
                A voice API
                <br />
                <em>without the invoice.</em>
              </h2>
              <p>
                Connect your API providers for studio voice cloning &amp; synthesis,
                or drop the After Flows browser SDK into any page with zero middleman servers.
              </p>
              <div className="api-feature-row">
                <div><span><Zap size={15} /></span><strong>Instant</strong><small>Native browser speed</small></div>
                <div><span><Lock size={15} /></span><strong>Private</strong><small>Nothing leaves the page</small></div>
                <div><span><Code2 size={15} /></span><strong>Open</strong><small>1.4 KB, MIT licensed</small></div>
              </div>
              <Link className="button button-dark" to="/api">
                Read the docs <ArrowUpRight size={15} />
              </Link>
            </div>
            <div className="api-code-panel">
              <div className="api-code-tabs" role="tablist" aria-label="API examples">
                {codeSamples.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    role="tab"
                    aria-selected={activeCode === sample.id}
                    className={activeCode === sample.id ? 'is-active' : ''}
                    onClick={() => setActiveCode(sample.id)}
                  >
                    {sample.label}
                  </button>
                ))}
                <button type="button" className="code-copy" onClick={copyCode}>
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <pre className="api-code-block">
                <code>{activeSample.code}</code>
              </pre>
              <div className="api-code-footer">
                <span><span className="status-dot" /> Direct client integration</span>
                <span>API &amp; SDK ready</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section faq-section">
        <div className="container faq-layout">
          <div className="faq-copy">
            <span className="eyebrow">Questions, answered</span>
            <h2>
              The fine print is
              <br />
              <em>just plain text.</em>
            </h2>
            <p>
              After Flows is designed to be understood. If something is still
              unclear, the code is open and the answers are short.
            </p>
            <Link className="text-link" to="/about">
              More about the project <ArrowUpRight size={14} />
            </Link>
          </div>
          <div className="faq-list">
            {faqs.map((faq) => (
              <details className="faq-item" key={faq.question}>
                <summary>
                  {faq.question}
                  <span className="faq-plus">+</span>
                </summary>
                <p>{faq.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="section final-cta-section">
        <div className="container">
          <div className="final-cta">
            <div className="final-cta-orb" aria-hidden="true" />
            <span className="eyebrow">Your turn</span>
            <h2>
              Make something
              <br />
              <em>worth hearing.</em>
            </h2>
            <p>
              The studio is open. The voices are ready. The only thing missing is
              your idea.
            </p>
            <div className="final-cta-actions">
              <Link className="button button-dark button-large" to="/studio">
                Open Studio <ArrowUpRight size={17} />
              </Link>
              <Link className="button button-ghost button-large" to="/voices">
                <Play size={13} fill="currentColor" /> Hear the voices
              </Link>
            </div>
            <span className="final-cta-note">
              No sign-up. No credit card. No fine print.
            </span>
          </div>
        </div>
      </section>
    </>
  )
}

function FileTextIcon() {
  return <FileTextGlyph />
}

function FileTextGlyph() {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M4 1.5h5l3 3v10H4v-13Z" stroke="currentColor" strokeWidth="1.2" />
      <path d="M9 1.5v3h3M6 7h4M6 9.5h4M6 12h2.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  )
}
