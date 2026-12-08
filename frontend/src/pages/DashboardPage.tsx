import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Briefcase, FileText, Plus, SearchCheck, TrendingUp } from 'lucide-react'
import api, { getErrorMessage } from '../lib/api'
import type { Dashboard } from '../lib/types'
import { formatDate, formatPercent } from '../lib/format'
import { Alert, Badge, Button, Card, EmptyState, MetricCard, PageHeader, PageLoader, SectionHeading } from '../components/ui'
import { TrendLine, CategoryBar } from '../components/charts'

export default function DashboardPage() {
  const [data, setData] = useState<Dashboard | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let mounted = true
    api.get<Dashboard>('/analyses/dashboard')
      .then((res) => { if (mounted) setData(res.data) })
      .catch((err) => { if (mounted) setError(getErrorMessage(err)) })
      .finally(() => { if (mounted) setLoading(false) })
    return () => { mounted = false }
  }, [])

  if (loading) return <PageLoader label="Loading dashboard…" />
  if (error) return <Alert variant="danger" title="Could not load dashboard">{error}</Alert>
  if (!data) return null

  const latest = data.latest_analysis

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Overview"
        title="Dashboard"
        description="Track your analyses, see where evidence is strong, and decide what to improve next."
        actions={
          <Link to="/analysis"><Button icon={<Plus className="h-4 w-4" />}>New analysis</Button></Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Resumes" value={data.total_resumes} icon={<FileText className="h-5 w-5" />} accent="indigo" description="Uploaded and stored privately." />
        <MetricCard label="Job descriptions" value={data.total_jobs} icon={<Briefcase className="h-5 w-5" />} accent="sky" description="Saved roles with extracted requirements." />
        <MetricCard label="Analyses" value={data.total_analyses} icon={<SearchCheck className="h-5 w-5" />} accent="emerald" description="Immutable comparison snapshots." />
        <MetricCard
          label="Latest overall estimate"
          value={latest?.overall_estimate ?? null}
          suffix="%"
          icon={<TrendingUp className="h-5 w-5" />}
          accent="amber"
          unavailable={latest?.overall_estimate === null || latest?.overall_estimate === undefined}
          description="Transparent estimate, not a hiring prediction."
        />
      </div>

      {latest ? (
        <Card className="p-6">
          <SectionHeading
            title="Latest analysis"
            description={`${latest.resume_filename} compared with ${latest.job_title}${latest.job_company ? ` at ${latest.job_company}` : ''}`}
            actions={<Link to={`/analysis/${latest.id}`} className="btn btn-secondary btn-sm">View details <ArrowRight className="h-4 w-4" /></Link>}
          />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/50">
              <p className="text-xs text-slate-500">Overall estimate</p>
              <p className="mt-1 text-xl font-semibold text-slate-900 dark:text-white">{formatPercent(latest.overall_estimate)}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/50">
              <p className="text-xs text-slate-500">Weighted coverage</p>
              <p className="mt-1 text-xl font-semibold text-slate-900 dark:text-white">{formatPercent(latest.weighted_coverage)}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/50">
              <p className="text-xs text-slate-500">Mandatory coverage</p>
              <p className="mt-1 text-xl font-semibold text-slate-900 dark:text-white">{formatPercent(latest.mandatory_coverage)}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/50">
              <p className="text-xs text-slate-500">Direct / related</p>
              <p className="mt-1 text-xl font-semibold text-slate-900 dark:text-white">{latest.direct_matches} / {latest.related_evidence}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/50">
              <p className="text-xs text-slate-500">Not detected / needs review</p>
              <p className="mt-1 text-xl font-semibold text-slate-900 dark:text-white">{latest.not_detected} / {latest.needs_review}</p>
            </div>
          </div>
        </Card>
      ) : (
        <Card>
          <EmptyState
            icon={<SearchCheck className="h-6 w-6" />}
            title="No analyses yet"
            description="Upload a resume, add a job description, then run a semantic analysis to see transparent skill-gap metrics."
            action={<Link to="/analysis"><Button icon={<Plus className="h-4 w-4" />}>Create your first analysis</Button></Link>}
          />
        </Card>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="p-6">
          <SectionHeading title="Score trend" description="How your transparent estimates changed across analyses." />
          {data.trend.length > 0 ? <TrendLine trend={data.trend} /> : <p className="py-12 text-center text-sm text-slate-500">Run analyses to see trend data.</p>}
        </Card>
        <Card className="p-6">
          <SectionHeading title="Requirement categories" description="Most recent analysis, grouped by category." />
          {data.category_distribution.length > 0 ? <CategoryBar categories={data.category_distribution} /> : <p className="py-12 text-center text-sm text-slate-500">No category data yet.</p>}
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="p-6">
          <SectionHeading title="Recent analyses" description="Your latest comparison snapshots." actions={<Link to="/analysis" className="text-sm link">View all</Link>} />
          {data.recent_analyses.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">No analyses yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800">
                    <th className="pb-3 pr-4">Role</th>
                    <th className="pb-3 pr-4">Estimate</th>
                    <th className="pb-3 pr-4">Date</th>
                    <th className="pb-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {data.recent_analyses.map((a) => (
                    <tr key={a.id} className="table-row">
                      <td className="py-3 pr-4">
                        <p className="font-medium text-slate-900 dark:text-white">{a.job_title}</p>
                        <p className="text-xs text-slate-500">{a.resume_filename}</p>
                      </td>
                      <td className="py-3 pr-4"><Badge variant={a.overall_estimate !== null && a.overall_estimate >= 60 ? 'success' : 'warning'}>{formatPercent(a.overall_estimate)}</Badge></td>
                      <td className="py-3 pr-4 text-slate-500">{formatDate(a.created_at)}</td>
                      <td className="py-3 text-right"><Link to={`/analysis/${a.id}`} className="link text-xs">Open</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card className="p-6">
          <SectionHeading title="Recent learning activity" description="Roadmap progress tracks study activity, not skill mastery." actions={<Link to="/roadmap" className="text-sm link">Open roadmap</Link>} />
          {data.recent_learning_activity.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">No learning activity yet. Generate a roadmap from an analysis.</p>
          ) : (
            <ul className="space-y-3">
              {data.recent_learning_activity.map((item, i) => (
                <li key={i} className="flex items-start justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3 dark:bg-slate-800/50">
                  <div>
                    <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{item.topic_title}</p>
                    <p className="text-xs text-slate-500">{item.roadmap_title}</p>
                  </div>
                  <span className="shrink-0 text-xs text-slate-400">{formatDate(item.completed_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}
