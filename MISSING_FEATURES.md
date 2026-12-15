# After Flows vs ElevenLabs - Feature Parity Checklist

## ✅ COMPLETED (Core Studio)
- [x] Text-to-Speech (Device, Kokoro Neural, Custom API)
- [x] Voice Design (parameter-based, local)
- [x] Voice Cloning UI (instant + professional modes)
- [x] Speech-to-Speech (ElevenLabs)
- [x] Audio Isolation (ElevenLabs)
- [x] Sound Effects (Web Audio API)
- [x] Music Generation (Web Audio API)
- [x] Speech-to-Text (Browser Web Speech API)
- [x] Dubbing Studio (ElevenLabs, 29 languages)
- [x] Voice Library (25 voices, 20 languages)
- [x] Projects/History (localStorage)
- [x] Settings: Custom API (ElevenLabs, OpenAI, Azure, Custom)
- [x] Voice Settings: Stability, Similarity, Style, Pitch, Speed
- [x] Android Capacitor project
- [x] MIT License, README, branding

## ❌ MISSING - Need to Implement

### Voice Cloning (Real)
- [ ] **Real ElevenLabs voice cloning** - upload samples → create voice via API
- [ ] **Professional cloning** (30min+ audio, high-fidelity)
- [ ] **Voice preview during cloning** (ElevenLabs preview endpoint)
- [ ] **Clone management** (rename, delete via API)

### Voice Design (Real-time)
- [ ] **Real-time voice design preview** (ElevenLabs design endpoint)
- [ ] **Save designed voices to ElevenLabs account**
- [ ] **Voice design with seed control**

### Projects (Long-form)
- [ ] **Projects/Studio for long content** (chapters, multiple voices)
- [ ] **Project export** (full audiobook, podcast)
- [ ] **Chapter management**
- [ ] **Multiple voice assignment per project**

### Voice Library & Sharing
- [ ] **Community voice library** (browse shared voices)
- [ ] **Voice sharing** (generate shareable links)
- [ ] **Voice categories/tags**
- [ ] **Voice search/filter**

### Audio Tags & Pronunciation
- [ ] **Audio tags** ([laugh], [whisper], [sigh], etc.)
- [ ] **Pronunciation dictionary** (IPA, phoneme overrides)
- [ ] **Custom pronunciation per voice**

### API & Developer Tools
- [ ] **Browser SDK** (after-flows.js for embedding)
- [ ] **API documentation** (/docs)
- [ ] **API key management** (multiple keys, rate limits)
- [ ] **Webhooks** (generation complete, dubbing done)

### Workspaces & Teams
- [ ] **Workspaces** (multi-user, shared resources)
- [ ] **Team billing/usage**
- [ ] **Role-based access**

### Mobile App (Android)
- [ ] **Fix AAPT2 build issue** (Java 17 compatibility)
- [ ] **Signed release APK**
- [ ] **Play Store listing assets**
- [ ] **Native audio recording permission handling**

### GitHub & Deployment
- [ ] **Create GitHub repo** (after-flows)
- [ ] **Push code**
- [ ] **GitHub Actions CI/CD**
- [ ] **Release workflow** (APK artifacts)

### Polish & Parity
- [ ] **Streaming TTS** (chunked audio playback)
- [ ] **Voice similarity scoring**
- [ ] **Batch generation**
- [ ] **SSML support**
- [ ] **Voice latency optimization**
- [ ] **Offline-first PWA** (service worker)
