import { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import { BookOpen, CheckCircle2, ChevronDown, ChevronRight, GraduationCap, Plus, RefreshCw } from 'lucide-react'
import api, { getErrorMessage } from '../lib/api'
import type { AnalysisSummary, Roadmap, RoadmapSummary } from '../lib/types'
import { formatDate, formatPercent } from '../lib/format'
import { Alert, Badge, Button, Card, EmptyState, Label, PageHeader, PageLoader, ProgressBar, SectionHeading, Select } from '../components/ui'

export default function RoadmapPage() {
  const { id } = useParams<{ id: string }>()
  const [params] = useSearchParams()
  const [roadmaps, setRoadmaps] = useState<RoadmapSummary[]>([])
  const [analyses, setAnalyses] = useState<AnalysisSummary[]>([])
  const [selectedRoadmapId, setSelectedRoadmapId] = useState<string | null>(id || null)
  const [roadmap, setRoadmap] = useState<Roadmap | null>(null)
  const [loading, setLoading] = useState(true)
  const [detailLoading, setDetailLoading] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [analysisId, setAnalysisId] = useState(params.get('analysis') || '')
  const [error, setError] = useState<string | null>(null)
  const [openPhases, setOpenPhases] = useState<Record<string, boolean>>({})

  const loadList = async () => {
    try {
      const [r, a] = await Promise.all([
        api.get<{ items: RoadmapSummary[] }>('/learning/roadmaps'),
        api.get<{ items: AnalysisSummary[] }>('/analyses'),
      ])
      setRoadmaps(r.data.items)
      setAnalyses(a.data.items)
      if (!analysisId && a.data.items.length > 0) setAnalysisId(a.data.items[0].id)
      if (!selectedRoadmapId && r.data.items.length > 0) setSelectedRoadmapId(r.data.items[0].id)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void loadList() }, []) // eslint-disable-line

  useEffect(() => {
    if (!selectedRoadmapId) { setRoadmap(null); return }
    let mounted = true
    setDetailLoading(true)
    api.get<Roadmap>(`/learning/roadmap/${selectedRoadmapId}`)
      .then((res) => {
        if (!mounted) return
        setRoadmap(res.data)
        const first: Record<string, boolean> = {}
        res.data.phases.forEach((p, i) => { first[p.id] = i === 0 })
        setOpenPhases(first)
      })
      .catch((err) => { if (mounted) setError(getErrorMessage(err)) })
      .finally(() => { if (mounted) setDetailLoading(false) })
    return () => { mounted = false }
  }, [selectedRoadmapId])

  const generate = async () => {
    if (!analysisId) { toast.error('Select an analysis first.'); return }
    setGenerating(true); setError(null)
    try {
      const { data } = await api.post<Roadmap>('/learning/roadmap/generate', { analysis_id: analysisId })
      setRoadmap(data)
      setSelectedRoadmapId(data.id)
      toast.success('Roadmap generated.')
      await loadList()
    } catch (err) {
      const msg = getErrorMessage(err)
      setError(msg)
      toast.error(msg)
    } finally {
      setGenerating(false)
    }
  }

  const toggleTopic = async (topicId: string, completed: boolean) => {
    if (!roadmap) return
    const roadmapId = roadmap.id
    try {
      await api.put(`/learning/roadmap/${roadmapId}/progress`, { topic_id: topicId, completed })
      // The progress endpoint returns a progress summary, so reload the full roadmap
      // to keep phases and topic completion state consistent.
      const { data } = await api.get<Roadmap>(`/learning/roadmap/${roadmapId}`)
      setRoadmap(data)
      setRoadmaps((prev) => prev.map((r) => r.id === data.id ? { ...r, completed_topics: data.completed_topics, progress_percent: data.progress_percent, total_topics: data.total_topics } : r))
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Learning"
        title="Learning roadmap"
        description="A practical, phase-based plan for your skill gaps. Marking a topic complete tracks study activity only — it never changes analysis results."
      />

      {error && <Alert variant="danger">{error}</Alert>}

      <Card className="p-6">
        <SectionHeading title="Generate roadmap" description="Choose an analysis to generate a roadmap from its gaps and weak areas." />
        <div className="grid gap-4 md:grid-cols-12 md:items-end">
          <div className="md:col-span-9">
            <Label>Source analysis</Label>
            <Select value={analysisId} onChange={(e) => setAnalysisId(e.target.value)}>
              <option value="">Select an analysis…</option>
              {analyses.map((a) => <option key={a.id} value={a.id}>{a.job_title} · {a.resume_filename} · {formatDate(a.created_at)}</option>)}
            </Select>
          </div>
          <div className="md:col-span-3">
            <Button className="w-full" onClick={() => void generate()} loading={generating} icon={<Plus className="h-4 w-4" />}>Generate roadmap</Button>
          </div>
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-4">
        <Card className="p-5 xl:col-span-1">
          <SectionHeading title="Your roadmaps" />
          {loading ? <PageLoader /> : roadmaps.length === 0 ? <p className="text-sm text-slate-500">No roadmaps yet.</p> : (
            <div className="space-y-2">
              {roadmaps.map((r) => (
                <button key={r.id} onClick={() => setSelectedRoadmapId(r.id)} className={`w-full rounded-xl border p-3 text-left transition ${selectedRoadmapId === r.id ? 'border-indigo-300 bg-indigo-50 dark:border-indigo-500/40 dark:bg-indigo-500/10' : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50'}`}>
                  <p className="line-clamp-2 text-sm font-medium text-slate-900 dark:text-white">{r.title}</p>
                  <p className="mt-1 text-xs text-slate-500">{r.completed_topics}/{r.total_topics} topics · {formatPercent(r.progress_percent)}</p>
                  <ProgressBar value={r.progress_percent} className="mt-2" />
                </button>
              ))}
            </div>
          )}
        </Card>

        <div className="space-y-6 xl:col-span-3">
          {detailLoading ? <Card className="p-6"><PageLoader label="Loading roadmap…" /></Card> : !roadmap ? (
            <Card><EmptyState icon={<GraduationCap className="h-6 w-6" />} title="No roadmap selected" description="Generate a roadmap from an analysis or select one from the list." /></Card>
          ) : (
            <>
              <Card className="p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="eyebrow mb-2">Roadmap</p>
                    <h2 className="text-xl font-semibold text-slate-900 dark:text-white">{roadmap.title}</h2>
                    <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500 dark:text-slate-400">{roadmap.description}</p>
                  </div>
                  <div className="shrink-0 rounded-xl bg-slate-50 px-4 py-3 text-right dark:bg-slate-800/50">
                    <p className="text-2xl font-semibold text-slate-900 dark:text-white">{formatPercent(roadmap.progress_percent)}</p>
                    <p className="text-xs text-slate-500">{roadmap.completed_topics} of {roadmap.total_topics} topics done</p>
                  </div>
                </div>
                <ProgressBar value={roadmap.progress_percent} className="mt-4" tone="emerald" />
                <Alert variant="info" title="About progress" >{roadmap.disclaimer}</Alert>
              </Card>

              {roadmap.phases.map((phase, index) => {
                const open = openPhases[phase.id]
                const done = phase.topics.filter((t) => t.completed).length
                return (
                  <Card key={phase.id} className="overflow-hidden">
                    <button className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/30" onClick={() => setOpenPhases((p) => ({ ...p, [phase.id]: !p[phase.id] }))}>
                      <div className="flex items-center gap-3">
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200">{index + 1}</span>
                        <div>
                          <p className="font-medium text-slate-900 dark:text-white">{phase.title}</p>
                          <p className="text-xs text-slate-500">{done}/{phase.topics.length} topics · {phase.estimated_duration}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        {done === phase.topics.length && phase.topics.length > 0 && <Badge variant="success">Complete</Badge>}
                        {open ? <ChevronDown className="h-4 w-4 text-slate-400" /> : <ChevronRight className="h-4 w-4 text-slate-400" />}
                      </div>
                    </button>
                    {open && (
                      <div className="border-t border-slate-200 px-6 py-5 dark:border-slate-800">
                        <p className="text-sm text-slate-600 dark:text-slate-300">{phase.description}</p>
                        <div className="mt-4 grid gap-4 md:grid-cols-2">
                          <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Objectives</p><ul className="mt-1 list-inside list-disc text-sm text-slate-600 dark:text-slate-300">{phase.learning_objectives.map((o, i) => <li key={i}>{o}</li>)}</ul></div>
                          <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Completion criteria</p><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{phase.completion_criteria}</p></div>
                          <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Exercises</p><ul className="mt-1 list-inside list-disc text-sm text-slate-600 dark:text-slate-300">{phase.exercises.map((o, i) => <li key={i}>{o}</li>)}</ul></div>
                          <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Practical projects</p><ul className="mt-1 list-inside list-disc text-sm text-slate-600 dark:text-slate-300">{phase.practical_projects.map((o, i) => <li key={i}>{o}</li>)}</ul></div>
                        </div>

                        <div className="mt-5 space-y-3">
                          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Topics</p>
                          {phase.topics.map((topic) => (
                            <label key={topic.id} className="flex cursor-pointer gap-3 rounded-xl border border-slate-200 p-4 transition hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/40">
                              <input type="checkbox" checked={topic.completed} onChange={(e) => void toggleTopic(topic.id, e.target.checked)} className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" />
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className={`text-sm font-medium ${topic.completed ? 'text-slate-500 line-through' : 'text-slate-900 dark:text-white'}`}>{topic.title}</p>
                                  <Badge variant="neutral">{topic.estimated_duration}</Badge>
                                </div>
                                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{topic.description}</p>
                                <p className="mt-1 text-xs text-slate-500"><span className="font-medium">Objective:</span> {topic.learning_objective}</p>
                                {topic.resources?.length > 0 && (
                                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
                                    {topic.resources.map((r, i) => r.url ? <a key={i} href={r.url} target="_blank" rel="noreferrer" className="text-xs link">{r.title}</a> : <span key={i} className="text-xs text-slate-500">{r.title}{r.search_query ? ` (search: ${r.search_query})` : ''}</span>)}
                                  </div>
                                )}
                              </div>
                            </label>
                          ))}
                        </div>
                      </div>
                    )}
                  </Card>
                )
              })}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
