import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface CustomApiConfig {
  provider: 'elevenlabs' | 'openai' | 'azure' | 'google' | 'custom'
  apiKey: string
  baseUrl?: string
  voiceId?: string
  model?: string
  enabled: boolean
}

export interface PronunciationRule {
  word: string
  phonemes: string
  alias?: string
  type?: 'phoneme' | 'alias'
  locale?: string
}

export interface WorkspaceProfile {
  id: string
  name: string
  description?: string
  createdAt: string
}

export interface WebhookConfig {
  id: string
  name: string
  url: string
  secret?: string
  events: string[]
  enabled: boolean
  lastTriggered?: string
  lastStatus?: string
}

export interface VoiceCollection {
  id: string
  name: string
  description?: string
  voiceIds: string[]
  createdAt: string
}

export interface VoiceNote {
  rating?: number
  note?: string
}

interface SettingsState {
  customApi: CustomApiConfig
  setCustomApi: (config: Partial<CustomApiConfig>) => void
  clearCustomApi: () => void
  voiceDesignPresets: any[]
  addVoicePreset: (preset: any) => void
  deleteVoicePreset: (id: string) => void
  pronunciationRules: PronunciationRule[]
  pronunciationDictionaryId: string | null
  setPronunciationDictionaryId: (id: string | null) => void
  addPronunciationRule: (rule: PronunciationRule) => void
  deletePronunciationRule: (word: string) => void
  workspaces: WorkspaceProfile[]
  activeWorkspaceId: string
  createWorkspace: (name: string, description?: string) => string
  switchWorkspace: (id: string) => void
  renameWorkspace: (id: string, name: string) => void
  deleteWorkspace: (id: string) => void
  webhooks: WebhookConfig[]
  addWebhook: (webhook: Omit<WebhookConfig, 'id'>) => void
  toggleWebhook: (id: string) => void
  deleteWebhook: (id: string) => void
  recordWebhookStatus: (id: string, status: string) => void
  voiceCollections: VoiceCollection[]
  createVoiceCollection: (name: string, description?: string) => string
  deleteVoiceCollection: (id: string) => void
  toggleVoiceInCollection: (collectionId: string, voiceId: string) => void
  voiceNotes: Record<string, VoiceNote>
  setVoiceNote: (voiceId: string, note: VoiceNote) => void
}

const defaultApiConfig: CustomApiConfig = {
  provider: 'elevenlabs',
  apiKey: '',
  baseUrl: '',
  voiceId: '',
  model: '',
  enabled: false,
}

const defaultWorkspace: WorkspaceProfile = {
  id: 'default',
  name: 'Local workspace',
  description: 'Saved in this browser',
  createdAt: new Date(0).toISOString(),
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      customApi: defaultApiConfig,
      setCustomApi: (config) =>
        set((state) => ({
          customApi: { ...state.customApi, ...config },
        })),
      clearCustomApi: () =>
        set({ customApi: defaultApiConfig }),
      voiceDesignPresets: [],
      addVoicePreset: (preset) =>
        set((state) => ({
          voiceDesignPresets: [...state.voiceDesignPresets, { ...preset, id: `preset_${Date.now()}` }],
        })),
      deleteVoicePreset: (id) =>
        set((state) => ({
          voiceDesignPresets: state.voiceDesignPresets.filter((p) => p.id !== id),
        })),
      pronunciationRules: [],
      pronunciationDictionaryId: null,
      setPronunciationDictionaryId: (id) => set({ pronunciationDictionaryId: id }),
      addPronunciationRule: (rule) =>
        set((state) => ({
          pronunciationRules: [
            ...state.pronunciationRules.filter((r) => r.word.toLowerCase() !== rule.word.toLowerCase()),
            rule,
          ],
        })),
      deletePronunciationRule: (word) =>
        set((state) => ({
          pronunciationRules: state.pronunciationRules.filter((r) => r.word.toLowerCase() !== word.toLowerCase()),
        })),
      workspaces: [defaultWorkspace],
      activeWorkspaceId: 'default',
      createWorkspace: (name, description) => {
        const id = `ws_${Date.now().toString(36)}`
        set((state) => ({
          workspaces: [
            ...state.workspaces,
            { id, name: name.trim(), description: description?.trim() || 'Saved in this browser', createdAt: new Date().toISOString() },
          ],
          activeWorkspaceId: id,
        }))
        return id
      },
      switchWorkspace: (id) => set({ activeWorkspaceId: id }),
      renameWorkspace: (id, name) =>
        set((state) => ({
          workspaces: state.workspaces.map((ws) => (ws.id === id ? { ...ws, name: name.trim() || ws.name } : ws)),
        })),
      deleteWorkspace: (id) =>
        set((state) => {
          if (id === 'default') return state
          const next = state.workspaces.filter((ws) => ws.id !== id)
          return {
            workspaces: next.length > 0 ? next : [defaultWorkspace],
            activeWorkspaceId: state.activeWorkspaceId === id ? 'default' : state.activeWorkspaceId,
          }
        }),
      webhooks: [],
      addWebhook: (webhook) =>
        set((state) => ({
          webhooks: [...state.webhooks, { ...webhook, id: `wh_${Date.now().toString(36)}` }],
        })),
      toggleWebhook: (id) =>
        set((state) => ({
          webhooks: state.webhooks.map((wh) => (wh.id === id ? { ...wh, enabled: !wh.enabled } : wh)),
        })),
      deleteWebhook: (id) =>
        set((state) => ({
          webhooks: state.webhooks.filter((wh) => wh.id !== id),
        })),
      recordWebhookStatus: (id, status) =>
        set((state) => ({
          webhooks: state.webhooks.map((wh) =>
            wh.id === id ? { ...wh, lastTriggered: new Date().toISOString(), lastStatus: status } : wh,
          ),
        })),
      voiceCollections: [
        {
          id: 'col_narrators',
          name: 'Narrators & Audiobooks',
          description: 'Long-form storytelling voices',
          voiceIds: ['aria', 'theo', 'isla'],
          createdAt: new Date(0).toISOString(),
        },
      ],
      createVoiceCollection: (name, description) => {
        const id = `col_${Date.now().toString(36)}`
        set((state) => ({
          voiceCollections: [
            ...state.voiceCollections,
            { id, name: name.trim(), description: description?.trim(), voiceIds: [], createdAt: new Date().toISOString() },
          ],
        }))
        return id
      },
      deleteVoiceCollection: (id) =>
        set((state) => ({
          voiceCollections: state.voiceCollections.filter((c) => c.id !== id),
        })),
      toggleVoiceInCollection: (collectionId, voiceId) =>
        set((state) => ({
          voiceCollections: state.voiceCollections.map((c) => {
            if (c.id !== collectionId) return c
            const exists = c.voiceIds.includes(voiceId)
            return {
              ...c,
              voiceIds: exists ? c.voiceIds.filter((id) => id !== voiceId) : [...c.voiceIds, voiceId],
            }
          }),
        })),
      voiceNotes: {},
      setVoiceNote: (voiceId, note) =>
        set((state) => ({
          voiceNotes: {
            ...state.voiceNotes,
            [voiceId]: { ...state.voiceNotes[voiceId], ...note },
          },
        })),
    }),
    {
      name: 'after-flows-settings',
      partialize: (state) => ({
        customApi: state.customApi,
        voiceDesignPresets: state.voiceDesignPresets,
        pronunciationRules: state.pronunciationRules,
        pronunciationDictionaryId: state.pronunciationDictionaryId,
        workspaces: state.workspaces,
        activeWorkspaceId: state.activeWorkspaceId,
        webhooks: state.webhooks,
        voiceCollections: state.voiceCollections,
        voiceNotes: state.voiceNotes,
      }),
    }
  )
)

export async function dispatchClientWebhooks(event: string, payload: Record<string, unknown>): Promise<void> {
  const { webhooks, recordWebhookStatus } = useSettingsStore.getState()
  const active = webhooks.filter((w) => w.enabled && (w.events.includes(event) || w.events.includes('*')))
  await Promise.all(
    active.map(async (wh) => {
      try {
        const res = await fetch(wh.url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(wh.secret ? { 'X-AfterFlows-Signature': wh.secret } : {}),
          },
          body: JSON.stringify({ event, timestamp: new Date().toISOString(), payload }),
        })
        recordWebhookStatus(wh.id, `HTTP ${res.status}`)
      } catch (err) {
        recordWebhookStatus(wh.id, err instanceof Error ? err.message : 'Network error')
      }
    }),
  )
}