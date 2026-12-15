// After Flows Provider Manager
// Handles provider connections, model management, usage tracking

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Provider as ProviderType, ModelInfo } from './providers-registry'
import { getProvider, PROVIDERS as ALL_PROVIDERS } from './providers-registry'

export interface ProviderConnection {
  providerId: string;
  apiKey: string;
  baseUrl?: string;
  customHeaders?: Record<string, string>;
  isConnected: boolean;
  lastTested?: string;
  error?: string;
  availableModels: ModelInfo[];
  selectedModels: Record<string, string>; // capability -> modelId
  usage: ProviderUsage;
}

export interface ProviderUsage {
  requests: number;
  inputTokens: number;
  outputTokens: number;
  estimatedCost: number;
  lastUsed?: string;
  rateLimitRemaining?: number;
  rateLimitReset?: number;
}

export interface ProviderState {
  connections: Record<string, ProviderConnection>;
  activeProviderId: string | null;
  activeModelSelections: Record<string, string>; // capability -> "providerId:modelId"

  // Actions
  connectProvider: (providerId: string, apiKey: string, baseUrl?: string, customHeaders?: Record<string, string>) => Promise<{ success: boolean; error?: string }>;
  disconnectProvider: (providerId: string) => void;
  testConnection: (providerId: string) => Promise<{ success: boolean; models?: ModelInfo[]; error?: string }>;
  fetchModels: (providerId: string) => Promise<ModelInfo[]>;
  selectModel: (capability: string, providerId: string, modelId: string) => void;
  getActiveModel: (capability: string) => { providerId: string; modelId: string } | null;
  getActiveProvider: (capability: string) => ProviderConnection | null;
  updateUsage: (providerId: string, usage: Partial<ProviderUsage>) => void;
  getConnection: (providerId: string) => ProviderConnection | undefined;
  getConnectedProviders: () => ProviderConnection[];
  setActiveProvider: (providerId: string | null) => void;
  getProvider: (providerId: string) => any;
}

// Default model selections per capability
const DEFAULT_MODELS: Record<string, string> = {
  chat: 'openai:gpt-4o-mini',
  tts: 'elevenlabs:eleven_multilingual_v2',
  stt: 'openai:whisper-1',
  embeddings: 'openai:text-embedding-3-small',
  images: 'openai:dall-e-3',
  'voice-cloning': 'elevenlabs:instant',
  dubbing: 'elevenlabs:dubbing',
};

function createDefaultConnection(providerId: string): ProviderConnection {
  const provider = getProvider(providerId);
  return {
    providerId,
    apiKey: '',
    baseUrl: provider?.baseUrl || '',
    customHeaders: {},
    isConnected: false,
    availableModels: [],
    selectedModels: {},
    usage: {
      requests: 0,
      inputTokens: 0,
      outputTokens: 0,
      estimatedCost: 0,
    },
  };
}

export const useProviderStore = create<ProviderState>()(
  persist(
    (set, get) => ({
      connections: {},
      activeProviderId: null,
      activeModelSelections: { ...DEFAULT_MODELS },

      connectProvider: async (providerId, apiKey, baseUrl, customHeaders) => {
        const provider = getProvider(providerId);
        if (!provider) return { success: false, error: 'Unknown provider' };

        // Update connection info
        set((state) => ({
          connections: {
            ...state.connections,
            [providerId]: {
              ...(state.connections[providerId] || createDefaultConnection(providerId)),
              providerId,
              apiKey,
              baseUrl: baseUrl || provider.baseUrl,
              customHeaders: customHeaders || {},
              isConnected: false,
            },
          },
        }));

        // Test connection
        const result = await get().testConnection(providerId);
        return result;
      },

      disconnectProvider: (providerId) => {
        set((state) => {
          const newConnections = { ...state.connections };
          delete newConnections[providerId];
          const newSelections = { ...state.activeModelSelections };
          // Remove selections for this provider
          Object.keys(newSelections).forEach((cap) => {
            if (newSelections[cap].startsWith(`${providerId}:`)) {
              delete newSelections[cap];
            }
          });
          return {
            connections: newConnections,
            activeModelSelections: newSelections,
            activeProviderId: state.activeProviderId === providerId ? null : state.activeProviderId,
          };
        });
      },

      testConnection: async (providerId) => {
        const provider = getProvider(providerId);
        const connection = get().connections[providerId];
        if (!provider || !connection || (provider.requiresApiKey && !connection.apiKey)) {
          return { success: false, error: 'No API key configured' };
        }

        set((state) => ({
          connections: {
            ...state.connections,
            [providerId]: {
              ...state.connections[providerId]!,
              isConnected: false,
              error: undefined,
            },
          },
        }));

        try {
          let models: ModelInfo[] = [];
          try {
            models = await fetchProviderModels(provider, connection);
          } catch (fetchErr) {
            // Custom self-hosted TTS servers often omit /models; accept custom URLs if auth didn't fail (401/403)
            const msg = fetchErr instanceof Error ? fetchErr.message : '';
            if (providerId === 'azure') {
              const region = connection.customHeaders?.['x-azure-region'] || 'eastus';
              const speechModels = await fetchAzureSpeechVoices(region, connection.apiKey);
              if (speechModels) {
                models = speechModels;
              } else {
                throw fetchErr;
              }
            } else if (
              (providerId === 'custom' || providerId === 'local') &&
              connection.baseUrl?.trim() &&
              (msg.includes('HTTP 404') || msg.includes('HTTP 405'))
            ) {
              models = [
                { id: 'custom-tts', name: 'Custom TTS / Cloning Endpoint', provider: providerId, capabilities: ['tts', 'stt', 'voice-cloning', 'chat'], contextWindow: 8192, maxOutput: 4096 },
              ];
            } else {
              throw fetchErr;
            }
          }

          set((state) => {
            const nextSelectedModels =
              models.length > 0
                ? selectDefaultModels(models, state.connections[providerId]?.selectedModels || {})
                : {};
            const nextActiveSelections = { ...state.activeModelSelections };
            const assignIfUnconnected = (cap: string, modelId?: string) => {
              if (!modelId) return;
              const current = nextActiveSelections[cap];
              const currentPid = current?.split(':')[0];
              if (!currentPid || !state.connections[currentPid]?.isConnected) {
                nextActiveSelections[cap] = `${providerId}:${modelId}`;
              }
            };
            assignIfUnconnected('chat', nextSelectedModels.chat);
            assignIfUnconnected('tts', nextSelectedModels.tts);
            assignIfUnconnected('stt', nextSelectedModels.stt);
            assignIfUnconnected('embeddings', nextSelectedModels.embeddings);
            assignIfUnconnected('images', nextSelectedModels.images);
            if (providerId === 'elevenlabs') {
              assignIfUnconnected('tts', nextSelectedModels.tts || 'eleven_v3');
              assignIfUnconnected('voice-cloning', 'instant');
              assignIfUnconnected('dubbing', 'dubbing');
            } else if (providerId === 'openai') {
              assignIfUnconnected('tts', nextSelectedModels.tts || 'gpt-4o-mini-tts');
              assignIfUnconnected('stt', nextSelectedModels.stt || 'whisper-1');
            } else if (providerId === 'azure') {
              assignIfUnconnected('tts', nextSelectedModels.tts || 'en-US-JennyNeural');
            } else if (providerId === 'custom' || providerId === 'local') {
              assignIfUnconnected('tts', nextSelectedModels.tts || 'custom-tts');
            }
            return {
              connections: {
                ...state.connections,
                [providerId]: {
                  ...state.connections[providerId]!,
                  isConnected: true,
                  availableModels: models,
                  selectedModels: nextSelectedModels,
                  lastTested: new Date().toISOString(),
                  error: undefined,
                },
              },
              activeModelSelections: nextActiveSelections,
            };
          });
          return { success: true, models };
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Connection failed';
          set((state) => ({
            connections: {
              ...state.connections,
              [providerId]: {
                ...state.connections[providerId]!,
                isConnected: false,
                error: message,
              },
            },
          }));
          return { success: false, error: message };
        }
      },

      fetchModels: async (providerId) => {
        const provider = getProvider(providerId);
        const connection = get().connections[providerId];
        if (!provider || !connection || (provider.requiresApiKey && !connection.apiKey)) {
          throw new Error('Provider not configured');
        }
        const models = await fetchProviderModels(provider, connection);
        set((state) => ({
          connections: {
            ...state.connections,
            [providerId]: {
              ...state.connections[providerId]!,
              availableModels: models,
            },
          },
        }));
        return models;
      },

      selectModel: (capability, providerId, modelId) => {
        set((state) => ({
          activeModelSelections: {
            ...state.activeModelSelections,
            [capability]: `${providerId}:${modelId}`,
          },
          connections: {
            ...state.connections,
            [providerId]: {
              ...state.connections[providerId]!,
              selectedModels: {
                ...state.connections[providerId]!.selectedModels,
                [capability]: modelId,
              },
            },
          },
        }));
      },

      getActiveModel: (capability) => {
        const selection = get().activeModelSelections[capability];
        if (!selection) return null;
        const [providerId, modelId] = selection.split(':');
        return { providerId, modelId };
      },

      getActiveProvider: (capability) => {
        const model = get().getActiveModel(capability);
        if (!model) return null;
        return get().connections[model.providerId] || null;
      },

      updateUsage: (providerId, usage) => {
        set((state) => {
          const existing = state.connections[providerId];
          if (!existing) return state;
          return {
            connections: {
              ...state.connections,
              [providerId]: {
                ...existing,
                usage: {
                  ...existing.usage,
                  ...usage,
                  lastUsed: new Date().toISOString(),
                },
              },
            },
          };
        });
      },

      getConnection: (providerId) => {
        return get().connections[providerId];
      },

      getConnectedProviders: () => {
        return Object.values(get().connections).filter((c) => c.isConnected);
      },

      setActiveProvider: (providerId) => {
        set({ activeProviderId: providerId });
      },

      // Get provider definition from registry
      getProvider: (providerId: string) => {
        return getProvider(providerId);
      },
    }),
    {
      name: 'after-flows-providers',
      partialize: (state) => ({
        connections: Object.fromEntries(
          Object.entries(state.connections).map(([id, conn]) => [
            id,
            {
              ...conn,
              apiKey: conn.apiKey, // Store encrypted in production
              availableModels: [], // Don't persist models, refetch on load
            },
          ])
        ),
        activeProviderId: state.activeProviderId,
        activeModelSelections: state.activeModelSelections,
      }),
    }
  )
);

// ============================================================
// HELPER FUNCTIONS
// ============================================================

async function fetchAzureSpeechVoices(region: string, apiKey: string): Promise<ModelInfo[] | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/voices/list`, {
      headers: { 'Ocp-Apim-Subscription-Key': apiKey },
      signal: controller.signal,
    });
    if (!response.ok) return null;
    const voices = (await response.json()) as Array<{ ShortName?: string; DisplayName?: string; Locale?: string }>;
    if (!Array.isArray(voices)) return null;
    return voices.slice(0, 60).map((v) => ({
      id: v.ShortName || 'en-US-JennyNeural',
      name: `${v.DisplayName || v.ShortName || 'Azure Neural'} (${v.Locale || 'multi'})`,
      provider: 'azure',
      capabilities: ['tts'],
      contextWindow: 10000,
      maxOutput: 4096,
    }));
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchProviderModels(provider: ProviderType, connection: ProviderConnection): Promise<ModelInfo[]> {
  const baseUrl = connection.baseUrl || provider.baseUrl;
  const url = `${baseUrl}${provider.modelsEndpoint}`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  // Add auth
  switch (provider.auth.type) {
    case 'bearer':
      headers['Authorization'] = `Bearer ${connection.apiKey}`;
      break;
    case 'api-key-header':
      headers[provider.auth.headerName || 'X-API-Key'] = connection.apiKey;
      break;
    case 'query-param':
      // Handled in URL
      break;
    case 'custom':
      Object.assign(headers, connection.customHeaders);
      break;
  }

  // Add custom headers
  if (provider.customHeaders) {
    Object.assign(headers, provider.customHeaders);
  }
  if (connection.customHeaders) {
    Object.assign(headers, connection.customHeaders);
  }

  // Build URL with query param auth if needed
  let fetchUrl = url;
  if (provider.auth.type === 'query-param' && provider.auth.queryParam) {
    const separator = url.includes('?') ? '&' : '?';
    fetchUrl = `${url}${separator}${provider.auth.queryParam}=${encodeURIComponent(connection.apiKey)}`;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(fetchUrl, { headers, signal: controller.signal });
    clearTimeout(timeout);

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw new Error(`HTTP ${response.status}: ${text.slice(0, 200)}`);
    }

    const data = await response.json();
    return normalizeModels(provider.id, data);
  } finally {
    clearTimeout(timeout);
  }
}

function normalizeModels(providerId: string, data: any): ModelInfo[] {
  const provider = getProvider(providerId);
  if (!provider) return [];

  // Handle different response formats
  let models: any[] = [];
  if (Array.isArray(data)) {
    models = data;
  } else if (data.data && Array.isArray(data.data)) {
    models = data.data; // OpenAI format
  } else if (data.models && Array.isArray(data.models)) {
    models = data.models; // Anthropic format
  } else if (data.object === 'list' && Array.isArray(data.data)) {
    models = data.data;
  }

  return models
    .map((m) => {
      const id = m.id || m.model_id || m.model || m.name || '';
      if (!id) return null;

      // Determine capabilities from provider and model metadata
      let capabilities = provider.capabilities.map((c) => c.type);
      const lowerId = String(id).toLowerCase();
      if (providerId === 'elevenlabs') {
        const caps: any[] = [];
        if (m.can_do_text_to_speech) caps.push('tts');
        if (m.can_do_voice_conversion) caps.push('speech-to-speech');
        if (lowerId.includes('scribe')) caps.push('stt');
        if (caps.length > 0) capabilities = caps;
      } else if (providerId === 'openai' || providerId === 'custom' || providerId === 'azure') {
        const extra = new Set(capabilities);
        if (lowerId.includes('tts') || lowerId.includes('speech') || lowerId.includes('kokoro') || lowerId.includes('xtts')) {
          extra.add('tts');
        }
        if (lowerId.includes('whisper') || lowerId.includes('transcribe') || lowerId.includes('stt')) {
          extra.add('stt');
        }
        capabilities = Array.from(extra);
      }

      return {
        id,
        name: m.name || m.id || m.model_id || id,
        provider: providerId,
        capabilities,
        contextWindow: m.context_window || m.contextWindow || m.max_tokens || m.maxTokens || m.max_characters_request_free_user || 4096,
        maxOutput: m.max_output_tokens || m.maxOutputTokens || 4096,
        pricing: m.pricing ? {
          inputPer1k: m.pricing.input || m.pricing.prompt || 0,
          outputPer1k: m.pricing.output || m.pricing.completion || 0,
        } : undefined,
        description: m.description || m.owned_by || '',
        tags: m.tags || [],
        deprecated: m.deprecated || false,
      };
    })
    .filter(Boolean) as ModelInfo[];
}

function selectDefaultModels(models: ModelInfo[], currentSelections: Record<string, string>): Record<string, string> {
  const selections = { ...currentSelections };

  // Chat models
  if (!selections.chat) {
    const chatModel = models.find(m => m.capabilities.includes('chat') && !m.deprecated);
    if (chatModel) selections.chat = chatModel.id;
  }

  // TTS models
  if (!selections.tts) {
    const ttsModel = models.find(m => m.capabilities.includes('tts') && !m.deprecated);
    if (ttsModel) selections.tts = ttsModel.id;
  }

  // STT models
  if (!selections.stt) {
    const sttModel = models.find(m => m.capabilities.includes('stt') && !m.deprecated);
    if (sttModel) selections.stt = sttModel.id;
  }

  // Embeddings
  if (!selections.embeddings) {
    const embModel = models.find(m => m.capabilities.includes('embeddings') && !m.deprecated);
    if (embModel) selections.embeddings = embModel.id;
  }

  // Images
  if (!selections.images) {
    const imgModel = models.find(m => m.capabilities.includes('images') && !m.deprecated);
    if (imgModel) selections.images = imgModel.id;
  }

  return selections;
}

// ============================================================
// API CLIENT HELPERS
// ============================================================

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | Array<{ type: 'text' | 'image_url'; text?: string; image_url?: { url: string } }>;
  tool_calls?: any[];
  tool_call_id?: string;
  name?: string;
}

export interface ChatCompletionOptions {
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  topP?: number;
  frequencyPenalty?: number;
  presencePenalty?: number;
  stream?: boolean;
  tools?: any[];
  toolChoice?: 'auto' | 'none' | { type: 'function'; function: { name: string } };
  responseFormat?: { type: 'text' | 'json_object' };
  seed?: number;
  stop?: string[];
}

export interface ProviderRequestOptions {
  providerId: string;
  capability: string;
  endpoint: string;
  body: any;
  stream?: boolean;
}

export async function makeProviderRequest<T = any>(options: ProviderRequestOptions): Promise<T> {
  const { providerId, capability: _capability, endpoint, body, stream } = options;
  const state = useProviderStore.getState();
  const connection = state.connections[providerId];
  const provider = getProvider(providerId);

  if (!connection || !provider) {
    throw new Error(`Provider ${providerId} not connected`);
  }

  if (!connection.isConnected) {
    throw new Error(`Provider ${providerId} not connected. Please test connection first.`);
  }

  const baseUrl = connection.baseUrl || provider.baseUrl;
  const url = `${baseUrl}${endpoint}`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  // Add auth
  switch (provider.auth.type) {
    case 'bearer':
      headers['Authorization'] = `Bearer ${connection.apiKey}`;
      break;
    case 'api-key-header':
      headers[provider.auth.headerName || 'X-API-Key'] = connection.apiKey;
      break;
    case 'query-param':
      // Will add to URL
      break;
    case 'custom':
      Object.assign(headers, connection.customHeaders);
      break;
  }

  if (provider.customHeaders) Object.assign(headers, provider.customHeaders);
  if (connection.customHeaders) Object.assign(headers, connection.customHeaders);

  let fetchUrl = url;
  if (provider.auth.type === 'query-param' && provider.auth.queryParam) {
    const separator = url.includes('?') ? '&' : '?';
    fetchUrl = `${url}${separator}${provider.auth.queryParam}=${encodeURIComponent(connection.apiKey)}`;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 120000);

  try {
    const response = await fetch(fetchUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      let detail = text;
      try {
        const parsed = JSON.parse(text);
        detail = parsed.error?.message || parsed.message || text;
      } catch {}
      throw new Error(`${provider.name} ${response.status}: ${String(detail).slice(0, 300)}`);
    }

    if (stream) {
      return response as any;
    }

    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error('Request timed out');
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

// ============================================================
// CONVENIENCE FUNCTIONS
// ============================================================

export function recordProviderUsage(
  providerId: string,
  delta: { requests?: number; inputTokens?: number; outputTokens?: number; estimatedCost?: number },
): void {
  const state = useProviderStore.getState();
  const existing = state.connections[providerId];
  if (!existing) return;
  const current = existing.usage;
  state.updateUsage(providerId, {
    requests: current.requests + (delta.requests ?? 1),
    inputTokens: current.inputTokens + (delta.inputTokens ?? 0),
    outputTokens: current.outputTokens + (delta.outputTokens ?? 0),
    estimatedCost: current.estimatedCost + (delta.estimatedCost ?? 0),
  });
}

export async function chatCompletion(options: ChatCompletionOptions & { providerId?: string }): Promise<any> {
  const { providerId, model: requestedModel, ...chatOptions } = options;
  const state = useProviderStore.getState();
  const activeProvider = providerId || state.getActiveModel('chat')?.providerId;

  if (!activeProvider) {
    throw new Error('No active chat provider. Configure one in Settings.');
  }

  const modelSelection = state.activeModelSelections.chat || DEFAULT_MODELS.chat;
  const [, defaultModelId] = modelSelection.split(':');
  const modelId = requestedModel || defaultModelId;

  const result = await makeProviderRequest({
    providerId: activeProvider,
    capability: 'chat',
    endpoint: '/chat/completions',
    body: {
      model: modelId,
      ...chatOptions,
    },
    stream: chatOptions.stream,
  });

  if (!chatOptions.stream && result?.usage) {
    recordProviderUsage(activeProvider, {
      requests: 1,
      inputTokens: result.usage.prompt_tokens || 0,
      outputTokens: result.usage.completion_tokens || 0,
      estimatedCost: 0.001,
    });
  } else {
    recordProviderUsage(activeProvider, { requests: 1 });
  }
  return result;
}

export async function textToSpeech(text: string, options: { providerId?: string; voice?: string; model?: string; speed?: number; format?: string } = {}): Promise<Blob> {
  const { providerId, ...ttsOptions } = options;
  const state = useProviderStore.getState();
  const activeProvider = providerId || state.getActiveModel('tts')?.providerId || 'elevenlabs';

  const connection = state.connections[activeProvider];
  const provider = getProvider(activeProvider);

  if (!connection || !provider) {
    throw new Error(`TTS provider ${activeProvider} not configured`);
  }

  const modelSelection = state.activeModelSelections.tts || DEFAULT_MODELS.tts;
  const [, modelId] = modelSelection.split(':');

  const baseUrl = connection.baseUrl || provider.baseUrl;
  const voice = ttsOptions.voice || 'default';

  // Provider-specific TTS endpoints
  let endpoint: string;
  let body: any;

  if (activeProvider === 'elevenlabs') {
    endpoint = `/text-to-speech/${encodeURIComponent(voice)}`;
    body = {
      text,
      model_id: modelId,
      voice_settings: {
        stability: 0.5,
        similarity_boost: 0.75,
        style: 0,
        use_speaker_boost: true,
      },
    };
  } else if (activeProvider === 'openai') {
    endpoint = '/audio/speech';
    body = {
      model: modelId,
      input: text,
      voice,
      speed: ttsOptions.speed || 1,
      response_format: ttsOptions.format || 'mp3',
    };
  } else {
    // OpenAI-compatible
    endpoint = '/audio/speech';
    body = {
      model: modelId,
      input: text,
      voice,
      speed: ttsOptions.speed || 1,
    };
  }

  const url = `${baseUrl}${endpoint}`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (provider.auth.type === 'bearer') {
    headers['Authorization'] = `Bearer ${connection.apiKey}`;
  } else if (provider.auth.type === 'api-key-header') {
    headers[provider.auth.headerName || 'X-API-Key'] = connection.apiKey;
  }

  if (provider.auth.type === 'query-param' && provider.auth.queryParam) {
    const separator = url.includes('?') ? '&' : '?';
    return fetch(`${url}${separator}${provider.auth.queryParam}=${encodeURIComponent(connection.apiKey)}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    }).then(async (r) => {
      if (!r.ok) throw new Error(await r.text());
      return r.blob();
    });
  }

  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`${provider.name} TTS error: ${response.status} ${text.slice(0, 200)}`);
  }

  return response.blob();
}

export async function speechToText(audioBlob: Blob, options: { providerId?: string; model?: string; language?: string } = {}): Promise<string> {
  const { providerId, ...sttOptions } = options;
  const state = useProviderStore.getState();
  const activeProvider = providerId || state.getActiveModel('stt')?.providerId || 'openai';

  const connection = state.connections[activeProvider];
  const provider = getProvider(activeProvider);

  if (!connection || !provider) {
    throw new Error(`STT provider ${activeProvider} not configured`);
  }

  const modelSelection = state.activeModelSelections.stt || DEFAULT_MODELS.stt;
  const [, modelId] = modelSelection.split(':');

  const formData = new FormData();
  formData.append('file', audioBlob, 'audio.webm');
  formData.append('model', modelId);
  if (sttOptions.language) formData.append('language', sttOptions.language);
  formData.append('response_format', 'text');

  const baseUrl = connection.baseUrl || provider.baseUrl;
  let url = `${baseUrl}/audio/transcriptions`;

  const headers: Record<string, string> = {};

  if (provider.auth.type === 'bearer') {
    headers['Authorization'] = `Bearer ${connection.apiKey}`;
  } else if (provider.auth.type === 'api-key-header') {
    headers[provider.auth.headerName || 'X-API-Key'] = connection.apiKey;
  } else if (provider.auth.type === 'query-param') {
    const separator = url.includes('?') ? '&' : '?';
    url = `${url}${separator}${provider.auth.queryParam}=${encodeURIComponent(connection.apiKey)}`;
  }

  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: formData,
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`${provider.name} STT error: ${response.status} ${text.slice(0, 200)}`);
  }

  return response.text();
}

// Re-export provider registry utilities
export { getProvider, PROVIDER_CATEGORIES } from './providers-registry'

export function getProvidersForCapability(capability: string) {
  return ALL_PROVIDERS.filter(p => p.capabilities.some((c: { type: string }) => c.type === capability))
}