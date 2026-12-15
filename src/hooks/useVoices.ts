import { useCallback } from 'react'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import type { CustomVoice } from '@/data/voices'

export function useCustomVoices() {
  const [customVoices, setCustomVoices, reset] = useLocalStorage<CustomVoice[]>(
    'after-flows.customVoices',
    [],
  )

  const addCustomVoice = useCallback(
    (voice: CustomVoice) => {
      setCustomVoices((current) => [
        voice,
        ...current.filter((item) => item.id !== voice.id),
      ])
    },
    [setCustomVoices],
  )

  const removeCustomVoice = useCallback(
    (id: string) => {
      setCustomVoices((current) => current.filter((item) => item.id !== id))
    },
    [setCustomVoices],
  )

  const renameCustomVoice = useCallback(
    (id: string, name: string) => {
      setCustomVoices((current) =>
        current.map((item) =>
          item.id === id
            ? { ...item, name, initials: name.slice(0, 2).toUpperCase() }
            : item,
        ),
      )
    },
    [setCustomVoices],
  )

  return { customVoices, setCustomVoices, addCustomVoice, removeCustomVoice, renameCustomVoice, reset }
}

export function useFavorites() {
  const [favorites, setFavorites] = useLocalStorage<string[]>(
    'after-flows.favoriteVoices',
    [],
  )

  return { favorites, setFavorites }
}
