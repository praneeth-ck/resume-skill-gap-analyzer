import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, BriefcaseBusiness, FileText, Sparkles } from 'lucide-react'
import { resumeApi } from '../api/resumeApi'
import { jobApi } from '../api/jobApi'
import { analysisApi } from '../api/analysisApi'
import { getErrorMessage } from '../api/axios'
import { useFetch } from '../hooks/useFetch'
import { formatDate } from '../utils/format'
import LoadingSpinner from '../components/LoadingSpinner'
import ErrorMessage from '../components/ErrorMessage'
import EmptyState from '../components/EmptyState'

export default function NewAnalysis() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { data, loading, error, refresh } = useFetch(async () => {
    const [resumes, jobs] = await Promise.all([resumeApi.list(), jobApi.list()])
    return { resumes: resumes.items, jobs: jobs.items }
  }, [])
  const [resumeId, setResumeId] = useState('')
  const [jobId, setJobId] = useState(params.get('job') || '')
  const [formError, setFormError] = useState('')
  const [running, setRunning] = useState(false)

  const selectedResume = resumeId || data?.resumes?.[0]?.id || ''
  const selectedJob = jobId || ''

  async function handleRun(event) {
    event.preventDefault()
    if (!selectedResume || !selectedJob) {
      setFormError('Select both a resume and a job description.')
      return
    }
    setRunning(true)
    setFormError('')
    try {
      const result = await analysisApi.create(selectedResume, selectedJob)
      navigate(`/analyses/${result.id}`)
    } catch (err) {
      setFormError(getErrorMessage(err))
    } finally {
      setRunning(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Run a new analysis</h2>
        <p className="muted mt-1">Compare the extracted text of one resume with one saved job description.</p>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading your resumes and jobs…" />
      ) : error ? (
        <ErrorMessage message={getErrorMessage(error)} onRetry={refresh} />
      ) : !data?.resumes?.length || !data?.jobs?.length ? (
        <EmptyState
          icon={Sparkles}
          title="You need a resume and a job first"
          description="Upload a text-based PDF or DOCX resume and save at least one job description."
          action={
            <div className="flex gap-3">
              <Link to="/resumes" className="btn-secondary"><FileText size={15} /> Resumes</Link>
              <Link to="/jobs" className="btn-secondary"><BriefcaseBusiness size={15} /> Jobs</Link>
            </div>
          }
        />
      ) : (
        <form onSubmit={handleRun} className="card space-y-5 p-6">
          <div>
            <label className="label" htmlFor="resume-select">Resume</label>
            <select id="resume-select" className="input" value={selectedResume} onChange={(e) => setResumeId(e.target.value)}>
              {data.resumes.map((resume) => (
                <option key={resume.id} value={resume.id}>
                  {resume.original_filename} · {formatDate(resume.created_at)}
                </option>
              ))}
            </select>
            <p className="muted mt-1.5">Detected skills: {data.resumes.find((r) => r.id === selectedResume)?.detected_skills?.length || 0}</p>
          </div>
          <div>
            <label className="label" htmlFor="job-select">Job description</label>
            <select id="job-select" className="input" value={selectedJob} onChange={(e) => setJobId(e.target.value)}>
              <option value="">Choose a job…</option>
              {data.jobs.map((job) => (
                <option key={job.id} value={job.id}>
                  {job.title}{job.company ? ` · ${job.company}` : ''}
                </option>
              ))}
            </select>
            <p className="muted mt-1.5">
              Detected skills: {data.jobs.find((j) => j.id === selectedJob)?.extracted_skills?.length || 0}
              {' · '}Mandatory: {data.jobs.find((j) => j.id === selectedJob)?.mandatory_skills?.length || 0}
            </p>
          </div>
          <ErrorMessage message={formError} />
          <button type="submit" className="btn-primary w-full" disabled={running}>
            {running ? 'Analyzing…' : <><Sparkles size={16} /> Run analysis <ArrowRight size={15} /></>}
          </button>
          <p className="text-center text-xs leading-relaxed text-slate-400">
            Results are text-based comparison signals, not a hiring prediction. Missing skills were not detected in your resume; they may be described differently.
          </p>
        </form>
      )}
    </div>
  )
}
