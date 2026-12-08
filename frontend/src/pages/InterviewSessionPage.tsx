import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import { ArrowLeft, CheckCircle2, Lightbulb, Send, Target } from 'lucide-react'
import api, { getErrorMessage } from '../lib/api'
import type { InterviewSession } from '../lib/types'
import { formatDateTime } from '../lib/format'
import { Alert, Badge, Button, Card, EmptyState, PageHeader, PageLoader, SectionHeading, Textarea } from '../components/ui'

export default function InterviewSessionPage() {
  const { id } = useParams<{ id: string }>()
  const [session, setSession] = useState<InterviewSession | null>(null)
  const [loading, setLoading] = useState(true)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    if (!id) return
    setLoading(true)
    try {
      const { data } = await api.get<InterviewSession>(`/interview/sessions/${id}`)
      setSession(data)
      const prefilled: Record<string, string> = {}
      data.answers.forEach((a) => { prefilled[a.question_id] = a.answer_text })
      setAnswers(prefilled)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [id])

  const submit = async () => {
    if (!session) return
    const payload = session.questions
      .map((q) => ({ question_id: q.id, answer_text: (answers[q.id] || '').trim() }))
      .filter((a) => a.answer_text.length > 0)
    if (payload.length === 0) { toast.error('Write at least one answer before submitting.'); return }
    setSubmitting(true); setError(null)
    try {
      const { data } = await api.post<{ session: InterviewSession }>(`/interview/${session.id}/evaluate`, { answers: payload })
      setSession(data.session)
      toast.success('Feedback generated.')
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <PageLoader label="Loading session…" />
  if (error && !session) return <Alert variant="danger" title="Could not load session">{error}</Alert>
  if (!session) return null

  return (
    <div className="space-y-6">
      <div>
        <Link to="/interview" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"><ArrowLeft className="h-4 w-4" /> Back to sessions</Link>
      </div>
      <PageHeader
        eyebrow="Interview practice"
        title={session.title}
        description={`${session.questions.length} questions · ${session.answered_count} answered · created ${formatDateTime(session.created_at)}`}
        actions={<Button onClick={() => void submit()} loading={submitting} icon={<Send className="h-4 w-4" />}>{session.answered_count > 0 ? 'Update feedback' : 'Submit answers'}</Button>}
      />

      <Alert variant="info" title="Practice, not prediction">{session.disclaimer}</Alert>
      {error && <Alert variant="danger">{error}</Alert>}

      <div className="space-y-5">
        {session.questions.map((q, index) => {
          const answer = session.answers.find((a) => a.question_id === q.id)
          return (
            <Card key={q.id} className="p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="violet">{q.category}</Badge>
                    <span className="text-xs text-slate-500">Question {index + 1}</span>
                    {answer && <Badge variant="success"><CheckCircle2 className="h-3 w-3" /> Answered</Badge>}
                  </div>
                  <h2 className="mt-3 text-lg font-medium leading-7 text-slate-900 dark:text-white">{q.question}</h2>
                  <p className="mt-1 text-xs text-slate-500"><span className="font-medium">Why this question:</span> {q.rationale}</p>
                </div>
              </div>

              <div className="mt-5">
                <label className="label" htmlFor={`answer-${q.id}`}>Your answer</label>
                <Textarea
                  id={`answer-${q.id}`}
                  rows={6}
                  value={answers[q.id] || ''}
                  onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                  placeholder="Use a clear situation / action / result structure where relevant…"
                />
                <p className="field-help">Answers are stored with this session. They are not added to your resume or analysis.</p>
              </div>

              {answer && (
                <div className="mt-5 space-y-4 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/40">
                  <SectionHeading title="Gemini feedback" description={`Evaluated ${formatDateTime(answer.evaluated_at)}`} />
                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-300"><CheckCircle2 className="h-3.5 w-3.5" /> Strengths</p>
                      <ul className="mt-1 list-inside list-disc text-sm text-slate-700 dark:text-slate-300">{answer.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul>
                    </div>
                    <div>
                      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-300"><Target className="h-3.5 w-3.5" /> Improvements</p>
                      <ul className="mt-1 list-inside list-disc text-sm text-slate-700 dark:text-slate-300">{answer.improvements.map((s, i) => <li key={i}>{s}</li>)}</ul>
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Missing points</p>
                      <ul className="mt-1 list-inside list-disc text-sm text-slate-600 dark:text-slate-400">{answer.missing_points.map((s, i) => <li key={i}>{s}</li>)}</ul>
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Suggested structure</p>
                      <ol className="mt-1 list-inside list-decimal text-sm text-slate-600 dark:text-slate-400">{answer.suggested_structure.map((s, i) => <li key={i}>{s}</li>)}</ol>
                    </div>
                  </div>
                  <div className="rounded-lg bg-white p-3 text-sm text-slate-700 dark:bg-slate-900 dark:text-slate-300">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Technical accuracy</p>
                    <p className="mt-1">{answer.technical_accuracy}</p>
                  </div>
                  {answer.follow_up_topics.length > 0 && (
                    <div>
                      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-300"><Lightbulb className="h-3.5 w-3.5" /> Follow-up topics</p>
                      <div className="mt-2 flex flex-wrap gap-2">{answer.follow_up_topics.map((t, i) => <Badge key={i} variant="info">{t}</Badge>)}</div>
                    </div>
                  )}
                </div>
              )}
            </Card>
          )
        })}
      </div>

      {session.questions.length === 0 && <Card><EmptyState icon={<Target className="h-6 w-6" />} title="No questions" description="This session has no questions." /></Card>}

      <div className="flex justify-end">
        <Button onClick={() => void submit()} loading={submitting} icon={<Send className="h-4 w-4" />}>{session.answered_count > 0 ? 'Update feedback' : 'Submit answers'}</Button>
      </div>
    </div>
  )
}
