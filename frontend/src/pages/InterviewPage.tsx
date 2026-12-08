import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import { ChevronRight, History, MessageSquare, Plus } from 'lucide-react'
import api, { getErrorMessage } from '../lib/api'
import type { AnalysisSummary, InterviewHistoryItem } from '../lib/types'
import { formatDate } from '../lib/format'
import { Alert, Badge, Button, Card, EmptyState, Label, PageHeader, PageLoader, SectionHeading, Select } from '../components/ui'

export default function InterviewPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [analyses, setAnalyses] = useState<AnalysisSummary[]>([])
  const [sessions, setSessions] = useState<InterviewHistoryItem[]>([])
  const [analysisId, setAnalysisId] = useState(params.get('analysis') || '')
  const [questionCount, setQuestionCount] = useState(5)
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    try {
      const [a, s] = await Promise.all([
        api.get<{ items: AnalysisSummary[] }>('/analyses'),
        api.get<{ items: InterviewHistoryItem[] }>('/interview/history'),
      ])
      setAnalyses(a.data.items)
      setSessions(s.data.items)
      if (!analysisId && a.data.items.length > 0) setAnalysisId(a.data.items[0].id)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, []) // eslint-disable-line

  const generate = async () => {
    if (!analysisId) { toast.error('Select an analysis first.'); return }
    setGenerating(true); setError(null)
    try {
      const { data } = await api.post<{ id: string }>('/interview/generate', { analysis_id: analysisId, question_count: questionCount })
      toast.success('Practice session generated.')
      navigate(`/interview/${data.id}`)
    } catch (err) {
      const msg = getErrorMessage(err)
      setError(msg)
      toast.error(msg)
    } finally {
      setGenerating(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Practice"
        title="Interview practice"
        description="Generate questions tailored to your analysis gaps and strengths. Feedback is structured guidance, not a prediction of interview performance."
      />

      {error && <Alert variant="danger">{error}</Alert>}

      <Card className="p-6">
        <SectionHeading title="New practice session" description="Questions cover technical, behavioral, and project topics grounded in your analysis." />
        {loading ? <PageLoader label="Loading analyses…" /> : (
          <div className="grid gap-4 md:grid-cols-12 md:items-end">
            <div className="md:col-span-7">
              <Label>Source analysis</Label>
              <Select value={analysisId} onChange={(e) => setAnalysisId(e.target.value)}>
                <option value="">Select an analysis…</option>
                {analyses.map((a) => <option key={a.id} value={a.id}>{a.job_title} · {a.resume_filename} · {formatDate(a.created_at)}</option>)}
              </Select>
            </div>
            <div className="md:col-span-2">
              <Label>Questions</Label>
              <Select value={questionCount} onChange={(e) => setQuestionCount(Number(e.target.value))}>
                {[3, 5, 8].map((n) => <option key={n} value={n}>{n} questions</option>)}
              </Select>
            </div>
            <div className="md:col-span-3">
              <Button className="w-full" onClick={() => void generate()} loading={generating} disabled={!analysisId} icon={<Plus className="h-4 w-4" />}>Generate questions</Button>
            </div>
          </div>
        )}
      </Card>

      <Card className="overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <SectionHeading title="Practice history" description="Revisit previous sessions and feedback." />
        </div>
        {loading ? <PageLoader /> : sessions.length === 0 ? (
          <EmptyState icon={<History className="h-6 w-6" />} title="No sessions yet" description="Generate a practice session from an analysis to start." />
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {sessions.map((s) => (
              <Link key={s.id} to={`/interview/${s.id}`} className="flex items-center justify-between gap-4 px-6 py-4 transition hover:bg-slate-50 dark:hover:bg-slate-800/30">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-slate-900 dark:text-white">{s.title}</p>
                    <Badge variant={s.answered_count > 0 ? 'success' : 'warning'}>{s.answered_count}/{s.question_count} answered</Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{formatDate(s.created_at)}</p>
                </div>
                <div className="flex items-center gap-2 text-sm link">Open <ChevronRight className="h-4 w-4" /></div>
              </Link>
            ))}
          </div>
        )}
      </Card>

      <Card className="p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300"><MessageSquare className="h-4 w-4" /></div>
          <div>
            <p className="text-sm font-medium text-slate-900 dark:text-white">How feedback works</p>
            <p className="mt-1 text-sm leading-6 text-slate-500 dark:text-slate-400">Gemini reviews your written answers for strengths, missing points, technical accuracy, and a clearer structure. It cannot observe your delivery, and its feedback is not an interview prediction.</p>
          </div>
        </div>
      </Card>
    </div>
  )
}
