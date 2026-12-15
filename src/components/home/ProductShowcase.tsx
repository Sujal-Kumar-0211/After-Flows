import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  AudioLines,
  Bot,
  Code2,
  FileAudio,
  Languages,
  Library,
  MessagesSquare,
  Music2,
  ShieldCheck,
  Sparkles,
  WandSparkles,
  Zap,
} from 'lucide-react'
import { Waveform } from '@/components/Waveform'

type Tab = 'creative' | 'agents' | 'api'

const tabs: { id: Tab; label: string; icon: typeof AudioLines }[] = [
  { id: 'creative', label: 'Creative', icon: Sparkles },
  { id: 'agents', label: 'Agents', icon: Bot },
  { id: 'api', label: 'API', icon: Code2 },
]

export function ProductShowcase() {
  const [tab, setTab] = useState<Tab>('creative')

  return (
    <section className="section product-section" id="products">
      <div className="container">
        <div className="section-heading section-heading-split">
          <div>
            <span className="eyebrow">One platform. Every kind of voice.</span>
            <h2>
              Built for the whole story,
              <br />
              <em>not just the voiceover.</em>
            </h2>
          </div>
          <p>
            From the first line of a script to the final mix, After Flows gives you a
            complete, open audio workspace. No seat licenses. No usage meters.
          </p>
        </div>

        <div className="product-tabs" role="tablist" aria-label="Product areas">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className={`product-tab ${tab === item.id ? 'is-active' : ''}`.trim()}
              onClick={() => setTab(item.id)}
            >
              <item.icon size={16} />
              {item.label}
            </button>
          ))}
        </div>

        {tab === 'creative' && (
          <div className="product-grid creative-grid">
            <Link className="product-card product-card-main" to="/studio?tool=tts">
              <div className="product-card-copy">
                <span className="card-kicker">Text to speech</span>
                <h3>Scripts in. Emotion out.</h3>
                <p>
                  Direct the pace, tone and energy of every line. Then take the
                  WAV with you.
                </p>
                <span className="card-link">
                  Start speaking <ArrowUpRight size={15} />
                </span>
              </div>
              <div className="product-visual speech-visual">
                <div className="speech-line">
                  <span>Every idea deserves a voice.</span>
                  <Waveform bars={38} active color="#c8f560" />
                </div>
                <div className="speech-controls">
                  <span>Stability <i style={{ width: '62%' }} /></span>
                  <span>Expression <i style={{ width: '84%' }} /></span>
                </div>
              </div>
            </Link>

            <Link
              className="product-card product-card-design"
              to="/studio?tool=voice-cloning"
            >
              <div className="card-icon">
                <AudioLines size={18} />
              </div>
              <div>
                <span className="card-kicker">Voice cloning</span>
                <h3>Sample in. Your voice out.</h3>
                <p>Record or upload a clean sample and synthesize speech with Happy, Sad, Angry, or Whisper tones.</p>
              </div>
              <span className="card-link">
                Clone a voice <ArrowUpRight size={15} />
              </span>
            </Link>

            <Link
              className="product-card product-card-design"
              to="/studio?tool=voice-design"
            >
              <div className="card-icon">
                <WandSparkles size={18} />
              </div>
              <div>
                <span className="card-kicker">Voice design</span>
                <h3>Describe it. Shape it.</h3>
                <p>Warm, wry, unhurried. Turn words into a voice direction.</p>
              </div>
              <div className="design-orb" aria-hidden="true">
                <span />
              </div>
              <span className="card-link">
                Design a voice <ArrowUpRight size={15} />
              </span>
            </Link>

            <Link
              className="product-card product-card-sfx"
              to="/studio?tool=sfx"
            >
              <div className="card-icon">
                <Sparkles size={18} />
              </div>
              <span className="card-kicker">Sound effects</span>
              <h3>Worlds, synthesized.</h3>
              <div className="sfx-bars" aria-hidden="true">
                {Array.from({ length: 13 }).map((_, index) => (
                  <i
                    key={index}
                    style={{
                      height: `${18 + Math.abs(Math.sin(index * 1.4)) * 56}%`,
                    }}
                  />
                ))}
              </div>
              <span className="card-link">
                Make a sound <ArrowUpRight size={15} />
              </span>
            </Link>

            <Link
              className="product-card product-card-music"
              to="/studio?tool=music"
            >
              <div className="card-icon">
                <Music2 size={18} />
              </div>
              <span className="card-kicker">Music</span>
              <h3>A score for the feeling.</h3>
              <div className="mini-album" aria-hidden="true">
                <span />
                <i />
              </div>
              <span className="card-link">
                Compose a track <ArrowUpRight size={15} />
              </span>
            </Link>

            <Link
              className="product-card product-card-dubbing"
              to="/studio?tool=dubbing"
            >
              <div className="card-icon">
                <Languages size={18} />
              </div>
              <span className="card-kicker">Dubbing</span>
              <h3>Say it in every language.</h3>
              <div className="language-flags" aria-hidden="true">
                <span>🇬🇧</span>
                <span>🇪🇸</span>
                <span>🇫🇷</span>
                <span>🇯🇵</span>
              </div>
              <span className="card-link">
                Explore dubbing <ArrowUpRight size={15} />
              </span>
            </Link>

            <Link
              className="product-card product-card-stt"
              to="/studio?tool=stt"
            >
              <div className="card-icon">
                <FileAudio size={18} />
              </div>
              <span className="card-kicker">Speech to text</span>
              <h3>Every word, captured.</h3>
              <div className="transcript-lines" aria-hidden="true">
                <span style={{ width: '86%' }} />
                <span style={{ width: '64%' }} />
                <span style={{ width: '74%' }} />
              </div>
              <span className="card-link">
                Open transcription <ArrowUpRight size={15} />
              </span>
            </Link>
          </div>
        )}

        {tab === 'agents' && (
          <div className="agents-showcase">
            <div className="agents-copy">
              <span className="eyebrow">After Flows Agents</span>
              <h3>
                Conversations that feel
                <br />
                <em>worth having.</em>
              </h3>
              <p>
                Build a voice agent that listens, responds and speaks with your
                connected AI and voice API providers, or runs locally without middleman servers.
              </p>
              <div className="agent-feature-list">
                <span><MessagesSquare size={16} /> Voice and text chat</span>
                <span><Zap size={16} /> Instant local responses</span>
                <span><ShieldCheck size={16} /> Private by default</span>
              </div>
              <Link className="button button-light" to="/agents">
                Meet the local agent <ArrowUpRight size={15} />
              </Link>
            </div>
            <div className="agent-chat-card">
              <div className="agent-chat-head">
                <div className="agent-avatar">AL</div>
                <div>
                  <strong>Alba</strong>
                  <span><i /> Local agent · online</span>
                </div>
                <AudioLines size={18} />
              </div>
              <div className="chat-bubble chat-bubble-user">
                Can you turn this idea into a 20-second voiceover?
              </div>
              <div className="chat-bubble chat-bubble-agent">
                Absolutely. I&apos;ll keep it warm, unhurried, and under twenty
                seconds. Want a British or American read?
                <span className="chat-wave">
                  <Waveform bars={18} active color="#d7ff63" />
                </span>
              </div>
              <div className="chat-input-mock">
                <span>Type a message…</span>
                <span className="chat-send"><ArrowUpRight size={14} /></span>
              </div>
            </div>
          </div>
        )}

        {tab === 'api' && (
          <div className="api-showcase">
            <div className="api-showcase-copy">
              <span className="eyebrow">After Flows Browser API</span>
              <h3>
                Add a voice with
                <br />
                <em>one script tag.</em>
              </h3>
              <p>
                Connect your API providers or use native browser speech with
                direct client execution and zero middleman servers.
              </p>
              <div className="api-bullets">
                <span><Code2 size={15} /> 1.4 KB, zero dependencies</span>
                <span><ShieldCheck size={15} /> Audio stays on-device</span>
                <span><Library size={15} /> MIT licensed and forkable</span>
              </div>
              <Link className="text-link" to="/api">
                Read the docs <ArrowUpRight size={14} />
              </Link>
            </div>
            <div className="api-code-card">
              <div className="code-card-top">
                <span className="code-dots"><i /><i /><i /></span>
                <span>voice.js</span>
                <span>JavaScript</span>
              </div>
              <pre>
                <code>
                  <span className="code-comment">// direct client execution.</span>{'\n'}
                  <span className="code-keyword">import</span> {'{ speak }'} <span className="code-keyword">from</span>{' '}
                  <span className="code-string">&apos;/sdk/after-flows.esm.js&apos;</span>;{'\n\n'}
                  <span className="code-keyword">await</span> speak(
                  <span className="code-string">
                    &quot;The future sounds open.&quot;
                  </span>
                  , {'{'}
                  {'\n'}  voice: <span className="code-string">&quot;aria&quot;</span>,
                  {'\n'}  speed: <span className="code-number">1.05</span>,
                  {'\n'}  download: <span className="code-string">&quot;wav&quot;</span>
                  {'\n'}
                  {'}'});{'\n\n'}
                  <span className="code-comment">// that&apos;s it.</span>
                </code>
              </pre>
              <div className="code-card-bottom">
                <span>Runs in every modern browser</span>
                <span className="status-dot" />
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
