// After Flows Browser SDK - ES Module
// import { afterFlows, AfterFlowsSDK } from 'after-flows-sdk'

export const VERSION = '1.0.0';
export const DEFAULT_BASE = 'https://www.afterflows.app';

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

export class AfterFlowsSDK {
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

export const afterFlows = new AfterFlowsSDK();

export const speak = (text, options) => afterFlows.speak(text, options);
export const stop = () => afterFlows.stop();
export const setApiKey = (key) => afterFlows.setApiKey(key);
export const setBaseUrl = (url) => afterFlows.setBaseUrl(url);
export const setDefaultVoice = (voice) => afterFlows.setDefaultVoice(voice);
export const setDefaultSettings = (settings) => afterFlows.setDefaultSettings(settings);

export default afterFlows;
