import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { jobApi } from '../api/jobApi'
import { getErrorMessage } from '../api/axios'
import { useFetch } from '../hooks/useFetch'
import { formatDate } from '../utils/format'
import LoadingSpinner from '../components/LoadingSpinner'
import ErrorMessage from '../components/ErrorMessage'
import EmptyState from '../components/EmptyState'
import ConfirmDialog from '../components/ConfirmDialog'

const EMPTY_FORM = { title: '', company: '', description: '' }

function initialReview(job) {
  return {
    extracted: [...(job.extracted_skills || [])],
    mandatory: [...(job.mandatory_skills || [])],
    preferred: [...(job.preferred_skills || [])],
  }
}

export default function JobManagement() {
  const { data, loading, error, refresh } = useFetch(() => jobApi.list(), [])
  const [form, setForm] = useState(EMPTY_FORM)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [expanded, setExpanded] = useState({})
  const [reviews, setReviews] = useState({})
  const [newSkills, setNewSkills] = useState({})
  const [toDelete, setToDelete] = useState(null)
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    if (!data?.items) return
    setReviews((current) => {
      const next = { ...current }
      for (const job of data.items) if (!next[job.id]) next[job.id] = initialReview(job)
      return next
    })
  }, [data])

  async function handleCreate(event) {
    event.preventDefault()
    if (!form.title.trim()) return setFormError('Add a job title.')
    if (form.description.trim().length < 10) return setFormError('Paste a job description of at least 10 characters.')
    setSaving(true)
    setFormError('')
    try {
      await jobApi.create({ title: form.title.trim(), company: form.company.trim() || null, description: form.description.trim() })
      setForm(EMPTY_FORM)
      refresh()
    } catch (err) {
      setFormError(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  function updateReview(jobId, updater) {
    setReviews((state) => ({ ...state, [jobId]: updater(state[jobId] || { extracted: [], mandatory: [], preferred: [] }) }))
  }

  function classify(jobId, skill, type) {
    updateReview(jobId, (review) => ({
      ...review,
      mandatory: review.mandatory.filter((item) => item !== skill),
      preferred: review.preferred.filter((item) => item !== skill),
      [type]: review[type].includes(skill)
        ? review[type].filter((item) => item !== skill)
        : [...review[type], skill],
    }))
  }

  function ignoreSkill(jobId, skill) {
    updateReview(jobId, (review) => ({
      extracted: review.extracted.filter((item) => item !== skill),
      mandatory: review.mandatory.filter((item) => item !== skill),
      preferred: review.preferred.filter((item) => item !== skill),
    }))
  }

  function addSkill(jobId) {
    const value = (newSkills[jobId] || '').trim()
    if (!value) return
    updateReview(jobId, (review) => ({
      ...review,
      extracted: review.extracted.includes(value) ? review.extracted : [...review.extracted, value],
    }))
    setNewSkills((state) => ({ ...state, [jobId]: '' }))
  }

  async function saveReview(jobId) {
    try {
      const review = reviews[jobId]
      await jobApi.updateSkills(jobId, {
        extracted_skills: review.extracted,
        mandatory_skills: review.mandatory,
        preferred_skills: review.preferred,
      })
      setActionError('')
      refresh()
    } catch (err) {
      setActionError(getErrorMessage(err))
    }
  }

  async function handleDelete() {
    if (!toDelete) return
    try {
      await jobApi.remove(toDelete.id)
      setToDelete(null)
      refresh()
    } catch (err) {
      setActionError(getErrorMessage(err))
      setToDelete(null)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Job descriptions</h2>
        <p className="muted mt-1">Save real job posts, review detected skills, then run an analysis.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <section className="card lg:col-span-2">
          <h3 className="section-title">Add a job description</h3>
          <p className="muted mt-1">Skills are detected automatically when you save.</p>
          <form onSubmit={handleCreate} className="mt-4 space-y-4">
            <div>
              <label className="label" htmlFor="job-title">Job title</label>
              <input id="job-title" className="input" placeholder="Backend Engineer" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="job-company">Company <span className="font-normal text-slate-400">(optional)</span></label>
              <input id="job-company" className="input" placeholder="Acme Inc." value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="job-description">Full description</label>
              <textarea
                id="job-description"
                className="input min-h-[180px] resize-y"
                placeholder="Paste the complete job description here…"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <ErrorMessage message={formError} />
            <button type="submit" className="btn-primary w-full" disabled={saving}>
              {saving ? 'Saving…' : <><Plus size={16} /> Save job</>}
            </button>
          </form>
        </section>

        <section className="card lg:col-span-3">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="section-title">Saved jobs</h3>
              <p className="muted mt-1">{data?.total || 0} saved description(s)</p>
            </div>
          </div>
          <ErrorMessage message={actionError} />
          {loading ? (
            <LoadingSpinner label="Loading jobs…" />
          ) : error ? (
            <ErrorMessage message={getErrorMessage(error)} onRetry={refresh} />
          ) : !data?.items?.length ? (
            <EmptyState icon={BriefcaseBusiness} title="No jobs saved" description="Add a job description to begin comparing skills." />
          ) : (
            <div className="space-y-3">
              {data.items.map((job) => {
                const review = reviews[job.id] || initialReview(job)
                const isOpen = Boolean(expanded[job.id])
                return (
                  <article key={job.id} className="rounded-xl border border-slate-200 p-4 transition hover:border-slate-300">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <button type="button" className="min-w-0 text-left" onClick={() => setExpanded((state) => ({ ...state, [job.id]: !isOpen }))} aria-expanded={isOpen}>
                        <p className="flex items-center gap-2 font-semibold text-slate-900">
                          <BriefcaseBusiness size={16} className="shrink-0 text-brand-600" /> {job.title}
                        </p>
                        <p className="muted mt-1 flex flex-wrap items-center gap-2">
                          {job.company && <span className="flex items-center gap-1"><Building2 size={13} /> {job.company}</span>}
                          <span className="flex items-center gap-1"><CalendarDays size={13} /> {formatDate(job.created_at)}</span>
                        </p>
                      </button>
                      <div className="flex items-center gap-2">
                        <Link to={`/analyses/new?job=${job.id}`} className="btn-secondary px-3 py-1.5 text-xs">
                          <Sparkles size={14} /> Analyze
                        </Link>
                        <button type="button" className="btn-danger px-2.5 py-1.5 text-xs" onClick={() => setToDelete(job)} aria-label={`Delete ${job.title}`}>
                          <Trash2 size={14} />
                        </button>
                        <button type="button" className="icon-btn" onClick={() => setExpanded((state) => ({ ...state, [job.id]: !isOpen }))} aria-label="Toggle details">
                          <ChevronDown size={16} className={isOpen ? 'rotate-180 transition' : 'transition'} />
                        </button>
                      </div>
                    </div>

                    {isOpen && (
                      <div className="mt-4 space-y-4 border-t border-slate-100 pt-4">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Description</p>
                          <p className="mt-1.5 max-h-40 overflow-auto whitespace-pre-wrap text-sm leading-relaxed text-slate-600">{job.description}</p>
                        </div>
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Review detected skills</p>
                          <p className="muted mt-1">Mandatory skills count twice in weighted coverage. Unclassified skills count once.</p>
                          {review.extracted.length === 0 && <p className="muted mt-2">No skills detected. Add one below.</p>}
                          <div className="mt-3 space-y-2">
                            {review.extracted.map((skill) => {
                              const mandatory = review.mandatory.includes(skill)
                              const preferred = review.preferred.includes(skill)
                              return (
                                <div key={skill} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2">
                                  <span className="text-sm font-medium text-slate-700">{skill}</span>
                                  <div className="flex gap-1.5">
                                    <button
                                      type="button"
                                      className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${mandatory ? 'bg-brand-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}
                                      onClick={() => classify(job.id, skill, 'mandatory')}
                                      aria-pressed={mandatory}
                                    >
                                      {mandatory && <Check size={11} className="mr-0.5 inline" />} Mandatory
                                    </button>
                                    <button
                                      type="button"
                                      className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${preferred ? 'bg-sky-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}
                                      onClick={() => classify(job.id, skill, 'preferred')}
                                      aria-pressed={preferred}
                                    >
                                      {preferred && <Check size={11} className="mr-0.5 inline" />} Preferred
                                    </button>
                                    <button type="button" className="rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-500 hover:bg-white" onClick={() => ignoreSkill(job.id, skill)}>
                                      Ignore
                                    </button>
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                          <div className="mt-3 flex gap-2">
                            <input
                              className="input py-2 text-sm"
                              placeholder="Add a skill manually"
                              aria-label={`Add skill to ${job.title}`}
                              value={newSkills[job.id] || ''}
                              onChange={(event) => setNewSkills((state) => ({ ...state, [job.id]: event.target.value }))}
                              onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addSkill(job.id) } }}
                            />
                            <button type="button" className="btn-secondary shrink-0 px-3 py-2 text-xs" onClick={() => addSkill(job.id)}>Add</button>
                          </div>
                          <button type="button" className="btn-primary mt-3 px-3 py-2 text-xs" onClick={() => saveReview(job.id)}>
                            <Save size={14} /> Save skill review
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                )
              })}
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete this job?"
        message="The saved description and its skill review will be removed. Existing analyses are kept."
        onCancel={() => setToDelete(null)}
        onConfirm={handleDelete}
      />
    </div>
  )
}
