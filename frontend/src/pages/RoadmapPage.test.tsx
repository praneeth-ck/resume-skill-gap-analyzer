import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import api from '../lib/api'
import RoadmapPage from './RoadmapPage'

vi.mock('../lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/api')>()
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

const mockedApi = api as unknown as {
  get: ReturnType<typeof vi.fn>
  put: ReturnType<typeof vi.fn>
}

const roadmapSummary = {
  id: 'rm1',
  title: 'Frontend foundations',
  description: 'Close the React gap.',
  analysis_id: 'an1',
  created_at: '2026-01-01T00:00:00Z',
  total_topics: 1,
  completed_topics: 0,
  progress_percent: 0,
}

function detail(completed: boolean) {
  return {
    ...roadmapSummary,
    completed_topics: completed ? 1 : 0,
    progress_percent: completed ? 100 : 0,
    disclaimer: 'Completing topics records study activity only.',
    phases: [
      {
        id: 'ph1',
        title: 'Phase 1',
        description: 'Build the core skill.',
        order_index: 0,
        learning_objectives: ['Understand React'],
        exercises: ['Build a small component'],
        practical_projects: ['Refactor a sample page'],
        resources: [],
        estimated_duration: '1 week',
        completion_criteria: 'Build and explain a component.',
        topics: [
          {
            id: 't1',
            title: 'React components',
            description: 'Compose reusable UI.',
            learning_objective: 'Build reusable components',
            resources: [],
            estimated_duration: '2 days',
            order_index: 0,
            completed,
            completed_at: completed ? '2026-01-02T00:00:00Z' : null,
          },
        ],
      },
    ],
  }
}

describe('RoadmapPage progress', () => {
  beforeEach(() => {
    mockedApi.get.mockReset()
    mockedApi.put.mockReset()
    let detailCalls = 0

    mockedApi.get.mockImplementation((url: string) => {
      if (url === '/learning/roadmaps') {
        return Promise.resolve({ data: { items: [roadmapSummary] } })
      }
      if (url === '/analyses') {
        return Promise.resolve({ data: { items: [] } })
      }
      if (url === '/learning/roadmap/rm1') {
        detailCalls += 1
        return Promise.resolve({ data: detail(detailCalls > 1) })
      }
      return Promise.resolve({ data: {} })
    })
    mockedApi.put.mockResolvedValue({ data: {} })
  })

  it('reloads the full roadmap after a progress update', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <RoadmapPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText('0 of 1 topics done')).toBeInTheDocument()
    await user.click(await screen.findByRole('checkbox'))

    expect(await screen.findByText('1 of 1 topics done')).toBeInTheDocument()
    expect(mockedApi.put).toHaveBeenCalledWith('/learning/roadmap/rm1/progress', {
      topic_id: 't1',
      completed: true,
    })
    expect(mockedApi.get).toHaveBeenCalledWith('/learning/roadmap/rm1')
  })
})
