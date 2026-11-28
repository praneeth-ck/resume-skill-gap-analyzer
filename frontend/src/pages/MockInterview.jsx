import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ClipboardCheck, MessageSquareText, Send, Sparkles } from 'lucide-react'
import { interviewApi } from '../api/interviewApi'
import { getErrorMessage } from '../api/axios'
import LoadingSpinner from '../components/LoadingSpinner'
import ErrorMessage from '../components/ErrorMessage'
import EmptyState from '../components/EmptyState'
import AiNotice, { AiDisclaimer } from '../components/AiNotice'

export default function MockInterview() {
  const { sessionId } = useParams()
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [questionId, setQuestionId] = useState('')
  const [answer, setAnswer] = useState('')
  const [evaluations, setEvaluations] = useState([])
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setLoadError('')
    const request = sessionId
      ? interviewApi.getSession(sessionId)
      : interviewApi.history().then((data) => {
          if (!data.items?.length) return null
          return interviewApi.getSession(data.items[0].id)
        })
    request
      .then((result) => {
        if (!active) return
        setSession(result)
        setQuestionId(result?.questions?.[0]?.id || '')
      })
      .catch((err) => active && setLoadError(getErrorMessage(err)))
      .finally(() => active && setLoading(false))
    return () => { active = false }
  }, [sessionId])

  const question = (session?.questions || []).find((item) => item.id === questionId) || null

  async function submit(event) {
    event.preventDefault()
    if (!question || !answer.trim()) {
      setActionError('Choose a question and write an answer first.')
      return
    }
    setBusy(true)
    setActionError('')
    try {
      const result = await interviewApi.evaluate(session.id, question.id, answer.trim())
      setEvaluations((current) => [result, ...current])
      setAnswer('')
    } catch (err) {
      setActionError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <LoadingSpinner label="Loading your practice session…" />

  return (
    <div className="space-y-6">
      <div>
        <Link to="/interview/prepare" className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:underline">
          <ArrowLeft size={14} /> Back to interview preparation
        </Link>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">Mock interview</h2>
        <p className="muted mt-1">Answer practice questions and review constructive, educational feedback.</p>
      </div>

      <AiDisclaimer>
        Feedback and any answer-quality score are practice aids only, not a hiring prediction or an objective assessment.
      </AiDisclaimer>

      <ErrorMessage message={loadError || actionError} onRetry={loadError ? () => window.location.reload() : undefined} />

      {!session ? (
        <EmptyState
          icon={MessageSquareText}
          title="No practice session available"
          description="Generate a set of practice questions from a resume and job description first."
          action={<Link to="/interview/prepare" className="btn-primary"><Sparkles size={16} /> Generate questions</Link>}
        />
      ) : (
        <>
          <div className="card flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="section-title">{session.role}</h3>
              <p className="muted mt-1">{session.experience_level} · {session.difficulty} · {session.questions?.length || 0} questions</p>
            </div>
            <AiNotice source="gemini" className="max-w-lg">{session.notice}</AiNotice>
          </div>

          <div className="grid gap-5 lg:grid-cols-[280px_1fr]">
            <section className="card">
              <h3 className="section-title">Questions</h3>
              <div className="mt-3 space-y-2">
                {(session.questions || []).map((item, index) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => { setQuestionId(item.id); setAnswer('') }}
                    className={`w-full rounded-xl border px-3 py-3 text-left text-sm transition ${
                      item.id === questionId ? 'border-brand-300 bg-brand-50 text-brand-800' : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <span className="font-semibold">{index + 1}. </span>{item.question}
                    <span className="mt-1 block text-xs text-slate-400">{item.category} · {item.difficulty}</span>
                  </button>
                ))}
              </div>
            </section>

            <section className="space-y-5">
              <form onSubmit={submit} className="card space-y-4">
                <div>
                  <h3 className="section-title">Your answer</h3>
                  <p className="muted mt-1">{question?.question || 'Select a question to begin.'}</p>
                </div>
                <label className="label" htmlFor="answer-text">Answer</label>
                <textarea
                  id="answer-text"
                  className="input min-h-40"
                  value={answer}
                  onChange={(event) => setAnswer(event.target.value)}
                  placeholder="Describe the context, your own actions, the tools you used and a verifiable outcome."
                />
                {question?.concepts?.length > 0 && (
                  <p className="muted">Concepts to address: {question.concepts.join(', ')}</p>
                )}
                <button type="submit" className="btn-primary" disabled={busy || !question || !answer.trim()}>
                  <Send size={16} /> {busy ? 'Evaluating…' : 'Submit answer for feedback'}
                </button>
              </form>

              {evaluations.length > 0 && (
                <div className="space-y-4">
                  <h3 className="section-title flex items-center gap-2"><ClipboardCheck size={17} className="text-brand-600" /> Feedback</h3>
                  {evaluations.map((item) => (
                    <article key={item.id} className="card space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-medium text-slate-900">{item.question}</p>
                        <div className="flex gap-2">
                          {item.evaluation.answer_quality_score !== null && item.evaluation.answer_quality_score !== undefined && (
                            <span className="badge-extra">Practice score: {item.evaluation.answer_quality_score}/100</span>
                          )}
                          <span className="badge-neutral">{item.source}</span>
                        </div>
                      </div>
                      <AiNotice source={item.source}>{item.notice}</AiNotice>
                      <dl className="grid gap-3 text-sm text-slate-600 sm:grid-cols-2">
                        {[
                          ['Technical correctness', item.evaluation.technical_correctness],
                          ['Conceptual understanding', item.evaluation.conceptual_understanding],
                          ['Completeness', item.evaluation.completeness],
                          ['Clarity', item.evaluation.clarity],
                        ].map(([label, value]) => value && (
                          <div key={label} className="rounded-lg bg-slate-50 p-3">
                            <dt className="font-medium text-slate-700">{label}</dt>
                            <dd className="mt-1 leading-relaxed">{value}</dd>
                          </div>
                        ))}
                      </dl>
                      {(item.evaluation.missing_concepts || []).length > 0 && (
                        <p className="text-sm text-amber-700"><span className="font-medium">Missing concepts: </span>{item.evaluation.missing_concepts.join(', ')}</p>
                      )}
                      {(item.evaluation.improvement_suggestions || []).length > 0 && (
                        <ul className="space-y-1 text-sm text-slate-600">
                          {item.evaluation.improvement_suggestions.map((suggestion, index) => <li key={index}>• {suggestion}</li>)}
                        </ul>
                      )}
                      {item.evaluation.suggested_answer && (
                        <p className="rounded-lg bg-brand-50 p-3 text-sm leading-relaxed text-slate-700">
                          <span className="font-medium">Stronger outline: </span>{item.evaluation.suggested_answer}
                        </p>
                      )}
                      {item.evaluation.follow_up_question && (
                        <p className="muted">Follow-up: {item.evaluation.follow_up_question}</p>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  )
}
