import { useEffect, useState } from 'react'
import { toast } from 'react-hot-toast'
import { Briefcase, ChevronDown, ChevronUp, Pencil, Plus, RefreshCw, Save, Sparkles, Trash2, X } from 'lucide-react'
import api, { getErrorMessage } from '../lib/api'
import type { JobDetail, JobSummary, Requirement, RequirementClassification, RequirementInput } from '../lib/types'
import { REQUIREMENT_LABELS } from '../lib/types'
import { formatDate } from '../lib/format'
import { Alert, Badge, Button, Card, EmptyState, FieldError, Input, Label, PageHeader, PageLoader, SectionHeading, Select, Textarea } from '../components/ui'

const EMPTY_REQ: RequirementInput = { name: '', classification: 'mandatory', category: '', details: '' }
const CLASSIFICATIONS = Object.keys(REQUIREMENT_LABELS) as RequirementClassification[]

export default function JobsPage() {
  const [jobs, setJobs] = useState<JobSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [detail, setDetail] = useState<JobDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)

  // create form
  const [showCreate, setShowCreate] = useState(false)
  const [title, setTitle] = useState('')
  const [company, setCompany] = useState('')
  const [description, setDescription] = useState('')
  const [extract, setExtract] = useState(true)
  const [creating, setCreating] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  // edit job
  const [editingJob, setEditingJob] = useState(false)
  const [editTitle, setEditTitle] = useState('')
  const [editCompany, setEditCompany] = useState('')
  const [editDescription, setEditDescription] = useState('')

  // edit requirements
  const [editingReqs, setEditingReqs] = useState(false)
  const [reqDraft, setReqDraft] = useState<RequirementInput[]>([])
  const [savingReqs, setSavingReqs] = useState(false)

  const load = async () => {
    try {
      const { data } = await api.get<{ items: JobSummary[] }>('/jobs')
      setJobs(data.items)
      setError(null)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])

  const openJob = async (id: string) => {
    if (expandedId === id) { setExpandedId(null); setDetail(null); return }
    setExpandedId(id)
    setDetailLoading(true)
    setEditingJob(false)
    setEditingReqs(false)
    try {
      const { data } = await api.get<JobDetail>(`/jobs/${id}`)
      setDetail(data)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setDetailLoading(false)
    }
  }

  const refreshDetail = async (id: string) => {
    const { data } = await api.get<JobDetail>(`/jobs/${id}`)
    setDetail(data)
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    if (!title.trim() || !description.trim()) { setFormError('Title and job description are required.'); return }
    if (description.trim().length < 50) { setFormError('Please provide a fuller job description (at least 50 characters).'); return }
    setCreating(true)
    try {
      const { data } = await api.post<JobDetail>('/jobs', { title: title.trim(), company: company.trim() || null, description: description.trim(), extract_requirements: extract })
      toast.success(extract ? 'Job saved. Requirements extracted.' : 'Job saved.')
      setTitle(''); setCompany(''); setDescription(''); setShowCreate(false)
      await load()
      setExpandedId(data.id)
      setDetail(data)
      if (extract && data.requirements.length === 0) {
        toast('Job was saved, but AI requirements could not be extracted. You can retry extraction.', { icon: '⚠️' })
      }
    } catch (err) {
      setFormError(getErrorMessage(err))
    } finally {
      setCreating(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this job description and its requirements?')) return
    try {
      await api.delete(`/jobs/${id}`)
      toast.success('Job deleted.')
      if (expandedId === id) { setExpandedId(null); setDetail(null) }
      await load()
    } catch (err) { toast.error(getErrorMessage(err)) }
  }

  const handleExtract = async (id: string) => {
    try {
      const { data } = await api.post<JobDetail>(`/jobs/${id}/extract`)
      setDetail(data)
      toast.success('Requirements extracted.')
      await load()
    } catch (err) { toast.error(getErrorMessage(err)) }
  }

  const startEditJob = () => {
    if (!detail) return
    setEditTitle(detail.title); setEditCompany(detail.company || ''); setEditDescription(detail.description); setEditingJob(true)
  }

  const saveJob = async () => {
    if (!detail) return
    try {
      await api.put(`/jobs/${detail.id}`, { title: editTitle.trim(), company: editCompany.trim() || null, description: editDescription.trim() })
      toast.success('Job updated.')
      setEditingJob(false)
      await refreshDetail(detail.id)
      await load()
    } catch (err) { toast.error(getErrorMessage(err)) }
  }

  const startEditReqs = () => {
    if (!detail) return
    setReqDraft(detail.requirements.map((r) => ({ name: r.name, classification: r.classification, category: r.category || '', details: r.details || '' })))
    setEditingReqs(true)
  }

  const saveReqs = async () => {
    if (!detail) return
    const cleaned = reqDraft.filter((r) => r.name.trim()).map((r) => ({ ...r, name: r.name.trim(), category: r.category?.trim() || null, details: r.details?.trim() || null }))
    if (cleaned.length === 0) { toast.error('Add at least one requirement.'); return }
    setSavingReqs(true)
    try {
      const { data } = await api.put<JobDetail>(`/jobs/${detail.id}/skills`, { requirements: cleaned })
      setDetail(data)
      setEditingReqs(false)
      toast.success('Requirements saved. Run a new analysis to see updated metrics.')
      await load()
    } catch (err) { toast.error(getErrorMessage(err)) }
    finally { setSavingReqs(false) }
  }

  const updateReq = (index: number, patch: Partial<RequirementInput>) => {
    setReqDraft((prev) => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)))
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Roles"
        title="Job descriptions"
        description="Paste a job description. Gemini extracts structured requirements that you can review and edit."
        actions={<Button onClick={() => setShowCreate((v) => !v)} icon={showCreate ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}>{showCreate ? 'Cancel' : 'Add job'}</Button>}
      />

      {error && <Alert variant="danger">{error}</Alert>}

      {showCreate && (
        <Card className="p-6">
          <SectionHeading title="New job description" description="The description is used for semantic extraction and analysis." />
          {formError && <div className="mb-4"><Alert variant="danger">{formError}</Alert></div>}
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="title">Job title *</Label>
                <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Frontend Engineer" />
              </div>
              <div>
                <Label htmlFor="company">Company (optional)</Label>
                <Input id="company" value={company} onChange={(e) => setCompany(e.target.value)} placeholder="e.g. Acme Inc." />
              </div>
            </div>
            <div>
              <Label htmlFor="description">Job description *</Label>
              <Textarea id="description" rows={10} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Paste the full job description here…" />
              <p className="field-help">Include responsibilities, required skills, preferred skills, and qualifications for the best extraction.</p>
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
              <input type="checkbox" checked={extract} onChange={(e) => setExtract(e.target.checked)} className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" />
              Extract requirements with Gemini after saving
            </label>
            <div className="flex gap-2">
              <Button type="submit" loading={creating} icon={<Sparkles className="h-4 w-4" />}>{creating ? 'Saving…' : 'Save job'}</Button>
              <Button type="button" variant="secondary" onClick={() => setShowCreate(false)}>Cancel</Button>
            </div>
          </form>
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <SectionHeading title="Saved jobs" description="Expand a job to review or edit its extracted requirements." />
        </div>
        {loading ? <PageLoader label="Loading jobs…" /> : jobs.length === 0 ? (
          <EmptyState icon={<Briefcase className="h-6 w-6" />} title="No jobs yet" description="Add a job description to extract requirements and run an analysis." action={<Button onClick={() => setShowCreate(true)} icon={<Plus className="h-4 w-4" />}>Add job</Button>} />
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {jobs.map((job) => (
              <div key={job.id}>
                <div className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <button className="min-w-0 flex-1 text-left" onClick={() => void openJob(job.id)}>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-slate-900 dark:text-white">{job.title}</p>
                      {job.company && <span className="text-sm text-slate-500">· {job.company}</span>}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-2 text-xs text-slate-500">
                      <span>{formatDate(job.created_at)}</span>
                      <span>·</span>
                      <span>{job.requirement_count} requirements</span>
                      <span>·</span>
                      <span>{job.mandatory_count} mandatory</span>
                      <span>·</span>
                      <span>{job.preferred_count} preferred</span>
                    </div>
                  </button>
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="ghost" onClick={() => void openJob(job.id)} icon={expandedId === job.id ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}>{expandedId === job.id ? 'Hide' : 'View'}</Button>
                    <Button size="sm" variant="ghost" className="text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10" onClick={() => void handleDelete(job.id)} icon={<Trash2 className="h-3.5 w-3.5" />}>Delete</Button>
                  </div>
                </div>

                {expandedId === job.id && (
                  <div className="border-t border-slate-100 bg-slate-50/50 px-6 py-5 dark:border-slate-800 dark:bg-slate-900/40">
                    {detailLoading || !detail || detail.id !== job.id ? <PageLoader label="Loading job…" /> : (
                      <div className="space-y-5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Button size="sm" variant="secondary" onClick={startEditJob} icon={<Pencil className="h-3.5 w-3.5" />}>Edit job</Button>
                          <Button size="sm" variant="secondary" onClick={() => void handleExtract(job.id)} icon={<RefreshCw className="h-3.5 w-3.5" />}>Re-extract with AI</Button>
                          <Button size="sm" variant="secondary" onClick={startEditReqs} icon={<Pencil className="h-3.5 w-3.5" />}>Edit requirements</Button>
                        </div>

                        {editingJob ? (
                          <div className="card space-y-4 p-4">
                            <div className="grid gap-4 sm:grid-cols-2">
                              <div><Label>Title</Label><Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} /></div>
                              <div><Label>Company</Label><Input value={editCompany} onChange={(e) => setEditCompany(e.target.value)} /></div>
                            </div>
                            <div><Label>Description</Label><Textarea rows={8} value={editDescription} onChange={(e) => setEditDescription(e.target.value)} /></div>
                            <div className="flex gap-2"><Button size="sm" onClick={() => void saveJob()} icon={<Save className="h-3.5 w-3.5" />}>Save</Button><Button size="sm" variant="secondary" onClick={() => setEditingJob(false)}>Cancel</Button></div>
                            <p className="text-xs text-slate-500">Editing the description does not change existing analyses. Re-extract requirements and run a new analysis if needed.</p>
                          </div>
                        ) : (
                          <div>
                            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">Description</p>
                            <p className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded-xl bg-white p-4 text-sm leading-6 text-slate-600 ring-1 ring-slate-200 dark:bg-slate-950 dark:text-slate-300 dark:ring-slate-800">{detail.description}</p>
                          </div>
                        )}

                        <div>
                          <div className="mb-3 flex items-center justify-between">
                            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">Requirements ({editingReqs ? reqDraft.length : detail.requirements.length})</p>
                            {editingReqs && <Button size="sm" variant="secondary" onClick={() => setReqDraft((p) => [...p, { ...EMPTY_REQ }])} icon={<Plus className="h-3.5 w-3.5" />}>Add requirement</Button>}
                          </div>

                          {!editingReqs ? (
                            detail.requirements.length === 0 ? (
                              <Alert variant="warning" title="No requirements extracted">
                                AI extraction may have been unavailable. You can retry extraction or add requirements manually.
                              </Alert>
                            ) : (
                              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
                                <table className="w-full text-sm">
                                  <thead>
                                    <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-900">
                                      <th className="px-4 py-3">Requirement</th>
                                      <th className="px-4 py-3">Classification</th>
                                      <th className="px-4 py-3">Category</th>
                                      <th className="px-4 py-3">Source</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {detail.requirements.map((r: Requirement) => (
                                      <tr key={r.id} className="table-row">
                                        <td className="px-4 py-3 font-medium text-slate-800 dark:text-slate-200">{r.name}{r.details && <p className="mt-0.5 text-xs font-normal text-slate-500">{r.details}</p>}</td>
                                        <td className="px-4 py-3"><Badge variant={r.classification === 'mandatory' ? 'danger' : r.classification === 'preferred' ? 'info' : 'neutral'}>{REQUIREMENT_LABELS[r.classification]}</Badge></td>
                                        <td className="px-4 py-3 text-slate-500">{r.category || '—'}</td>
                                        <td className="px-4 py-3 text-xs text-slate-500">{r.is_edited ? 'Edited' : 'AI extracted'}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )
                          ) : (
                            <div className="space-y-3">
                              {reqDraft.map((r, i) => (
                                <div key={i} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950 md:grid-cols-12">
                                  <div className="md:col-span-3"><Label>Name</Label><Input value={r.name} onChange={(e) => updateReq(i, { name: e.target.value })} placeholder="e.g. React" /></div>
                                  <div className="md:col-span-3"><Label>Classification</Label><Select value={r.classification} onChange={(e) => updateReq(i, { classification: e.target.value as RequirementClassification })}>{CLASSIFICATIONS.map((c) => <option key={c} value={c}>{REQUIREMENT_LABELS[c]}</option>)}</Select></div>
                                  <div className="md:col-span-2"><Label>Category</Label><Input value={r.category || ''} onChange={(e) => updateReq(i, { category: e.target.value })} placeholder="Frontend" /></div>
                                  <div className="md:col-span-3"><Label>Details</Label><Input value={r.details || ''} onChange={(e) => updateReq(i, { details: e.target.value })} placeholder="Optional note" /></div>
                                  <div className="flex items-end md:col-span-1"><Button size="sm" variant="ghost" className="text-rose-600" onClick={() => setReqDraft((p) => p.filter((_, idx) => idx !== i))}><Trash2 className="h-4 w-4" /></Button></div>
                                </div>
                              ))}
                              <div className="flex gap-2">
                                <Button size="sm" onClick={() => void saveReqs()} loading={savingReqs} icon={<Save className="h-3.5 w-3.5" />}>Save requirements</Button>
                                <Button size="sm" variant="secondary" onClick={() => setEditingReqs(false)}>Cancel</Button>
                              </div>
                              <p className="text-xs text-slate-500">Saving replaces the job's current requirement list. Existing analyses remain unchanged; create a new analysis to use the updated requirements.</p>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}
