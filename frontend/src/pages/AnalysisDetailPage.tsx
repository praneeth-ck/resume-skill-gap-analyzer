import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import { ArrowLeft, CheckCircle2, GraduationCap, MessageSquare, RefreshCw, Search } from 'lucide-react'
import api, { getErrorMessage } from '../lib/api'
import type { AnalysisDetail, SkillClassification } from '../lib/types'
import { CLASSIFICATION_LABELS, REQUIREMENT_LABELS } from '../lib/types'
import { formatDate, formatPercent } from '../lib/format'
import { Alert, Badge, Button, Card, EmptyState, Input, PageHeader, PageLoader, SectionHeading, Select, skillBadgeVariant } from '../components/ui'
import { AnalysisSummaryCards } from '../components/AnalysisSummaryCards'
import { CoverageDoughnut, MetricsBar } from '../components/charts'
import { ExplanationsPanel, RecommendationsPanel, ResumeImprovementsPanel, SectionAnalysisPanel } from '../components/AIPanels'

export default function AnalysisDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [analysis, setAnalysis] = useState<AnalysisDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [revising, setRevising] = useState(false)
  const [filter, setFilter] = useState<SkillClassification | 'all'>('all')
  const [query, setQuery] = useState('')

  const load = async () => {
    if (!id) return
    setLoading(true)
    try {
      const { data } = await api.get<AnalysisDetail>(`/analyses/${id}`)
      setAnalysis(data)
      setError(null)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [id])

  const filteredSkills = useMemo(() => {
    if (!analysis) return []
    return analysis.skills.filter((s) => {
      if (filter !== 'all' && s.classification !== filter) return false
      if (query && !`${s.skill_name} ${s.explanation} ${s.category || ''}`.toLowerCase().includes(query.toLowerCase())) return false
      return true
    })
  }, [analysis, filter, query])

  const handleRevise = async () => {
    if (!analysis) return
    setRevising(true)
    try {
      const { data } = await api.post<AnalysisDetail>('/analyses', {
        resume_id: analysis.resume_id,
        job_id: analysis.job_id,
        revision_of_id: analysis.id,
      })
      toast.success('New analysis revision created.')
      navigate(`/analysis/${data.id}`)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setRevising(false)
    }
  }

  if (loading) return <PageLoader label="Loading analysis…" />
  if (error) return <Alert variant="danger" title="Could not load analysis">{error}</Alert>
  if (!analysis) return null

  const m = analysis.metrics

  return (
    <div className="space-y-6">
      <div>
        <Link to="/analysis" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"><ArrowLeft className="h-4 w-4" /> Back to analyses</Link>
      </div>
      <PageHeader
        eyebrow="Analysis detail"
        title={analysis.job_title}
        description={`Comparing ${analysis.resume_filename}${analysis.job_company ? ` against ${analysis.job_company}` : ''}. Version ${analysis.version} · ${formatDate(analysis.created_at)}.`}
        actions={
          <>
            <Button variant="secondary" onClick={() => void handleRevise()} loading={revising} icon={<RefreshCw className="h-4 w-4" />}>Re-analyze as new version</Button>
            <Link to={`/roadmap?analysis=${analysis.id}`}><Button variant="secondary" icon={<GraduationCap className="h-4 w-4" />}>Roadmap</Button></Link>
            <Link to={`/interview?analysis=${analysis.id}`}><Button variant="secondary" icon={<MessageSquare className="h-4 w-4" />}>Interview practice</Button></Link>
          </>
        }
      />

      <Alert variant="info" title="How to read this">
        {m.disclaimer} Related evidence is informative but is never counted as a direct match.
      </Alert>

      <AnalysisSummaryCards analysis={analysis} />

      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="p-6">
          <SectionHeading title="Evidence distribution" description="How requirements were classified by Gemini." />
          <CoverageDoughnut analysis={analysis} />
        </Card>
        <Card className="p-6">
          <SectionHeading title="Metric breakdown" description="Transparent calculations. No hidden weighting beyond what is shown." />
          <MetricsBar analysis={analysis} />
        </Card>
      </div>

      <Card className="p-6">
        <SectionHeading title="Metric explanations" description="Exactly how each number was calculated." />
        <div className="grid gap-4 md:grid-cols-2">
          {[
            { label: 'Skill coverage (direct matches)', metric: m.skill_coverage },
            { label: 'Weighted coverage', metric: m.weighted_coverage },
            { label: 'Mandatory coverage', metric: m.mandatory_coverage },
            { label: 'Preferred coverage', metric: m.preferred_coverage },
          ].map((item) => (
            <div key={item.label} className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/50">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{item.label}</p>
                <span className="text-sm font-semibold text-slate-900 dark:text-white">{formatPercent(item.metric.value)}</span>
              </div>
              <p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">{item.metric.explanation}</p>
            </div>
          ))}
          <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/50 md:col-span-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">Overall estimate</p>
              <span className="text-sm font-semibold text-slate-900 dark:text-white">{formatPercent(m.overall_estimate)}</span>
            </div>
            <p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">{m.overall_explanation}</p>
          </div>
          <div className="rounded-xl bg-indigo-50 p-4 dark:bg-indigo-500/10 md:col-span-2">
            <p className="text-sm font-medium text-indigo-900 dark:text-indigo-100">Semantic similarity (Gemini)</p>
            <p className="mt-1 text-xs leading-5 text-indigo-700 dark:text-indigo-300">{analysis.semantic_similarity_score.toFixed(1)}% — {analysis.semantic_similarity_explanation}</p>
          </div>
        </div>
      </Card>

      <Card className="p-6">
        <SectionHeading title="Skill comparison" description="Per-requirement semantic evidence from Gemini. Filter to focus on gaps or review items." />
        <div className="mb-4 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input className="pl-9" placeholder="Search skills…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <Select value={filter} onChange={(e) => setFilter(e.target.value as SkillClassification | 'all')} className="sm:w-56">
            <option value="all">All classifications</option>
            <option value="direct_match">Direct match</option>
            <option value="related_evidence">Related evidence</option>
            <option value="not_detected">Not detected</option>
            <option value="needs_review">Needs review</option>
          </Select>
        </div>
        {filteredSkills.length === 0 ? (
          <EmptyState icon={<CheckCircle2 className="h-6 w-6" />} title="No skills match this filter" description="Try a different filter or search term." />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-900/60">
                  <th className="px-4 py-3">Requirement</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Classification</th>
                  <th className="px-4 py-3">Resume evidence</th>
                  <th className="px-4 py-3">Explanation</th>
                </tr>
              </thead>
              <tbody>
                {filteredSkills.map((skill) => (
                  <tr key={skill.id} className="table-row align-top">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900 dark:text-white">{skill.skill_name}</p>
                      {skill.category && <p className="text-xs text-slate-500">{skill.category}</p>}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{REQUIREMENT_LABELS[skill.requirement_classification]}</td>
                    <td className="px-4 py-3">
                      <Badge variant={skillBadgeVariant(skill.classification)}>{CLASSIFICATION_LABELS[skill.classification]}</Badge>
                      <p className="mt-1 text-[10px] uppercase tracking-wide text-slate-400">{skill.confidence} confidence</p>
                    </td>
                    <td className="px-4 py-3 text-xs leading-5 text-slate-600 dark:text-slate-300">{skill.resume_evidence || <span className="text-slate-400">No direct evidence found.</span>}</td>
                    <td className="px-4 py-3 text-xs leading-5 text-slate-600 dark:text-slate-300">
                      <p>{skill.explanation}</p>
                      {skill.suggested_action && <p className="mt-2 text-slate-500"><span className="font-medium">Action:</span> {skill.suggested_action}</p>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="grid gap-6">
        <ExplanationsPanel analysisId={analysis.id} />
        <RecommendationsPanel analysisId={analysis.id} />
        <ResumeImprovementsPanel resumeId={analysis.resume_id} analysisId={analysis.id} />
        <SectionAnalysisPanel resumeId={analysis.resume_id} />
      </div>

      <Card className="p-6">
        <SectionHeading title="Analysis summary" description="Gemini's qualitative summary of the comparison." />
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/50 md:col-span-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Overall assessment</p>
            <p className="mt-2 text-sm leading-6 text-slate-700 dark:text-slate-300">{analysis.summary?.overall_assessment || '—'}</p>
          </div>
          <div className="rounded-xl bg-emerald-50 p-4 dark:bg-emerald-500/10">
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-300">Key strengths</p>
            <ul className="mt-2 list-inside list-disc text-sm text-emerald-900 dark:text-emerald-100">{(analysis.summary?.key_strengths || []).map((s, i) => <li key={i}>{s}</li>)}</ul>
          </div>
          <div className="rounded-xl bg-rose-50 p-4 dark:bg-rose-500/10">
            <p className="text-xs font-semibold uppercase tracking-wide text-rose-600 dark:text-rose-300">Critical gaps</p>
            <ul className="mt-2 list-inside list-disc text-sm text-rose-900 dark:text-rose-100">{(analysis.summary?.critical_gaps || []).map((s, i) => <li key={i}>{s}</li>)}</ul>
          </div>
        </div>
        {analysis.summary?.document_truncated && <p className="mt-4 text-xs text-amber-600">Note: One or more documents were truncated before Gemini analysis due to length limits.</p>}
        <p className="mt-4 text-xs text-slate-400">Model: {analysis.model_name}. This analysis is immutable; re-running creates a new version.</p>
      </Card>
    </div>
  )
}
