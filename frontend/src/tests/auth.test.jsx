import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import Login from '../pages/Login'
import Register from '../pages/Register'

const mocks = vi.hoisted(() => ({ login: vi.fn(), register: vi.fn(), navigate: vi.fn() }))

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    login: mocks.login,
    register: mocks.register,
    logout: vi.fn(),
    user: null,
    isAuthenticated: false,
    loading: false,
  }),
}))

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal()
  return { ...actual, useNavigate: () => mocks.navigate }
})

describe('authentication forms', () => {
  beforeEach(() => vi.clearAllMocks())

  it('logs in with entered credentials', async () => {
    const user = userEvent.setup()
    mocks.login.mockResolvedValue({ id: '1', email: 'user@example.com' })
    render(<MemoryRouter><Login /></MemoryRouter>)

    await user.type(screen.getByLabelText('Email address'), 'user@example.com')
    await user.type(screen.getByLabelText('Password'), 'StrongPass123!')
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    await waitFor(() => expect(mocks.login).toHaveBeenCalledWith({
      email: 'user@example.com', password: 'StrongPass123!',
    }))
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith('/dashboard'))
  })

  it('shows an error when login fails', async () => {
    const user = userEvent.setup()
    mocks.login.mockRejectedValue(new Error('Incorrect email or password'))
    render(<MemoryRouter><Login /></MemoryRouter>)
    await user.type(screen.getByLabelText('Email address'), 'user@example.com')
    await user.type(screen.getByLabelText('Password'), 'wrong')
    await user.click(screen.getByRole('button', { name: /sign in/i }))
    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument())
  })

  it('validates matching passwords on registration', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter><Register /></MemoryRouter>)
    await user.type(screen.getByLabelText('Full name'), 'Jane Doe')
    await user.type(screen.getByLabelText('Email address'), 'jane@example.com')
    await user.type(screen.getByLabelText('Password'), 'StrongPass123!')
    await user.type(screen.getByLabelText('Confirm password'), 'Different123!')
    fireEvent.submit(screen.getByRole('button', { name: /create account/i }).closest('form'))
    expect(await screen.findByText('Passwords do not match.')).toBeInTheDocument()
    expect(mocks.register).not.toHaveBeenCalled()
  })

  it('registers with valid input', async () => {
    const user = userEvent.setup()
    mocks.register.mockResolvedValue({ id: '1' })
    render(<MemoryRouter><Register /></MemoryRouter>)
    await user.type(screen.getByLabelText('Full name'), 'Jane Doe')
    await user.type(screen.getByLabelText('Email address'), 'jane@example.com')
    await user.type(screen.getByLabelText('Password'), 'StrongPass123!')
    await user.type(screen.getByLabelText('Confirm password'), 'StrongPass123!')
    await user.click(screen.getByRole('button', { name: /create account/i }))
    await waitFor(() => expect(mocks.register).toHaveBeenCalledWith({
      name: 'Jane Doe', email: 'jane@example.com', password: 'StrongPass123!', confirm_password: 'StrongPass123!',
    }))
  })
})
