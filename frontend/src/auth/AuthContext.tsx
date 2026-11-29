import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { authApi } from '@/api/auth'
import type { CurrentUser } from '@/api/types'
import {
  clearStoredAuth,
  getStoredToken,
  getStoredUser,
  storeAuth,
  storeUser,
} from '@/utils/storage'

interface AuthContextValue {
  user: CurrentUser | null
  token: string | null
  loading: boolean
  login: (account: string, password: string) => Promise<CurrentUser>
  logout: () => Promise<void>
  refreshUser: () => Promise<CurrentUser | null>
}

const AuthContext = createContext<AuthContextValue | null>(null)

const initialToken = getStoredToken()

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(initialToken)
  const [user, setUser] = useState<CurrentUser | null>(
    initialToken ? getStoredUser() : null,
  )
  const [loading, setLoading] = useState(Boolean(initialToken))

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null)
      setToken(null)
      setLoading(false)
    }
    window.addEventListener('auth:unauthorized', handleUnauthorized)
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized)
  }, [])

  useEffect(() => {
    if (!token) {
      setLoading(false)
      return
    }
    let alive = true
    authApi
      .me()
      .then((me) => {
        if (!alive) return
        setUser(me)
        storeUser(me)
      })
      .catch(() => {
        if (!alive) return
        clearStoredAuth()
        setUser(null)
        setToken(null)
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
    // Only hydrate once for the stored token; login/refresh handle later updates.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const login = useCallback(async (account: string, password: string) => {
    const response = await authApi.login(account, password)
    const basic = response.user as CurrentUser
    storeAuth(response.access_token, basic)
    setToken(response.access_token)
    setUser(basic)
    setLoading(false)
    try {
      const me = await authApi.me()
      setUser(me)
      storeUser(me)
      return me
    } catch {
      return basic
    }
  }, [])

  const logout = useCallback(async () => {
    try {
      await authApi.logout()
    } catch {
      // A revoked/expired token should still clear the local session.
    } finally {
      clearStoredAuth()
      setToken(null)
      setUser(null)
      setLoading(false)
    }
  }, [])

  const refreshUser = useCallback(async () => {
    try {
      const me = await authApi.me()
      setUser(me)
      storeUser(me)
      return me
    } catch {
      return null
    }
  }, [])

  const value = useMemo(
    () => ({ user, token, loading, login, logout, refreshUser }),
    [user, token, loading, login, logout, refreshUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider')
  return value
}
