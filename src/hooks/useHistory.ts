import { useCallback } from 'react'
import { makeHistoryId, type HistoryItem } from '@/data/studio'
import { useLocalStorage } from '@/hooks/useLocalStorage'

export function useHistory() {
  const [history, setHistory, resetHistory] = useLocalStorage<HistoryItem[]>(
    'after-flows.history',
    [],
  )

  const addHistory = useCallback(
    (item: Omit<HistoryItem, 'id' | 'createdAt'>) => {
      const entry: HistoryItem = {
        ...item,
        id: makeHistoryId(),
        createdAt: new Date().toISOString(),
      }
      setHistory((current) => [entry, ...current].slice(0, 60))
      return entry
    },
    [setHistory],
  )

  const removeHistory = useCallback(
    (id: string) => {
      setHistory((current) => current.filter((item) => item.id !== id))
    },
    [setHistory],
  )

  return { history, addHistory, removeHistory, clearHistory: resetHistory }
}
