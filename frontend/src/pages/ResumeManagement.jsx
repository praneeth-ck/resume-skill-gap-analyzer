import { useState } from 'react'
import { CalendarDays, ChevronDown, Eye, FileText, Trash2 } from 'lucide-react'
import { resumeApi } from '../api/resumeApi'
import { getErrorMessage } from '../api/axios'
import { useFetch } from '../hooks/useFetch'
import { formatDate } from '../utils/format'
import ResumeUploader from '../components/ResumeUploader'
import LoadingSpinner from '../components/LoadingSpinner'
import ErrorMessage from '../components/ErrorMessage'
import EmptyState from '../components/EmptyState'
import ConfirmDialog from '../components/ConfirmDialog'
import SkillBadge from '../components/SkillBadge'

export default function ResumeManagement() {
  const { data, loading, error, refresh } = useFetch(() => resumeApi.list(), [])
  const [expanded, setExpanded] = useState({})
  const [toDelete, setToDelete] = useState(null)
  const [actionError, setActionError] = useState('')

  async function handleDelete() {
    if (!toDelete) return
    try {
      await resumeApi.remove(toDelete.id)
      setToDelete(null)
      setActionError('')
      refresh()
    } catch (err) {
      setActionError(getErrorMessage(err))
      setToDelete(null)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Resume management</h2>
        <p className="muted mt-1">Upload documents privately and verify the text we extracted.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <section className="card lg:col-span-2">
          <h3 className="section-title">Upload a resume</h3>
          <p className="muted mb-4 mt-1">Stored privately and scoped to your account.</p>
          <ResumeUploader onUploaded={refresh} />
        </section>

        <section className="card lg:col-span-3">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="section-title">Your resumes</h3>
              <p className="muted mt-1">{data?.total || 0} uploaded document(s)</p>
            </div>
          </div>
          <ErrorMessage message={actionError} />
          {loading ? (
            <LoadingSpinner label="Loading resumes…" />
          ) : error ? (
            <ErrorMessage message={getErrorMessage(error)} onRetry={refresh} />
          ) : !data?.items?.length ? (
            <EmptyState icon={FileText} title="No resumes yet" description="Upload a PDF or DOCX to get started." />
          ) : (
            <div className="space-y-3">
              {data.items.map((resume) => (
                <article key={resume.id} className="rounded-xl border border-slate-200 p-4 transition hover:border-slate-300">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 truncate font-semibold text-slate-900">
                        <FileText size={16} className="shrink-0 text-brand-600" /> {resume.original_filename}
                      </p>
                      <p className="muted mt-1 flex items-center gap-1.5">
                        <CalendarDays size={13} /> {formatDate(resume.created_at)} · {resume.file_type.toUpperCase()}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn-danger px-3 py-1.5 text-xs"
                      onClick={() => setToDelete(resume)}
                    >
                      <Trash2 size={14} /> Delete
                    </button>
                  </div>
                  {(resume.detected_skills || []).length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {resume.detected_skills.slice(0, 8).map((skill) => (
                        <SkillBadge key={skill} skill={skill} variant="neutral" />
                      ))}
                      {resume.detected_skills.length > 8 && (
                        <span className="badge-neutral">+{resume.detected_skills.length - 8}</span>
                      )}
                    </div>
                  )}
                  <button
                    type="button"
                    className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:text-brand-700"
                    onClick={() => setExpanded((state) => ({ ...state, [resume.id]: !state[resume.id] }))}
                    aria-expanded={Boolean(expanded[resume.id])}
                  >
                    <Eye size={14} /> {expanded[resume.id] ? 'Hide' : 'View'} extracted text
                    <ChevronDown size={14} className={expanded[resume.id] ? 'rotate-180 transition' : 'transition'} />
                  </button>
                  {expanded[resume.id] && (
                    <pre className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
                      {resume.extracted_text}
                    </pre>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete this resume?"
        message="The uploaded file and its extracted text will be removed. Existing analyses are kept."
        onCancel={() => setToDelete(null)}
        onConfirm={handleDelete}
      />
    </div>
  )
}
