import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ThemeProvider } from './context/ThemeContext'
import { AuthProvider } from './context/AuthContext'
import App from './App'

vi.mock('./lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./lib/api')>()
  return {
    ...actual,
    default: {
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      delete: vi.fn(),
      interceptors: { request: { use: vi.fn() }, response: { use: vi.fn() } },
    },
  }
})

import api from './lib/api'
const mockedApi = api as unknown as { get: ReturnType<typeof vi.fn> }

function renderApp(route = '/') {
  return render(
    <ThemeProvider>
      <MemoryRouter initialEntries={[route]}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </MemoryRouter>
    </ThemeProvider>,
  )
}

describe('App routing', () => {
  beforeEach(() => {
    mockedApi.get.mockReset()
  })

  it('renders landing page for anonymous users', async () => {
    renderApp('/')
    expect(await screen.findByText(/Understand the gap/i)).toBeInTheDocument()
    expect(screen.getByText(/Analyze my resume/i)).toBeInTheDocument()
  })

  it('shows login page', async () => {
    renderApp('/login')
    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument()
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument()
  })

  it('redirects protected routes to login when unauthenticated', async () => {
    renderApp('/dashboard')
    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument()
  })

  it('renders dashboard for authenticated user', async () => {
    localStorage.setItem('rsga_token', 'test-token')
    mockedApi.get.mockImplementation((url: string) => {
      if (url === '/auth/me') return Promise.resolve({ data: { id: 'u1', email: 'a@b.com', full_name: 'Alex', created_at: '2026-01-01T00:00:00Z' } })
      if (url === '/analyses/dashboard') return Promise.resolve({ data: { total_resumes: 1, total_jobs: 2, total_analyses: 3, latest_analysis: null, category_distribution: [], trend: [], recent_analyses: [], recent_learning_activity: [] } })
      return Promise.resolve({ data: {} })
    })
    renderApp('/dashboard')
    expect(await screen.findByText(/Track your analyses/i)).toBeInTheDocument()
    expect(screen.getByText(/New analysis/i)).toBeInTheDocument()
  })
})
