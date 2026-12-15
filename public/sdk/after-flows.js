// After Flows Browser SDK
// Usage: <script src="https://www.afterflows.app/sdk/after-flows.js"></script>
// Or: import { afterFlows } from 'after-flows-sdk'

(function (global, factory) {
  typeof exports === 'object' && typeof module !== 'undefined' ? factory(exports) :
  typeof define === 'function' && define.amd ? define(['exports'], factory) :
  (global = typeof globalThis !== 'undefined' ? globalThis : global || self, factory(global.afterFlows = {}));
})(this, (function (exports) {
  'use strict';

  const VERSION = '1.0.0';
  const DEFAULT_BASE = 'https://www.afterflows.app';

  // Audio context for playback
  let audioContext = null;
  let currentAudio = null;
  let currentSource = null;

  function getAudioContext() {
    if (!audioContext) {
      audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
    return audioContext;
  }

  function stopCurrent() {
    if (currentSource) {
      try { currentSource.stop(); } catch (_) {}
      currentSource = null;
    }
    if (currentAudio) {
      currentAudio.pause();
      currentAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  async function fetchAudio(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.arrayBuffer();
  }

  async function playBuffer(arrayBuffer) {
    const ctx = getAudioContext();
    if (ctx.state === 'suspended') await ctx.resume();
    const buffer = await ctx.decodeAudioData(arrayBuffer);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    currentSource = source;
    source.start(0);
    return new Promise((resolve) => {
      source.onended = () => {
        if (currentSource === source) currentSource = null;
        resolve();
      };
    });
  }

  function speakLocalFallback(text, settings) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return Promise.reject(new Error('Web Speech API unavailable'));
    }
    stopCurrent();
    return new Promise((resolve) => {
      const u = new SpeechSynthesisUtterance(text);
      u.rate = settings.speed || 1;
      u.pitch = 1 + (settings.tone || 0) * 0.25;
      u.onend = resolve;
      u.onerror = resolve;
      window.speechSynthesis.speak(u);
    });
  }

  class AfterFlowsSDK {
    constructor(options = {}) {
      this.baseUrl = options.baseUrl || DEFAULT_BASE;
      this.apiKey = options.apiKey || null;
      this.defaultVoice = options.defaultVoice || 'aria';
      this.defaultSettings = {
        speed: 1,
        stability: 0.55,
        similarity: 0.75,
        style: 0.35,
        tone: 0,
        ...options.defaultSettings,
      };
    }

    async speak(text, options = {}) {
      if (!text || !text.trim()) throw new Error('Text is required');

      const voice = options.voice || this.defaultVoice;
      const settings = { ...this.defaultSettings, ...options.settings };

      const params = new URLSearchParams({
        text: text.trim(),
        voice,
        speed: String(settings.speed),
        stability: String(settings.stability ?? 0.55),
        similarity: String(settings.similarity ?? 0.75),
        style: String(settings.style ?? 0.35),
        tone: String(settings.tone ?? 0),
      });

      if (this.apiKey) params.set('api_key', this.apiKey);

      const url = `${this.baseUrl}/api/speak?${params.toString()}`;

      if (options.local) {
        await speakLocalFallback(text.trim(), settings);
        return;
      }

      if (options.stream) {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`TTS failed: ${response.status}`);
        return response.body;
      }

      try {
        const arrayBuffer = await fetchAudio(url);
        if (options.autoPlay !== false) {
          stopCurrent();
          await playBuffer(arrayBuffer);
        }
        return arrayBuffer;
      } catch (err) {
        if (options.autoPlay !== false) {
          await speakLocalFallback(text.trim(), settings);
          return;
        }
        throw err;
      }
    }

    async speakStream(text, options = {}) {
      const voice = options.voice || this.defaultVoice;
      const settings = { ...this.defaultSettings, ...options.settings };

      const params = new URLSearchParams({
        text: text.trim(),
        voice,
        speed: String(settings.speed),
        stability: String(settings.stability ?? 0.55),
        similarity: String(settings.similarity ?? 0.75),
        style: String(settings.style ?? 0.35),
        tone: String(settings.tone ?? 0),
      });

      if (this.apiKey) params.set('api_key', this.apiKey);

      const url = `${this.baseUrl}/api/speak?${params.toString()}`;
      const response = await fetch(url);
      if (!response.ok) throw new Error(`TTS failed: ${response.status}`);

      const reader = response.body.getReader();
      const ctx = getAudioContext();
      if (ctx.state === 'suspended') await ctx.resume();

      const chunks = [];
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
      }

      const allChunks = new Uint8Array(chunks.reduce((acc, chunk) => acc + chunk.length, 0));
      let offset = 0;
      for (const chunk of chunks) {
        allChunks.set(chunk, offset);
        offset += chunk.length;
      }

      if (options.autoPlay !== false) {
        stopCurrent();
        await playBuffer(allChunks.buffer);
      }
      return allChunks.buffer;
    }

    stop() {
      stopCurrent();
    }

    setApiKey(key) {
      this.apiKey = key;
    }

    setBaseUrl(url) {
      this.baseUrl = url;
    }

    setDefaultVoice(voice) {
      this.defaultVoice = voice;
    }

    setDefaultSettings(settings) {
      this.defaultSettings = { ...this.defaultSettings, ...settings };
    }
  }

  function autoInit() {
    const scripts = document.querySelectorAll('script[data-after-flows-api-key]');
    scripts.forEach((script) => {
      const apiKey = script.getAttribute('data-after-flows-api-key');
      const baseUrl = script.getAttribute('data-after-flows-base-url');
      const voice = script.getAttribute('data-after-flows-voice');
      window.afterFlows = new AfterFlowsSDK({ apiKey, baseUrl, defaultVoice: voice });
    });
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', autoInit);
    } else {
      autoInit();
    }
  }

  exports.AfterFlowsSDK = AfterFlowsSDK;
  exports.version = VERSION;
  exports.createClient = (options) => new AfterFlowsSDK(options);

  const afterFlows = new AfterFlowsSDK();
  exports.default = afterFlows;
  exports.speak = (text, options) => afterFlows.speak(text, options);
  exports.stop = () => afterFlows.stop();
  exports.setApiKey = (key) => afterFlows.setApiKey(key);
  exports.setBaseUrl = (url) => afterFlows.setBaseUrl(url);
  exports.setDefaultVoice = (voice) => afterFlows.setDefaultVoice(voice);
  exports.setDefaultSettings = (settings) => afterFlows.setDefaultSettings(settings);

  Object.defineProperty(exports, '__esModule', { value: true });
}));
