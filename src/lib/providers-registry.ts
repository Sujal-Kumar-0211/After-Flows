// After Flows Provider Registry
// Comprehensive provider definitions for multi-provider API system

import { PROVIDER_LOGOS } from './provider-logos'

export interface AuthConfig {
  type: 'bearer' | 'api-key-header' | 'query-param' | 'oauth2' | 'custom';
  headerName?: string;
  queryParam?: string;
  customHeaders?: Record<string, string>;
}

export interface Capability {
  type: 'chat' | 'completion' | 'embeddings' | 'images' | 'audio' | 'fine-tuning' | 'rerank' | 'search' | 'tts' | 'stt' | 'voice-cloning' | 'dubbing';
  endpoints: string[];
  formats?: string[];
}

export interface RateLimitInfo {
  requestsPerMinute?: number;
  tokensPerMinute?: number;
  concurrentRequests?: number;
  tierBased: boolean;
}

export interface PricingInfo {
  inputPer1k?: number;
  outputPer1k?: number;
  currency: 'USD';
  freeTier?: boolean;
}

export interface ModelInfo {
  id: string;
  name: string;
  provider: string;
  capabilities: Capability['type'][];
  contextWindow: number;
  maxOutput: number;
  pricing?: {
    inputPer1k: number;
    outputPer1k: number;
  };
  description?: string;
  tags?: string[];
  deprecated?: boolean;
}

export interface Provider {
  id: string;
  name: string;
  description: string;
  logo: string; // SVG path or emoji (fallback)
  logoSvg?: string; // Inline SVG logo (black/white)
  category: 'chat' | 'tts' | 'stt' | 'multimodal' | 'all' | 'images' | 'audio';
  auth: AuthConfig;
  baseUrl: string;
  modelsEndpoint: string;
  capabilities: Capability[];
  rateLimits: RateLimitInfo;
  pricing: PricingInfo;
  docsUrl: string;
  websiteUrl: string;
  requiresApiKey: boolean;
  supportsStreaming: boolean;
  supportsFunctionCalling: boolean;
  customHeaders?: Record<string, string>;
}

// ============================================================
// PROVIDER DEFINITIONS
// ============================================================

export const PROVIDERS: Provider[] = [
  // --- UNIVERSAL / AGGREGATOR ---
  {
    id: 'openrouter',
    name: 'OpenRouter',
    description: 'Access 300+ models (GPT-4, Claude, Llama, Gemini, etc.) through a single API. Smart routing, fallbacks, and cost optimization.',
    logo: '🔀',
    logoSvg: PROVIDER_LOGOS.openrouter,
    category: 'all',
    auth: { type: 'bearer' },
    baseUrl: 'https://openrouter.ai/api/v1',
    modelsEndpoint: '/models',
    capabilities: [
      { type: 'chat', endpoints: ['/chat/completions'], formats: ['streaming', 'tools'] },
      { type: 'completion', endpoints: ['/completions'] },
      { type: 'embeddings', endpoints: ['/embeddings'] },
    ],
    rateLimits: { tierBased: true },
    pricing: { currency: 'USD', freeTier: true },
    docsUrl: 'https://openrouter.ai/docs',
    websiteUrl: 'https://openrouter.ai',
    requiresApiKey: true,
    supportsStreaming: true,
    supportsFunctionCalling: true,
  },

  // --- MAJOR LABS ---
  {
    id: 'openai',
    name: 'OpenAI',
    description: 'GPT-4o, GPT-4, o1, DALL-E 3, Whisper, TTS. Industry-leading models with full multimodal support.',
    logo: '🤖',
    logoSvg: PROVIDER_LOGOS.openai,
    category: 'all',
    auth: { type: 'bearer' },
    baseUrl: 'https://api.openai.com/v1',
    modelsEndpoint: '/models',
    capabilities: [
      { type: 'chat', endpoints: ['/chat/completions'], formats: ['streaming', 'tools', 'vision', 'json'] },
      { type: 'completion', endpoints: ['/completions'] },
      { type: 'embeddings', endpoints: ['/embeddings'] },
      { type: 'images', endpoints: ['/images/generations', '/images/edits', '/images/variations'] },
      { type: 'tts', endpoints: ['/audio/speech'], formats: ['mp3', 'opus', 'aac', 'flac', 'wav', 'pcm'] },
      { type: 'stt', endpoints: ['/audio/transcriptions', '/audio/translations'], formats: ['json', 'text', 'srt', 'vtt'] },
      { type: 'audio', endpoints: ['/audio/speech', '/audio/transcriptions', '/audio/translations'] },
      { type: 'fine-tuning', endpoints: ['/fine_tuning/jobs'] },
    ],
    rateLimits: { tierBased: true },
    pricing: { currency: 'USD', freeTier: false },
    docsUrl: 'https://platform.openai.com/docs',
    websiteUrl: 'https://openai.com',
    requiresApiKey: true,
    supportsStreaming: true,
    supportsFunctionCalling: true,
  },

  {
    id: 'anthropic',
    name: 'Anthropic',
    description: 'Claude 3.5 Sonnet, Opus, Haiku. Best-in-class reasoning, 200k context, prompt caching, tool use.',
    logo: '🧠',
    logoSvg: PROVIDER_LOGOS.anthropic,
    category: 'chat',
    auth: { type: 'api-key-header', headerName: 'x-api-key' },
    baseUrl: 'https://api.anthropic.com/v1',
    modelsEndpoint: '/models',
    capabilities: [
      { type: 'chat', endpoints: ['/messages'], formats: ['streaming', 'tools', 'vision', 'prompt-caching'] },
      { type: 'completion', endpoints: ['/complete'] },
    ],
    rateLimits: { tierBased: true },
    pricing: { currency: 'USD', freeTier: false },
    docsUrl: 'https://docs.anthropic.com',
    websiteUrl: 'https://anthropic.com',
    requiresApiKey: true,
    supportsStreaming: true,
    supportsFunctionCalling: true,
    customHeaders: { 'anthropic-version': '2023-06-01' },
  },

  {
    id: 'google',
    name: 'Google (Gemini / Vertex AI)',
    description: 'Gemini 1.5 Pro/Flash, Gemma, Imagen, Veo. 2M token context, native multimodal, grounding.',
    logo: '🌈',
    logoSvg: PROVIDER_LOGOS.google,
    category: 'all',
    auth: { type: 'query-param', queryParam: 'key' },
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    modelsEndpoint: '/models',
    capabilities: [
      { type: 'chat', endpoints: ['/models/{model}:generateContent', '/models/{model}:streamGenerateContent'], formats: ['streaming', 'tools', 'vision', 'grounding', 'code-execution'] },
      { type: 'tts', endpoints: ['/models/gemini-2.5-flash-preview-tts:generateContent'], formats: ['wav', 'pcm'] },
      { type: 'embeddings', endpoints: ['/models/{model}:embedContent'] },
      { type: 'images', endpoints: ['/models/imagen:generate'] },
    ],
    rateLimits: { requestsPerMinute: 60, tierBased: true },
    pricing: { currency: 'USD', freeTier: true },
    docsUrl: 'https://ai.google.dev/docs',
    websiteUrl: 'https://ai.google.dev',
    requiresApiKey: true,
    supportsStreaming: true,
    supportsFunctionCalling: true,
  },

  {
    id: 'nvidia',
    name: 'NVIDIA (NIM / Nemotron)',
    description: 'Nemotron 3 Ultra, Llama 3.1, Mistral, Mixtral. Optimized inference on NVIDIA hardware.',
    logo: '🟢',
    logoSvg: PROVIDER_LOGOS.nvidia,
    category: 'chat',
    auth: { type: 'bearer' },
    baseUrl: 'https://integrate.api.nvidia.com/v1',
    modelsEndpoint: '/models',
    capabilities: [
      { type: 'chat', endpoints: ['/chat/completions'], formats: ['streaming', 'tools'] },
      { type: 'completion', endpoints: ['/completions'] },
    ],
    rateLimits: { tierBased: true },
    pricing: { currency: 'USD', freeTier: true },
    docsUrl: 'https://docs.nvidia.com/nim',
    websiteUrl: 'https://www.nvidia.com/en-us/ai-data-science/',
    requiresApiKey: true,
    supportsStreaming: true,
    supportsFunctionCalling: true,
  },

  // --- OPEN MODEL HOSTS ---
  {
    id: 'together',
    name: 'Together.ai',
    description: '100+ open models (Llama 3.1, Mixtral, Qwen, DeepSeek, etc.). Fine-tuning, dedicated endpoints.',
    logo: '🤝',
    logoSvg: PROVIDER_LOGOS.together,
    category: 'all',
    auth: { type: 'bearer' },
    baseUrl: 'https://api.together.xyz/v1',
    modelsEndpoint: '/models',
    capabilities: [
      { type: 'chat', endpoints: ['/chat/completions'], formats: ['streaming', 'tools'] },
      { type: 'completion', endpoints: ['/completions'] },
      { type: 'embeddings', endpoints: ['/embeddings'] },
      { type: 'images', endpoints: ['/images/generations'] },
      { type: 'fine-tuning', endpoints: ['/fine-tuning/jobs'] },
    ],
    rateLimits: { tierBased: true },
    pricing: { currency: 'USD', freeTier: true },
    docsUrl: 'https://docs.together.ai',
    websiteUrl: 'https://together.ai',
    requiresApiKey: true,
    supportsStreaming: true,
    supportsFunctionCalling: true,
  },

  {
    id: 'groq',
    name: 'Groq',
    description: 'Ultra-fast LPU inference. Llama 3.1, Mixtral, Gemma, Whisper. Sub-second latency.',
    logo: '⚡',
    logoSvg: PROVIDER_LOGOS.groq,
    category: 'all',
    auth: { type: 'bearer' },
    baseUrl: 'https://api.groq.com/openai/v1',
    modelsEndpoint: '/models',
    capabilities: [
      { type: 'chat', endpoints: ['/chat/completions'], formats: ['streaming', 'tools'] },
      { type: 'audio', endpoints: ['/audio/transcriptions', '/audio/translations'] },
    ],
    rateLimits: { requestsPerMinute: 30, tokensPerMinute: 6000, tierBased: true },
    pricing: { currency: 'USD', freeTier: true },
    docsUrl: 'https://console.groq.com/docs',
    websiteUrl: 'https://groq.com',
    requiresApiKey: true,
    supportsStreaming: true,
    supportsFunctionCalling: true,
  },

  {
    id: 'fireworks',
    name: 'Fireworks AI',
    description: 'Llama, Mixtral, Qwen, DeepSeek, CodeLlama. Function calling, JSON mode, fine-tuning.',
    logo: '🎆',
    logoSvg: PROVIDER_LOGOS.fireworks,
    category: 'all',
    auth: { type: 'bearer' },
    baseUrl: 'https://api.fireworks.ai/inference/v1',
    modelsEndpoint: '/models',
    capabilities: [
      { type: 'chat', endpoints: ['/chat/completions'], formats: ['streaming', 'tools', 'json-mode'] },
      { type: 'completion', endpoints: ['/completions'] },
      { type: 'embeddings', endpoints: ['/embeddings'] },
      { type: 'fine-tuning', endpoints: ['/fine-tuning/jobs'] },
    ],
    rateLimits: { tierBased: true },
    pricing: { currency: 'USD', freeTier: true },
    docsUrl: 'https://docs.fireworks.ai',
    websiteUrl: 'https://fireworks.ai',
    requiresApiKey: true,
    supportsStreaming: true,
    supportsFunctionCalling: true,
  },

  {
    id: 'perplexity',
    name: 'Perplexity',
    description: 'Search-augmented LLMs (Sonar). Real-time web access, citations, academic search.',
    logo: '🔍',
    logoSvg: PROVIDER_LOGOS.perplexity,
    category: 'chat',
    auth: { type: 'bearer' },
    baseUrl: 'https://api.perplexity.ai',
    modelsEndpoint: '/models',
    capabilities: [
      { type: 'chat', endpoints: ['/chat/completions'], formats: ['streaming', 'citations', 'search'] },
      { type: 'search', endpoints: ['/search'] },
    ],
    rateLimits: { tierBased: true },
    pricing: { currency: 'USD', freeTier: false },
    docsUrl: 'https://docs.perplexity.ai',
    websiteUrl: 'https://perplexity.ai',
    requiresApiKey: true,
    supportsStreaming: true,
    supportsFunctionCalling: false,
  },

  {
    id: 'mistral',
    name: 'Mistral AI',
    description: 'Mistral Large 2, Nemo, Codestral, Pixtral. Multilingual, code, vision, function calling.',
    logo: '🇫🇷',
    logoSvg: PROVIDER_LOGOS.mistral,
    category: 'all',
    auth: { type: 'bearer' },
    baseUrl: 'https://api.mistral.ai/v1',
    modelsEndpoint: '/models',
    capabilities: [
      { type: 'chat', endpoints: ['/chat/completions'], formats: ['streaming', 'tools', 'vision'] },
      { type: 'embeddings', endpoints: ['/embeddings'] },
      { type: 'fine-tuning', endpoints: ['/fine-tuning/jobs'] },
    ],
    rateLimits: { tierBased: true },
    pricing: { currency: 'USD', freeTier: true },
    docsUrl: 'https://docs.mistral.ai',
    websiteUrl: 'https://mistral.ai',
    requiresApiKey: true,
    supportsStreaming: true,
    supportsFunctionCalling: true,
  },

  {
    id: 'cohere',
    name: 'Cohere',
    description: 'Command R+, R, Embed v3, Rerank. Enterprise RAG, multilingual (100+ languages).',
    logo: '🔮',
    logoSvg: PROVIDER_LOGOS.cohere,
    category: 'all',
    auth: { type: 'bearer' },
    baseUrl: 'https://api.cohere.ai/v1',
    modelsEndpoint: '/models',
    capabilities: [
      { type: 'chat', endpoints: ['/chat'], formats: ['streaming', 'tools', 'connectors', 'citations'] },
      { type: 'embeddings', endpoints: ['/embed'] },
      { type: 'rerank', endpoints: ['/rerank'] },
      { type: 'search', endpoints: ['/search'] },
    ],
    rateLimits: { tierBased: true },
    pricing: { currency: 'USD', freeTier: true },
    docsUrl: 'https://docs.cohere.com',
    websiteUrl: 'https://cohere.com',
    requiresApiKey: true,
    supportsStreaming: true,
    supportsFunctionCalling: true,
  },

  {
    id: 'deepseek',
    name: 'DeepSeek',
    description: 'DeepSeek V2.5, Coder. Strong reasoning, 128k context, cost-effective.',
    logo: '🇨🇳',
    logoSvg: PROVIDER_LOGOS.deepseek,
    category: 'chat',
    auth: { type: 'bearer' },
    baseUrl: 'https://api.deepseek.com/v1',
    modelsEndpoint: '/models',
    capabilities: [
      { type: 'chat', endpoints: ['/chat/completions'], formats: ['streaming', 'tools'] },
      { type: 'completion', endpoints: ['/completions'] },
    ],
    rateLimits: { tierBased: true },
    pricing: { currency: 'USD', freeTier: true },
    docsUrl: 'https://api-docs.deepseek.com',
    websiteUrl: 'https://deepseek.com',
    requiresApiKey: true,
    supportsStreaming: true,
    supportsFunctionCalling: true,
  },

  // --- SPECIALIZED ---
  {
    id: 'elevenlabs',
    name: 'ElevenLabs',
    description: 'Best-in-class TTS, voice cloning, STS, dubbing, sound effects. 29 languages.',
    logo: '🎙️',
    logoSvg: PROVIDER_LOGOS.elevenlabs,
    category: 'audio',
    auth: { type: 'api-key-header', headerName: 'xi-api-key' },
    baseUrl: 'https://api.elevenlabs.io/v1',
    modelsEndpoint: '/models',
    capabilities: [
      { type: 'tts', endpoints: ['/text-to-speech/{voice_id}'], formats: ['mp3', 'pcm', 'ulaw'] },
      { type: 'stt', endpoints: ['/speech-to-text'], formats: ['whisper', 'scribe'] },
      { type: 'voice-cloning', endpoints: ['/voices/add'], formats: ['instant', 'professional'] },
      { type: 'dubbing', endpoints: ['/dubbing'], formats: ['29 languages'] },
      { type: 'audio', endpoints: ['/sound-generation', '/audio-isolation', '/music'] },
    ],
    rateLimits: { tierBased: true },
    pricing: { currency: 'USD', freeTier: false },
    docsUrl: 'https://elevenlabs.io/docs',
    websiteUrl: 'https://elevenlabs.io',
    requiresApiKey: true,
    supportsStreaming: true,
    supportsFunctionCalling: false,
  },

  {
    id: 'replicate',
    name: 'Replicate',
    description: '1000+ community models. Run any model via API. Training, webhooks, Cog.',
    logo: '📦',
    logoSvg: PROVIDER_LOGOS.replicate,
    category: 'all',
    auth: { type: 'bearer' },
    baseUrl: 'https://api.replicate.com/v1',
    modelsEndpoint: '/models',
    capabilities: [
      { type: 'chat', endpoints: ['/predictions'], formats: ['async', 'webhooks'] },
      { type: 'images', endpoints: ['/predictions'], formats: ['async'] },
      { type: 'audio', endpoints: ['/predictions'], formats: ['async'] },
      { type: 'fine-tuning', endpoints: ['/trainings'] },
    ],
    rateLimits: { tierBased: true },
    pricing: { currency: 'USD', freeTier: false },
    docsUrl: 'https://replicate.com/docs',
    websiteUrl: 'https://replicate.com',
    requiresApiKey: true,
    supportsStreaming: false,
    supportsFunctionCalling: false,
  },

  {
    id: 'huggingface',
    name: 'Hugging Face Inference',
    description: '500k+ models. Serverless inference, fine-tuning, AutoTrain, Inference Endpoints.',
    logo: '🤗',
    logoSvg: PROVIDER_LOGOS.huggingface,
    category: 'all',
    auth: { type: 'bearer' },
    baseUrl: 'https://api-inference.huggingface.co',
    modelsEndpoint: '/models',
    capabilities: [
      { type: 'chat', endpoints: ['/models/{model}'], formats: ['streaming'] },
      { type: 'embeddings', endpoints: ['/models/{model}'] },
      { type: 'images', endpoints: ['/models/{model}'] },
      { type: 'audio', endpoints: ['/models/{model}'] },
    ],
    rateLimits: { requestsPerMinute: 30, tierBased: true },
    pricing: { currency: 'USD', freeTier: true },
    docsUrl: 'https://huggingface.co/docs/api-inference',
    websiteUrl: 'https://huggingface.co',
    requiresApiKey: true,
    supportsStreaming: true,
    supportsFunctionCalling: false,
  },

  // --- ENTERPRISE ---
  {
    id: 'azure',
    name: 'Azure OpenAI',
    description: 'Enterprise OpenAI with data residency, private networking, AAD auth, content filtering.',
    logo: '☁️',
    logoSvg: PROVIDER_LOGOS.azure,
    category: 'all',
    auth: { type: 'api-key-header', headerName: 'api-key' },
    baseUrl: '', // User-defined: https://{resource}.openai.azure.com
    modelsEndpoint: '/openai/deployments?api-version=2024-02-01',
    capabilities: [
      { type: 'chat', endpoints: ['/openai/deployments/{deployment}/chat/completions'], formats: ['streaming', 'tools', 'vision'] },
      { type: 'completion', endpoints: ['/openai/deployments/{deployment}/completions'] },
      { type: 'embeddings', endpoints: ['/openai/deployments/{deployment}/embeddings'] },
      { type: 'images', endpoints: ['/openai/deployments/{deployment}/images/generations'] },
      { type: 'tts', endpoints: ['/cognitiveservices/v1'], formats: ['mp3', 'wav', 'ssml'] },
      { type: 'stt', endpoints: ['/speech/recognition/conversation/cognitiveservices/v1'], formats: ['json'] },
      { type: 'audio', endpoints: ['/openai/deployments/{deployment}/audio/speech', '/openai/deployments/{deployment}/audio/transcriptions'] },
    ],
    rateLimits: { tierBased: true },
    pricing: { currency: 'USD', freeTier: false },
    docsUrl: 'https://learn.microsoft.com/azure/ai-services/openai',
    websiteUrl: 'https://azure.microsoft.com/products/ai-services/openai-service',
    requiresApiKey: true,
    supportsStreaming: true,
    supportsFunctionCalling: true,
    customHeaders: { 'api-version': '2024-02-01' },
  },

  // --- CUSTOM ---
  {
    id: 'custom',
    name: 'Custom Endpoint (OpenAI-Compatible)',
    description: 'Any OpenAI-compatible API (vLLM, Ollama, LocalAI, LiteLLM, Text Generation Inference, etc.)',
    logo: '⚙️',
    logoSvg: PROVIDER_LOGOS.custom,
    category: 'all',
    auth: { type: 'bearer' },
    baseUrl: '', // User-defined
    modelsEndpoint: '/models',
    capabilities: [
      { type: 'chat', endpoints: ['/chat/completions'], formats: ['streaming', 'tools'] },
      { type: 'completion', endpoints: ['/completions'] },
      { type: 'embeddings', endpoints: ['/embeddings'] },
      { type: 'images', endpoints: ['/images/generations'] },
      { type: 'tts', endpoints: ['/audio/speech'], formats: ['mp3', 'wav'] },
      { type: 'stt', endpoints: ['/audio/transcriptions'], formats: ['text', 'json'] },
      { type: 'voice-cloning', endpoints: ['/voices/add'] },
      { type: 'audio', endpoints: ['/audio/speech', '/audio/transcriptions'] },
    ],
    rateLimits: { tierBased: false },
    pricing: { currency: 'USD', freeTier: true },
    docsUrl: 'https://platform.openai.com/docs/api-reference',
    websiteUrl: '',
    requiresApiKey: false,
    supportsStreaming: true,
    supportsFunctionCalling: true,
  },

  // --- LOCAL / FREE ---
  {
    id: 'local',
    name: 'Local / Browser',
    description: 'Browser Web Speech API (TTS), Web Speech Recognition (STT), Kokoro Neural (local WASM). No API key needed.',
    logo: '💻',
    logoSvg: PROVIDER_LOGOS.local,
    category: 'all',
    auth: { type: 'custom' },
    baseUrl: 'local',
    modelsEndpoint: '',
    capabilities: [
      { type: 'tts', endpoints: ['browser-speech'], formats: ['device', 'kokoro'] },
      { type: 'stt', endpoints: ['browser-recognition'], formats: ['web-speech'] },
    ],
    rateLimits: { tierBased: false },
    pricing: { currency: 'USD', freeTier: true },
    docsUrl: '',
    websiteUrl: '',
    requiresApiKey: false,
    supportsStreaming: false,
    supportsFunctionCalling: false,
  },

  // --- ADDITIONAL PROVIDERS (Chinese LLM providers) ---
  {
    id: 'qwen',
    name: 'Qwen (Alibaba)',
    description: 'Qwen 2.5 series - 7B, 14B, 32B, 72B. Strong multilingual, code, math reasoning. Open weights available.',
    logo: '🇨🇳',
    logoSvg: PROVIDER_LOGOS.qwen || PROVIDER_LOGOS.custom,
    category: 'chat',
    auth: { type: 'bearer' },
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    modelsEndpoint: '/models',
    capabilities: [
      { type: 'chat', endpoints: ['/chat/completions'], formats: ['streaming', 'tools', 'vision'] },
      { type: 'completion', endpoints: ['/completions'] },
      { type: 'embeddings', endpoints: ['/embeddings'] },
    ],
    rateLimits: { tierBased: true },
    pricing: { currency: 'USD', freeTier: true },
    docsUrl: 'https://help.aliyun.com/zh/dashscope/',
    websiteUrl: 'https://dashscope.aliyun.com',
    requiresApiKey: true,
    supportsStreaming: true,
    supportsFunctionCalling: true,
  },
  {
    id: 'glm',
    name: 'GLM (Z.ai / Zhipu AI)',
    description: 'GLM-4 series - 9B, 32B, 130B. Strong bilingual (EN/ZH), long context, tool use. Open source variants.',
    logo: '🇨🇳',
    logoSvg: PROVIDER_LOGOS.glm || PROVIDER_LOGOS.custom,
    category: 'chat',
    auth: { type: 'bearer' },
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    modelsEndpoint: '/models',
    capabilities: [
      { type: 'chat', endpoints: ['/chat/completions'], formats: ['streaming', 'tools', 'vision'] },
      { type: 'embeddings', endpoints: ['/embeddings'] },
    ],
    rateLimits: { tierBased: true },
    pricing: { currency: 'USD', freeTier: true },
    docsUrl: 'https://open.bigmodel.cn/dev/api',
    websiteUrl: 'https://www.zhipuai.cn',
    requiresApiKey: true,
    supportsStreaming: true,
    supportsFunctionCalling: true,
  },
  {
    id: 'baichuan',
    name: 'Baichuan',
    description: 'Baichuan 2 series - 7B, 13B. Strong Chinese/English, medical domain expertise.',
    logo: '🇨🇳',
    logoSvg: PROVIDER_LOGOS.baichuan,
    category: 'chat',
    auth: { type: 'bearer' },
    baseUrl: 'https://api.baichuan-ai.com/v1',
    modelsEndpoint: '/models',
    capabilities: [
      { type: 'chat', endpoints: ['/chat/completions'], formats: ['streaming', 'tools'] },
      { type: 'embeddings', endpoints: ['/embeddings'] },
    ],
    rateLimits: { tierBased: true },
    pricing: { currency: 'USD', freeTier: true },
    docsUrl: 'https://platform.baichuan-ai.com/docs',
    websiteUrl: 'https://www.baichuan-ai.com',
    requiresApiKey: true,
    supportsStreaming: true,
    supportsFunctionCalling: true,
  },
  {
    id: 'yi',
    name: 'Yi (01.AI)',
    description: 'Yi 1.5 series - 6B, 9B, 34B. Strong bilingual, 200k context, excellent for Chinese.',
    logo: '🇨🇳',
    logoSvg: PROVIDER_LOGOS.yi,
    category: 'chat',
    auth: { type: 'bearer' },
    baseUrl: 'https://api.lingyiwanwu.com/v1',
    modelsEndpoint: '/models',
    capabilities: [
      { type: 'chat', endpoints: ['/chat/completions'], formats: ['streaming', 'tools'] },
      { type: 'embeddings', endpoints: ['/embeddings'] },
    ],
    rateLimits: { tierBased: true },
    pricing: { currency: 'USD', freeTier: true },
    docsUrl: 'https://platform.lingyiwanwu.com/docs',
    websiteUrl: 'https://www.lingyiwanwu.com',
    requiresApiKey: true,
    supportsStreaming: true,
    supportsFunctionCalling: true,
  },
  {
    id: 'minimax',
    name: 'MiniMax',
    description: 'abab 6.5 series - 245B params. Strong reasoning, long context, multimodal capabilities.',
    logo: '🇨🇳',
    logoSvg: PROVIDER_LOGOS.minimax,
    category: 'chat',
    auth: { type: 'bearer' },
    baseUrl: 'https://api.minimax.chat/v1',
    modelsEndpoint: '/models',
    capabilities: [
      { type: 'chat', endpoints: ['/chat/completions'], formats: ['streaming', 'tools', 'vision'] },
      { type: 'embeddings', endpoints: ['/embeddings'] },
    ],
    rateLimits: { tierBased: true },
    pricing: { currency: 'USD', freeTier: true },
    docsUrl: 'https://api.minimax.chat/document',
    websiteUrl: 'https://www.minimax.chat',
    requiresApiKey: true,
    supportsStreaming: true,
    supportsFunctionCalling: true,
  },
  {
    id: 'moonshot',
    name: 'Moonshot (Kimi)',
    description: 'Kimi k1.5 - 128k context, strong long-form reasoning, web search integration.',
    logo: '🇨🇳',
    logoSvg: PROVIDER_LOGOS.moonshot,
    category: 'chat',
    auth: { type: 'bearer' },
    baseUrl: 'https://api.moonshot.cn/v1',
    modelsEndpoint: '/models',
    capabilities: [
      { type: 'chat', endpoints: ['/chat/completions'], formats: ['streaming', 'tools', 'web-search'] },
    ],
    rateLimits: { tierBased: true },
    pricing: { currency: 'USD', freeTier: true },
    docsUrl: 'https://platform.moonshot.cn/docs',
    websiteUrl: 'https://www.moonshot.cn',
    requiresApiKey: true,
    supportsStreaming: true,
    supportsFunctionCalling: true,
  },
  {
    id: 'stepfun',
    name: 'StepFun',
    description: 'Step series - multimodal, strong video/audio understanding, long context.',
    logo: '🇨🇳',
    logoSvg: PROVIDER_LOGOS.stepfun,
    category: 'multimodal',
    auth: { type: 'bearer' },
    baseUrl: 'https://api.stepfun.com/v1',
    modelsEndpoint: '/models',
    capabilities: [
      { type: 'chat', endpoints: ['/chat/completions'], formats: ['streaming', 'tools', 'vision'] },
      { type: 'embeddings', endpoints: ['/embeddings'] },
    ],
    rateLimits: { tierBased: true },
    pricing: { currency: 'USD', freeTier: true },
    docsUrl: 'https://www.stepfun.com/docs',
    websiteUrl: 'https://www.stepfun.com',
    requiresApiKey: true,
    supportsStreaming: true,
    supportsFunctionCalling: true,
  },
];

// ============================================================
// HELPER FUNCTIONS
// ============================================================

export function getProvider(id: string): Provider | undefined {
  return PROVIDERS.find((p) => p.id === id);
}

export function isVoiceCapableProvider(provider: Provider): boolean {
  return provider.capabilities.some((c) =>
    ['tts', 'stt', 'voice-cloning', 'dubbing'].includes(c.type),
  );
}

export function getProvidersByCategory(category: Provider['category']): Provider[] {
  if (category === 'all') return PROVIDERS;
  if (category === 'audio' || category === 'tts' || category === 'stt') {
    return PROVIDERS.filter((p) =>
      p.capabilities.some((c) => c.type === 'tts' || c.type === 'stt' || c.type === 'audio' || c.type === 'voice-cloning'),
    );
  }
  return PROVIDERS.filter((p) => p.category === category || p.capabilities.some((c) => c.type === category));
}

export function getProvidersForCapability(capability: Capability['type']): Provider[] {
  return PROVIDERS.filter((p) => p.capabilities.some((c) => c.type === capability));
}

export const PROVIDER_CATEGORIES = [
  { id: 'all', label: 'All Providers', icon: '🌐' },
  { id: 'audio', label: 'Voice & Speech', icon: '🎙️' },
  { id: 'chat', label: 'Chat / LLM', icon: '💬' },
  { id: 'images', label: 'Images', icon: '🎨' },
] as const;

export function getProviderLogoSvg(id: string): string {
  const provider = getProvider(id);
  if (!provider) return '';
  return provider.logoSvg || provider.logo;
}