import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import { Activity, ArrowRight, GitCompareArrows, Plus, SearchCheck, Trash2 } from 'lucide-react'
import api, { getErrorMessage } from '../lib/api'
import type { AIStatus, AnalysisSummary, JobSummary, Resume } from '../lib/types'
import { formatDate, formatPercent } from '../lib/format'
import { Alert, Badge, Button, Card, EmptyState, FieldError, Label, PageHeader, PageLoader, SectionHeading, Select } from '../components/ui'

export default function AnalysisPage() {
  const navigate = useNavigate()
  const [analyses, setAnalyses] = useState<AnalysisSummary[]>([])
  const [resumes, setResumes] = useState<Resume[]>([])
  const [jobs, setJobs] = useState<JobSummary[]>([])
  const [status, setStatus] = useState<AIStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [resumeId, setResumeId] = useState('')
  const [jobId, setJobId] = useState('')
  const [formError, setFormError] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    try {
      const [a, r, j] = await Promise.all([
        api.get<{ items: AnalysisSummary[] }>('/analyses'),
        api.get<{ items: Resume[] }>('/resumes'),
        api.get<{ items: JobSummary[] }>('/jobs'),
      ])
      setAnalyses(a.data.items)
      setResumes(r.data.items)
      setJobs(j.data.items)
      const selected = r.data.items.find((item) => item.is_selected)
      if (selected) setResumeId((current) => current || selected.id)
      if (j.data.items.length > 0) setJobId((current) => current || j.data.items[0].id)
    } catch (err) {
      setFormError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    api.get<AIStatus>('/ai/status').then((res) => setStatus(res.data)).catch(() => {})
  }, [])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    if (!resumeId || !jobId) { setFormError('Select a resume and a job description.'); return }
    setCreating(true)
    try {
      const { data } = await api.post<AnalysisSummary>('/analyses', { resume_id: resumeId, job_id: jobId })
      toast.success('Analysis complete.')
      navigate(`/analysis/${data.id}`)
    } catch (err) {
      setFormError(getErrorMessage(err))
    } finally {
      setCreating(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this analysis? This cannot be undone.')) return
    try {
      await api.delete(`/analyses/${id}`)
      toast.success('Analysis deleted.')
      await load()
    } catch (err) { toast.error(getErrorMessage(err)) }
  }

  const selectedJob = jobs.find((j) => j.id === jobId)

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Comparison"
        title="Skill gap analysis"
        description="Compare a resume with a job description using Gemini semantic intelligence. Analyses are saved as immutable snapshots."
        actions={<Link to="/compare"><Button variant="secondary" icon={<GitCompareArrows className="h-4 w-4" />}>Compare versions</Button></Link>}
      />

      {status && !status.available && (
        <Alert variant="warning" title="Gemini is not available">
          {status.message} You can still upload documents and save job descriptions. Analysis requires a configured Gemini backend.
        </Alert>
      )}
      {formError && <Alert variant="danger">{formError}</Alert>}

      <Card className="p-6">
        <SectionHeading title="Run an analysis" description="Select the resume and job description to compare." />
        <form onSubmit={handleCreate} className="grid gap-4 md:grid-cols-12 md:items-end">
          <div className="md:col-span-5">
            <Label htmlFor="resume">Resume</Label>
            <Select id="resume" value={resumeId} onChange={(e) => setResumeId(e.target.value)}>
              <option value="">Select a resume…</option>
              {resumes.map((r) => <option key={r.id} value={r.id}>{r.original_filename}{r.is_selected ? ' (selected)' : ''}</option>)}
            </Select>
            <FieldError>{resumes.length === 0 ? 'Upload a resume first.' : undefined}</FieldError>
          </div>
          <div className="md:col-span-5">
            <Label htmlFor="job">Job description</Label>
            <Select id="job" value={jobId} onChange={(e) => setJobId(e.target.value)}>
              <option value="">Select a job…</option>
              {jobs.map((j) => <option key={j.id} value={j.id}>{j.title}{j.company ? ` · ${j.company}` : ''}</option>)}
            </Select>
            <FieldError>{jobs.length === 0 ? 'Add a job description first.' : undefined}</FieldError>
          </div>
          <div className="md:col-span-2">
            <Button type="submit" className="w-full" loading={creating} disabled={!resumeId || !jobId} icon={<SearchCheck className="h-4 w-4" />}>Analyze</Button>
          </div>
        </form>
        {selectedJob && selectedJob.requirement_count === 0 && (
          <p className="mt-3 text-xs text-amber-600 dark:text-amber-400">This job has no mandatory or preferred requirements. Add or extract requirements before running an analysis.</p>
        )}
        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          <Link to="/resumes" className="link">Upload another resume</Link>
          <span className="text-slate-300 dark:text-slate-700">|</span>
          <Link to="/jobs" className="link">Add another job</Link>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <SectionHeading title="Saved analyses" description="Open any analysis to inspect metrics, evidence, and follow-on tools." />
        </div>
        {loading ? <PageLoader label="Loading analyses…" /> : analyses.length === 0 ? (
          <EmptyState icon={<Activity className="h-6 w-6" />} title="No analyses yet" description="Select a resume and job above to create your first transparent comparison." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-900/60">
                  <th className="px-6 py-3">Role / resume</th>
                  <th className="px-6 py-3">Overall</th>
                  <th className="px-6 py-3">Weighted</th>
                  <th className="px-6 py-3">Evidence</th>
                  <th className="px-6 py-3">Version</th>
                  <th className="px-6 py-3">Date</th>
                  <th className="px-6 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {analyses.map((a) => (
                  <tr key={a.id} className="table-row">
                    <td className="px-6 py-4">
                      <p className="font-medium text-slate-900 dark:text-white">{a.job_title}</p>
                      <p className="text-xs text-slate-500">{a.resume_filename}{a.job_company ? ` · ${a.job_company}` : ''}</p>
                    </td>
                    <td className="px-6 py-4"><Badge variant={a.overall_estimate !== null && a.overall_estimate >= 60 ? 'success' : 'warning'}>{formatPercent(a.overall_estimate)}</Badge></td>
                    <td className="px-6 py-4 text-slate-600 dark:text-slate-300">{formatPercent(a.weighted_coverage)}</td>
                    <td className="px-6 py-4 text-xs text-slate-500">{a.direct_matches} direct · {a.related_evidence} related · {a.not_detected} missing · {a.needs_review} review</td>
                    <td className="px-6 py-4 text-slate-500">v{a.version}{a.revision_of_id && <span className="block text-[10px] text-indigo-500">revised</span>}</td>
                    <td className="px-6 py-4 text-slate-500">{formatDate(a.created_at)}</td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Link to={`/analysis/${a.id}`} className="btn btn-ghost btn-sm">Open <ArrowRight className="h-3.5 w-3.5" /></Link>
                        <Button size="sm" variant="ghost" className="text-rose-600" onClick={() => void handleDelete(a.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
