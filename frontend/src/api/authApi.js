import { api, TOKEN_KEY } from './axios'

export const authApi = {
  async register(payload) {
    const { data } = await api.post('/api/auth/register', payload)
    return data
  },
  async login(payload) {
    const { data } = await api.post('/api/auth/login', payload)
    localStorage.setItem(TOKEN_KEY, data.access_token)
    return data
  },
  async me() {
    const { data } = await api.get('/api/auth/me')
    return data
  },
  async logout() {
    try {
      await api.post('/api/auth/logout')
    } finally {
      localStorage.removeItem(TOKEN_KEY)
    }
  },
  localLogout() {
    localStorage.removeItem(TOKEN_KEY)
  },
}
