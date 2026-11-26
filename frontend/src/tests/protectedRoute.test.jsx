import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import ProtectedRoute from '../components/ProtectedRoute'

const state = vi.hoisted(() => ({ auth: { isAuthenticated: false, loading: false } }))
vi.mock('../context/AuthContext', () => ({ useAuth: () => state.auth }))

function renderRoute() {
  return render(
    <MemoryRouter initialEntries={['/private']}>
      <Routes>
        <Route element={<ProtectedRoute />}>
          <Route path="/private" element={<div>Private content</div>} />
        </Route>
        <Route path="/login" element={<div>Login page</div>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('protected routes', () => {
  it('redirects unauthenticated users to login', () => {
    state.auth = { isAuthenticated: false, loading: false }
    renderRoute()
    expect(screen.getByText('Login page')).toBeInTheDocument()
    expect(screen.queryByText('Private content')).not.toBeInTheDocument()
  })

  it('renders protected content for authenticated users', () => {
    state.auth = { isAuthenticated: true, loading: false }
    renderRoute()
    expect(screen.getByText('Private content')).toBeInTheDocument()
  })

  it('shows a loading state while checking the session', () => {
    state.auth = { isAuthenticated: false, loading: true }
    renderRoute()
    expect(screen.getByRole('status')).toBeInTheDocument()
  })
})
