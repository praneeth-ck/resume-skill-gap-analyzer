import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import JobManagement from '../pages/JobManagement'

const mocks = vi.hoisted(() => ({
  list: vi.fn(), create: vi.fn(), updateSkills: vi.fn(), remove: vi.fn(),
}))
vi.mock('../api/jobApi', () => ({ jobApi: mocks }))

const job = {
  id: 'j1', title: 'Backend Engineer', company: 'Acme', description: 'Python and PostgreSQL required. Docker preferred.',
  extracted_skills: ['Python', 'PostgreSQL', 'Docker'], mandatory_skills: [], preferred_skills: [],
  created_at: '2026-01-01T00:00:00Z',
}

describe('job management', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.list.mockResolvedValue({ items: [job], total: 1 })
    mocks.create.mockResolvedValue({ ...job, id: 'j2', title: 'New Role' })
    mocks.updateSkills.mockResolvedValue(job)
  })

  it('creates a job from the form', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter><JobManagement /></MemoryRouter>)
    await waitFor(() => expect(screen.getByText('Backend Engineer')).toBeInTheDocument())

    await user.type(screen.getByLabelText('Job title'), 'New Role')
    await user.type(screen.getByLabelText(/Company/), 'Globex')
    await user.type(screen.getByLabelText('Full description'), 'We need a React developer with TypeScript and Git experience.')
    await user.click(screen.getByRole('button', { name: /save job/i }))

    await waitFor(() => expect(mocks.create).toHaveBeenCalledWith({
      title: 'New Role', company: 'Globex',
      description: 'We need a React developer with TypeScript and Git experience.',
    }))
  })

  it('reviews detected skills and saves classifications', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter><JobManagement /></MemoryRouter>)
    await waitFor(() => expect(screen.getByText('Backend Engineer')).toBeInTheDocument())

    await user.click(screen.getByRole('button', { name: /toggle details/i }))
    const mandatoryButtons = screen.getAllByRole('button', { name: /mandatory/i })
    await user.click(mandatoryButtons[0])
    await user.click(screen.getByRole('button', { name: /save skill review/i }))

    await waitFor(() => expect(mocks.updateSkills).toHaveBeenCalledWith('j1', expect.objectContaining({
      extracted_skills: ['Python', 'PostgreSQL', 'Docker'],
      mandatory_skills: ['Python'],
    })))
  })
})
