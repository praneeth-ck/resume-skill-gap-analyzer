import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import AnalysisResult from '../pages/AnalysisResult'

const getMock = vi.hoisted(() => vi.fn())
vi.mock('../api/analysisApi', () => ({ analysisApi: { get: getMock } }))

const analysis = {
  id: 'a1', job_title: 'Backend Engineer', resume_filename: 'cv.pdf', created_at: '2026-01-01T00:00:00Z',
  matching_skills: [{ name: 'Python', category: 'Programming' }],
  missing_skills: [{ name: 'PostgreSQL', category: 'Database' }],
  additional_skills: [{ name: 'Git', category: 'DevOps & Cloud' }],
  matching_mandatory: ['Python'], missing_mandatory: ['PostgreSQL'],
  matching_preferred: [], missing_preferred: [],
  category_coverage: [{ category: 'Programming', total: 1, matched: 1, missing: 0, percentage: 100 }],
  skill_coverage: 50, weighted_coverage: 50, mandatory_coverage: 50, preferred_coverage: 0,
  text_similarity: 30.5, overall_score: 44,
  recommendations: [{
    skill: 'PostgreSQL', category: 'Database', priority: 'High',
    topics: ['Learn relational database concepts', 'Practice SQL queries'],
    project: 'Design a small normalized schema',
    resources: [{ title: 'PostgreSQL tutorial', url: 'https://example.com' }],
    reminder: 'Only add a skill to your resume when you can honestly demonstrate your knowledge or experience with it.',
  }],
  notes: ['These results are based only on text extracted from your resume and the job description.'],
}

describe('analysis result rendering', () => {
  it('renders real scores, skill groups and recommendations', async () => {
    getMock.mockResolvedValue(analysis)
    render(
      <MemoryRouter initialEntries={['/analyses/a1']}>
        <Routes><Route path="/analyses/:id" element={<AnalysisResult />} /></Routes>
      </MemoryRouter>,
    )
    expect(await screen.findByText('Backend Engineer')).toBeInTheDocument()
    expect(screen.getAllByText(/Overall match estimate/)[0]).toBeInTheDocument()
    expect(screen.getByText('Python')).toBeInTheDocument()
    expect(screen.getAllByText('PostgreSQL')[0]).toBeInTheDocument()
    expect(screen.getByText(/Personalized learning recommendations/i)).toBeInTheDocument()
    expect(screen.getByText(/Practice SQL queries/)).toBeInTheDocument()
    expect(screen.getByText(/not a measure of candidate quality/i)).toBeInTheDocument()
  })
})
