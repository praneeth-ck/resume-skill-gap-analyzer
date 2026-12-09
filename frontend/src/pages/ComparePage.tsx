// import { useEffect, useState } from 'react'
// import { useSearchParams } from 'react-router-dom'
// import { ArrowRightLeft } from 'lucide-react'
// import api, { getErrorMessage } from '../lib/api'
// import type { AnalysisSummary } from '../lib/types'
// import { formatDate, formatPercent } from '../lib/format'
// import { Alert, Badge, Button, Card, Label, PageHeader, PageLoader, SectionHeading, Select } from '../components/ui'

// interface CompareResult {
//   base: AnalysisSummary
//   target: AnalysisSummary
//   deltas: {
//     overall_estimate: number | null
//     weighted_coverage: number | null
//     mandatory_coverage: number | null
//     preferred_coverage: number | null
//     direct_matches: number
//     related_evidence: number
//     not_detected: number
//     needs_review: number
//   }
//   improvements: string[]
//   regressions: string[]
//   unchanged: string[]
// }

// function Delta({ value, suffix = '%', inverse = false }: { value: number | null; suffix?: string; inverse?: boolean }) {
//   if (value === null || value === undefined) return <span className="text-slate-400">—</span>
//   const positive = inverse ? value < 0 : value > 0
//   const negative = inverse ? value > 0 : value < 0
//   const color = positive ? 'text-emerald-600 dark:text-emerald-400' : negative ? 'text-rose-600 dark:text-rose-400' : 'text-slate-500'
//   const sign = value > 0 ? '+' : ''
//   return <span className={`font-semibold ${color}`}>{sign}{value.toFixed(1)}{suffix}</span>
// }

// export default function ComparePage() {
//   const [params, setParams] = useSearchParams()
//   const [analyses, setAnalyses] = useState<AnalysisSummary[]>([])
//   const [loading, setLoading] = useState(true)
//   const [comparing, setComparing] = useState(false)
//   const [error, setError] = useState<string | null>(null)
//   const [result, setResult] = useState<CompareResult | null>(null)
//   const [baseId, setBaseId] = useState(params.get('base') || '')
//   const [targetId, setTargetId] = useState(params.get('target') || '')

//   useEffect(() => {
//     api.get<{ items: AnalysisSummary[] }>('/analyses')
//       .then((res) => {
//         setAnalyses(res.data.items)
//         if (!baseId && res.data.items.length > 1) setBaseId(res.data.items[1].id)
//         if (!targetId && res.data.items.length > 0) setTargetId(res.data.items[0].id)
//       })
//       .catch((err) => setError(getErrorMessage(err)))
//       .finally(() => setLoading(false))
//   }, []) // eslint-disable-line react-hooks/exhaustive-deps

//   const handleCompare = async () => {
//     if (!baseId || !targetId) { setError('Select two analyses to compare.'); return }
//     if (baseId === targetId) { setError('Choose two different analyses.'); return }
//     setError(null)
//     setComparing(true)
//     try {
//       const { data } = await api.get<CompareResult>(`/analyses/compare/${baseId}/${targetId}`)
//       setResult(data)
//       setParams({ base: baseId, target: targetId })
//     } catch (err) {
//       setError(getErrorMessage(err))
//     } finally {
//       setComparing(false)
//     }
//   }

//   return (
//     <div className="space-y-6">
//       <PageHeader
//         eyebrow="Progress"
//         title="Compare analyses"
//         description="Compare two saved analysis snapshots to see what improved, regressed, or stayed the same. Deltas reflect document evidence, not candidate quality."
//       />

//       {error && <Alert variant="danger">{error}</Alert>}

//       <Card className="p-6">
//         <SectionHeading title="Select analyses" description="Pick a baseline (older) and a target (newer) analysis." />
//         {loading ? <PageLoader label="Loading analyses…" /> : (
//           <div className="grid gap-4 md:grid-cols-12 md:items-end">
//             <div className="md:col-span-5">
//               <Label>Baseline analysis</Label>
//               <Select value={baseId} onChange={(e) => setBaseId(e.target.value)}>
//                 <option value="">Select baseline…</option>
//                 {analyses.map((a) => <option key={a.id} value={a.id}>v{a.version} · {a.job_title} · {formatDate(a.created_at)} ({formatPercent(a.overall_estimate)})</option>)}
//               </Select>
//             </div>
//             <div className="md:col-span-5">
//               <Label>Target analysis</Label>
//               <Select value={targetId} onChange={(e) => setTargetId(e.target.value)}>
//                 <option value="">Select target…</option>
//                 {analyses.map((a) => <option key={a.id} value={a.id}>v{a.version} · {a.job_title} · {formatDate(a.created_at)} ({formatPercent(a.overall_estimate)})</option>)}
//               </Select>
//             </div>
//             <div className="md:col-span-2">
//               <Button className="w-full" onClick={() => void handleCompare()} loading={comparing} icon={<ArrowRightLeft className="h-4 w-4" />}>Compare</Button>
//             </div>
//           </div>
//         )}
//       </Card>

//       {result && (
//         <>
//           <div className="grid gap-4 md:grid-cols-2">
//             {[{ label: 'Baseline', a: result.base }, { label: 'Target', a: result.target }].map(({ label, a }) => (
//               <Card key={label} className="p-5">
//                 <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</p>
//                 <p className="mt-2 font-semibold text-slate-900 dark:text-white">{a.job_title}</p>
//                 <p className="text-sm text-slate-500">{a.resume_filename} · v{a.version} · {formatDate(a.created_at)}</p>
//                 <p className="mt-3 text-2xl font-semibold text-slate-900 dark:text-white">{formatPercent(a.overall_estimate)} <span className="text-sm font-normal text-slate-400">overall estimate</span></p>
//               </Card>
//             ))}
//           </div>

//           <Card className="p-6">
//             <SectionHeading title="Metric deltas" description="Positive means the target is higher. For 'Not detected' and 'Needs review', lower is better." />
//             <div className="overflow-x-auto">
//               <table className="w-full text-sm">
//                 <thead>
//                   <tr className="border-b border-slate-200 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800">
//                     <th className="pb-3 pr-4">Metric</th>
//                     <th className="pb-3 pr-4">Baseline</th>
//                     <th className="pb-3 pr-4">Target</th>
//                     <th className="pb-3">Delta</th>
//                   </tr>
//                 </thead>
//                 <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
//                   {[
//                     { name: 'Overall estimate', b: result.base.overall_estimate, t: result.target.overall_estimate, d: result.deltas.overall_estimate, suffix: '%', inverse: false },
//                     { name: 'Weighted coverage', b: result.base.weighted_coverage, t: result.target.weighted_coverage, d: result.deltas.weighted_coverage, suffix: '%', inverse: false },
//                     { name: 'Mandatory coverage', b: result.base.mandatory_coverage, t: result.target.mandatory_coverage, d: result.deltas.mandatory_coverage, suffix: '%', inverse: false },
//                     { name: 'Preferred coverage', b: result.base.preferred_coverage, t: result.target.preferred_coverage, d: result.deltas.preferred_coverage, suffix: '%', inverse: false },
//                     { name: 'Direct matches', b: result.base.direct_matches, t: result.target.direct_matches, d: result.deltas.direct_matches, suffix: '', inverse: false },
//                     { name: 'Related evidence', b: result.base.related_evidence, t: result.target.related_evidence, d: result.deltas.related_evidence, suffix: '', inverse: false },
//                     { name: 'Not detected', b: result.base.not_detected, t: result.target.not_detected, d: result.deltas.not_detected, suffix: '', inverse: true },
//                     { name: 'Needs review', b: result.base.needs_review, t: result.target.needs_review, d: result.deltas.needs_review, suffix: '', inverse: true },
//                   ].map((row) => (
//                     <tr key={row.name}>
//                       <td className="py-3 pr-4 font-medium text-slate-800 dark:text-slate-200">{row.name}</td>
//                       <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">{row.b === null ? '—' : `${Number(row.b).toFixed(row.suffix === '%' ? 1 : 0)}${row.suffix}`}</td>
//                       <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">{row.t === null ? '—' : `${Number(row.t).toFixed(row.suffix === '%' ? 1 : 0)}${row.suffix}`}</td>
//                       <td className="py-3"><Delta value={row.d} suffix={row.suffix} inverse={row.inverse} /></td>
//                     </tr>
//                   ))}
//                 </tbody>
//               </table>
//             </div>
//           </Card>

//           <div className="grid gap-6 md:grid-cols-3">
//             <Card className="p-6">
//               <SectionHeading title="Improvements" />
//               {result.improvements.length === 0 ? <p className="text-sm text-slate-500">No improvements detected.</p> : <ul className="space-y-2">{result.improvements.map((s, i) => <li key={i} className="flex gap-2 text-sm text-emerald-700 dark:text-emerald-300"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />{s}</li>)}</ul>}
//             </Card>
//             <Card className="p-6">
//               <SectionHeading title="Regressions" />
//               {result.regressions.length === 0 ? <p className="text-sm text-slate-500">No regressions detected.</p> : <ul className="space-y-2">{result.regressions.map((s, i) => <li key={i} className="flex gap-2 text-sm text-rose-700 dark:text-rose-300"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" />{s}</li>)}</ul>}
//             </Card>
//             <Card className="p-6">
//               <SectionHeading title="Unchanged" />
//               {result.unchanged.length === 0 ? <p className="text-sm text-slate-500">No unchanged metrics.</p> : <ul className="space-y-2">{result.unchanged.map((s, i) => <li key={i} className="flex gap-2 text-sm text-slate-600 dark:text-slate-400"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" />{s}</li>)}</ul>}
//             </Card>
//           </div>
//         </>
//       )}
//     </div>
//   )
// }


import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowRightLeft } from 'lucide-react'
import api, { getErrorMessage } from '../lib/api'
import type { AnalysisSummary } from '../lib/types'
import { formatDate, formatPercent } from '../lib/format'
import {
  Alert,
  Button,
  Card,
  Label,
  PageHeader,
  PageLoader,
  SectionHeading,
  Select,
} from '../components/ui'

interface CompareResult {
  base: AnalysisSummary
  target: AnalysisSummary
  deltas: {
    overall_estimate: number | null
    weighted_coverage: number | null
    mandatory_coverage: number | null
    preferred_coverage: number | null
    direct_matches: number
    related_evidence: number
    not_detected: number
    needs_review: number
  }
  improvements: string[]
  regressions: string[]
  unchanged: string[]
}

function Delta({
  value,
  suffix = '%',
  inverse = false,
}: {
  value: number | null
  suffix?: string
  inverse?: boolean
}) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return <span className="text-slate-400">—</span>
  }

  const positive = inverse ? value < 0 : value > 0
  const negative = inverse ? value > 0 : value < 0

  const color = positive
    ? 'text-emerald-600 dark:text-emerald-400'
    : negative
      ? 'text-rose-600 dark:text-rose-400'
      : 'text-slate-500'

  return (
    <span className={`font-semibold ${color}`}>
      {value > 0 ? '+' : ''}
      {value.toFixed(suffix === '%' ? 1 : 0)}
      {suffix}
    </span>
  )
}

function getAnalysisLabel(a: AnalysisSummary) {
  return `v${a.version ?? '?'} · ${a.job_title || 'Untitled job'} · ${a.created_at ? formatDate(a.created_at) : 'Unknown date'}`
}

export default function ComparePage() {
  const [params, setParams] = useSearchParams()

  const [analyses, setAnalyses] = useState<AnalysisSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [comparing, setComparing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<CompareResult | null>(null)

  const [baseId, setBaseId] = useState(params.get('base') || '')
  const [targetId, setTargetId] = useState(params.get('target') || '')

  // Load saved analyses
  useEffect(() => {
    let active = true

    async function loadAnalyses() {
      try {
        setLoading(true)
        setError(null)

        const response = await api.get('/analyses')

        if (!active) return

        // Support both array and paginated API responses.
        const rawItems = Array.isArray(response.data)
          ? response.data
          : response.data?.items

        if (!Array.isArray(rawItems)) {
          throw new Error(
            'Invalid analyses API response. Expected an array of analyses.'
          )
        }

        const validItems = rawItems.filter(
          (item: AnalysisSummary | null | undefined) =>
            item &&
            typeof item.id === 'string' &&
            item.id.length > 0
        )

        setAnalyses(validItems)

        const savedBase = params.get('base')
        const savedTarget = params.get('target')

        const validBase = validItems.some(
          (item: AnalysisSummary) => item.id === savedBase
        )

        const validTarget = validItems.some(
          (item: AnalysisSummary) => item.id === savedTarget
        )

        if (validBase) {
          setBaseId(savedBase!)
        } else if (validItems.length > 1) {
          setBaseId(validItems[1].id)
        }

        if (validTarget) {
          setTargetId(savedTarget!)
        } else if (validItems.length > 0) {
          setTargetId(validItems[0].id)
        }
      } catch (err) {
        if (active) {
          setError(getErrorMessage(err))
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    void loadAnalyses()

    return () => {
      active = false
    }
  }, [])

  // Compare selected analyses
  const handleCompare = async () => {
    setError(null)
    setResult(null)

    if (!baseId || !targetId) {
      setError('Please select both analyses.')
      return
    }

    if (baseId === targetId) {
      setError('Please select two different analyses.')
      return
    }

    setComparing(true)

    try {
      const response = await api.get(
        `/analyses/compare/${baseId}/${targetId}`
      )

      const data = response.data

      // Validate response before rendering.
      if (
        !data ||
        !data.base ||
        !data.target ||
        !data.deltas
      ) {
        throw new Error(
          'The comparison API returned incomplete data. Please check the backend response.'
        )
      }

      if (
        !Array.isArray(data.improvements) ||
        !Array.isArray(data.regressions) ||
        !Array.isArray(data.unchanged)
      ) {
        throw new Error(
          'The comparison API returned invalid comparison lists.'
        )
      }

      setResult(data as CompareResult)

      setParams({
        base: baseId,
        target: targetId,
      })
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setComparing(false)
    }
  }

  const renderAnalysisCard = (
    label: string,
    analysis: AnalysisSummary
  ) => (
    <Card className="p-5" key={label}>
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
        {label}
      </p>

      <p className="mt-2 font-semibold text-slate-900 dark:text-white">
        {analysis.job_title || 'Untitled job'}
      </p>

      <p className="text-sm text-slate-500">
        {analysis.resume_filename || 'Unknown resume'} · v
        {analysis.version ?? '?'} ·
        {analysis.created_at ? formatDate(analysis.created_at) : 'Unknown date'}
      </p>

      <p className="mt-3 text-2xl font-semibold text-slate-900 dark:text-white">
        {formatPercent(analysis.overall_estimate)}
        <span className="text-sm font-normal text-slate-400">
          {' '}overall estimate
        </span>
      </p>
    </Card>
  )

  const metrics = result
    ? [
        {
          name: 'Overall estimate',
          b: result.base.overall_estimate,
          t: result.target.overall_estimate,
          d: result.deltas.overall_estimate,
          suffix: '%',
        },
        {
          name: 'Weighted coverage',
          b: result.base.weighted_coverage,
          t: result.target.weighted_coverage,
          d: result.deltas.weighted_coverage,
          suffix: '%',
        },
        {
          name: 'Mandatory coverage',
          b: result.base.mandatory_coverage,
          t: result.target.mandatory_coverage,
          d: result.deltas.mandatory_coverage,
          suffix: '%',
        },
        {
          name: 'Preferred coverage',
          b: result.base.preferred_coverage,
          t: result.target.preferred_coverage,
          d: result.deltas.preferred_coverage,
          suffix: '%',
        },
        {
          name: 'Direct matches',
          b: result.base.direct_matches,
          t: result.target.direct_matches,
          d: result.deltas.direct_matches,
          suffix: '',
        },
        {
          name: 'Related evidence',
          b: result.base.related_evidence,
          t: result.target.related_evidence,
          d: result.deltas.related_evidence,
          suffix: '',
        },
        {
          name: 'Not detected',
          b: result.base.not_detected,
          t: result.target.not_detected,
          d: result.deltas.not_detected,
          suffix: '',
          inverse: true,
        },
        {
          name: 'Needs review',
          b: result.base.needs_review,
          t: result.target.needs_review,
          d: result.deltas.needs_review,
          suffix: '',
          inverse: true,
        },
      ]
    : []

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Progress"
        title="Compare analyses"
        description="Compare two saved analysis snapshots to see what improved, regressed, or stayed the same. Deltas reflect document evidence, not candidate quality."
      />

      {error && <Alert variant="danger">{error}</Alert>}

      <Card className="p-6">
        <SectionHeading
          title="Select analyses"
          description="Pick a baseline (older) and a target (newer) analysis."
        />

        {loading ? (
          <PageLoader label="Loading analyses…" />
        ) : analyses.length < 2 ? (
          <p className="py-4 text-sm text-slate-500">
            You need at least two saved analyses to compare progress.
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-12 md:items-end">
            <div className="md:col-span-5">
              <Label>Baseline analysis</Label>

              <Select
                value={baseId}
                onChange={(e) => {
                  setBaseId(e.target.value)
                  setResult(null)
                }}
              >
                <option value="">Select baseline…</option>

                {analyses.map((a) => (
                  <option key={a.id} value={a.id}>
                    {getAnalysisLabel(a)}
                  </option>
                ))}
              </Select>
            </div>

            <div className="md:col-span-5">
              <Label>Target analysis</Label>

              <Select
                value={targetId}
                onChange={(e) => {
                  setTargetId(e.target.value)
                  setResult(null)
                }}
              >
                <option value="">Select target…</option>

                {analyses.map((a) => (
                  <option key={a.id} value={a.id}>
                    {getAnalysisLabel(a)}
                  </option>
                ))}
              </Select>
            </div>

            <div className="md:col-span-2">
              <Button
                className="w-full"
                onClick={() => void handleCompare()}
                loading={comparing}
                disabled={comparing || !baseId || !targetId}
                icon={<ArrowRightLeft className="h-4 w-4" />}
              >
                Compare
              </Button>
            </div>
          </div>
        )}
      </Card>

      {result && (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            {renderAnalysisCard('Baseline', result.base)}
            {renderAnalysisCard('Target', result.target)}
          </div>

          <Card className="p-6">
            <SectionHeading
              title="Metric deltas"
              description="Positive means the target is higher. For 'Not detected' and 'Needs review', lower is better."
            />

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800">
                    <th className="pb-3 pr-4">Metric</th>
                    <th className="pb-3 pr-4">Baseline</th>
                    <th className="pb-3 pr-4">Target</th>
                    <th className="pb-3">Delta</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {metrics.map((row) => (
                    <tr key={row.name}>
                      <td className="py-3 pr-4 font-medium text-slate-800 dark:text-slate-200">
                        {row.name}
                      </td>

                      <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">
                        {row.b == null
                          ? '—'
                          : `${Number(row.b).toFixed(row.suffix === '%' ? 1 : 0)}${row.suffix}`}
                      </td>

                      <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">
                        {row.t == null
                          ? '—'
                          : `${Number(row.t).toFixed(row.suffix === '%' ? 1 : 0)}${row.suffix}`}
                      </td>

                      <td className="py-3">
                        <Delta
                          value={row.d}
                          suffix={row.suffix}
                          inverse={'inverse' in row ? row.inverse : false}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="grid gap-6 md:grid-cols-3">
            {[
              {
                title: 'Improvements',
                items: result.improvements,
                color: 'text-emerald-700 dark:text-emerald-300',
                dot: 'bg-emerald-500',
                empty: 'No improvements detected.',
              },
              {
                title: 'Regressions',
                items: result.regressions,
                color: 'text-rose-700 dark:text-rose-300',
                dot: 'bg-rose-500',
                empty: 'No regressions detected.',
              },
              {
                title: 'Unchanged',
                items: result.unchanged,
                color: 'text-slate-600 dark:text-slate-400',
                dot: 'bg-slate-400',
                empty: 'No unchanged metrics.',
              },
            ].map((section) => (
              <Card className="p-6" key={section.title}>
                <SectionHeading title={section.title} />

                {section.items.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    {section.empty}
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {section.items.map((item, index) => (
                      <li
                        key={index}
                        className={`flex gap-2 text-sm ${section.color}`}
                      >
                        <span
                          className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${section.dot}`}
                        />
                        {item}
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
