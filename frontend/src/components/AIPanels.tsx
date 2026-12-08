import { useState } from 'react'
import { toast } from 'react-hot-toast'
import { BookOpen, Check, FilePenLine, Lightbulb, Loader2, ScanText, X } from 'lucide-react'
import api, { getErrorMessage } from '../lib/api'
import type { AIResult } from '../lib/types'
import { Alert, Badge, Button, Card, SectionHeading } from './ui'

function ResourceList({ resources }: { resources: Array<{ title: string; url: string | null; search_query: string | null }> }) {
  if (!resources?.length) return null
  return (
    <ul className="mt-2 space-y-1.5">
      {resources.map((r, i) => (
        <li key={i} className="text-xs text-slate-600 dark:text-slate-400">
          {r.url ? <a href={r.url} target="_blank" rel="noreferrer" className="link">{r.title}</a> : <span>{r.title} <span className="text-slate-400">— search: {r.search_query}</span></span>}
        </li>
      ))}
    </ul>
  )
}

export function ExplanationsPanel({ analysisId }: { analysisId: string }) {
  const [result, setResult] = useState<AIResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const generate = async () => {
    setLoading(true); setError(null)
    try {
      const { data } = await api.post<AIResult>('/ai/explanations', { analysis_id: analysisId })
      setResult(data)
      toast.success('Gap explanations generated.')
    } catch (err) { setError(getErrorMessage(err)) }
    finally { setLoading(false) }
  }

  return (
    <Card className="p-6">
      <SectionHeading title="Gap explanations" description="Why each gap matters and what evidence is missing." actions={<Button size="sm" variant="secondary" loading={loading} onClick={() => void generate()} icon={<Lightbulb className="h-4 w-4" />}>{result ? 'Regenerate' : 'Generate'}</Button>} />
      {error && <div className="mb-4"><Alert variant="danger">{error}</Alert></div>}
      {!result ? <p className="py-6 text-center text-sm text-slate-500">Generate explanations to understand each gap in context.</p> : (
        <div className="space-y-4">
          {(result.payload.items || []).map((item: any, i: number) => (
            <div key={i} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <p className="font-medium text-slate-900 dark:text-white">{item.skill_name}</p>
                <Badge variant={item.related_evidence_exists ? 'info' : 'warning'}>{item.related_evidence_exists ? 'Related evidence exists' : 'No related evidence'}</Badge>
              </div>
              <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Why it matters</dt><dd className="mt-1 text-slate-600 dark:text-slate-300">{item.why_it_matters}</dd></div>
                <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Current evidence</dt><dd className="mt-1 text-slate-600 dark:text-slate-300">{item.current_resume_evidence}</dd></div>
                <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Missing evidence</dt><dd className="mt-1 text-slate-600 dark:text-slate-300">{item.missing_evidence}</dd></div>
                <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Learning direction</dt><dd className="mt-1 text-slate-600 dark:text-slate-300">{item.learning_direction}</dd></div>
              </dl>
              {item.practical_example && <p className="mt-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800/50 dark:text-slate-300"><span className="font-semibold">Practice:</span> {item.practical_example}</p>}
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

export function RecommendationsPanel({ analysisId }: { analysisId: string }) {
  const [result, setResult] = useState<AIResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const generate = async () => {
    setLoading(true); setError(null)
    try {
      const { data } = await api.post<AIResult>('/ai/recommendations', { analysis_id: analysisId })
      setResult(data)
      toast.success('Recommendations generated.')
    } catch (err) { setError(getErrorMessage(err)) }
    finally { setLoading(false) }
  }

  return (
    <Card className="p-6">
      <SectionHeading title="Learning recommendations" description="Prioritized steps with objectives, exercises, projects, and resources." actions={<Button size="sm" variant="secondary" loading={loading} onClick={() => void generate()} icon={<BookOpen className="h-4 w-4" />}>{result ? 'Regenerate' : 'Generate'}</Button>} />
      {error && <div className="mb-4"><Alert variant="danger">{error}</Alert></div>}
      {!result ? <p className="py-6 text-center text-sm text-slate-500">Generate recommendations to build a study plan from your gaps.</p> : (
        <div className="space-y-4">
          {(result.payload.recommendations || []).map((r: any, i: number) => (
            <div key={i} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium text-slate-900 dark:text-white">{r.skill_or_topic}</p>
                <div className="flex gap-2"><Badge variant={r.priority === 'high' ? 'danger' : r.priority === 'medium' ? 'warning' : 'neutral'}>{r.priority} priority</Badge>{r.estimated_effort && <Badge variant="neutral">{r.estimated_effort}</Badge>}</div>
              </div>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{r.reason}</p>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Objectives</p><ul className="mt-1 list-inside list-disc text-sm text-slate-600 dark:text-slate-300">{(r.learning_objectives || []).map((x: string, j: number) => <li key={j}>{x}</li>)}</ul></div>
                <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Prerequisites</p><ul className="mt-1 list-inside list-disc text-sm text-slate-600 dark:text-slate-300">{(r.prerequisites || []).map((x: string, j: number) => <li key={j}>{x}</li>)}</ul></div>
                <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Practice</p><ul className="mt-1 list-inside list-disc text-sm text-slate-600 dark:text-slate-300">{(r.practice_exercises || []).map((x: string, j: number) => <li key={j}>{x}</li>)}</ul></div>
                <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Projects</p><ul className="mt-1 list-inside list-disc text-sm text-slate-600 dark:text-slate-300">{(r.practical_projects || []).map((x: string, j: number) => <li key={j}>{x}</li>)}</ul></div>
              </div>
              <div className="mt-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Resources</p><ResourceList resources={r.resources || []} /></div>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

export function ResumeImprovementsPanel({ resumeId, analysisId }: { resumeId: string; analysisId: string }) {
  const [result, setResult] = useState<AIResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busyKey, setBusyKey] = useState<string | null>(null)

  const generate = async () => {
    setLoading(true); setError(null)
    try {
      const { data } = await api.post<AIResult>('/ai/resume-improvements', { resume_id: resumeId, analysis_id: analysisId })
      setResult(data)
      toast.success('Grounded suggestions generated.')
    } catch (err) { setError(getErrorMessage(err)) }
    finally { setLoading(false) }
  }

  const review = async (itemKey: string, status: 'accepted' | 'rejected' | 'edited', editedText?: string) => {
    if (!result) return
    setBusyKey(itemKey)
    try {
      const { data } = await api.put<AIResult>(`/ai/results/${result.id}/suggestions/${itemKey}/review`, { status, edited_text: editedText })
      setResult(data)
      toast.success('Review saved. Your original resume is unchanged.')
    } catch (err) { toast.error(getErrorMessage(err)) }
    finally { setBusyKey(null) }
  }

  return (
    <Card className="p-6">
      <SectionHeading title="Resume improvement suggestions" description="Wording-only suggestions grounded in your actual resume text. Nothing is invented, and your stored resume is not modified." actions={<Button size="sm" variant="secondary" loading={loading} onClick={() => void generate()} icon={<FilePenLine className="h-4 w-4" />}>{result ? 'Regenerate' : 'Generate'}</Button>} />
      {error && <div className="mb-4"><Alert variant="danger">{error}</Alert></div>}
      {!result ? <p className="py-6 text-center text-sm text-slate-500">Generate suggestions to see clearer ways to present evidence you already have.</p> : (
        <div className="space-y-4">
          {(result.payload.suggestions || []).map((s: any) => {
            const reviewRow = (result.reviews || []).find((r) => r.item_key === s.item_key)
            const status = reviewRow?.status || 'pending'
            return (
              <div key={s.item_key} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-medium text-slate-900 dark:text-white">{s.section} <span className="font-normal text-slate-500">· {s.category}</span></p>
                  <Badge variant={status === 'accepted' ? 'success' : status === 'rejected' ? 'danger' : status === 'edited' ? 'info' : 'warning'}>{status}</Badge>
                </div>
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/50"><p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Original</p><p className="mt-1 text-sm text-slate-700 dark:text-slate-300">{s.original_text}</p></div>
                  <div className="rounded-lg bg-indigo-50 p-3 dark:bg-indigo-500/10"><p className="text-xs font-semibold uppercase tracking-wide text-indigo-500">Suggested wording</p><p className="mt-1 text-sm text-indigo-900 dark:text-indigo-200">{s.suggested_wording}</p></div>
                </div>
                <p className="mt-3 text-xs text-slate-500"><span className="font-semibold">Why:</span> {s.reason}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button size="sm" variant="secondary" loading={busyKey === s.item_key} disabled={busyKey === s.item_key} onClick={() => void review(s.item_key, 'accepted')} icon={<Check className="h-3.5 w-3.5" />}>Accept</Button>
                  <Button size="sm" variant="secondary" loading={busyKey === s.item_key} disabled={busyKey === s.item_key} onClick={() => void review(s.item_key, 'rejected')} icon={<X className="h-3.5 w-3.5" />}>Reject</Button>
                  {reviewRow?.edited_text && <p className="self-center text-xs text-slate-500">Edited: {reviewRow.edited_text}</p>}
                </div>
              </div>
            )
          })}
          <p className="text-xs text-slate-500">Reviews are stored for your tracking. To use a change, copy the wording into your own resume document manually.</p>
        </div>
      )}
    </Card>
  )
}

export function SectionAnalysisPanel({ resumeId }: { resumeId: string }) {
  const [result, setResult] = useState<AIResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const generate = async () => {
    setLoading(true); setError(null)
    try {
      const { data } = await api.post<AIResult>('/ai/resume-section-analysis', { resume_id: resumeId })
      setResult(data)
      toast.success('Section analysis generated.')
    } catch (err) { setError(getErrorMessage(err)) }
    finally { setLoading(false) }
  }

  return (
    <Card className="p-6">
      <SectionHeading title="Resume section analysis" description="Observations, strengths, and clarity improvements for each section." actions={<Button size="sm" variant="secondary" loading={loading} onClick={() => void generate()} icon={<ScanText className="h-4 w-4" />}>{result ? 'Regenerate' : 'Generate'}</Button>} />
      {error && <div className="mb-4"><Alert variant="danger">{error}</Alert></div>}
      {!result ? <p className="py-6 text-center text-sm text-slate-500">Generate section-level feedback for a deeper resume review.</p> : (
        <div className="space-y-4">
          {(result.payload.sections || []).map((s: any, i: number) => (
            <div key={i} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <p className="font-medium text-slate-900 dark:text-white">{s.section_name}</p>
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                {[
                  ['Observations', s.observations], ['Strengths', s.strengths], ['Missing information', s.missing_information], ['Clarity improvements', s.clarity_improvements], ['Recommendations', s.recommendations],
                ].map(([label, items]) => (
                  <div key={label as string}>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</p>
                    <ul className="mt-1 list-inside list-disc text-sm text-slate-600 dark:text-slate-300">{(items as string[] || []).map((x, j) => <li key={j}>{x}</li>)}</ul>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

export function AILoadingHint({ loading }: { loading: boolean }) {
  if (!loading) return null
  return <p className="flex items-center gap-2 text-xs text-slate-500"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Gemini is generating a structured response…</p>
}
