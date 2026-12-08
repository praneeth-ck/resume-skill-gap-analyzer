import axios from 'axios'
import { toast } from 'react-hot-toast'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 120_000,
})

export const TOKEN_KEY = 'rsga_token'

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) {
    config.headers = config.headers ?? {}
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401 && localStorage.getItem(TOKEN_KEY)) {
      localStorage.removeItem(TOKEN_KEY)
      window.dispatchEvent(new Event('rsga:logout'))
    }
    return Promise.reject(error)
  },
)

export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      | { detail?: string; errors?: Array<{ msg?: string; loc?: Array<string | number> }> }
      | undefined
    if (data?.detail) return data.detail
    if (data?.errors?.length) {
      const first = data.errors[0]
      return first.msg || 'Request validation failed.'
    }
    if (error.code === 'ECONNABORTED') {
      return 'The request timed out. AI requests can take longer; please try again.'
    }
    if (!error.response) {
      return 'Unable to reach the server. Check that the backend is running.'
    }
  }
  if (error instanceof Error) return error.message
  return 'Something went wrong. Please try again.'
}

export function notifyError(error: unknown) {
  toast.error(getErrorMessage(error))
}

export default api
