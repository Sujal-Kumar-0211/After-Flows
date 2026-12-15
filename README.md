# After Flows

**After Flows** is an open-source AI Voice Studio for API-powered Text-to-Speech, Emotional Voice Cloning, Voice Design, Speech-to-Speech, Dubbing, Sound Effects, Music, and Speech-to-Text — available on both **Web** and **Android**.

---

## Live Links

- **Website (GitHub Pages):** https://sujal-kumar-0211.github.io/After-Flows/
- **Android App (Download APK):** https://github.com/Sujal-Kumar-0211/After-Flows/releases/latest/download/after-flows-debug.apk
- **Repository:** https://github.com/Sujal-Kumar-0211/After-Flows

---

## Key Features

- **API-First Voice Generation:** Works directly with your connected API keys (**ElevenLabs**, **OpenAI** `gpt-4o-mini-tts` / `tts-1-hd`, **Azure Speech**, and **Custom Endpoints**) with deterministic seed & lossless PCM/WAV or 192kbps MP3 export.
- **Emotional Voice Cloning:** Clone voices via ElevenLabs (`/v1/voices/add` & PVC) or custom endpoints with multi-emotion support (**Natural, Happy, Cry, Sad, Angry, Excited, Whisper, Laughing, Scared, Calm, Dramatic, Surprised**) and exact voice-match fidelity.
- **Full Audio Studio:** Voice Design & Remix, Speech-to-Speech, Audio Isolation, AI Sound Effects, AI Music, Multi-language Dubbing, Scribe v2 / Whisper Transcription, Agents, Workflows & Reader.
- **25+ AI Providers (BYOK):** Your API keys and voice profiles remain in your browser/app storage with zero middleman servers.

---

## How to Use

1. Open the website or install the Android APK.
2. Go to **Settings → API Providers** and connect your API key (e.g., ElevenLabs or OpenAI).
3. Open **Studio** to clone voices with emotions or generate studio speech.

---

## Local Build

```bash
npm install
npm run dev       # Local dev server
npm run build     # Production web build (dist/)
npm run lint      # Lint check
```

## License

MIT License
