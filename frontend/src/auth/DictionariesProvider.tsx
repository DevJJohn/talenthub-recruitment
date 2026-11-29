import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { publicApi } from '@/api/public'
import type { Dictionaries } from '@/api/types'
import { DictionariesContext } from '@/hooks/useDictionaries'

const EMPTY_DICTIONARIES: Dictionaries = {
  industries: [],
  cities: [],
  skills: [],
  job_types: [],
  experience_levels: [],
  education_levels: [],
  company_sizes: [],
}

export function DictionariesProvider({ children }: { children: ReactNode }) {
  const [dictionaries, setDictionaries] = useState<Dictionaries | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError(null)
    publicApi
      .dictionaries()
      .then((data) => {
        if (!alive) return
        setDictionaries(data)
      })
      .catch((err: unknown) => {
        if (!alive) return
        setError(err instanceof Error ? err.message : '字典加载失败')
        setDictionaries(EMPTY_DICTIONARIES)
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [tick])

  const value = useMemo(
    () => ({
      dictionaries,
      loading,
      error,
      reload: () => setTick((current) => current + 1),
    }),
    [dictionaries, loading, error],
  )

  return <DictionariesContext.Provider value={value}>{children}</DictionariesContext.Provider>
}
