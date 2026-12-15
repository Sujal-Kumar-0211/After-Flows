import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  Bot,
  Check,
  MessagesSquare,
  Mic,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react'
import { PageHero } from '@/components/PageHero'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useSystemVoices } from '@/hooks/useSystemVoices'
import { defaultSpeechSettings, speakWithDevice, stopSpeaking } from '@/lib/tts'
import { getVoiceById, voices } from '@/data/voices'

type Message = {
  id: number
  from: 'agent' | 'user'
  text: string
}

const quickPrompts = [
  'Is After Flows really free?',
  'Which voice should I use for a story?',
  'Where does my audio go?',
  'How do I add a voice to my site?',
]

const initialMessages: Message[] = [
  {
    id: 1,
    from: 'agent',
    text: "Hey, I'm Alba. I can help you explore voices, connect your API providers in Settings, or start cloning with emotions in the studio.",
  },
]

function buildReply(message: string) {
  const text = message.toLowerCase()
  if (text.includes('free') || text.includes('price') || text.includes('cost')) {
    return 'Yes — free forever. Every studio tool, every voice and every export is included. There is no account, credit meter or trial clock. The code is MIT licensed if you want to self-host.'
  }
  if (text.includes('voice') || text.includes('story') || text.includes('narrat')) {
    return 'For a story, start with Aria for warm American narration or Theo for a refined British read. If you want something softer and closer, try Isla. You can preview all three in the voice library and then open the studio to export a WAV.'
  }
  if (text.includes('privacy') || text.includes('audio go') || text.includes('upload') || text.includes('data')) {
    return 'Your script and audio stay in this browser. The instant voices use your device’s speech engine, and the neural model runs locally with WebAssembly. There is no upload and no analytics on your text.'
  }
  if (text.includes('api') || text.includes('site') || text.includes('website') || text.includes('code')) {
    return 'Connect ElevenLabs, OpenAI, Azure or a Custom endpoint directly in Settings for cloud TTS and cloning, or embed /sdk/after-flows.esm.js on any page with zero backend servers.'
  }
  if (text.includes('clone') || text.includes('eleven')) {
    return 'Open Voice Cloning Studio with your connected ElevenLabs or Custom Voice API key to clone a voice from audio samples with emotions like Happy, Cry, Sad, Angry, Whisper and more.'
  }
  if (text.includes('hello') || text.includes('hi') || text.includes('hey')) {
    return 'Hello. What are you making? Tell me the format — story, ad, game, lesson or something else — and I’ll point you to the right tool and voice.'
  }
  if (text.includes('music') || text.includes('sfx') || text.includes('sound effect')) {
    return 'The Sound Effects and Music labs synthesize original audio with the Web Audio API. Pick a preset, adjust the duration and energy, then generate a WAV. No samples, no licensing maze.'
  }
  if (text.includes('transcri') || text.includes('speech to text') || text.includes('dictat')) {
    return 'Speech to text uses the browser’s live recognition engine. Open Transcribe in the studio, choose a language and press record. You can edit the transcript and download it as TXT or SRT.'
  }
  return 'I can help with voices, the studio, exports, privacy and the Browser SDK. Try asking “Which voice fits a documentary?” or “How do I use this in my site?”'
}

export function AgentsPage() {
  useDocumentTitle('Agents')
  const [messages, setMessages] = useState<Message[]>(initialMessages)
  const [input, setInput] = useState('')
  const [thinking, setThinking] = useState(false)
  const [soundOn, setSoundOn] = useState(true)
  const chatRef = useRef<HTMLDivElement>(null)
  const timerRef = useRef<number | null>(null)
  const { supported } = useSystemVoices()
  const agentVoice = getVoiceById('juno') ?? voices[0]

  useEffect(() => {
    return () => {
      stopSpeaking()
      if (timerRef.current) window.clearTimeout(timerRef.current)
    }
  }, [])

  useEffect(() => {
    const node = chatRef.current
    if (node) node.scrollTop = node.scrollHeight
  }, [messages, thinking])

  const sendMessage = (value: string) => {
    const clean = value.trim()
    if (!clean || thinking) return
    setMessages((current) => [
      ...current,
      { id: Date.now(), from: 'user', text: clean },
    ])
    setInput('')
    setThinking(true)
    timerRef.current = window.setTimeout(() => {
      const reply = buildReply(clean)
      setMessages((current) => [
        ...current,
        { id: Date.now() + 1, from: 'agent', text: reply },
      ])
      setThinking(false)
      if (soundOn && supported) {
        void speakWithDevice(reply, agentVoice, defaultSpeechSettings)
      }
    }, 650)
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    sendMessage(input)
  }

  const reset = () => {
    stopSpeaking()
    setMessages(initialMessages)
    setInput('')
    setThinking(false)
  }

  return (
    <>
      <PageHero
        eyebrow="After Flows Agents"
        title={
          <>
            Conversations that
            <br />
            <em>stay on your side.</em>
          </>
        }
        description="A voice-first agent playground connected to browser speech or your own AI & voice API keys."
      >
        <a className="button button-dark" href="#agent-demo">
          Talk to Alba <ArrowUpRight size={16} />
        </a>
        <Link className="button button-ghost" to="/studio?tool=agents">
          <Bot size={15} /> Open Voice Agent Builder
        </Link>
        <Link className="button button-ghost" to="/api">
          <Sparkles size={15} /> Build with the API
        </Link>
      </PageHero>

      <section className="section agents-page-section" id="agent-demo">
        <div className="container">
          <div className="agents-demo-layout">
            <div className="agents-demo-copy">
              <span className="eyebrow">Local agent demo</span>
              <h2>
                A voice-first
                <br />
                <em>conversation.</em>
              </h2>
              <p>
                Alba is a small rule-based demo, not a large language model. She
                answers common questions about After Flows and speaks them through your
                device. Everything runs in this tab.
              </p>
              <div className="agents-demo-points">
                <span><Check size={15} /> No external model calls</span>
                <span><Check size={15} /> Voice on or off</span>
                <span><Check size={15} /> No data leaves the page</span>
              </div>
              <div className="agents-demo-note">
                <ShieldCheck size={17} />
                <span>
                  This is a deliberate local demo. The real product direction is
                  open, inspectable agents — not a black box with your microphone.
                </span>
              </div>
            </div>

            <div className="agent-demo-card">
              <div className="agent-demo-top">
                <div className="agent-demo-identity">
                  <span className="agent-avatar agent-avatar-large">AL</span>
                  <div>
                    <strong>Alba</strong>
                    <span><i /> Local demo agent</span>
                  </div>
                </div>
                <div className="agent-demo-actions">
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => {
                      setSoundOn((value) => !value)
                      if (soundOn) stopSpeaking()
                    }}
                    aria-label={soundOn ? 'Mute agent voice' : 'Enable agent voice'}
                    aria-pressed={soundOn}
                  >
                    {soundOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    onClick={reset}
                    aria-label="Reset conversation"
                  >
                    <RotateCcw size={15} />
                  </button>
                </div>
              </div>

              <div className="agent-chat-window" ref={chatRef}>
                {messages.map((message) => (
                  <div
                    className={`agent-message agent-message-${message.from}`}
                    key={message.id}
                  >
                    {message.from === 'agent' && (
                      <span className="agent-message-avatar">AL</span>
                    )}
                    <div>
                      <p>{message.text}</p>
                      {message.from === 'agent' && soundOn && (
                        <button
                          className="agent-speak"
                          type="button"
                          onClick={() =>
                            void speakWithDevice(
                              message.text,
                              agentVoice,
                              defaultSpeechSettings,
                            )
                          }
                        >
                          <Volume2 size={12} /> Play
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {thinking && (
                  <div className="agent-message agent-message-agent">
                    <span className="agent-message-avatar">AL</span>
                    <div className="agent-thinking">
                      <span /><span /><span />
                    </div>
                  </div>
                )}
              </div>

              <div className="agent-quick-prompts">
                {quickPrompts.map((prompt) => (
                  <button
                    type="button"
                    key={prompt}
                    onClick={() => sendMessage(prompt)}
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              <form className="agent-input-form" onSubmit={onSubmit}>
                <span className="agent-input-icon"><MessagesSquare size={16} /></span>
                <label className="sr-only" htmlFor="agent-input">Message Alba</label>
                <input
                  id="agent-input"
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  placeholder="Ask about voices, privacy, the API…"
                  autoComplete="off"
                />
                <button
                  type="submit"
                  className="agent-send"
                  aria-label="Send message"
                  disabled={!input.trim() || thinking}
                >
                  <Send size={15} />
                </button>
              </form>
              <div className="agent-demo-foot">
                <span><Mic size={12} /> Text chat demo · voice replies</span>
                <span>100% local</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section agents-features-section">
        <div className="container">
          <div className="section-heading">
            <span className="eyebrow">Agent primitives</span>
            <h2>
              Everything an agent needs.
              <br />
              <em>Nothing it doesn&apos;t.</em>
            </h2>
          </div>
          <div className="agents-feature-grid">
            <div className="agent-feature-card">
              <span className="agent-feature-icon"><MessagesSquare size={19} /></span>
              <h3>Text and voice</h3>
              <p>Type a question, hear an answer, and switch the voice off whenever you want.</p>
            </div>
            <div className="agent-feature-card">
              <span className="agent-feature-icon"><Zap size={19} /></span>
              <h3>Instant locally</h3>
              <p>No network wait, no rate limit, no request queue between you and the response.</p>
            </div>
            <div className="agent-feature-card">
              <span className="agent-feature-icon"><ShieldCheck size={19} /></span>
              <h3>Private by default</h3>
              <p>Your words stay in the tab. The demo has no backend and no analytics.</p>
            </div>
            <div className="agent-feature-card">
              <span className="agent-feature-icon"><Bot size={19} /></span>
              <h3>Yours to extend</h3>
              <p>Fork the rules, add your own knowledge, or wire it to any open model you host.</p>
            </div>
          </div>
          <div className="agents-bottom-cta">
            <div>
              <span className="eyebrow">Ready for a real voice?</span>
              <h2>Give your interface a personality.</h2>
            </div>
            <Link className="button button-dark" to="/studio?tool=tts">
              Open Studio <ArrowUpRight size={15} />
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}
