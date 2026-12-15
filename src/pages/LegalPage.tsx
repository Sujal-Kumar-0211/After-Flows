import { Link } from 'react-router-dom'
import { ArrowUpRight, Scale, ShieldCheck } from 'lucide-react'
import { PageHero } from '@/components/PageHero'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

type LegalKind = 'license' | 'privacy' | 'terms'

const licenseText = `MIT License

Copyright (c) 2026 After Flows contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`

const legalContent = {
  license: {
    title: 'MIT licensed. / Truly open.',
    eyebrow: 'License',
    description:
      'After Flows is free software. You can use it, change it, share it and build on it — including commercially — as long as the copyright notice and permission notice stay with the code.',
    icon: Scale,
  },
  privacy: {
    title: 'Your voice stays / in your browser.',
    eyebrow: 'Privacy',
    description:
      'After Flows is designed to work without collecting your scripts, your audio or your identity. This page explains exactly what is stored and where.',
    icon: ShieldCheck,
  },
  terms: {
    title: 'Free software. / Clear expectations.',
    eyebrow: 'Terms',
    description:
      'The short version: use the studio respectfully, do not impersonate people, and understand that this open-source project is provided as-is.',
    icon: Scale,
  },
}

export function LegalPage({ kind }: { kind: LegalKind }) {
  const content = legalContent[kind]
  useDocumentTitle(content.eyebrow)
  const Icon = content.icon

  return (
    <>
      <PageHero
        eyebrow={content.eyebrow}
        title={
          <>
            {content.title.split(' / ')[0]}
            <br />
            <em>{content.title.split(' / ')[1]}</em>
          </>
        }
        description={content.description}
      >
        <span className="legal-hero-badge">
          <Icon size={15} /> Last updated November 2026
        </span>
      </PageHero>

      <section className="section legal-section">
        <div className="container legal-layout">
          <aside className="legal-sidebar">
            <span className="docs-sidebar-label">Legal</span>
            <Link className={kind === 'license' ? 'is-active' : ''} to="/license">License</Link>
            <Link className={kind === 'privacy' ? 'is-active' : ''} to="/privacy">Privacy</Link>
            <Link className={kind === 'terms' ? 'is-active' : ''} to="/terms">Terms</Link>
            <Link to="/about">About the project</Link>
          </aside>

          <div className="legal-content">
            {kind === 'license' && (
              <>
                <div className="legal-block">
                  <h2>You are free to build.</h2>
                  <p>
                    After Flows is released under the MIT License. That means you can
                    use the code in a personal or commercial project, modify it,
                    merge it with other software, publish it and sell it. You do
                    not need to ask permission.
                  </p>
                  <p>
                    The only condition is that the copyright notice and this
                    permission notice are included in all copies or substantial
                    portions of the software. The software is provided without
                    warranty.
                  </p>
                </div>
                <div className="license-block">
                  <div className="license-block-head">
                    <span>LICENSE</span>
                    <a href={`${import.meta.env.BASE_URL}LICENSE`} download>Download <ArrowUpRight size={13} /></a>
                  </div>
                  <pre><code>{licenseText}</code></pre>
                </div>
                <div className="legal-block">
                  <h2>Third-party software</h2>
                  <p>
                    After Flows depends on open-source projects with their own
                    licenses, including React, Vite, TypeScript, Lucide, Kokoro-js,
                    Transformers.js and ONNX Runtime Web. Their license notices
                    remain in effect. The open neural model has its own model
                    license and usage terms.
                  </p>
                </div>
              </>
            )}

            {kind === 'privacy' && (
              <>
                <div className="legal-block">
                  <h2>The short version</h2>
                  <p>
                    After Flows does not have a backend account system. Your scripts,
                    generated audio and project history stay in your browser. We do
                    not collect them, sell them or train on them.
                  </p>
                </div>
                <div className="legal-block">
                  <h2>What is stored locally</h2>
                  <ul>
                    <li>Your project history, favorite voices and custom voice presets are stored in <code>localStorage</code> on this device.</li>
                    <li>You can clear all of it from the Projects page at any time.</li>
                    <li>The open neural model may be cached by your browser after the first download.</li>
                  </ul>
                </div>
                <div className="legal-block">
                  <h2>What leaves the device</h2>
                  <p>
                    The instant voice engine uses your operating system&apos;s speech
                    service. Its behavior is governed by your browser and operating
                    system vendor. The open neural model is downloaded from a model
                    host the first time you use it; after that it runs locally. No
                    script or audio is sent to After Flows.
                  </p>
                </div>
                <div className="legal-block">
                  <h2>Analytics and cookies</h2>
                  <p>
                    This demo does not include third-party analytics, advertising
                    pixels or tracking cookies. If you self-host a modified version,
                    you are responsible for its data practices.
                  </p>
                </div>
                <div className="legal-block">
                  <h2>Contact</h2>
                  <p>
                    This is an open-source project. The best way to ask a privacy
                    question is to open an issue or discussion in the source
                    repository.
                  </p>
                </div>
              </>
            )}

            {kind === 'terms' && (
              <>
                <div className="legal-block">
                  <h2>Use it well</h2>
                  <p>
                    After Flows is provided as-is under the MIT License. You are
                    responsible for how you use it and for the content you create.
                  </p>
                </div>
                <div className="legal-block">
                  <h2>Do not impersonate</h2>
                  <p>
                    Do not use the studio to impersonate a real person without their
                    explicit written permission, to misrepresent an AI-generated voice
                    as an unedited human recording, or to create deceptive, harassing,
                    or unlawful audio. Only clone voices you own or have permission
                    to clone.
                  </p>
                </div>
                <div className="legal-block">
                  <h2>Respect third-party voices</h2>
                  <p>
                    Device voices come from your browser and operating system.
                    Their availability and permitted uses are governed by their
                    vendors. Check those terms before using a platform voice in a
                    commercial project.
                  </p>
                </div>
                <div className="legal-block">
                  <h2>No warranty</h2>
                  <p>
                    The software is provided without warranty of any kind. The
                    project is not liable for lost audio, missed deadlines, browser
                    changes, model downloads or any other damage arising from use.
                  </p>
                </div>
                <div className="legal-block">
                  <h2>Independence</h2>
                  <p>
                    After Flows is an independent project. It is not affiliated with,
                    endorsed by or connected to ElevenLabs or any other voice
                    platform.
                  </p>
                </div>
              </>
            )}

            <div className="legal-footer-note">
              <span>Open source, no account, no fine-print funnel.</span>
              <Link to="/studio">Open Studio <ArrowUpRight size={14} /></Link>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
