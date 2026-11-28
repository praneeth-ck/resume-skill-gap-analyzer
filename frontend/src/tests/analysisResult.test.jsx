import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import AnalysisResult from '../pages/AnalysisResult'

const getMock = vi.hoisted(() => vi.fn())
const aiMocks = vi.hoisted(() => ({
  explanations: vi.fn(),
  semanticAnalysis: vi.fn(),
  getResult: vi.fn(),
  reviewSuggestion: vi.fn(),
}))
vi.mock('../api/analysisApi', () => ({ analysisApi: { get: getMock } }))
vi.mock('../api/aiApi', () => ({ aiApi: aiMocks }))

const analysis = {
  id: 'a1', job_title: 'Backend Engineer', resume_filename: 'cv.pdf', created_at: '2026-01-01T00:00:00Z',
  resume_id: 'r1', job_id: 'j1',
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

  it('keeps AI findings separate from the original text-based results', async () => {
    getMock.mockResolvedValue(analysis)
    aiMocks.explanations.mockResolvedValue({
      id: 'ai-expl',
      content: {
        source: 'fallback',
        summary: 'AI explanations are unavailable; only text-based results are shown.',
        strengths: ['Python'],
        improvement_areas: ['PostgreSQL'],
        mandatory_explanations: [],
        preferred_explanations: [],
      },
      reviews: [],
    })
    aiMocks.semanticAnalysis.mockResolvedValue({
      id: 'ai-sem',
      content: {
        source: 'gemini',
        notice: 'AI semantic findings are separate from text-based detection.',
        summary: 'Database experience needs clarification.',
        requirements: [{
          skill: 'PostgreSQL',
          category: 'Database',
          requirement_type: 'mandatory',
          classification: 'Related Evidence',
          explanation: 'Related backend work exists, but PostgreSQL itself is not established.',
          matching_evidence: [],
          evidence_strength: 'weak',
          suggested_clarification: 'Describe any database you have actually used.',
        }],
      },
      reviews: [],
    })
    aiMocks.getResult.mockResolvedValue({ id: 'ai-sem', reviews: [{ item_key: 'PostgreSQL', status: 'accepted' }] })
    aiMocks.reviewSuggestion.mockResolvedValue({ item_key: 'PostgreSQL', status: 'accepted' })

    render(
      <MemoryRouter initialEntries={['/analyses/a1']}>
        <Routes><Route path="/analyses/:id" element={<AnalysisResult />} /></Routes>
      </MemoryRouter>,
    )
    fireEvent.click(await screen.findByRole('button', { name: /Explain gaps with AI/i }))
    expect(await screen.findByText(/only text-based results are shown/i)).toBeInTheDocument()
    expect(screen.getByText(/Separate from text-based results/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Semantic skill review/i }))
    expect(await screen.findByText(/PostgreSQL itself is not established/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Confirm/i }))
    await waitFor(() => expect(aiMocks.reviewSuggestion).toHaveBeenCalledWith(
      'ai-sem', 'PostgreSQL', { status: 'accepted', edited_value: null },
    ))
  })
})
