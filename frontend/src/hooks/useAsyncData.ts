import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react'

interface AsyncState<T> {
  data: T | null
  loading: boolean
  error: string | null
}

export interface AsyncResult<T> extends AsyncState<T> {
  reload: () => void
}

/**
 * Small data-loading helper: keeps the last data while reloading, exposes an
 * error string and a manual reload trigger.
 */
export function useAsyncData<T>(loader: () => Promise<T>, deps: DependencyList = []): AsyncResult<T> {
  const loaderRef = useRef(loader)
  loaderRef.current = loader
  const [state, setState] = useState<AsyncState<T>>({
    data: null,
    loading: true,
    error: null,
  })
  const [tick, setTick] = useState(0)

  const reload = useCallback(() => setTick((value) => value + 1), [])

  useEffect(() => {
    let alive = true
    setState((previous) => ({ ...previous, loading: true, error: null }))
    loaderRef
      .current()
      .then((data) => {
        if (alive) setState({ data, loading: false, error: null })
      })
      .catch((error: unknown) => {
        if (!alive) return
        setState({
          data: null,
          loading: false,
          error: error instanceof Error ? error.message : '加载失败，请稍后重试',
        })
      })
    return () => {
      alive = false
    }
    // Loader identity is intentionally excluded; deps are supplied by callers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick])

  return { ...state, reload }
}
