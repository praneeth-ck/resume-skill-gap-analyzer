import { Link } from 'react-router-dom'
import { BriefcaseBusiness, FileText } from 'lucide-react'
import EmptyState from './EmptyState'
import { formatDate } from '../utils/format'

/** Presentational resume/job pickers shared by all AI feature pages. */
export default function SourceSelectors({
  resumes = [],
  jobs = [],
  resumeId,
  onResumeChange,
  jobId,
  onJobChange,
  optionalJob = false,
}) {
  if (!resumes.length) {
    return (
      <EmptyState
        icon={FileText}
        title="Upload a resume first"
        description="AI features need extracted resume text. Upload a text-based PDF or DOCX to continue."
        action={<Link to="/resumes" className="btn-primary">Go to resumes</Link>}
      />
    )
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <label className="label" htmlFor="source-resume">Resume</label>
        <select id="source-resume" className="input" value={resumeId} onChange={(event) => onResumeChange(event.target.value)}>
          <option value="">Choose a resume…</option>
          {resumes.map((resume) => (
            <option key={resume.id} value={resume.id}>
              {resume.original_filename} · {formatDate(resume.created_at)}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="source-job">Job description {optionalJob && '(optional)'}</label>
        <select id="source-job" className="input" value={jobId} onChange={(event) => onJobChange(event.target.value)}>
          <option value="">{optionalJob ? 'No job selected' : 'Choose a job…'}</option>
          {jobs.map((job) => (
            <option key={job.id} value={job.id}>
              {job.title}{job.company ? ` · ${job.company}` : ''}
            </option>
          ))}
        </select>
        {!jobs.length && (
          <p className="muted mt-2 flex items-center gap-1.5">
            <BriefcaseBusiness size={13} />
            <Link to="/jobs" className="text-brand-600 hover:underline">Add a job description</Link>
          </p>
        )}
      </div>
    </div>
  )
}
