import { createContext, useContext } from 'react'
import type { Dictionaries } from '@/api/types'

export interface DictionariesContextValue {
  dictionaries: Dictionaries | null
  loading: boolean
  error: string | null
  reload: () => void
}

export const DictionariesContext = createContext<DictionariesContextValue | null>(null)

export function useDictionaries(): DictionariesContextValue {
  const value = useContext(DictionariesContext)
  if (!value) throw new Error('useDictionaries must be used inside DictionariesProvider')
  return value
}
