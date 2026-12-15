// TypeScript definitions for After Flows Browser SDK

export interface AfterFlowsSettings {
  speed?: number;
  stability?: number;
  similarity?: number;
  style?: number;
  tone?: number;
}

export interface SpeakOptions {
  voice?: string;
  settings?: AfterFlowsSettings;
  autoPlay?: boolean;
  stream?: boolean;
  local?: boolean;
}

export interface AfterFlowsSDKOptions {
  baseUrl?: string;
  apiKey?: string;
  defaultVoice?: string;
  defaultSettings?: AfterFlowsSettings;
}

export declare class AfterFlowsSDK {
  constructor(options?: AfterFlowsSDKOptions);
  speak(text: string, options?: SpeakOptions): Promise<ArrayBuffer | ReadableStream<Uint8Array> | void>;
  stop(): void;
  setApiKey(key: string): void;
  setBaseUrl(url: string): void;
  setDefaultVoice(voice: string): void;
  setDefaultSettings(settings: AfterFlowsSettings): void;
}

export declare const afterFlows: AfterFlowsSDK;

export declare function speak(text: string, options?: SpeakOptions): Promise<ArrayBuffer | ReadableStream<Uint8Array> | void>;
export declare function stop(): void;
export declare function setApiKey(key: string): void;
export declare function setBaseUrl(url: string): void;
export declare function setDefaultVoice(voice: string): void;
export declare function setDefaultSettings(settings: AfterFlowsSettings): void;

export declare const VERSION: string;
export declare const DEFAULT_BASE: string;

export default afterFlows;
