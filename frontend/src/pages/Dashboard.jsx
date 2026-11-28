import { Link } from 'react-router-dom'
import { Line } from 'react-chartjs-2'
import {
  ArrowRight,
  BriefcaseBusiness,
  FileText,
  Gauge,
  History,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import '../components/charts/index.js'
import { analysisApi } from '../api/analysisApi'
import { getErrorMessage } from '../api/axios'
import { useFetch } from '../hooks/useFetch'
import { formatDate, formatScore } from '../utils/format'
import ScoreCard from '../components/ScoreCard'
import LoadingSpinner from '../components/LoadingSpinner'
import ErrorMessage from '../components/ErrorMessage'
import EmptyState from '../components/EmptyState'
import SkillDoughnut from '../components/charts/SkillDoughnut'
import CategoryBar from '../components/charts/CategoryBar'

export default function Dashboard() {
  const { data, loading, error, refresh } = useFetch(() => analysisApi.dashboard(), [])

  if (loading) return <LoadingSpinner label="Loading dashboard…" />
  if (error) return <ErrorMessage message={getErrorMessage(error)} onRetry={refresh} />

  const groups = data?.latest_skill_groups || { matching: [], missing: [], additional: [] }
  const hasAnalyses = Boolean(data?.total_analyses)

  return (
    <div className="space-y-7">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Your analysis workspace</h2>
          <p className="muted mt-1">Track resumes, job descriptions, and detected skill gaps over time.</p>
        </div>
        <Link to="/analyses/new" className="btn-primary self-start">
          <Sparkles size={16} /> New analysis
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <ScoreCard label="Resumes" value={data?.total_resumes} hint="Documents uploaded and extracted" icon={FileText} tone="sky" plain />
        <ScoreCard label="Saved jobs" value={data?.total_jobs} hint="Job descriptions ready to analyze" icon={BriefcaseBusiness} tone="brand" plain />
        <ScoreCard label="Analyses" value={data?.total_analyses} hint="Completed comparisons in your history" icon={History} tone="green" plain />
        <ScoreCard label="Average estimate" value={data?.average_score} hint="Across all of your analyses" icon={Gauge} tone="amber" />
      </div>

      <section className="card flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
            <Sparkles size={19} aria-hidden="true" />
          </span>
          <div>
            <h3 className="section-title">AI Interview Preparation</h3>
            <p className="muted mt-1">
              Generate practice questions from a resume and job description, then rehearse answers with educational feedback.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/interview/prepare" className="btn-primary">Generate questions</Link>
          <Link to="/interview/mock" className="btn-secondary">Start mock interview</Link>
          <Link to="/learning" className="btn-secondary">Learning roadmap</Link>
        </div>
      </section>

      {!hasAnalyses ? (
        <EmptyState
          icon={TrendingUp}
          title="No analyses yet"
          description="Upload a resume, add a job description, and run your first comparison to see charts here."
          action={<Link to="/analyses/new" className="btn-primary">Run your first analysis</Link>}
        />
      ) : (
        <>
          <div className="grid gap-5 lg:grid-cols-3">
            <div className="card lg:col-span-2">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h3 className="section-title">Estimate trend</h3>
                  <p className="muted mt-1">Last 10 analyses · text-based estimate</p>
                </div>
                <span className="badge-neutral">Historical</span>
              </div>
              <div className="h-64">
                <Line
                  data={{
                    labels: (data?.coverage_trend || []).map((item) => item.label || 'Analysis'),
                    datasets: [
                      {
                        label: 'Overall estimate',
                        data: (data?.coverage_trend || []).map((item) => item.score),
                        borderColor: '#4f46e5',
                        backgroundColor: 'rgba(79,70,229,0.1)',
                        fill: true,
                        tension: 0.35,
                        pointRadius: 3,
                      },
                      {
                        label: 'Weighted coverage',
                        data: (data?.coverage_trend || []).map((item) => item.weighted_coverage),
                        borderColor: '#10b981',
                        borderDash: [5, 5],
                        tension: 0.35,
                        pointRadius: 2,
                      },
                    ],
                  }}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, usePointStyle: true } } },
                    scales: {
                      y: { beginAtZero: true, max: 100, grid: { color: '#f1f5f9' } },
                      x: { grid: { display: false } },
                    },
                  }}
                />
              </div>
            </div>

            <div className="card">
              <h3 className="section-title">Latest skill groups</h3>
              <p className="muted mt-1">From your most recent analysis</p>
              <div className="mx-auto mt-2 h-52 w-full max-w-[260px]">
                <SkillDoughnut
                  matching={groups.matching.length}
                  missing={groups.missing.length}
                  additional={groups.additional.length}
                />
              </div>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            <div className="card lg:col-span-2">
              <h3 className="section-title">Recent analyses</h3>
              <p className="muted mt-1">Jump back into a previous comparison</p>
              <div className="table-wrap mt-4">
                <table className="table">
                  <thead>
                    <tr>
                      <th className="th">Job</th>
                      <th className="th">Resume</th>
                      <th className="th">Score</th>
                      <th className="th">Date</th>
                      <th className="th"><span className="sr-only">Open</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(data?.recent_analyses || []).map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="td font-medium text-slate-900">{item.job_title}</td>
                        <td className="td">{item.resume_filename}</td>
                        <td className="td font-semibold text-brand-600">{formatScore(item.overall_score)}</td>
                        <td className="td">{formatDate(item.created_at)}</td>
                        <td className="td">
                          <Link to={`/analyses/${item.id}`} className="inline-flex items-center gap-1 text-brand-600 hover:underline">
                            View <ArrowRight size={14} />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="card">
              <h3 className="section-title">Skill categories</h3>
              <p className="muted mt-1">Coverage accumulated across analyses</p>
              {(data?.category_averages || []).length ? (
                <div className="mt-3 h-64">
                  <CategoryBar categories={data.category_averages} />
                </div>
              ) : (
                <p className="muted mt-6">No categories detected yet.</p>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
