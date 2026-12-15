import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  Check,
  Code2,
  Download,
  Heart,
  Lock,
  Scale,
  ShieldCheck,
  Sparkles,
  Server,
  Users,
  WandSparkles,
} from 'lucide-react'
import { PageHero } from '@/components/PageHero'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { APP_VERSION, getApkDownloadUrl, isNativeAndroid } from '@/lib/release'

const principles = [
  {
    icon: Lock,
    title: 'Local by default',
    copy: 'Your words and audio are processed in your browser. We do not need a copy of your script to make the studio work.',
  },
  {
    icon: Scale,
    title: 'Open by design',
    copy: 'The code is MIT licensed. Read it, change it, host it, or build a completely different product on top of it.',
  },
  {
    icon: Heart,
    title: 'Free without theatre',
    copy: 'No trial timer, no “free tier” that quietly becomes a paywall. The free version is the full version.',
  },
  {
    icon: Users,
    title: 'Human first',
    copy: 'No fake endorsements, no cloned voices without consent, no dark patterns. The interface should feel like a tool, not a trap.',
  },
]

const credits = [
  ['React', 'https://react.dev'],
  ['Vite', 'https://vite.dev'],
  ['TypeScript', 'https://www.typescriptlang.org'],
  ['Lucide', 'https://lucide.dev'],
  ['Kokoro-js', 'https://github.com/hexgrad/kokoro'],
  ['Transformers.js', 'https://huggingface.co/docs/transformers.js'],
  ['ONNX Runtime Web', 'https://onnxruntime.ai'],
  ['Manrope', 'https://fonts.google.com/specimen/Manrope'],
  ['Newsreader', 'https://fonts.google.com/specimen/Newsreader'],
]

export function AboutPage() {
  useDocumentTitle('About')

  return (
    <>
      <PageHero
        eyebrow="About After Flows"
        title={
          <>
            The web already
            <br />
            has a <em>voice.</em>
          </>
        }
        description="After Flows is an independent, open-source voice studio built on tools the browser already has. It is a small attempt to make expressive audio feel accessible, private and genuinely free."
      >
        <Link className="button button-dark" to="/studio">
          Open the studio <ArrowUpRight size={16} />
        </Link>
        {!isNativeAndroid() && (
          <a
            className="button button-ghost"
            href={getApkDownloadUrl()}
            target="_blank"
            rel="noreferrer"
          >
            <Download size={15} /> Download APK ({APP_VERSION})
          </a>
        )}
        <Link className="button button-ghost" to="/license">
          <Scale size={15} /> Read the MIT license
        </Link>
      </PageHero>

      <section className="section about-story-section">
        <div className="container about-story">
          <div className="about-story-lead">
            <span className="eyebrow">Why this exists</span>
            <h2>
              Voice tools became
              <br />
              <em>very good.</em>
              <br />
              Then very expensive.
            </h2>
          </div>
          <div className="about-story-copy">
            <p>
              Modern voice AI can make a sentence feel like a performance. It can
              give a small team the sound of a studio, a teacher a second voice,
              and a story a life outside the page. That is worth celebrating.
            </p>
            <p>
              What is not worth celebrating is how much of it sits behind an
              account wall, a credit counter and a pricing page designed to be
              confusing. The most interesting part of the technology is often
              hidden from the people who could use it most.
            </p>
            <p>
              After Flows is a different starting point: a complete voice studio that
              runs in the browser, uses open models and native web APIs, and asks
              for nothing before you press play. It is not a copy of another
              product. It is an original interface built around the same human
              need: to make something that sounds alive.
            </p>
            <div className="about-callout">
              <ShieldCheck size={19} />
              <p>
                After Flows is independent and not affiliated with, endorsed by or
                connected to ElevenLabs. All branding, interface design and copy
                in this project are original.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="section principles-section">
        <div className="container">
          <div className="section-heading">
            <span className="eyebrow">What we believe</span>
            <h2>
              Four principles.
              <br />
              <em>No fine print.</em>
            </h2>
          </div>
          <div className="principles-grid">
            {principles.map((principle, index) => (
              <div className="principle-card" key={principle.title}>
                <span className="principle-number">0{index + 1}</span>
                <span className="principle-icon"><principle.icon size={19} /></span>
                <h3>{principle.title}</h3>
                <p>{principle.copy}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section how-section" id="open-source">
        <div className="container">
          <div className="section-heading section-heading-split">
            <div>
              <span className="eyebrow">Open source, in practice</span>
              <h2>
                Every line is
                <br />
                <em>in the room.</em>
              </h2>
            </div>
            <p>
              The source code, the design system and the browser SDK are all
              here. There is no proprietary black box in the critical path. If
              something feels wrong, you can inspect it, change it and ship your
              own version.
            </p>
          </div>
          <div className="open-source-detail-grid">
            <div className="open-source-detail-card">
              <span className="card-icon"><Code2 size={18} /></span>
              <h3>MIT licensed</h3>
              <p>
                Use it commercially, modify it, distribute it. Keep the copyright
                notice and you are good to go.
              </p>
              <Link className="text-link" to="/license">
                Read the license <ArrowUpRight size={14} />
              </Link>
            </div>
            <div className="open-source-detail-card">
              <span className="card-icon"><Server size={18} /></span>
              <h3>Static by default</h3>
              <p>
                Build once, deploy the <code>dist/</code> folder anywhere. No
                database, no auth service, no required server.
              </p>
              <a className="text-link" href="#self-host">
                Self-host steps <ArrowUpRight size={14} />
              </a>
            </div>
            <div className="open-source-detail-card">
              <span className="card-icon"><WandSparkles size={18} /></span>
              <h3>Open models</h3>
              <p>
                The neural voice uses Kokoro-js through Transformers.js. The model
                is fetched once and cached by your browser.
              </p>
              <a
                className="text-link"
                href="https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX"
                target="_blank"
                rel="noreferrer"
              >
                View the model <ArrowUpRight size={14} />
              </a>
            </div>
          </div>

          <div className="self-host-card" id="self-host">
            <div className="self-host-copy">
              <span className="eyebrow">Self-host in minutes</span>
              <h2>Your domain. Your rules.</h2>
              <p>
                After Flows has no backend to configure. Install, build and put the
                static output behind any web server. The only thing you need to
                pay for is the hosting you choose.
              </p>
              <div className="self-host-points">
                <span><Check size={14} /> Bring your own API keys</span>
                <span><Check size={14} /> Web &amp; Android APK</span>
                <span><Check size={14} /> No account wall</span>
              </div>
            </div>
            <div className="self-host-code">
              <div className="self-host-code-top"><span>terminal</span><span>~/after-flows</span></div>
              <pre><code>{`npm install
npm run build

# deploy dist/ to any static host`}</code></pre>
            </div>
          </div>
        </div>
      </section>

      <section className="section credits-section" id="credits">
        <div className="container credits-layout">
          <div>
            <span className="eyebrow">Standing on shoulders</span>
            <h2>
              Built with open
              <br />
              <em>tools and people.</em>
            </h2>
            <p>
              After Flows would not exist without the open web, open-source software
              and the researchers who made local voice models possible. These are
              the projects doing the quiet work underneath.
            </p>
          </div>
          <div className="credits-list">
            {credits.map(([name, url]) => (
              <a
                className="credit-link"
                href={url}
                target="_blank"
                rel="noreferrer"
                key={name}
              >
                {name} <ArrowUpRight size={13} />
              </a>
            ))}
          </div>
        </div>
      </section>

      <section className="section not-doing-section">
        <div className="container">
          <div className="not-doing-card">
            <div className="not-doing-head">
              <span className="eyebrow eyebrow-dark">The honest part</span>
              <h2>What After Flows does not do.</h2>
            </div>
            <div className="not-doing-list">
              <p><span>01</span> It never clones voices in secret or without consent — Voice Cloning is strictly opt-in via your own API provider and samples.</p>
              <p><span>02</span> It does not have a login page, an email list or a hidden account tier.</p>
              <p><span>03</span> It does not upload your script to an After Flows middleman server — keys and requests stay local or go directly to your chosen provider.</p>
              <p><span>04</span> It does not claim to be affiliated with ElevenLabs or any other company.</p>
            </div>
            <Link className="button button-light" to="/studio">
              <Sparkles size={15} /> Use the honest version
            </Link>
          </div>
        </div>
      </section>

      <section className="section about-cta-section">
        <div className="container">
          <div className="about-cta">
            <h2>Make something that sounds like you.</h2>
            <p>The studio is open. The code is open. The rest is up to you.</p>
            <Link className="button button-dark button-large" to="/studio">
              Open Studio <ArrowUpRight size={17} />
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}
