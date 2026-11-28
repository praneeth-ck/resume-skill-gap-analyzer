import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import Sidebar from '../components/Sidebar'
import AiResumeImprovement from '../pages/AiResumeImprovement'
import LearningRoadmap from '../pages/LearningRoadmap'
import AiInterviewPreparation from '../pages/AiInterviewPreparation'
import MockInterview from '../pages/MockInterview'

const mocks = vi.hoisted(() => ({
  aiStatus: vi.fn(),
  resumeImprovements: vi.fn(),
  sectionAnalysis: vi.fn(),
  reviewSuggestion: vi.fn(),
  learningLatest: vi.fn(),
  learningGenerate: vi.fn(),
  learningGet: vi.fn(),
  learningProgress: vi.fn(),
  learningUpdate: vi.fn(),
  interviewGenerate: vi.fn(),
  interviewHistory: vi.fn(),
  interviewGetSession: vi.fn(),
  interviewEvaluate: vi.fn(),
  resumeList: vi.fn(),
  jobList: vi.fn(),
}))

vi.mock('../api/aiApi', () => ({
  aiApi: {
    status: mocks.aiStatus,
    resumeImprovements: mocks.resumeImprovements,
    sectionAnalysis: mocks.sectionAnalysis,
    reviewSuggestion: mocks.reviewSuggestion,
  },
}))
vi.mock('../api/learningApi', () => ({
  learningApi: {
    latest: mocks.learningLatest,
    generate: mocks.learningGenerate,
    get: mocks.learningGet,
    progress: mocks.learningProgress,
    updateProgress: mocks.learningUpdate,
  },
}))
vi.mock('../api/interviewApi', () => ({
  interviewApi: {
    generate: mocks.interviewGenerate,
    history: mocks.interviewHistory,
    getSession: mocks.interviewGetSession,
    evaluate: mocks.interviewEvaluate,
  },
}))
vi.mock('../api/resumeApi', () => ({ resumeApi: { list: mocks.resumeList } }))
vi.mock('../api/jobApi', () => ({ jobApi: { list: mocks.jobList } }))

const resume = { id: 'r1', original_filename: 'cv.pdf', created_at: '2026-01-01T00:00:00Z' }
const job = { id: 'j1', title: 'Backend Engineer', company: 'Acme' }
const topic = {
  key: 'postgresql-beginner',
  title: 'PostgreSQL: beginner skills',
  week: 1,
  topics: ['SQL basics'],
  exercise: 'Write five queries.',
  milestone: 'Explain a schema.',
}
const roadmap = {
  id: 'road1',
  title: 'Learning roadmap: Backend Engineer',
  priority_skills: [{ skill: 'PostgreSQL', priority: 'mandatory', reason: 'Required.' }],
  phases: [{ phase: 'PostgreSQL', focus: 'Required for the role.', priority: 'mandatory', topics: [topic] }],
  notice: 'Completing a topic records study progress only.',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
}
const session = {
  id: 's1',
  role: 'Backend Engineer',
  experience_level: 'beginner',
  difficulty: 'medium',
  created_at: '2026-01-01T00:00:00Z',
  notice: 'Practice questions, not predictions.',
  questions: [{
    id: 'q1',
    question: 'How would you use Python to build an API?',
    category: 'Technical',
    difficulty: 'medium',
    relevance: 'Python is required.',
    concepts: ['Python', 'REST'],
    sample_answer: 'Describe context, your actions and an outcome.',
    related_skills: ['Python'],
    follow_up: 'How would you test it?',
  }],
}

function mockSources() {
  mocks.resumeList.mockResolvedValue({ items: [resume], total: 1 })
  mocks.jobList.mockResolvedValue({ items: [job], total: 1 })
}

describe('AI feature navigation', () => {
  it('exposes every requested page in the sidebar', () => {
    render(<MemoryRouter><Sidebar open={false} onClose={() => {}} /></MemoryRouter>)
    for (const label of [
      'Dashboard', 'Resume Management', 'Job Descriptions', 'Skill Gap Analysis',
      'AI Resume Improvement', 'Learning Roadmap', 'AI Interview Preparation',
      'Mock Interview', 'Analysis History',
    ]) {
      expect(screen.getByText(label)).toBeInTheDocument()
    }
  })
})

describe('AI resume improvement', () => {
  it('generates and reviews grounded suggestions', async () => {
    mockSources()
    mocks.aiStatus.mockResolvedValue({ available: true })
    mocks.resumeImprovements.mockResolvedValue({
      id: 'ai1',
      content: {
        source: 'gemini',
        notice: 'Nothing is invented.',
        suggestions: [{
          section: 'Work experience',
          existing_reference: 'I build REST API services',
          issue: 'Too vague',
          suggested_version: 'I build REST API services with FastAPI.',
          reason: 'Uses existing details.',
        }],
      },
      reviews: [],
    })
    mocks.sectionAnalysis.mockResolvedValue({
      id: 'ai2',
      content: {
        source: 'fallback',
        notice: 'Not a hiring or employability score.',
        sections: [{ section: 'Education', present: false, observations: 'No heading found.' }],
        actionable_recommendations: ['Add a section only if genuine.'],
      },
      reviews: [],
    })
    mocks.reviewSuggestion.mockResolvedValue({ id: 'rev1', item_key: 'Work experience', status: 'accepted' })

    render(<MemoryRouter><AiResumeImprovement /></MemoryRouter>)
    fireEvent.click(await screen.findByRole('button', { name: /Suggest improvements/i }))
    expect(await screen.findByText(/I build REST API services with FastAPI/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Accept/i }))
    await waitFor(() => expect(mocks.reviewSuggestion).toHaveBeenCalledWith(
      'ai1', 'Work experience', { status: 'accepted', edited_value: null },
    ))

    fireEvent.click(screen.getByRole('button', { name: /Analyze resume sections/i }))
    expect(await screen.findByText('Education')).toBeInTheDocument()
    expect(screen.getByText(/Not a hiring or employability score/)).toBeInTheDocument()
  })
})

describe('learning roadmap', () => {
  it('generates a roadmap and records topic progress without claiming skill acquisition', async () => {
    mockSources()
    mocks.learningLatest.mockRejectedValue({ response: { status: 404 } })
    mocks.learningGenerate.mockResolvedValue(roadmap)
    mocks.learningUpdate.mockResolvedValue({ topic_key: topic.key, completed: true, completed_at: '2026-01-02T00:00:00Z' })
    mocks.learningGet.mockResolvedValue({
      ...roadmap,
      phases: [{ ...roadmap.phases[0], topics: [{ ...topic, completed: true }] }],
    })
    mocks.learningProgress.mockResolvedValue({
      roadmap_id: 'road1', items: [{ topic_key: topic.key, completed: true }],
      completed_count: 1, total_count: 1,
    })

    render(<MemoryRouter><LearningRoadmap /></MemoryRouter>)
    fireEvent.change(await screen.findByLabelText('Resume'), { target: { value: 'r1' } })
    fireEvent.change(screen.getByLabelText('Job description'), { target: { value: 'j1' } })
    const generateButton = await screen.findByRole('button', { name: /Generate roadmap/i })
    fireEvent.click(generateButton)
    expect(await screen.findByText('PostgreSQL: beginner skills')).toBeInTheDocument()
    expect(screen.getAllByText(/Completing a topic records study progress only/).length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('button', { name: /Mark topic done/i }))
    expect(await screen.findByText(/1 \/ 1 topics done/)).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: /Mark not done/i })).toBeInTheDocument()
  })
})

describe('interview preparation and mock interview', () => {
  it('generates questions and evaluates an answer with disclaimers', async () => {
    mockSources()
    mocks.interviewGenerate.mockResolvedValue(session)
    mocks.interviewHistory.mockResolvedValue({ items: [session], total: 1 })
    mocks.interviewGetSession.mockResolvedValue(session)
    mocks.interviewEvaluate.mockResolvedValue({
      id: 'eval1',
      session_id: 's1',
      question_id: 'q1',
      question: session.questions[0].question,
      answer_preview: 'I would use Python.',
      source: 'fallback',
      notice: 'Any answer-quality score is educational feedback only, not a hiring prediction.',
      evaluation: {
        technical_correctness: 'Check technical claims.',
        conceptual_understanding: 'Mentions key concepts.',
        completeness: 'Add an example.',
        clarity: 'Clear.',
        missing_concepts: ['testing'],
        improvement_suggestions: ['Add a verifiable outcome.'],
        suggested_answer: 'Describe context and actions.',
        follow_up_question: 'How would you test it?',
        answer_quality_score: null,
      },
      created_at: '2026-01-01T00:00:00Z',
    })

    const { unmount } = render(
      <MemoryRouter>
        <Routes><Route path="/" element={<AiInterviewPreparation />} /></Routes>
      </MemoryRouter>,
    )
    fireEvent.change(await screen.findByLabelText('Resume'), { target: { value: 'r1' } })
    fireEvent.change(screen.getByLabelText('Job description'), { target: { value: 'j1' } })
    fireEvent.click(await screen.findByRole('button', { name: /Generate practice questions/i }))
    expect(await screen.findByText(session.questions[0].question)).toBeInTheDocument()
    expect(screen.getByText(/not predictions of real interview questions/i)).toBeInTheDocument()
    unmount()

    render(
      <MemoryRouter initialEntries={['/interview/mock/s1']}>
        <Routes><Route path="/interview/mock/:sessionId" element={<MockInterview />} /></Routes>
      </MemoryRouter>,
    )
    expect((await screen.findAllByText(session.questions[0].question)).length).toBeGreaterThan(0)
    fireEvent.change(screen.getByLabelText('Answer'), { target: { value: 'I would use Python and FastAPI.' } })
    fireEvent.click(screen.getByRole('button', { name: /Submit answer for feedback/i }))
    expect((await screen.findAllByText(/not a hiring prediction/i)).length).toBeGreaterThan(0)
    await waitFor(() => expect(mocks.interviewEvaluate).toHaveBeenCalledWith(
      's1', 'q1', 'I would use Python and FastAPI.',
    ))
  })
})
