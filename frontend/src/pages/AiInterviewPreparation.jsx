import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, ClipboardList, History, Sparkles } from 'lucide-react'
import { interviewApi } from '../api/interviewApi'
import { getErrorMessage } from '../api/axios'
import { useFetch } from '../hooks/useFetch'
import { useSources } from '../hooks/useSources'
import { formatDate } from '../utils/format'
import LoadingSpinner from '../components/LoadingSpinner'
import ErrorMessage from '../components/ErrorMessage'
import AiNotice, { AiDisclaimer } from '../components/AiNotice'
import SourceSelectors from '../components/SourceSelectors'

const CATEGORIES = [
  'Technical', 'Resume-based', 'Project-based', 'Job description-based', 'Scenario-based', 'HR and behavioral',
]

export default function AiInterviewPreparation() {
  const { data: sources, loading: sourcesLoading, error: sourcesError, refresh: refreshSources } = useSources()
  const { data: history, loading: historyLoading, refresh: refreshHistory } = useFetch(() => interviewApi.history(), [])
  const [resumeId, setResumeId] = useState('')
  const [jobId, setJobId] = useState('')
  const [role, setRole] = useState('')
  const [level, setLevel] = useState('beginner')
  const [difficulty, setDifficulty] = useState('medium')
  const [count, setCount] = useState(5)
  const [selectedCategories, setSelectedCategories] = useState([])
  const [session, setSession] = useState(null)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')
  const [openAnswer, setOpenAnswer] = useState('')

  function toggleCategory(category) {
    setSelectedCategories((current) =>
      current.includes(category) ? current.filter((item) => item !== category) : [...current, category],
    )
  }

  async function generate(event) {
    event.preventDefault()
    const selectedResume = resumeId || sources?.resumes?.[0]?.id || ''
    if (!selectedResume || !jobId) {
      setActionError('Select a resume and a job description to generate questions.')
      return
    }
    setBusy(true)
    setActionError('')
    try {
      const created = await interviewApi.generate({
        resume_id: selectedResume,
        job_id: jobId,
        role,
        experience_level: level,
        difficulty,
        question_count: Number(count),
        categories: selectedCategories,
      })
      setSession(created)
      refreshHistory()
    } catch (err) {
      setActionError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">AI interview preparation</h2>
          <p className="muted mt-1">Practice prompts generated from your own resume and a chosen job description.</p>
        </div>
        {session && (
          <Link to={`/interview/mock/${session.id}`} className="btn-primary self-start">
            Practice this session <ChevronRight size={16} />
          </Link>
        )}
      </div>

      <AiDisclaimer>
        These are practice questions, not predictions of real interview questions. Sample answers are outlines to discuss,
        never invented achievements.
      </AiDisclaimer>

      <form onSubmit={generate} className="card space-y-5">
        {sourcesLoading ? (
          <LoadingSpinner label="Loading your resumes and jobs…" />
        ) : sourcesError ? (
          <ErrorMessage message={getErrorMessage(sourcesError)} onRetry={refreshSources} />
        ) : (
          <SourceSelectors
            resumes={sources?.resumes || []}
            jobs={sources?.jobs || []}
            resumeId={resumeId}
            onResumeChange={setResumeId}
            jobId={jobId}
            onJobChange={setJobId}
          />
        )}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="interview-role">Target role (optional)</label>
            <input id="interview-role" className="input" value={role} onChange={(event) => setRole(event.target.value)} placeholder="Backend Engineer" />
          </div>
          <div>
            <label className="label" htmlFor="interview-level">Experience level</label>
            <select id="interview-level" className="input" value={level} onChange={(event) => setLevel(event.target.value)}>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="interview-difficulty">Difficulty</label>
            <select id="interview-difficulty" className="input" value={difficulty} onChange={(event) => setDifficulty(event.target.value)}>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="interview-count">Questions</label>
            <select id="interview-count" className="input" value={count} onChange={(event) => setCount(event.target.value)}>
              {[3, 5, 8, 10].map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </div>
        </div>
        <fieldset>
          <legend className="label">Question categories (optional)</legend>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((category) => (
              <label key={category} className="badge-neutral cursor-pointer">
                <input
                  type="checkbox"
                  className="h-3.5 w-3.5"
                  checked={selectedCategories.includes(category)}
                  onChange={() => toggleCategory(category)}
                />
                {category}
              </label>
            ))}
          </div>
        </fieldset>
        <ErrorMessage message={actionError} />
        <button type="submit" className="btn-primary" disabled={busy || sourcesLoading}>
          <Sparkles size={16} /> {busy ? 'Generating questions…' : 'Generate practice questions'}
        </button>
      </form>

      {session && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="section-title">Questions for {session.role}</h3>
            <span className="badge-neutral">{formatDate(session.created_at)}</span>
          </div>
          <AiNotice source="gemini">{session.notice}</AiNotice>
          <div className="grid gap-3">
            {(session.questions || []).map((question, index) => (
              <article key={question.id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-xs font-bold text-brand-700">{index + 1}</span>
                    <h4 className="font-semibold leading-relaxed text-slate-900">{question.question}</h4>
                  </div>
                  <span className="badge-extra">{question.category}</span>
                </div>
                <p className="muted mt-2">{question.relevance}</p>
                <button
                  type="button"
                  className="mt-3 text-xs font-semibold text-brand-600 hover:underline"
                  onClick={() => setOpenAnswer(openAnswer === question.id ? '' : question.id)}
                >
                  {openAnswer === question.id ? 'Hide answer outline' : 'Show answer outline'}
                </button>
                {openAnswer === question.id && (
                  <div className="mt-2 rounded-lg bg-slate-50 p-3 text-sm leading-relaxed text-slate-600">
                    <p>{question.sample_answer}</p>
                    {(question.concepts || []).length > 0 && (
                      <p className="mt-2"><span className="font-medium">Concepts: </span>{question.concepts.join(', ')}</p>
                    )}
                    {question.follow_up && <p className="mt-2"><span className="font-medium">Follow-up: </span>{question.follow_up}</p>}
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      <section className="card">
        <h3 className="section-title flex items-center gap-2"><History size={17} className="text-brand-600" /> Previous sessions</h3>
        {historyLoading ? (
          <LoadingSpinner label="Loading sessions…" />
        ) : (history?.items || []).length === 0 ? (
          <p className="muted mt-3">No practice sessions yet.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {history.items.map((item) => (
              <Link
                key={item.id}
                to={`/interview/mock/${item.id}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm hover:border-brand-200 hover:bg-brand-50/40"
              >
                <span className="flex items-center gap-2 font-medium text-slate-800"><ClipboardList size={15} /> {item.role} · {item.questions?.length || 0} questions</span>
                <span className="muted flex items-center gap-2">{formatDate(item.created_at)} <ChevronRight size={14} /></span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
