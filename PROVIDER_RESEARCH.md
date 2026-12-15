# Multi-Provider API System Design

## Providers to Support

### 1. OpenRouter
- **Base URL**: https://openrouter.ai/api/v1
- **Auth**: Bearer token
- **Models**: 300+ (GPT-4, Claude, Llama, Gemini, etc.)
- **Features**: Chat, Completion, Streaming
- **Rate Limits**: Per model, tier-based
- **Special**: Model routing, fallbacks, cost tracking

### 2. Google (Vertex AI / Gemini)
- **Base URL**: https://generativelanguage.googleapis.com/v1beta
- **Auth**: API Key or OAuth2
- **Models**: Gemini 1.5 Pro/Flash, Gemma, PaLM
- **Features**: Chat, Multimodal, Function calling
- **Rate Limits**: RPM/TPM per model

### 3. NVIDIA (NIM / Nemotron)
- **Base URL**: https://integrate.api.nvidia.com/v1
- **Auth**: Bearer token
- **Models**: Nemotron 3 Ultra, Llama 3.1, Mistral, etc.
- **Features**: Chat, Completion
- **Rate Limits**: Tier-based

### 4. OpenAI
- **Base URL**: https://api.openai.com/v1
- **Auth**: Bearer token
- **Models**: GPT-4o, GPT-4, GPT-3.5, o1, DALL-E, Whisper, TTS
- **Features**: Chat, Completion, Images, Audio, Embeddings, Fine-tuning

### 5. Anthropic
- **Base URL**: https://api.anthropic.com/v1
- **Auth**: x-api-key header
- **Models**: Claude 3.5 Sonnet, Opus, Haiku
- **Features**: Chat, Tool use, Prompt caching

### 6. Together.ai
- **Base URL**: https://api.together.xyz/v1
- **Auth**: Bearer token
- **Models**: 100+ open models (Llama, Mixtral, Qwen, etc.)
- **Features**: Chat, Completion, Fine-tuning

### 7. Groq
- **Base URL**: https://api.groq.com/openai/v1
- **Auth**: Bearer token
- **Models**: Llama 3.1, Mixtral, Gemma, Whisper
- **Features**: Ultra-fast inference, Chat, Audio

### 8. Fireworks AI
- **Base URL**: https://api.fireworks.ai/inference/v1
- **Auth**: Bearer token
- **Models**: Llama, Mixtral, Qwen, DeepSeek, etc.
- **Features**: Chat, Completion, Function calling

### 9. Perplexity
- **Base URL**: https://api.perplexity.ai
- **Auth**: Bearer token
- **Models**: Llama 3.1 Sonar, Mixtral
- **Features**: Search-augmented chat

### 10. Mistral AI
- **Base URL**: https://api.mistral.ai/v1
- **Auth**: Bearer token
- **Models**: Mistral Large, Small, Nemo, Codestral
- **Features**: Chat, Embeddings, Fine-tuning

### 11. Cohere
- **Base URL**: https://api.cohere.ai/v1
- **Auth**: Bearer token
- **Models**: Command R+, R, Embed, Rerank
- **Features**: Chat, Embeddings, Rerank, Classify

### 12. Replicate
- **Base URL**: https://api.replicate.com/v1
- **Auth**: Bearer token
- **Models**: 1000+ community models
- **Features**: Predictions, Training, Webhooks

### 13. Hugging Face (Inference API)
- **Base URL**: https://api-inference.huggingface.co/models
- **Auth**: Bearer token
- **Models**: 500k+ models
- **Features**: Inference, Fine-tuning

### 14. DeepSeek
- **Base URL**: https://api.deepseek.com/v1
- **Auth**: Bearer token
- **Models**: DeepSeek V2.5, Coder
- **Features**: Chat, Code completion

### 15. ElevenLabs (Already implemented)
- **Base URL**: https://api.elevenlabs.io/v1
- **Auth**: xi-api-key
- **Models**: TTS, STS, Voice Cloning, Dubbing

### 16. Azure OpenAI
- **Base URL**: https://{resource}.openai.azure.com
- **Auth**: api-key or Azure AD
- **Models**: Same as OpenAI + custom deployments

### 17. Custom/OpenAI-Compatible
- **Base URL**: User-defined
- **Auth**: Bearer token or custom headers
- **Models**: Whatever the endpoint supports

## Architecture

### Provider Registry
```typescript
interface Provider {
  id: string;
  name: string;
  description: string;
  logo: string;
  category: 'chat' | 'tts' | 'stt' | 'multimodal' | 'all';
  auth: AuthConfig;
  baseUrl: string;
  modelsEndpoint: string;
  capabilities: Capability[];
  rateLimits: RateLimitInfo;
  pricing: PricingInfo;
  docsUrl: string;
}

interface AuthConfig {
  type: 'bearer' | 'api-key-header' | 'query-param' | 'oauth2' | 'custom';
  headerName?: string; // e.g., 'x-api-key' for Anthropic
  queryParam?: string;
  customHeaders?: Record<string, string>;
}

interface Capability {
  type: 'chat' | 'completion' | 'embeddings' | 'images' | 'audio' | 'fine-tuning' | 'rerank' | 'search';
  endpoints: string[];
  formats?: string[];
}

interface RateLimitInfo {
  requestsPerMinute?: number;
  tokensPerMinute?: number;
  concurrentRequests?: number;
  tierBased: boolean;
}

interface PricingInfo {
  inputPer1k?: number;
  outputPer1k?: number;
  currency: 'USD';
  freeTier?: boolean;
}
```

### Connection Flow
1. User selects provider from categorized list
2. Enters API key (with validation hint)
3. Click "Test Connection" → validates key + fetches available models
4. On success: saves to localStorage + shows model selector
5. User selects default model(s) for each capability
6. System routes requests to selected provider/model

### Usage Tracking
- Per-provider usage stats (requests, tokens, cost estimate)
- Local storage + optional sync
- Alerts when approaching limits

### Model Selection UI
- Grouped by capability (Chat, TTS, STT, Embeddings, Images)
- Search/filter by name, provider, capability
- Show pricing, context window, max output
- Favorites/pinned models
