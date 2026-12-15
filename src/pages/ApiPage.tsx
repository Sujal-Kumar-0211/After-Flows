import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Check,
  Code,
  Copy,
  ExternalLink,
  FileCode,
  GitBranch,
  Play,
  Terminal,
} from 'lucide-react'
import { PageHero } from '@/components/PageHero'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useToast } from '@/components/ToastProvider'
import { voices } from '@/data/voices'
import { defaultSpeechSettings, speakWithDevice } from '@/lib/tts'
import {
  elevenLabsTtsWithTimestamps,
  hasElevenLabs,
  listElevenLabsModels,
  listElevenLabsVoices,
} from '@/lib/elevenlabs'
import { useProviderStore } from '@/lib/provider-manager'

const codeExamples = {
  html: `<script src="https://www.afterflows.app/sdk/after-flows.js"></script>
<script>
  // Configure (optional)
  afterFlows.setApiKey('your-elevenlabs-key');
  afterFlows.setDefaultVoice('aria');

  // Speak text
  afterFlows.speak('Hello from After Flows!');

  // Stop playback
  afterFlows.stop();
</script>`,

  esm: `import { afterFlows, speak, stop } from 'https://www.afterflows.app/sdk/after-flows.esm.js';

// Configure
afterFlows.setApiKey('your-elevenlabs-key');
afterFlows.setDefaultVoice('aria');

// Speak
await speak('Hello from After Flows!');

// Stop
stop();`,

  npm: `npm install after-flows-sdk

# or
yarn add after-flows-sdk
pnpm add after-flows-sdk`,

  npmUsage: `import { afterFlows, speak } from 'after-flows-sdk';

afterFlows.setApiKey('your-elevenlabs-key');
afterFlows.setDefaultVoice('aria');

await speak('Hello from After Flows!');`,

  react: `import { useEffect } from 'react';
import { afterFlows } from 'after-flows-sdk';

function VoiceButton({ text }) {
  const handleClick = async () => {
    await afterFlows.speak(text);
  };

  return <button onClick={handleClick}>🔊 Speak</button>;
}`,

  advanced: `const afterFlows = new AfterFlowsSDK({
  baseUrl: 'https://www.afterflows.app',
  apiKey: 'your-key',
  defaultVoice: 'aria',
  defaultSettings: {
    speed: 1.1,
    stability: 0.6,
    similarity: 0.8,
    style: 0.4,
  },
});

// Multiple voices
await afterFlows.speak('Hello!', { voice: 'aria' });
await afterFlows.speak('Bonjour!', { voice: 'camille' });

// Streaming (progressive playback)
const stream = await afterFlows.speak('Long text...', { stream: true });
// Handle stream chunks...`,

  voices: `// Real built-in After Flows voice IDs
const voices = [
  { id: 'aria', name: 'Aria', language: 'English (US)' },
  { id: 'nova', name: 'Nova', language: 'English (US)' },
  { id: 'juno', name: 'Juno', language: 'English (US)' },
  { id: 'theo', name: 'Theo', language: 'English (UK)' },
  { id: 'camille', name: 'Camille', language: 'French' },
  { id: 'lucia', name: 'Lucia', language: 'Spanish' },
  // ... 25 built-in + custom/cloned voices
];`,
}

export function ApiPage() {
  useDocumentTitle('API & SDK')
  const { notify } = useToast()
  const connections = useProviderStore((s) => s.connections)
  const elevenAvailable = useMemo(() => hasElevenLabs(), [connections])
  const [copied, setCopied] = useState(false)
  const [playEndpoint, setPlayEndpoint] = useState<'local-sdk' | 'tts-timestamps' | 'models' | 'voices'>('local-sdk')
  const [playText, setPlayText] = useState('Testing the After Flows API playground with [laughs] audio tags!')
  const [playVoice, setPlayVoice] = useState('aria')
  const [playOutput, setPlayOutput] = useState('')
  const [runningPlay, setRunningPlay] = useState(false)

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      notify('Copied to clipboard!')
      setTimeout(() => setCopied(false), 2000)
    } catch {
      notify('Could not access clipboard.', 'error')
    }
  }

  const runPlayground = async () => {
    setRunningPlay(true)
    setPlayOutput('')
    try {
      if (playEndpoint === 'local-sdk') {
        const v = voices.find((item) => item.id === playVoice) ?? voices[0]
        await speakWithDevice(playText, v, defaultSpeechSettings)
        setPlayOutput(JSON.stringify({ status: 'ok', engine: 'browser-web-speech', voice: v.id, characters: playText.length }, null, 2))
      } else if (!elevenAvailable) {
        throw new Error('Connect an ElevenLabs API key in Settings to run live cloud endpoint tests.')
      } else if (playEndpoint === 'models') {
        const models = await listElevenLabsModels()
        setPlayOutput(JSON.stringify(models.slice(0, 6).map((m) => ({ model_id: m.model_id, name: m.name, tts: m.can_do_text_to_speech })), null, 2))
      } else if (playEndpoint === 'voices') {
        const list = await listElevenLabsVoices()
        setPlayOutput(JSON.stringify(list.slice(0, 8).map((v) => ({ voice_id: v.voice_id, name: v.name, category: v.category })), null, 2))
      } else {
        const res = await elevenLabsTtsWithTimestamps(playText, '21m00Tcm4TlvDq8ikWAM', { modelId: 'eleven_v3' })
        const audioUrl = URL.createObjectURL(res.blob)
        const audio = new Audio(audioUrl)
        audio.onended = () => URL.revokeObjectURL(audioUrl)
        void audio.play()
        setPlayOutput(JSON.stringify({ wordsCount: res.words.length, words: res.words.slice(0, 12) }, null, 2))
      }
      notify('Playground call succeeded!')
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Playground failed'
      setPlayOutput(JSON.stringify({ error: msg }, null, 2))
      notify(msg, 'error')
    } finally {
      setRunningPlay(false)
    }
  }

  return (
    <>
      <PageHero
        eyebrow="Developers"
        title={
          <>
            Browser SDK &{' '}
            <br />
            <em>API Reference</em>
          </>
        }
        description="Connect ElevenLabs, OpenAI, Azure and 20+ AI providers with your own API keys, or embed the lightweight After Flows Browser SDK on any page."
      >
        <span className="legal-hero-badge">
          <GitBranch size={15} /> MIT Licensed · Open Source
        </span>
      </PageHero>

      <section className="section legal-section">
        <div className="container legal-layout">
          <aside className="legal-sidebar">
            <span className="docs-sidebar-label">Documentation</span>
            <a href="#playground">
              <Play size={14} /> Live Playground
            </a>
            <a href="#quickstart">
              <FileCode size={14} /> Quick Start
            </a>
            <a href="#esm">
              <Code size={14} /> ES Modules
            </a>
            <a href="#npm">
              <Terminal size={14} /> Official SDKs
            </a>
            <a href="#react">
              <Code size={14} /> React Hook
            </a>
            <a href="#advanced">
              <Terminal size={14} /> Advanced & Tags
            </a>
            <a href="#voices">
              <ExternalLink size={14} /> Voice IDs
            </a>
          </aside>

          <div className="legal-content">
            <div id="playground" className="legal-block" style={{ display: 'grid', gap: 10 }}>
              <h2>Interactive API Playground</h2>
              <p>Test local browser synthesis or live ElevenLabs REST endpoints directly from the docs.</p>
              <div className="config-grid">
                <label className="config-field">
                  <span>Endpoint</span>
                  <select className="select" value={playEndpoint} onChange={(e) => setPlayEndpoint(e.target.value as typeof playEndpoint)}>
                    <option value="local-sdk">Local Browser SDK (speak)</option>
                    <option value="tts-timestamps">POST /v1/text-to-speech/:id/with-timestamps</option>
                    <option value="models">GET /v1/models</option>
                    <option value="voices">GET /v1/voices</option>
                  </select>
                </label>
                <label className="config-field">
                  <span>Voice ID</span>
                  <select className="select" value={playVoice} onChange={(e) => setPlayVoice(e.target.value)}>
                    {voices.slice(0, 10).map((v) => (
                      <option key={v.id} value={v.id}>{v.name} ({v.id})</option>
                    ))}
                  </select>
                </label>
              </div>
              <input
                type="text"
                className="config-input"
                value={playText}
                onChange={(e) => setPlayText(e.target.value)}
                placeholder="Text payload…"
              />
              <div>
                <button type="button" className="button button-dark button-small" onClick={() => void runPlayground()} disabled={runningPlay}>
                  <Play size={13} fill="currentColor" /> {runningPlay ? 'Running…' : 'Send Request'}
                </button>
              </div>
              {playOutput && (
                <div className="code-block">
                  <pre><code>{playOutput}</code></pre>
                </div>
              )}
            </div>
            <div id="quickstart" className="legal-block">
              <h2>Quick Start — Script Tag</h2>
              <p>The fastest way to add voice to any page. No build step required.</p>

              <div className="code-block">
                <div className="code-header">
                  <span>index.html</span>
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => copyCode(codeExamples.html)}
                    aria-label={copied ? 'Copied!' : 'Copy'}
                  >
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                  </button>
                </div>
                <pre><code>{codeExamples.html}</code></pre>
              </div>

              <h3>Auto-Initialization</h3>
              <p>Add configuration via data attributes on the script tag:</p>
              <div className="code-block">
                <pre><code>{`<script
  src="https://www.afterflows.app/sdk/after-flows.js"
  data-after-flows-api-key="your-elevenlabs-key"
  data-after-flows-voice="aria"
></script>`}</code></pre>
              </div>
            </div>

            <div id="esm" className="legal-block">
              <h2>ES Modules (Modern Browsers)</h2>
              <p>Use native ES modules without a bundler.</p>
              <div className="code-block">
                <div className="code-header">
                  <span>main.js</span>
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => copyCode(codeExamples.esm)}
                    aria-label={copied ? 'Copied!' : 'Copy'}
                  >
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                  </button>
                </div>
                <pre><code>{codeExamples.esm}</code></pre>
              </div>
            </div>

            <div id="npm" className="legal-block">
              <h2>NPM Package</h2>
              <p>Install for use with bundlers (Vite, Webpack, Next.js, etc.)</p>
              <div className="code-block">
                <div className="code-header">
                  <span>terminal</span>
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => copyCode(codeExamples.npm)}
                    aria-label={copied ? 'Copied!' : 'Copy'}
                  >
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                  </button>
                </div>
                <pre><code>{codeExamples.npm}</code></pre>
              </div>
              <div className="code-block">
                <div className="code-header">
                  <span>app.js</span>
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => copyCode(codeExamples.npmUsage)}
                    aria-label={copied ? 'Copied!' : 'Copy'}
                  >
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                  </button>
                </div>
                <pre><code>{codeExamples.npmUsage}</code></pre>
              </div>
            </div>

            <div id="react" className="legal-block">
              <h2>React Integration</h2>
              <p>A simple hook pattern for React applications.</p>
              <div className="code-block">
                <div className="code-header">
                  <span>useVoice.ts</span>
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => copyCode(codeExamples.react)}
                    aria-label={copied ? 'Copied!' : 'Copy'}
                  >
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                  </button>
                </div>
                <pre><code>{codeExamples.react}</code></pre>
              </div>

              <h3>Custom Hook Example</h3>
              <div className="code-block">
                <pre><code>{`import { useCallback, useRef, useState } from 'react';
import { afterFlows } from 'after-flows-sdk';

export function useVoice() {
  const [playing, setPlaying] = useState(false);
  const abortRef = useRef(null);

  const speak = useCallback(async (text, options) => {
    setPlaying(true);
    try {
      await afterFlows.speak(text, options);
    } finally {
      setPlaying(false);
    }
  }, []);

  const stop = useCallback(() => {
    afterFlows.stop();
    setPlaying(false);
  }, []);

  return { speak, stop, playing };
}`}</code></pre>
              </div>
            </div>

            <div id="advanced" className="legal-block">
              <h2>Advanced Usage</h2>
              <p>Multiple instances, custom settings, and voice switching.</p>
              <div className="code-block">
                <div className="code-header">
                  <span>advanced.js</span>
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => copyCode(codeExamples.advanced)}
                    aria-label={copied ? 'Copied!' : 'Copy'}
                  >
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                  </button>
                </div>
                <pre><code>{codeExamples.advanced}</code></pre>
              </div>

              <h3>Audio Tags</h3>
              <p>After Flows supports audio tags for expressive speech:</p>
              <div className="code-block">
                <pre><code>{`await afterFlows.speak(\`
  Welcome to After Flows. [laugh]
  This is [whisper] a secret [normal] message.
  [pause] Pretty cool, right?
\`);`}</code></pre>
              </div>

              <h3>Pronunciation Dictionary</h3>
              <p>Define custom pronunciations in Settings → Pronunciation, or via API:</p>
              <div className="code-block">
                <pre><code>{`// These are applied automatically across Device, Neural & ElevenLabs engines
// Configure in Settings → Pronunciation or via localStorage:
localStorage.setItem('after-flows-settings', JSON.stringify({
  state: {
    pronunciationRules: [
      { word: 'After Flows', phonemes: 'ˈæftər floʊz', alias: 'After Flows', type: 'alias' },
      { word: 'API', phonemes: 'eɪ piː aɪ', alias: 'A P I', type: 'alias' },
    ],
  },
}));`}</code></pre>
              </div>
            </div>

            <div id="voices" className="legal-block">
              <h2>Voice IDs Reference</h2>
              <p>Use these IDs with the <code>voice</code> option. Full list with samples in the <Link to="/studio?tool=voices">Voice Library</Link>.</p>
              <div className="code-block">
                <div className="code-header">
                  <span>voices.js</span>
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => copyCode(codeExamples.voices)}
                    aria-label={copied ? 'Copied!' : 'Copy'}
                  >
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                  </button>
                </div>
                <pre><code>{codeExamples.voices}</code></pre>
              </div>

              <table className="voice-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Name</th>
                    <th>Language</th>
                    <th>Gender</th>
                    <th>Best For</th>
                  </tr>
                </thead>
                <tbody>
                  {voices.slice(0, 12).map((v) => (
                    <tr key={v.id}>
                      <td>{v.id}</td>
                      <td>{v.name}</td>
                      <td>{v.language}</td>
                      <td>{v.gender}</td>
                      <td>{v.categories.join(', ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="legal-block">
              <h2>Self-Hosting</h2>
              <p>After Flows is fully open source. Deploy your own instance:</p>
              <div className="code-block">
                <pre><code>{`# Clone and build
git clone https://github.com/after-flows/after-flows.git
cd after-flows
npm install
npm run build

# Deploy dist/ to any static host
# Netlify, Vercel, Cloudflare Pages, GitHub Pages, etc.

# Or use Docker
docker build -t after-flows .
docker run -p 8080:80 after-flows`}</code></pre>
              </div>

              <h3>Environment Variables</h3>
              <ul>
                <li><code>VITE_API_BASE</code> — Override API base URL (default: same origin)</li>
                <li><code>VITE_DEFAULT_VOICE</code> — Default voice ID</li>
              </ul>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}