import axios from 'axios'

export const TOKEN_KEY = 'rsa_access_token'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000',
  timeout: 60000,
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || ''
    if (error.response?.status === 401 && !url.includes('/auth/login') && !url.includes('/auth/register')) {
      localStorage.removeItem(TOKEN_KEY)
      window.dispatchEvent(new CustomEvent('auth:unauthorized'))
    }
    return Promise.reject(error)
  },
)

export function getErrorMessage(error) {
  const data = error?.response?.data
  if (data?.detail) {
    if (typeof data.detail === 'string') return data.detail
    if (Array.isArray(data.detail)) return data.detail.map((item) => item.msg || 'Invalid input').join(', ')
  }
  if (data?.errors?.length) return data.errors.map((item) => item.message).join(', ')
  if (error?.response?.status === 403) return 'You do not have permission to do that.'
  if (error?.code === 'ECONNABORTED') return 'The server took too long to respond. Please try again.'
  if (!error?.response) return 'Unable to reach the server. Check your connection and try again.'
  return 'Something went wrong. Please try again.'
}
