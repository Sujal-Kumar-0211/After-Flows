import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Bot,
  Check,
  Cloud,
  Copy,
  Mic,
  Plus,
  RotateCcw,
  Send,
  Square,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { StudioHeader } from '@/studio/StudioHeader'
import { VoicePicker } from '@/studio/VoicePicker'
import { useToast } from '@/components/ToastProvider'
import { useCustomVoices } from '@/hooks/useVoices'
import { useSpeechRecognition } from '@/hooks/useSpeechRecognition'
import { voices } from '@/data/voices'
import { defaultSpeechSettings, speakWithDevice, stopSpeaking } from '@/lib/tts'
import { chatCompletion, getProvider, useProviderStore } from '@/lib/provider-manager'
import { getCustomEngine, resolveElevenLabsVoiceId } from '@/lib/custom-tts'
import {
  createConvAiAgent,
  hasElevenLabs,
  listConvAiAgents,
  type ElevenConvAiAgent,
} from '@/lib/elevenlabs'

type AgentConfig = {
  id: string
  name: string
  voiceId: string
  systemPrompt: string
  firstMessage: string
  knowledgeBase: string
  toolsJson: string
  temperature: number
}

type ChatTurn = {
  id: string
  role: 'user' | 'agent'
  text: string
  latencyMs?: number
}

const AGENTS_STORAGE_KEY = 'after-flows-convai-agents'

const DEFAULT_AGENT: AgentConfig = {
  id: 'agent_default',
  name: 'After Flows Concierge',
  voiceId: 'juno',
  systemPrompt:
    'You are a concise, friendly voice assistant for After Flows. Answer clearly in 1-3 spoken sentences.',
  firstMessage: 'Hi! Ask me anything or tap the microphone to talk hands-free.',
  knowledgeBase:
    'After Flows supports local Web Speech, Kokoro-82M neural TTS, ElevenLabs v3 Audio Tags, Voice Cloning, Scribe v2 transcription, Dubbing, and Multi-Track Workflows.',
  toolsJson: '[{"name":"lookup_order","description":"Check order status by ID"}]',
  temperature: 0.6,
}

export function AgentsStudio() {
  const { customVoices } = useCustomVoices()
  const allVoices = useMemo(() => [...customVoices, ...voices], [customVoices])
  const connections = useProviderStore((s) => s.connections)
  const activeChatModel = useProviderStore((s) => s.activeModelSelections.chat)
  const hasChatProvider = useMemo(
    () =>
      Object.values(connections).some(
        (c) =>
          (c.isConnected || Boolean(c.apiKey?.trim())) &&
          Boolean(getProvider(c.providerId)?.capabilities.some((cap) => cap.type === 'chat')),
      ),
    [connections],
  )
  const elevenAvailable = useMemo(() => hasElevenLabs(), [connections])
  const { notify } = useToast()

  const [agents, setAgents] = useState<AgentConfig[]>([DEFAULT_AGENT])
  const [activeAgentId, setActiveAgentId] = useState(DEFAULT_AGENT.id)
  const [messages, setMessages] = useState<ChatTurn[]>([
    { id: 'm0', role: 'agent', text: DEFAULT_AGENT.firstMessage },
  ])
  const [input, setInput] = useState('')
  const [thinking, setThinking] = useState(false)
  const [voiceOutput, setVoiceOutput] = useState(true)
  const [useCloudTts, setUseCloudTts] = useState(() => Boolean(getCustomEngine()?.available))
  const [cloudAgents, setCloudAgents] = useState<ElevenConvAiAgent[]>([])
  const [deploying, setDeploying] = useState(false)
  const [copiedEmbed, setCopiedEmbed] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  const {
    supported: micSupported,
    listening,
    transcript,
    start: startMic,
    stop: stopMic,
    reset: resetMic,
  } = useSpeechRecognition()

  useEffect(() => {
    return () => {
      stopSpeaking()
      audioRef.current?.pause()
    }
  }, [])

  useEffect(() => {
    const raw = localStorage.getItem(AGENTS_STORAGE_KEY)
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as AgentConfig[]
        if (parsed.length > 0) {
          setAgents(parsed)
          setActiveAgentId(parsed[0].id)
          setMessages([{ id: 'm0', role: 'agent', text: parsed[0].firstMessage }])
        }
      } catch {
        /* ignore */
      }
    }
  }, [])

  const activeAgent = agents.find((a) => a.id === activeAgentId) ?? agents[0]
  const activeVoice = allVoices.find((v) => v.id === activeAgent.voiceId) ?? allVoices[0]

  const persistAgents = (next: AgentConfig[]) => {
    setAgents(next)
    localStorage.setItem(AGENTS_STORAGE_KEY, JSON.stringify(next))
  }

  const updateActiveAgent = (patch: Partial<AgentConfig>) => {
    persistAgents(agents.map((a) => (a.id === activeAgent.id ? { ...a, ...patch } : a)))
  }

  useEffect(() => {
    if (!listening && transcript.trim()) {
      setInput(transcript.trim())
    }
  }, [listening, transcript])

  const speakReply = async (replyText: string) => {
    if (!voiceOutput) return
    const engine = getCustomEngine()
    if (useCloudTts && engine?.available) {
      try {
        const blob = await engine.speak(replyText, activeVoice, defaultSpeechSettings)
        const url = URL.createObjectURL(blob)
        audioRef.current?.pause()
        const audio = new Audio(url)
        audioRef.current = audio
        audio.onended = () => URL.revokeObjectURL(url)
        await audio.play()
        return
      } catch {
        /* fallback to device speech */
      }
    }
    await speakWithDevice(replyText, activeVoice, defaultSpeechSettings)
  }

  const sendMessage = async (textOverride?: string) => {
    const clean = (textOverride ?? input).trim()
    if (!clean || thinking) return
    const userMsg: ChatTurn = { id: `u_${Date.now()}`, role: 'user', text: clean }
    setMessages((prev) => [...prev, userMsg])
    setInput('')
    resetMic()
    setThinking(true)
    const startedAt = performance.now()

    try {
      let reply = ''
      if (hasChatProvider) {
        const systemContent = `${activeAgent.systemPrompt}\n\nKnowledge Base:\n${activeAgent.knowledgeBase}\n\nDeclared Client Tools:\n${activeAgent.toolsJson}`
        const selectedChatModel = activeChatModel?.split(':')[1]
        const res = await chatCompletion({
          ...(selectedChatModel ? { model: selectedChatModel } : {}),
          temperature: activeAgent.temperature,
          messages: [
            { role: 'system', content: systemContent },
            ...messages.slice(-10).map((m) => ({
              role: (m.role === 'agent' ? 'assistant' : 'user') as 'assistant' | 'user',
              content: m.text,
            })),
            { role: 'user', content: clean },
          ],
        })
        reply = res?.choices?.[0]?.message?.content || 'I processed your message.'
      } else {
        // Smart knowledge-base keyword fallback when no LLM provider is connected
        const lower = clean.toLowerCase()
        const kbLines = activeAgent.knowledgeBase
          .split(/[.!\n]/)
          .map((s) => s.trim())
          .filter(Boolean)
        const match = kbLines.find((line) =>
          lower.split(/\s+/).some((word) => word.length > 3 && line.toLowerCase().includes(word)),
        )
        reply =
          match ||
          `[${activeAgent.name} — Local Mode] Connect any Chat LLM in Settings for full reasoning, or check my Knowledge Base: "${kbLines[0] || activeAgent.systemPrompt}"`
      }

      const latencyMs = Math.round(performance.now() - startedAt)
      setMessages((prev) => [...prev, { id: `a_${Date.now()}`, role: 'agent', text: reply, latencyMs }])
      setThinking(false)
      await speakReply(reply)
    } catch (err) {
      setThinking(false)
      notify(err instanceof Error ? err.message : 'Agent reply failed.', 'error')
    }
  }

  const deployToElevenLabsConvAi = async () => {
    if (!elevenAvailable) {
      notify('Connect ElevenLabs in Settings to deploy to ElevenLabs Conversational AI.', 'error')
      return
    }
    setDeploying(true)
    try {
      const created = await createConvAiAgent({
        name: activeAgent.name,
        systemPrompt: `${activeAgent.systemPrompt}\n\n${activeAgent.knowledgeBase}`,
        firstMessage: activeAgent.firstMessage,
        voiceId: resolveElevenLabsVoiceId(activeVoice),
      })
      const list = await listConvAiAgents()
      setCloudAgents(list.agents || [])
      notify(`Agent deployed to ElevenLabs ConvAI! ID: ${created.agent_id}`)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'ConvAI deploy failed.', 'error')
    } finally {
      setDeploying(false)
    }
  }

  const embedSnippet = `<script src="https://elevenlabs.io/convai-widget/index.js" async></script>\n<elevenlabs-convai agent-id="${cloudAgents[0]?.agent_id || activeAgent.id}"></elevenlabs-convai>`

  return (
    <div className="studio-tool">
      <StudioHeader
        eyebrow="Create · Voice Agents (ElevenAgents)"
        title="Build & talk to voice agents."
        description="Configure system prompts, knowledge bases, tools and voices. Test hands-free with your microphone + any connected LLM or deploy to ElevenLabs ConvAI."
        badge={
          <span className="studio-badge">
            <Bot size={12} /> {hasChatProvider ? 'Live LLM + Voice' : 'Local Mode'}
          </span>
        }
        actions={
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="button button-small button-ghost"
              onClick={() => {
                const next: AgentConfig = {
                  ...DEFAULT_AGENT,
                  id: `agent_${Date.now()}`,
                  name: `Agent ${agents.length + 1}`,
                }
                persistAgents([...agents, next])
                setActiveAgentId(next.id)
                setMessages([{ id: 'm0', role: 'agent', text: next.firstMessage }])
              }}
            >
              <Plus size={13} /> New Agent
            </button>
            {elevenAvailable && (
              <button
                type="button"
                className="button button-small button-dark"
                onClick={() => void deployToElevenLabsConvAi()}
                disabled={deploying}
              >
                <Cloud size={13} /> {deploying ? 'Deploying…' : 'Deploy to 11Labs ConvAI'}
              </button>
            )}
          </div>
        }
      />

      <div className="tts-layout">
        <section className="studio-panel" style={{ display: 'grid', gap: 10 }}>
          <div className="studio-panel-head">
            <div>
              <span className="panel-label">Agent Configuration</span>
              <span className="panel-subtle">Prompt, voice, knowledge base & client tools</span>
            </div>
            <select
              className="select"
              style={{ width: 'auto', minWidth: 0, maxWidth: '100%', flex: '1 1 160px' }}
              value={activeAgent.id}
              onChange={(e) => {
                const found = agents.find((a) => a.id === e.target.value)
                setActiveAgentId(e.target.value)
                if (found) setMessages([{ id: 'm0', role: 'agent', text: found.firstMessage }])
              }}
            >
              {agents.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>

          <label className="field-block">
            <span className="field-label">Agent Name</span>
            <input
              type="text"
              className="config-input"
              value={activeAgent.name}
              onChange={(e) => updateActiveAgent({ name: e.target.value })}
            />
          </label>

          <VoicePicker
            voices={allVoices}
            value={activeAgent.voiceId}
            onChange={(id) => updateActiveAgent({ voiceId: id })}
            label="Agent Voice"
          />

          <label className="field-block">
            <span className="field-label">System Prompt</span>
            <textarea
              rows={3}
              className="config-input"
              value={activeAgent.systemPrompt}
              onChange={(e) => updateActiveAgent({ systemPrompt: e.target.value })}
            />
          </label>

          <label className="field-block">
            <span className="field-label">First Message</span>
            <input
              type="text"
              className="config-input"
              value={activeAgent.firstMessage}
              onChange={(e) => updateActiveAgent({ firstMessage: e.target.value })}
            />
          </label>

          <div className="field-block">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="field-label">Knowledge Base</span>
              <label className="small-text-button" style={{ cursor: 'pointer' }}>
                <Upload size={12} /> Load .txt/.md
                <input
                  type="file"
                  accept=".txt,.md,.json"
                  className="hidden-input"
                  onChange={async (e) => {
                    const f = e.target.files?.[0]
                    if (f) {
                      const txt = await f.text()
                      updateActiveAgent({ knowledgeBase: txt.slice(0, 12000) })
                      notify(`Loaded ${f.name} into Knowledge Base`)
                    }
                  }}
                />
              </label>
            </div>
            <textarea
              rows={3}
              className="config-input"
              value={activeAgent.knowledgeBase}
              onChange={(e) => updateActiveAgent({ knowledgeBase: e.target.value })}
            />
          </div>

          <label className="field-block">
            <span className="field-label">Client Tools JSON</span>
            <textarea
              rows={2}
              className="config-input"
              style={{ fontFamily: 'monospace', fontSize: '0.82rem' }}
              value={activeAgent.toolsJson}
              onChange={(e) => updateActiveAgent({ toolsJson: e.target.value })}
            />
          </label>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              className="button button-ghost button-small"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(embedSnippet)
                  setCopiedEmbed(true)
                  notify('Widget embed code copied!')
                  setTimeout(() => setCopiedEmbed(false), 1500)
                } catch {
                  notify('Could not access clipboard.', 'error')
                }
              }}
            >
              {copiedEmbed ? <Check size={12} /> : <Copy size={12} />} Copy Widget Embed
            </button>
            {agents.length > 1 && (
              <button
                type="button"
                className="icon-button danger"
                onClick={() => {
                  const next = agents.filter((a) => a.id !== activeAgent.id)
                  persistAgents(next)
                  setActiveAgentId(next[0].id)
                }}
                aria-label="Delete agent"
              >
                <Trash2 size={13} />
              </button>
            )}
          </div>
        </section>

        <section className="studio-panel" style={{ display: 'grid', gap: 10, alignContent: 'start' }}>
          <div className="studio-panel-head">
            <div>
              <span className="panel-label">Live Agent Playground</span>
              <span className="panel-subtle">{activeVoice.name} · {voiceOutput ? 'Voice ON' : 'Muted'}</span>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className="icon-button"
                onClick={() => { setVoiceOutput((v) => !v); stopSpeaking() }}
                aria-label="Toggle voice output"
              >
                {voiceOutput ? <Volume2 size={14} /> : <VolumeX size={14} />}
              </button>
              <button
                type="button"
                className="icon-button"
                onClick={() => {
                  stopSpeaking()
                  setMessages([{ id: 'm0', role: 'agent', text: activeAgent.firstMessage }])
                }}
                aria-label="Reset chat"
              >
                <RotateCcw size={14} />
              </button>
            </div>
          </div>

          <label className="toggle-row">
            <input type="checkbox" checked={useCloudTts} onChange={(e) => setUseCloudTts(e.target.checked)} />
            <span>Speak replies with configured Cloud TTS (fallback to device voice)</span>
          </label>

          <div style={{ display: 'grid', gap: 8, maxHeight: 340, overflowY: 'auto', padding: 10, border: '1px solid var(--line)', borderRadius: 10, background: 'var(--paper-warm)' }}>
            {messages.map((m) => (
              <div
                key={m.id}
                style={{
                  padding: 10,
                  borderRadius: 10,
                  background: m.role === 'user' ? 'var(--ink)' : 'var(--white)',
                  color: m.role === 'user' ? 'var(--white)' : 'var(--ink)',
                  border: '1px solid var(--line)',
                  justifySelf: m.role === 'user' ? 'end' : 'start',
                  maxWidth: '88%',
                }}
              >
                <div style={{ fontSize: '0.8rem', opacity: 0.72, marginBottom: 4 }}>
                  {m.role === 'user' ? 'You' : activeAgent.name}{m.latencyMs ? ` · ${m.latencyMs}ms` : ''}
                </div>
                <p style={{ margin: 0 }}>{m.text}</p>
              </div>
            ))}
            {thinking && <span className="panel-subtle">Thinking…</span>}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              void sendMessage()
            }}
            style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}
          >
            <input
              type="text"
              className="config-input"
              style={{ flex: '1 1 160px', minWidth: 0 }}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Talk or type to your agent…"
            />
            {micSupported && (
              <button
                type="button"
                className={`icon-button ${listening ? 'is-active' : ''}`}
                onClick={() => (listening ? stopMic() : startMic('en-US'))}
                aria-label={listening ? 'Stop mic' : 'Speak into mic'}
              >
                {listening ? <Square size={14} fill="currentColor" /> : <Mic size={14} />}
              </button>
            )}
            <button type="submit" className="button button-dark button-small" disabled={!input.trim() || thinking}>
              <Send size={13} /> Send
            </button>
          </form>
        </section>
      </div>
    </div>
  )
}
