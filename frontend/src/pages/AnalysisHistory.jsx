import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CalendarDays, GitCompareArrows, History, Trash2 } from 'lucide-react'
import { analysisApi } from '../api/analysisApi'
import { getErrorMessage } from '../api/axios'
import { useFetch } from '../hooks/useFetch'
import { formatDate, formatScore } from '../utils/format'
import LoadingSpinner from '../components/LoadingSpinner'
import ErrorMessage from '../components/ErrorMessage'
import EmptyState from '../components/EmptyState'
import ConfirmDialog from '../components/ConfirmDialog'

const DELTA_LABELS = {
  overall_score: 'Overall estimate',
  skill_coverage: 'Skill coverage',
  weighted_coverage: 'Weighted coverage',
  mandatory_coverage: 'Mandatory coverage',
  preferred_coverage: 'Preferred coverage',
  text_similarity: 'Text similarity',
}

export default function AnalysisHistory() {
  const { data, loading, error, refresh } = useFetch(() => analysisApi.list(), [])
  const [selected, setSelected] = useState([])
  const [comparison, setComparison] = useState(null)
  const [compareError, setCompareError] = useState('')
  const [comparing, setComparing] = useState(false)
  const [toDelete, setToDelete] = useState(null)
  const [actionError, setActionError] = useState('')

  function toggle(id) {
    setComparison(null)
    setSelected((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id].slice(-2),
    )
  }

  async function handleCompare() {
    if (selected.length !== 2) {
      setCompareError('Select exactly two analyses to compare.')
      return
    }
    setComparing(true)
    setCompareError('')
    try {
      const result = await analysisApi.compare(selected[0], selected[1])
      setComparison(result)
    } catch (err) {
      setCompareError(getErrorMessage(err))
    } finally {
      setComparing(false)
    }
  }

  async function handleDelete() {
    if (!toDelete) return
    try {
      await analysisApi.remove(toDelete.id)
      setSelected((current) => current.filter((id) => id !== toDelete.id))
      setToDelete(null)
      refresh()
    } catch (err) {
      setActionError(getErrorMessage(err))
      setToDelete(null)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Analysis history</h2>
          <p className="muted mt-1">Revisit previous results and compare two points in time.</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className="btn-secondary" onClick={handleCompare} disabled={comparing || selected.length !== 2}>
            <GitCompareArrows size={16} /> {comparing ? 'Comparing…' : 'Compare selected'}
          </button>
          <Link to="/analyses/new" className="btn-primary">New analysis</Link>
        </div>
      </div>

      <ErrorMessage message={compareError || actionError} />

      {comparison && (
        <section className="card">
          <h3 className="section-title">Comparison</h3>
          <p className="muted mt-1">
            {comparison.first.job_title} → {comparison.second.job_title} · positive values mean the second analysis scored higher
          </p>
          <div className="table-wrap mt-4">
            <table className="table">
              <thead><tr><th className="th">Metric</th><th className="th">Earlier</th><th className="th">Later</th><th className="th">Change</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {Object.entries(comparison.deltas).map(([key, delta]) => (
                  <tr key={key}>
                    <td className="td font-medium">{DELTA_LABELS[key] || key}</td>
                    <td className="td">{formatScore(comparison.first[key])}</td>
                    <td className="td">{formatScore(comparison.second[key])}</td>
                    <td className={`td font-semibold ${delta > 0 ? 'text-emerald-600' : delta < 0 ? 'text-rose-600' : 'text-slate-500'}`}>
                      {delta > 0 ? '+' : ''}{delta.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {loading ? (
        <LoadingSpinner label="Loading history…" />
      ) : error ? (
        <ErrorMessage message={getErrorMessage(error)} onRetry={refresh} />
      ) : !data?.items?.length ? (
        <EmptyState
          icon={History}
          title="No analyses yet"
          description="Run your first comparison to see it here."
          action={<Link to="/analyses/new" className="btn-primary">Run an analysis</Link>}
        />
      ) : (
        <section className="card">
          <p className="muted mb-3">Select two analyses to compare their metrics.</p>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th className="th">Compare</th>
                  <th className="th">Job title</th>
                  <th className="th">Resume</th>
                  <th className="th">Score</th>
                  <th className="th">Date</th>
                  <th className="th">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((item) => (
                  <tr key={item.id} className={selected.includes(item.id) ? 'bg-brand-50/50' : ''}>
                    <td className="td">
                      <input
                        type="checkbox"
                        aria-label={`Select analysis for ${item.job_title}`}
                        checked={selected.includes(item.id)}
                        onChange={() => toggle(item.id)}
                        className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                      />
                    </td>
                    <td className="td font-medium text-slate-900">{item.job_title}</td>
                    <td className="td">{item.resume_filename}</td>
                    <td className="td font-semibold text-brand-600">{formatScore(item.overall_score)}</td>
                    <td className="td"><span className="inline-flex items-center gap-1"><CalendarDays size={13} /> {formatDate(item.created_at)}</span></td>
                    <td className="td">
                      <div className="flex gap-1">
                        <Link to={`/analyses/${item.id}`} className="icon-btn" aria-label="View analysis"><ArrowRight size={16} /></Link>
                        <button type="button" className="icon-btn text-red-500 hover:bg-red-50" onClick={() => setToDelete(item)} aria-label="Delete analysis"><Trash2 size={16} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete this analysis?"
        message="This saved result will be permanently removed. Your resume and job description are not affected."
        onCancel={() => setToDelete(null)}
        onConfirm={handleDelete}
      />
    </div>
  )
}
