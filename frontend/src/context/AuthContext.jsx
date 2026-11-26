import { createContext, useContext, useEffect, useState } from 'react'
import { authApi } from '../api/authApi'
import { TOKEN_KEY } from '../api/axios'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    if (!localStorage.getItem(TOKEN_KEY)) {
      setLoading(false)
      return undefined
    }
    authApi
      .me()
      .then((data) => active && setUser(data))
      .catch(() => authApi.localLogout())
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const handleUnauthorized = () => setUser(null)
    window.addEventListener('auth:unauthorized', handleUnauthorized)
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized)
  }, [])

  async function login(credentials) {
    await authApi.login(credentials)
    const currentUser = await authApi.me()
    setUser(currentUser)
    return currentUser
  }

  async function register(payload) {
    await authApi.register(payload)
    return login({ email: payload.email, password: payload.password })
  }

  async function logout() {
    try {
      await authApi.logout()
    } finally {
      setUser(null)
    }
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, isAuthenticated: Boolean(user) }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
