// After Flows Settings Page - Multi-Provider API Management
// Complete rewrite with provider selection, connection testing, model management

import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  Bell,
  BookMarked,
  Check,
  CheckCircle,
  Code,
  Copy,
  Cpu,
  Database,
  ExternalLink,
  FolderKanban,
  Globe,
  Layers,
  Link2,
  Loader2,
  Mic,
  Plus,
  Rocket,
  RotateCcw,
  Search,
  Shield,
  Sparkles,
  Trash2,
  Unplug,
  WifiOff,
  X,
  Zap,
} from 'lucide-react'
import { PageHero } from '@/components/PageHero'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useToast } from '@/components/ToastProvider'
import { useProviderStore, PROVIDER_CATEGORIES, type ProviderConnection } from '@/lib/provider-manager'
import {
  getProvider as getProviderReg,
  getProvidersByCategory,
  PROVIDERS,
  getProvidersForCapability,
  isVoiceCapableProvider,
} from '@/lib/providers-registry'
import { dispatchClientWebhooks, useSettingsStore } from '@/stores/settings'
import {
  createPronunciationDictionaryFromRules,
  createWorkspaceWebhook,
  deleteWorkspaceWebhook,
  getElevenLabsSubscription,
  hasElevenLabs,
  listWorkspaceWebhooks,
  type ElevenWorkspaceWebhook,
  type Subscription,
} from '@/lib/elevenlabs'

export function SettingsPage() {
  useDocumentTitle('Settings - API Providers')
  const { notify } = useToast()
  const {
    connections,
    connectProvider,
    disconnectProvider,
    testConnection,
    fetchModels,
    selectModel,
    getActiveModel,
    getConnectedProviders,
    updateUsage,
  } = useProviderStore()

  const {
    pronunciationRules,
    addPronunciationRule,
    deletePronunciationRule,
    setPronunciationDictionaryId,
    workspaces,
    activeWorkspaceId,
    createWorkspace,
    switchWorkspace,
    deleteWorkspace,
    webhooks,
    addWebhook,
    toggleWebhook,
    deleteWebhook,
  } = useSettingsStore()

  const elevenAvailable = useMemo(() => hasElevenLabs(), [connections])
  const [activeTab, setActiveTab] = useState<'providers' | 'models' | 'pronunciation' | 'usage' | 'workspaces' | 'webhooks'>('providers')
  const [providerSearch, setProviderSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<'all' | 'chat' | 'audio' | 'images'>('all')
  const [testingProvider, setTestingProvider] = useState<string | null>(null)
  const [fetchingModels, setFetchingModels] = useState<string | null>(null)
  const [savingProvider, setSavingProvider] = useState<string | null>(null)
  const [connectError, setConnectError] = useState<string | null>(null)
  const [showAdvancedConn, setShowAdvancedConn] = useState(false)
  const [expandedProvider, setExpandedProvider] = useState<string | null>(null)
  const [newWord, setNewWord] = useState('')
  const [newPhonemes, setNewPhonemes] = useState('')
  const [newRuleAlias, setNewRuleAlias] = useState('')
  const [newRuleType, setNewRuleType] = useState<'phoneme' | 'alias'>('alias')
  const [newLocale, setNewLocale] = useState('')
  const [syncingDict, setSyncingDict] = useState(false)

  // Workspaces & Webhooks & Subscription state
  const [newWorkspaceName, setNewWorkspaceName] = useState('')
  const [newWorkspaceDesc, setNewWorkspaceDesc] = useState('')
  const [newHookName, setNewHookName] = useState('')
  const [newHookUrl, setNewHookUrl] = useState('')
  const [newHookSecret, setNewHookSecret] = useState('')
  const [cloudWebhooks, setCloudWebhooks] = useState<ElevenWorkspaceWebhook[]>([])
  const [subscription, setSubscription] = useState<Subscription | null>(null)
  const [loadingSub, setLoadingSub] = useState(false)

  // Provider connection form state
  const [connectingProvider, setConnectingProvider] = useState<string | null>(null)
  const [connectApiKey, setConnectApiKey] = useState('')
  const [connectBaseUrl, setConnectBaseUrl] = useState('')
  const [connectAzureResource, setConnectAzureResource] = useState('')
  const [connectCustomHeaders, setConnectCustomHeaders] = useState('')

  // Filter providers with voice-capable providers always organized clearly first
  const categoryMatches = getProvidersByCategory(selectedCategory)
  const filteredProviders = categoryMatches.filter((p) => {
    const q = providerSearch.toLowerCase().trim()
    if (!q) return true
    return (
      p.name.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q) ||
      p.capabilities.some((c) => c.type.toLowerCase().includes(q))
    )
  })

  const VOICE_ORDER = ['elevenlabs', 'openai', 'google', 'azure', 'custom', 'local']
  const sortVoiceFirst = (a: typeof PROVIDERS[0], b: typeof PROVIDERS[0]) => {
    const ai = VOICE_ORDER.indexOf(a.id)
    const bi = VOICE_ORDER.indexOf(b.id)
    if (ai !== -1 && bi !== -1) return ai - bi
    if (ai !== -1) return -1
    if (bi !== -1) return 1
    return 0
  }

  const providersByCategory = filteredProviders.reduce((acc, p) => {
    const cat = isVoiceCapableProvider(p)
      ? 'Voice, Speech & Cloning APIs'
      : p.category === 'images'
        ? 'Image Generation APIs'
        : 'Chat & Text LLM Providers (Not Voice TTS)'
    if (!acc[cat]) acc[cat] = []
    acc[cat].push(p)
    return acc
  }, {} as Record<string, typeof PROVIDERS[0][]>)

  const orderedCategoryEntries = Object.entries(providersByCategory)
    .sort(([a], [b]) => {
      const rank = (k: string) =>
        k.startsWith('Voice') ? 0 : k.startsWith('Chat') ? 1 : 2
      return rank(a) - rank(b)
    })
    .map(([k, list]) => [k, [...list].sort(sortVoiceFirst)] as const)

  const handleConnect = async (providerId: string) => {
    const provider = getProviderReg(providerId)
    if (!provider) return
    const existing = connections[providerId]

    setConnectingProvider(providerId)
    setConnectError(null)
    setConnectApiKey(existing?.apiKey || '')
    setConnectBaseUrl(existing?.baseUrl || provider.baseUrl)
    setConnectAzureResource(existing?.customHeaders?.['x-azure-region'] || 'eastus')
    setConnectCustomHeaders(
      existing?.customHeaders && Object.keys(existing.customHeaders).length > 0
        ? JSON.stringify(existing.customHeaders, null, 2)
        : '{}',
    )
    setShowAdvancedConn(providerId === 'custom')
  }

  const handleSaveConnection = async (providerId: string, skipVerification = false) => {
    const provider = getProviderReg(providerId)
    if (!provider || (provider.requiresApiKey && !connectApiKey.trim())) {
      notify('Please enter an API key', 'error')
      return
    }

    let customHeaders: Record<string, string> = {}
    try {
      customHeaders = JSON.parse(connectCustomHeaders || '{}')
    } catch {
      notify('Invalid custom headers JSON', 'error')
      return
    }

    let resolvedBaseUrl = connectBaseUrl.trim() || (providerId === 'azure' ? '' : undefined)
    if (providerId === 'azure') {
      const regionVal = connectAzureResource.trim() || 'eastus'
      customHeaders['x-azure-region'] = regionVal
      // Only set Azure OpenAI URL if user explicitly provided one in Base URL
      if (!connectBaseUrl.trim()) {
        resolvedBaseUrl = ''
      }
    }

    if (providerId === 'custom' && !resolvedBaseUrl) {
      notify('Enter the Custom API URL (for example https://your-server.com/v1)', 'error')
      return
    }

    setSavingProvider(providerId)
    setConnectError(null)
    const result = await connectProvider(
      providerId,
      connectApiKey.trim(),
      resolvedBaseUrl,
      customHeaders,
      { skipVerification },
    )
    setSavingProvider(null)

    if (result.success) {
      notify(
        skipVerification
          ? `${provider.name} saved directly! Ready to use in Studio.`
          : `${provider.name} connected successfully!`,
      )
      setConnectingProvider(null)
      setConnectError(null)
      setExpandedProvider(providerId)
    } else {
      const errMsg = result.error || 'Connection test failed'
      setConnectError(errMsg)
      notify(errMsg, 'error')
    }
  }

  const handleTestConnection = async (providerId: string) => {
    setTestingProvider(providerId)
    const result = await testConnection(providerId)
    setTestingProvider(null)
    if (result.success) {
      notify(`${getProviderReg(providerId)?.name} connected! ${result.models?.length || 0} models found.`)
      setExpandedProvider(providerId)
    } else {
      notify(result.error || 'Connection test failed', 'error')
    }
  }

  const handleFetchModels = async (providerId: string) => {
    setFetchingModels(providerId)
    try {
      await fetchModels(providerId)
      notify('Models refreshed!')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Failed to fetch models', 'error')
    }
    setFetchingModels(null)
  }

  const handleDisconnect = (providerId: string) => {
    const provider = getProviderReg(providerId)
    disconnectProvider(providerId)
    notify(`${provider?.name} disconnected`)
  }

  const handleSelectModel = (capability: string, providerId: string, modelId: string) => {
    selectModel(capability, providerId, modelId)
    notify(`Selected ${getProviderReg(providerId)?.name} ${modelId} for ${capability}`)
  }

  const refreshSubscription = async () => {
    if (!elevenAvailable) return
    setLoadingSub(true)
    try {
      setSubscription(await getElevenLabsSubscription())
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not load subscription quota.', 'error')
    } finally {
      setLoadingSub(false)
    }
  }

  const refreshCloudWebhooks = async () => {
    if (!elevenAvailable) return
    try {
      const res = await listWorkspaceWebhooks()
      setCloudWebhooks(res.webhooks || [])
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not fetch ElevenLabs webhooks.', 'error')
    }
  }

  const connectedProviders = getConnectedProviders()
  const totalUsage = connectedProviders.reduce((acc: { requests: number; inputTokens: number; outputTokens: number; estimatedCost: number }, c: ProviderConnection) => ({
    requests: acc.requests + c.usage.requests,
    inputTokens: acc.inputTokens + c.usage.inputTokens,
    outputTokens: acc.outputTokens + c.usage.outputTokens,
    estimatedCost: acc.estimatedCost + c.usage.estimatedCost,
  }), { requests: 0, inputTokens: 0, outputTokens: 0, estimatedCost: 0 })

  return (
    <>
      <PageHero
        eyebrow="Settings"
        title={
          <>
            API Providers &{' '}
            <br />
            <em>Model Management</em>
          </>
        }
        description={`Connect your API keys from ${PROVIDERS.length} providers. Manage models, track usage, and configure fallbacks — all locally in your browser.`}
      >
        <span className="legal-hero-badge">
          <Shield size={15} /> Local-only · Encrypted · No server
        </span>
      </PageHero>

      <section className="section legal-section">
        <div className="container legal-layout">
          <aside className="legal-sidebar">
            <span className="docs-sidebar-label">Settings</span>
            <button className={activeTab === 'providers' ? 'is-active' : ''} onClick={() => setActiveTab('providers')}>
              <Link2 size={14} /> Providers
            </button>
            <button className={activeTab === 'models' ? 'is-active' : ''} onClick={() => setActiveTab('models')}>
              <Layers size={14} /> Models
            </button>
            <button className={activeTab === 'pronunciation' ? 'is-active' : ''} onClick={() => setActiveTab('pronunciation')}>
              <Mic size={14} /> Pronunciation
            </button>
            <button className={activeTab === 'usage' ? 'is-active' : ''} onClick={() => { setActiveTab('usage'); void refreshSubscription() }}>
              <Database size={14} /> Usage & Quota
            </button>
            <button className={activeTab === 'workspaces' ? 'is-active' : ''} onClick={() => setActiveTab('workspaces')}>
              <FolderKanban size={14} /> Workspaces
            </button>
            <button className={activeTab === 'webhooks' ? 'is-active' : ''} onClick={() => { setActiveTab('webhooks'); void refreshCloudWebhooks() }}>
              <Bell size={14} /> Webhooks
            </button>
          </aside>

          <div className="legal-content">
            {/* PROVIDERS TAB */}
            {activeTab === 'providers' && (
              <div className="settings-providers">
                <div className="legal-block">
                  <div className="block-header">
                    <h2>Connected Providers</h2>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                      <span className="badge">{connectedProviders.length} connected</span>
                      {connectedProviders.length > 0 && (
                        <>
                          <Link to="/studio?tool=tts" className="button button-small button-dark">
                            <Mic size={13} /> Open TTS Studio
                          </Link>
                          <Link to="/studio?tool=voice-cloning" className="button button-small button-ghost">
                            <Sparkles size={13} /> Voice Cloning
                          </Link>
                        </>
                      )}
                    </div>
                  </div>
                  <p className="block-desc">
                    Connected providers are ready to use. Click to manage models, view usage, or disconnect.
                  </p>

                  {connectedProviders.length === 0 ? (
                    <div className="empty-state">
                      <Link2 size={32} />
                      <h3>No providers connected yet</h3>
                      <p>Connect ElevenLabs, OpenAI, Google Gemini, Azure, or a Custom API below for cloud voices &amp; cloning — or start free right now in Studio.</p>
                    </div>
                  ) : (
                    <div className="provider-cards connected">
                      {connectedProviders.map((conn: ProviderConnection) => {
                        const provider = getProviderReg(conn.providerId)
                        if (!provider) return null
                        const activeModel = getActiveModel('chat')
                        const isActive = activeModel?.providerId === conn.providerId
                        return (
                          <div key={conn.providerId} className={`provider-card connected ${isActive ? 'active' : ''} ${expandedProvider === conn.providerId ? 'expanded' : ''}`}>
                            <div className="card-header" onClick={() => setExpandedProvider(expandedProvider === conn.providerId ? null : conn.providerId)}>
                              <div className="provider-info">
                                <span className="provider-logo">
                                  {provider.logoSvg ? (
                                    <span dangerouslySetInnerHTML={{ __html: provider.logoSvg }} />
                                  ) : (
                                    provider.logo
                                  )}
                                </span>
                                <div>
                                  <strong>{provider.name}</strong>
                                  <span className="provider-status">
                                    <span className={`status-dot ${conn.isConnected ? 'green' : 'red'}`} />
                                    {conn.isConnected ? 'Connected' : 'Disconnected'}
                                    {isActive && <span className="active-badge">Active</span>}
                                  </span>
                                </div>
                              </div>
                              <div className="card-actions">
                                <button
                                  type="button"
                                  className="icon-button"
                                  onClick={(e) => { e.stopPropagation(); handleTestConnection(conn.providerId) }}
                                  disabled={testingProvider === conn.providerId}
                                  title="Test connection"
                                >
                                  {testingProvider === conn.providerId ? <Loader2 size={14} className="spinner" /> : <RotateCcw size={14} />}
                                </button>
                                <button
                                  type="button"
                                  className="icon-button"
                                  onClick={(e) => { e.stopPropagation(); handleFetchModels(conn.providerId) }}
                                  disabled={fetchingModels === conn.providerId}
                                  title="Refresh models"
                                >
                                  {fetchingModels === conn.providerId ? <Loader2 size={14} className="spinner" /> : <RotateCcw size={14} />}
                                </button>
                                <button
                                  type="button"
                                  className="icon-button danger"
                                  onClick={(e) => { e.stopPropagation(); handleDisconnect(conn.providerId) }}
                                  title="Disconnect"
                                >
                                  <Unplug size={14} />
                                </button>
                              </div>
                            </div>

                            {expandedProvider === conn.providerId && (
                              <div className="card-expanded">
                                <div className="expanded-section">
                                  <h4>Usage Statistics</h4>
                                  <div className="usage-grid">
                                    <div className="usage-item">
                                      <span className="usage-value">{conn.usage.requests.toLocaleString()}</span>
                                      <span className="usage-label">Requests</span>
                                    </div>
                                    <div className="usage-item">
                                      <span className="usage-value">{conn.usage.inputTokens.toLocaleString()}</span>
                                      <span className="usage-label">Input Tokens</span>
                                    </div>
                                    <div className="usage-item">
                                      <span className="usage-value">{conn.usage.outputTokens.toLocaleString()}</span>
                                      <span className="usage-label">Output Tokens</span>
                                    </div>
                                    <div className="usage-item">
                                      <span className="usage-value">${conn.usage.estimatedCost.toFixed(4)}</span>
                                      <span className="usage-label">Est. Cost</span>
                                    </div>
                                  </div>
                                </div>

                                <div className="expanded-section">
                                  <h4>Available Models ({conn.availableModels.length})</h4>
                                  <div className="models-list">
                                    {conn.availableModels.slice(0, 20).map((model: { id: string; name: string; capabilities: string[] }) => (
                                      <div key={model.id} className="model-row">
                                        <div className="model-info">
                                          <strong>{model.name}</strong>
                                          <span className="model-id">{model.id}</span>
                                        </div>
                                        <div className="model-caps">
                                          {model.capabilities.map(c => (
                                            <span key={c} className="cap-badge">{c}</span>
                                          ))}
                                        </div>
                                        <div className="model-actions">
                                          {['chat', 'tts', 'stt', 'embeddings', 'images'].map(cap => {
                                            const active = getActiveModel(cap)
                                            const isSelected = active?.providerId === conn.providerId && active?.modelId === model.id
                                            return model.capabilities.includes(cap) && (
                                              <button
                                                key={cap}
                                                type="button"
                                                className={`cap-select ${isSelected ? 'selected' : ''}`}
                                                onClick={(e) => { e.stopPropagation(); handleSelectModel(cap, conn.providerId, model.id) }}
                                                title={`Use for ${cap}`}
                                              >
                                                {cap}
                                              </button>
                                            )
                                          })}
                                        </div>
                                      </div>
                                    ))}
                                    {conn.availableModels.length > 20 && (
                                      <div className="models-more">
                                        +{conn.availableModels.length - 20} more models
                                      </div>
                                    )}
                                  </div>
                                </div>

                                <div className="expanded-section">
                                  <h4>Connection Details</h4>
                                  <div className="detail-grid">
                                    <div className="detail-item">
                                      <label>Base URL</label>
                                      <code>{conn.baseUrl || provider.baseUrl}</code>
                                    </div>
                                    <div className="detail-item">
                                      <label>Last Tested</label>
                                      <span>{conn.lastTested ? new Date(conn.lastTested).toLocaleString() : 'Never'}</span>
                                    </div>
                                    <div className="detail-item">
                                      <label>Selected Models</label>
                                      <div className="selected-models">
                                        {Object.entries(conn.selectedModels).map(([cap, model]) => (
                                          <span key={cap} className="sel-model">{cap}: {model}</span>
                                        ))}
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>

                <div className="legal-block">
                  <div className="block-header">
                    <h2>Add Provider</h2>
                    <span className="badge">{filteredProviders.length} available</span>
                  </div>

                  {/* Category Tabs */}
                  <div className="category-tabs">
                    {PROVIDER_CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        className={selectedCategory === cat.id ? 'active' : ''}
                        onClick={() => setSelectedCategory(cat.id as typeof selectedCategory)}
                      >
                        {cat.icon} {cat.label}
                      </button>
                    ))}
                  </div>

                  {/* Search */}
                  <label className="search-box" htmlFor="provider-search">
                    <Search size={16} />
                    <input
                      id="provider-search"
                      type="search"
                      placeholder="Search providers..."
                      value={providerSearch}
                      onChange={(e) => setProviderSearch(e.target.value)}
                    />
                    {providerSearch && (
                      <button
                        type="button"
                        className="search-clear"
                        onClick={() => setProviderSearch('')}
                        aria-label="Clear provider search"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </label>

                  {/* Provider Grid */}
                  <div className="providers-grid">
                    {orderedCategoryEntries.map(([category, providers]) => (
                      <div key={category} className="provider-category">
                        <h3 className="category-title">{category}</h3>
                        <div className="provider-cards">
                          {providers.map((provider) => {
                            const conn = connections[provider.id]
                            const isConnected = conn?.isConnected || false
                            const isConnecting = connectingProvider === provider.id
                            const isVoice = isVoiceCapableProvider(provider)
                            return (
                              <div key={provider.id} className={`provider-card ${isConnected ? 'connected' : ''} ${isConnecting ? 'connecting' : ''}`}>
                                <div className="provider-header">
                                  <span className="provider-logo-large">
                                    {provider.logoSvg ? (
                                      <span dangerouslySetInnerHTML={{ __html: provider.logoSvg }} />
                                    ) : (
                                      provider.logo
                                    )}
                                  </span>
                                  <div className="provider-meta">
                                    <div className="provider-title-row">
                                      <strong>{provider.name}</strong>
                                      {isVoice ? (
                                        <span className="cap-badge cap-badge-voice">Voice Ready</span>
                                      ) : (
                                        <span className="cap-badge">Chat LLM Only</span>
                                      )}
                                    </div>
                                    <span className="provider-desc">{provider.description}</span>
                                    <div className="provider-cap-row">
                                      {provider.capabilities
                                        .filter((c) => ['tts', 'voice-cloning', 'stt', 'dubbing', 'chat', 'images'].includes(c.type))
                                        .map((c) => (
                                          <span key={c.type} className="tiny-badge">
                                            {c.type === 'tts'
                                              ? 'Text to Speech'
                                              : c.type === 'voice-cloning'
                                                ? 'Voice Cloning'
                                                : c.type === 'stt'
                                                  ? 'Speech to Text'
                                                  : c.type === 'dubbing'
                                                    ? 'Dubbing'
                                                    : c.type === 'images'
                                                      ? 'Images'
                                                      : 'Chat'}
                                          </span>
                                        ))}
                                    </div>
                                  </div>
                                  {isConnected && <span className="connected-badge"><CheckCircle size={14} /> Connected</span>}
                                </div>

                                {!isConnected ? (
                                  <div className="provider-actions">
                                    <button
                                      type="button"
                                      className="button button-dark"
                                      onClick={() => handleConnect(provider.id)}
                                      disabled={connectingProvider !== null && connectingProvider !== provider.id}
                                    >
                                      <Plus size={14} /> Connect
                                    </button>
                                    {provider.docsUrl && (
                                      <a
                                        href={provider.docsUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="button button-ghost button-small"
                                      >
                                        <ExternalLink size={13} /> Docs
                                      </a>
                                    )}
                                  </div>
                                ) : (
                                  <div className="provider-connected-actions">
                                    <button
                                      type="button"
                                      className="button button-ghost button-small"
                                      onClick={() => handleTestConnection(provider.id)}
                                      disabled={testingProvider === provider.id}
                                    >
                                      {testingProvider === provider.id ? <Loader2 size={13} className="spinner" /> : <RotateCcw size={13} />} Test
                                    </button>
                                    <button
                                      type="button"
                                      className="button button-ghost button-small"
                                      onClick={() => handleFetchModels(provider.id)}
                                      disabled={fetchingModels === provider.id}
                                    >
                                      {fetchingModels === provider.id ? <Loader2 size={13} className="spinner" /> : <RotateCcw size={13} />} Refresh
                                    </button>
                                    <button
                                      type="button"
                                      className="button button-small button-ghost"
                                      onClick={() => handleDisconnect(provider.id)}
                                    >
                                      <Unplug size={13} /> Disconnect
                                    </button>
                                  </div>
                                )}

                                {/* Beginner-friendly Connection Form */}
                                {isConnecting && (
                                  <div className="connection-form">
                                    <h4>Connect {provider.name}</h4>
                                    {provider.id === 'local' ? (
                                      <p className="field-help">
                                        Enables free offline Neural WAV (Kokoro) &amp; device speech synthesis with zero API key.
                                      </p>
                                    ) : (
                                      <div className="form-field">
                                        <label htmlFor={`key-${provider.id}`}>
                                          API Key{!provider.requiresApiKey ? ' (optional)' : ''}
                                        </label>
                                        <input
                                          id={`key-${provider.id}`}
                                          type="password"
                                          value={connectApiKey}
                                          onChange={(e) => setConnectApiKey(e.target.value)}
                                          placeholder={provider.auth.type === 'query-param' ? 'Paste Google AI Studio / Gemini key...' : 'Paste your API key here...'}
                                          className="form-input"
                                          autoFocus
                                        />
                                      </div>
                                    )}

                                    {provider.id === 'azure' && (
                                      <div className="form-field">
                                        <label htmlFor={`azure-res-${provider.id}`}>Azure Speech Region (e.g. eastus, centralindia)</label>
                                        <input
                                          id={`azure-res-${provider.id}`}
                                          type="text"
                                          value={connectAzureResource}
                                          onChange={(e) => setConnectAzureResource(e.target.value)}
                                          placeholder="eastus"
                                          className="form-input"
                                        />
                                      </div>
                                    )}

                                    {provider.id === 'custom' && (
                                      <div className="form-field">
                                        <label htmlFor={`url-${provider.id}`}>Custom Endpoint Base URL</label>
                                        <input
                                          id={`url-${provider.id}`}
                                          type="url"
                                          value={connectBaseUrl}
                                          onChange={(e) => setConnectBaseUrl(e.target.value)}
                                          placeholder="https://your-tts-server.com/v1"
                                          className="form-input"
                                        />
                                      </div>
                                    )}

                                    {provider.id !== 'local' && (
                                      <button
                                        type="button"
                                        className="small-text-button"
                                        onClick={() => setShowAdvancedConn((v) => !v)}
                                      >
                                        {showAdvancedConn ? 'Hide' : 'Show'} advanced URL &amp; headers
                                      </button>
                                    )}

                                    {showAdvancedConn && provider.id !== 'local' && (
                                      <>
                                        {provider.id !== 'custom' && (
                                          <div className="form-field">
                                            <label htmlFor={`url-${provider.id}`}>Custom Base URL override (optional)</label>
                                            <input
                                              id={`url-${provider.id}`}
                                              type="url"
                                              value={connectBaseUrl}
                                              onChange={(e) => setConnectBaseUrl(e.target.value)}
                                              placeholder={provider.baseUrl || 'https://api.example.com/v1'}
                                              className="form-input"
                                            />
                                          </div>
                                        )}
                                        <div className="form-field">
                                          <label htmlFor={`headers-${provider.id}`}>Custom Headers (JSON, optional)</label>
                                          <textarea
                                            id={`headers-${provider.id}`}
                                            value={connectCustomHeaders}
                                            onChange={(e) => setConnectCustomHeaders(e.target.value)}
                                            placeholder='{"Custom-Header": "value"}'
                                            rows={2}
                                            className="form-input form-textarea-mono"
                                          />
                                        </div>
                                      </>
                                    )}

                                    {connectError && (
                                      <div className="connection-error-box">
                                        <AlertCircle size={15} />
                                        <div>
                                          <strong>Verification warning:</strong> {connectError}
                                          <p>If your browser or endpoint blocks `/models` check, click &ldquo;Save Key Anyway&rdquo; to use it directly in Studio.</p>
                                        </div>
                                      </div>
                                    )}

                                    <div className="form-actions">
                                      <button
                                        type="button"
                                        className="button button-ghost"
                                        onClick={() => { setConnectingProvider(null); setConnectError(null) }}
                                      >
                                        Cancel
                                      </button>
                                      {connectError && (
                                        <button
                                          type="button"
                                          className="button button-ghost"
                                          onClick={() => void handleSaveConnection(provider.id, true)}
                                          disabled={savingProvider === provider.id}
                                        >
                                          Save Key Anyway
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        className="button button-dark"
                                        onClick={() => void handleSaveConnection(provider.id, false)}
                                        disabled={savingProvider === provider.id || (provider.requiresApiKey && !connectApiKey.trim())}
                                      >
                                        {savingProvider === provider.id ? <Loader2 size={14} className="spinner" /> : <Check size={14} />}
                                        {provider.id === 'local' ? 'Enable Local' : 'Save & Test'}
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* MODELS TAB */}
            {activeTab === 'models' && (
              <div className="settings-models">
                <div className="legal-block">
                  <div className="block-header">
                    <h2>Default Model Selection</h2>
                    <span className="badge">Per capability</span>
                  </div>
                  <p className="block-desc">
                    Choose which provider/model to use for each capability. These defaults are used across all studio tools.
                  </p>

                  <div className="capability-grid">
                    {(['chat', 'tts', 'stt', 'embeddings', 'images', 'voice-cloning', 'dubbing'] as const).map((cap) => {
                      const active = getActiveModel(cap)
                      const providers = getProvidersForCapability(cap as any).filter(p => connections[p.id]?.isConnected)
                      return (
                        <div key={cap} className="capability-card">
                          <div className="cap-header">
                            <span className="cap-icon">
                              {cap === 'chat' && <Cpu size={20} />}
                              {cap === 'tts' && <Mic size={20} />}
                              {cap === 'stt' && <Mic size={20} />}
                              {cap === 'embeddings' && <Database size={20} />}
                              {cap === 'images' && <Code size={20} />}
                              {cap === 'voice-cloning' && <Sparkles size={20} />}
                              {cap === 'dubbing' && <Globe size={20} />}
                            </span>
                            <div>
                              <strong>{cap.charAt(0).toUpperCase() + cap.slice(1)}</strong>
                              <span className="cap-desc">
                                {cap === 'chat' && 'Text generation, reasoning, coding'}
                                {cap === 'tts' && 'Text-to-speech synthesis'}
                                {cap === 'stt' && 'Speech-to-text transcription'}
                                {cap === 'embeddings' && 'Vector embeddings for search/RAG'}
                                {cap === 'images' && 'Image generation'}
                                {cap === 'voice-cloning' && 'Voice cloning from samples'}
                                {cap === 'dubbing' && 'Video/audio dubbing'}
                              </span>
                            </div>
                          </div>

                          <div className="model-selector">
                            {providers.length === 0 ? (
                              <div className="no-providers">
                                <AlertCircle size={16} /> No connected providers support {cap}
                              </div>
                            ) : (
                              <select
                                value={active ? `${active.providerId}:${active.modelId}` : ''}
                                onChange={(e) => {
                                  const idx = e.target.value.indexOf(':')
                                  if (idx > 0) {
                                    handleSelectModel(cap, e.target.value.slice(0, idx), e.target.value.slice(idx + 1))
                                  }
                                }}
                                className="model-select"
                              >
                                <option value="">Select model...</option>
                                {providers.map((p) => {
                                  const conn = connections[p.id]
                                  const matched = (conn?.availableModels || []).filter((m: { capabilities: string[] }) =>
                                    m.capabilities.includes(cap),
                                  )
                                  if (matched.length > 0) {
                                    return matched.map((m) => (
                                      <option key={`${p.id}:${m.id}`} value={`${p.id}:${m.id}`}>
                                        {p.name} - {m.name} ({m.id})
                                      </option>
                                    ))
                                  }
                                  if (cap === 'voice-cloning') {
                                    return (
                                      <option key={`${p.id}:instant`} value={`${p.id}:instant`}>
                                        {p.name} - Instant Voice Cloning (instant)
                                      </option>
                                    )
                                  }
                                  if (cap === 'dubbing') {
                                    return (
                                      <option key={`${p.id}:dubbing`} value={`${p.id}:dubbing`}>
                                        {p.name} - Multi-Language Dubbing (dubbing)
                                      </option>
                                    )
                                  }
                                  return (
                                    <option key={`${p.id}:default`} value={`${p.id}:default`}>
                                      {p.name} - Default ({cap})
                                    </option>
                                  )
                                })}
                              </select>
                            )}
                          </div>

                          {active && (
                            <div className="active-model-info">
                              <span className="provider-tag">{getProviderReg(active.providerId)?.name}</span>
                              <code>{active.modelId}</code>
                              <span className="cap-badges">
                                {getProviderReg(active.providerId)?.capabilities
                                  .filter((c: { type: string; formats?: string[] }) => c.type === cap)
                                  .flatMap((c: { formats?: string[] }) => c.formats || [])
                                  .map(f => <span key={f} className="tiny-badge">{f}</span>)}
                              </span>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* PRONUNCIATION TAB */}
            {activeTab === 'pronunciation' && (
              <div className="settings-pronunciation">
                <div className="legal-block">
                  <h2>Pronunciation Dictionary</h2>
                  <p>
                    Define custom pronunciations for specific words. These rules are applied when using providers
                    that support phoneme-level control (ElevenLabs, OpenAI, etc.).
                  </p>

                  <div className="pronunciation-form">
                    <div className="config-grid">
                      <div className="config-field">
                        <label htmlFor="pron-word">Word</label>
                        <input
                          id="pron-word"
                          type="text"
                          value={newWord}
                          onChange={(e) => setNewWord(e.target.value)}
                          placeholder="e.g., After Flows"
                          className="config-input"
                        />
                      </div>
                      <div className="config-field">
                        <label htmlFor="pron-type">Rule Type</label>
                        <select
                          id="pron-type"
                          className="select"
                          value={newRuleType}
                          onChange={(e) => setNewRuleType(e.target.value as 'alias' | 'phoneme')}
                        >
                          <option value="alias">Spoken Alias (works on ALL engines)</option>
                          <option value="phoneme">IPA / X-SAMPA Phoneme (ElevenLabs / Azure)</option>
                        </select>
                      </div>
                      {newRuleType === 'alias' ? (
                        <div className="config-field">
                          <label htmlFor="pron-alias">Spoken Replacement (Alias)</label>
                          <input
                            id="pron-alias"
                            type="text"
                            value={newRuleAlias}
                            onChange={(e) => setNewRuleAlias(e.target.value)}
                            placeholder="e.g., A P I or After Flows"
                            className="config-input"
                          />
                        </div>
                      ) : (
                        <div className="config-field">
                          <label htmlFor="pron-phonemes">Phonemes (IPA/X-SAMPA)</label>
                          <input
                            id="pron-phonemes"
                            type="text"
                            value={newPhonemes}
                            onChange={(e) => setNewPhonemes(e.target.value)}
                            placeholder="e.g., ˈæftər floʊz"
                            className="config-input"
                          />
                        </div>
                      )}
                      <div className="config-field">
                        <label htmlFor="pron-locale">Locale (optional)</label>
                        <input
                          id="pron-locale"
                          type="text"
                          value={newLocale}
                          onChange={(e) => setNewLocale(e.target.value)}
                          placeholder="en-US, en-GB, etc."
                          className="config-input"
                        />
                      </div>
                    </div>
                    <div className="config-actions" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="button button-dark"
                        onClick={() => {
                          const val = newRuleType === 'alias' ? newRuleAlias.trim() : newPhonemes.trim()
                          if (newWord.trim() && val) {
                            addPronunciationRule({
                              word: newWord.trim(),
                              phonemes: newPhonemes.trim() || val,
                              alias: newRuleType === 'alias' ? val : undefined,
                              type: newRuleType,
                              locale: newLocale.trim() || undefined,
                            })
                            setNewWord('')
                            setNewPhonemes('')
                            setNewRuleAlias('')
                            setNewLocale('')
                            notify('Pronunciation rule added.')
                          }
                        }}
                        disabled={!newWord.trim() || !(newRuleType === 'alias' ? newRuleAlias.trim() : newPhonemes.trim())}
                      >
                        <Plus size={13} /> Add Rule
                      </button>
                      {elevenAvailable && pronunciationRules.length > 0 && (
                        <button
                          type="button"
                          className="button button-ghost"
                          disabled={syncingDict}
                          onClick={async () => {
                            setSyncingDict(true)
                            try {
                              const rulesPayload = pronunciationRules.map((r) =>
                                r.type === 'alias' || r.alias
                                  ? { type: 'alias' as const, string_to_replace: r.word, alias: r.alias || r.phonemes }
                                  : { type: 'phoneme' as const, string_to_replace: r.word, phoneme: r.phonemes, alphabet: 'ipa' as const },
                              )
                              const res = await createPronunciationDictionaryFromRules('After Flows Dictionary', rulesPayload)
                              setPronunciationDictionaryId(res.id)
                              notify(`Synced to ElevenLabs Dictionary (${res.id})`)
                            } catch (err) {
                              notify(err instanceof Error ? err.message : 'Dictionary sync failed', 'error')
                            } finally {
                              setSyncingDict(false)
                            }
                          }}
                        >
                          <BookMarked size={13} /> {syncingDict ? 'Syncing…' : 'Sync Dictionary to ElevenLabs'}
                        </button>
                      )}
                    </div>
                  </div>

                  {pronunciationRules.length === 0 ? (
                    <div className="empty-state">
                      <Mic size={32} />
                      <p>No pronunciation rules yet. Add your first rule above.</p>
                    </div>
                  ) : (
                    <div className="pronunciation-list">
                      {pronunciationRules.map((rule) => (
                        <div key={rule.word} className="pronunciation-card">
                          <div className="pronunciation-info">
                            <strong>{rule.word}</strong>
                            <span>/{rule.phonemes}/</span>
                            {rule.locale && <span className="rule-locale">{rule.locale}</span>}
                          </div>
                          <button
                            type="button"
                            className="icon-button danger"
                            onClick={() => deletePronunciationRule(rule.word)}
                            aria-label={`Delete pronunciation for ${rule.word}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* USAGE TAB */}
            {activeTab === 'usage' && (
              <div className="settings-usage">
                <div className="legal-block">
                  <div className="block-header">
                    <h2>Usage Analytics</h2>
                    <span className="badge">Local tracking</span>
                  </div>

                  <div className="usage-summary">
                    <div className="usage-card">
                      <span className="usage-icon"><Database size={24} /></span>
                      <div>
                        <span className="usage-number">{totalUsage.requests.toLocaleString()}</span>
                        <span className="usage-label">Total Requests</span>
                      </div>
                    </div>
                    <div className="usage-card">
                      <span className="usage-icon"><Cpu size={24} /></span>
                      <div>
                        <span className="usage-number">{totalUsage.inputTokens.toLocaleString()}</span>
                        <span className="usage-label">Input Tokens</span>
                      </div>
                    </div>
                    <div className="usage-card">
                      <span className="usage-icon"><Rocket size={24} /></span>
                      <div>
                        <span className="usage-number">{totalUsage.outputTokens.toLocaleString()}</span>
                        <span className="usage-label">Output Tokens</span>
                      </div>
                    </div>
                    <div className="usage-card">
                      <span className="usage-icon"><Zap size={24} /></span>
                      <div>
                        <span className="usage-number">${totalUsage.estimatedCost.toFixed(4)}</span>
                        <span className="usage-label">Estimated Cost</span>
                      </div>
                    </div>
                  </div>

                  <div className="usage-breakdown">
                    <h3>Per Provider</h3>
                    {connectedProviders.length === 0 ? (
                      <div className="empty-state">
                        <WifiOff size={32} />
                        <p>No connected providers to show usage for.</p>
                      </div>
                    ) : (
                      <div className="usage-table">
                        <table>
                          <thead>
                            <tr>
                              <th>Provider</th>
                              <th>Requests</th>
                              <th>Input Tokens</th>
                              <th>Output Tokens</th>
                              <th>Est. Cost</th>
                              <th>Last Used</th>
                            </tr>
                          </thead>
                          <tbody>
                            {connectedProviders.map((conn) => {
                              const provider = getProviderReg(conn.providerId)
                              return (
                                <tr key={conn.providerId}>
                                  <td>
                                    <span className="provider-name-cell">
                                      {provider?.logoSvg ? (
                                        <span className="provider-logo-inline" dangerouslySetInnerHTML={{ __html: provider.logoSvg }} />
                                      ) : (
                                        provider?.logo
                                      )}
                                      {provider?.name}
                                    </span>
                                  </td>
                                  <td>{conn.usage.requests.toLocaleString()}</td>
                                  <td>{conn.usage.inputTokens.toLocaleString()}</td>
                                  <td>{conn.usage.outputTokens.toLocaleString()}</td>
                                  <td>${conn.usage.estimatedCost.toFixed(4)}</td>
                                  <td>{conn.usage.lastUsed ? new Date(conn.usage.lastUsed).toLocaleString() : 'Never'}</td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  <div className="usage-actions">
                    <button
                      type="button"
                      className="button button-ghost"
                      onClick={() => {
                        // Reset usage
                        connectedProviders.forEach((c: ProviderConnection) => updateUsage(c.providerId, {
                          requests: 0, inputTokens: 0, outputTokens: 0, estimatedCost: 0
                        }))
                        notify('Usage statistics reset')
                      }}
                    >
                      <RotateCcw size={14} /> Reset Statistics
                    </button>
                    <button
                      type="button"
                      className="button button-ghost"
                      onClick={async () => {
                        // Export usage as JSON
                        const data = JSON.stringify({
                          total: totalUsage,
                          perProvider: connectedProviders.map((c: ProviderConnection) => ({
                            provider: c.providerId,
                            ...c.usage,
                          })),
                          exportedAt: new Date().toISOString(),
                        }, null, 2)
                        try {
                          await navigator.clipboard.writeText(data)
                          notify('Usage data copied to clipboard')
                        } catch {
                          notify('Could not access clipboard.', 'error')
                        }
                      }}
                    >
                      <Copy size={14} /> Export JSON
                    </button>
                    {elevenAvailable && (
                      <button type="button" className="button button-dark" onClick={() => void refreshSubscription()} disabled={loadingSub}>
                        <RotateCcw size={14} /> {loadingSub ? 'Refreshing Quota…' : 'Fetch 11Labs Quota'}
                      </button>
                    )}
                  </div>

                  {subscription && (
                    <div style={{ marginTop: 16, padding: 14, border: '1px solid var(--line)', borderRadius: 12, background: 'var(--paper-warm)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <strong>ElevenLabs Subscription · {subscription.tier || 'active'}</strong>
                        <span className="badge">{subscription.status || 'active'}</span>
                      </div>
                      <p className="panel-subtle" style={{ margin: '0 0 8px' }}>
                        Characters used: {(subscription.character_count ?? 0).toLocaleString()} / {(subscription.character_limit ?? 0).toLocaleString()}
                        {subscription.voice_limit ? ` · Voice slots: ${subscription.voice_limit}` : ''}
                      </p>
                      <div className="progress-track">
                        <span
                          style={{
                            width: `${Math.min(100, Math.round(((subscription.character_count ?? 0) / Math.max(1, subscription.character_limit ?? 1)) * 100))}%`,
                          }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* WORKSPACES TAB */}
            {activeTab === 'workspaces' && (
              <div className="legal-block" style={{ display: 'grid', gap: 14 }}>
                <div className="block-header">
                  <h2>Workspaces</h2>
                  <span className="badge">{workspaces.length} profile(s)</span>
                </div>
                <p>Organize separate workspace contexts across Personal, Client, or Production teams.</p>
                <div className="config-grid">
                  <div className="config-field">
                    <label htmlFor="ws-name">Workspace Name</label>
                    <input
                      id="ws-name"
                      type="text"
                      className="config-input"
                      value={newWorkspaceName}
                      onChange={(e) => setNewWorkspaceName(e.target.value)}
                      placeholder="e.g., Podcast Production"
                    />
                  </div>
                  <div className="config-field">
                    <label htmlFor="ws-desc">Description</label>
                    <input
                      id="ws-desc"
                      type="text"
                      className="config-input"
                      value={newWorkspaceDesc}
                      onChange={(e) => setNewWorkspaceDesc(e.target.value)}
                      placeholder="Shared team settings & collections"
                    />
                  </div>
                </div>
                <div>
                  <button
                    type="button"
                    className="button button-dark"
                    disabled={!newWorkspaceName.trim()}
                    onClick={() => {
                      createWorkspace(newWorkspaceName, newWorkspaceDesc)
                      setNewWorkspaceName('')
                      setNewWorkspaceDesc('')
                      notify('Workspace created and activated!')
                    }}
                  >
                    <Plus size={13} /> Create Workspace
                  </button>
                </div>
                <div style={{ display: 'grid', gap: 8 }}>
                  {workspaces.map((ws) => (
                    <div key={ws.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, padding: 12, border: '1px solid var(--line)', borderRadius: 10 }}>
                      <div style={{ flex: '1 1 180px', minWidth: 0, overflowWrap: 'anywhere' }}>
                        <strong>{ws.name}</strong> {ws.id === activeWorkspaceId && <span className="active-badge">Active</span>}
                        <div className="panel-subtle">{ws.description}</div>
                      </div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        {ws.id !== activeWorkspaceId && (
                          <button type="button" className="button button-small button-dark" onClick={() => { switchWorkspace(ws.id); notify(`Switched to ${ws.name}`) }}>
                            Switch
                          </button>
                        )}
                        {ws.id !== 'default' && (
                          <button type="button" className="icon-button danger" onClick={() => deleteWorkspace(ws.id)} aria-label="Delete workspace">
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* WEBHOOKS TAB */}
            {activeTab === 'webhooks' && (
              <div className="legal-block" style={{ display: 'grid', gap: 14 }}>
                <div className="block-header">
                  <h2>Webhooks</h2>
                  <span className="badge">{webhooks.length} local · {cloudWebhooks.length} ElevenLabs</span>
                </div>
                <p>Receive HTTP POST event notifications when TTS, Voice Cloning, or Dubbing finishes — locally or synced with ElevenLabs Workspace Webhooks.</p>
                <div className="config-grid">
                  <div className="config-field">
                    <label htmlFor="wh-name">Webhook Name</label>
                    <input id="wh-name" type="text" className="config-input" value={newHookName} onChange={(e) => setNewHookName(e.target.value)} placeholder="My Automation Endpoint" />
                  </div>
                  <div className="config-field">
                    <label htmlFor="wh-url">Endpoint URL</label>
                    <input id="wh-url" type="url" className="config-input" value={newHookUrl} onChange={(e) => setNewHookUrl(e.target.value)} placeholder="https://example.com/webhooks/after-flows" />
                  </div>
                  <div className="config-field">
                    <label htmlFor="wh-secret">Secret Header (optional)</label>
                    <input id="wh-secret" type="password" className="config-input" value={newHookSecret} onChange={(e) => setNewHookSecret(e.target.value)} placeholder="whsec_..." />
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="button button-dark"
                    disabled={!newHookName.trim() || !newHookUrl.trim()}
                    onClick={() => {
                      addWebhook({
                        name: newHookName.trim(),
                        url: newHookUrl.trim(),
                        secret: newHookSecret.trim() || undefined,
                        events: ['*'],
                        enabled: true,
                      })
                      setNewHookName('')
                      setNewHookUrl('')
                      setNewHookSecret('')
                      notify('Client webhook added!')
                    }}
                  >
                    <Plus size={13} /> Add Client Webhook
                  </button>
                  {elevenAvailable && (
                    <button
                      type="button"
                      className="button button-ghost"
                      disabled={!newHookName.trim() || !newHookUrl.trim()}
                      onClick={async () => {
                        try {
                          await createWorkspaceWebhook(newHookName.trim(), newHookUrl.trim())
                          await refreshCloudWebhooks()
                          notify('Created ElevenLabs Workspace Webhook!')
                        } catch (err) {
                          notify(err instanceof Error ? err.message : 'Failed to create cloud webhook.', 'error')
                        }
                      }}
                    >
                      <Globe size={13} /> Create on ElevenLabs
                    </button>
                  )}
                  <button
                    type="button"
                    className="button button-ghost"
                    disabled={webhooks.length === 0}
                    onClick={async () => {
                      await dispatchClientWebhooks('webhook.test', { source: 'After Flows Settings' })
                      notify('Test webhook event dispatched!')
                    }}
                  >
                    <Zap size={13} /> Send Test Event
                  </button>
                </div>

                {webhooks.map((wh) => (
                  <div key={wh.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, padding: 10, border: '1px solid var(--line)', borderRadius: 10 }}>
                    <div style={{ flex: '1 1 200px', minWidth: 0, overflowWrap: 'anywhere' }}>
                      <strong>{wh.name}</strong>
                      <div className="panel-subtle">{wh.url} {wh.lastStatus ? `· Last: ${wh.lastStatus}` : ''}</div>
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button type="button" className="button button-small button-ghost" onClick={() => toggleWebhook(wh.id)}>
                        {wh.enabled ? 'Disable' : 'Enable'}
                      </button>
                      <button type="button" className="icon-button danger" onClick={() => deleteWebhook(wh.id)} aria-label="Delete webhook">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}

                {cloudWebhooks.length > 0 && (
                  <div style={{ display: 'grid', gap: 8 }}>
                    <h3>ElevenLabs Workspace Webhooks</h3>
                    {cloudWebhooks.map((cw) => (
                      <div key={cw.webhook_id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, padding: 10, border: '1px solid var(--line)', borderRadius: 10 }}>
                        <div style={{ flex: '1 1 200px', minWidth: 0, overflowWrap: 'anywhere' }}>
                          <strong>{cw.name}</strong>
                          <div className="panel-subtle">{cw.webhook_url}</div>
                        </div>
                        <button
                          type="button"
                          className="icon-button danger"
                          onClick={async () => {
                            try {
                              await deleteWorkspaceWebhook(cw.webhook_id)
                              await refreshCloudWebhooks()
                              notify('Deleted cloud webhook')
                            } catch (err) {
                              notify(err instanceof Error ? err.message : 'Failed to delete webhook.', 'error')
                            }
                          }}
                          aria-label="Delete ElevenLabs webhook"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  )
}

// Helper to get providers for capability
