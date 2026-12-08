import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Tooltip,
  Legend,
  Filler,
  type ChartOptions,
} from 'chart.js'
import { Doughnut, Bar, Line } from 'react-chartjs-2'
import type { AnalysisDetail, AnalysisSummary, Dashboard } from '../lib/types'
import { formatDate } from '../lib/format'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Tooltip, Legend, Filler)

const palette = {
  emerald: '#10b981',
  sky: '#0ea5e9',
  rose: '#f43f5e',
  amber: '#f59e0b',
  indigo: '#6366f1',
  slate: '#94a3b8',
}

export function CoverageDoughnut({ analysis }: { analysis: AnalysisDetail }) {
  const data = {
    labels: ['Direct match', 'Related evidence', 'Not detected', 'Needs review'],
    datasets: [
      {
        data: [
          analysis.direct_matches,
          analysis.related_evidence,
          analysis.not_detected,
          analysis.needs_review,
        ],
        backgroundColor: [palette.emerald, palette.sky, palette.rose, palette.amber],
        borderWidth: 0,
        hoverOffset: 4,
      },
    ],
  }
  const options: ChartOptions<'doughnut'> = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '72%',
    plugins: {
      legend: { position: 'bottom', labels: { boxWidth: 10, usePointStyle: true, padding: 14 } },
    },
  }
  return (
    <div className="relative h-64">
      <Doughnut data={data} options={options} />
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pb-8">
        <span className="text-2xl font-semibold text-slate-900 dark:text-white">{analysis.skills.length}</span>
        <span className="text-xs text-slate-500">requirements</span>
      </div>
    </div>
  )
}

export function MetricsBar({ analysis }: { analysis: AnalysisDetail }) {
  const m = analysis.metrics
  const values = [
    { label: 'Weighted coverage', value: m.weighted_coverage.value ?? 0 },
    { label: 'Mandatory coverage', value: m.mandatory_coverage.value ?? 0 },
    { label: 'Preferred coverage', value: m.preferred_coverage.value ?? 0 },
    { label: 'Gemini similarity', value: analysis.semantic_similarity_score },
    { label: 'Overall estimate', value: m.overall_estimate ?? 0 },
  ]
  const data = {
    labels: values.map((v) => v.label),
    datasets: [
      {
        label: 'Score (%)',
        data: values.map((v) => v.value),
        backgroundColor: [palette.indigo, palette.emerald, palette.sky, palette.amber, '#8b5cf6'],
        borderRadius: 8,
        borderSkipped: false,
        maxBarThickness: 52,
      },
    ],
  }
  const options: ChartOptions<'bar'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      y: { beginAtZero: true, max: 100, ticks: { callback: (v) => `${v}%` }, grid: { color: 'rgba(148,163,184,0.15)' } },
      x: { grid: { display: false }, ticks: { font: { size: 11 } } },
    },
  }
  return (
    <div className="h-72">
      <Bar data={data} options={options} />
    </div>
  )
}

export function TrendLine({ trend }: { trend: Dashboard['trend'] }) {
  const labels = trend.map((point) => formatDate(point.created_at))
  const data = {
    labels,
    datasets: [
      {
        label: 'Overall estimate',
        data: trend.map((p) => p.overall_estimate),
        borderColor: palette.indigo,
        backgroundColor: 'rgba(99,102,241,0.1)',
        fill: true,
        tension: 0.35,
        pointRadius: 3,
      },
      {
        label: 'Weighted coverage',
        data: trend.map((p) => p.weighted_coverage),
        borderColor: palette.emerald,
        backgroundColor: 'transparent',
        tension: 0.35,
        pointRadius: 3,
      },
      {
        label: 'Mandatory coverage',
        data: trend.map((p) => p.mandatory_coverage),
        borderColor: palette.rose,
        backgroundColor: 'transparent',
        tension: 0.35,
        borderDash: [5, 4],
        pointRadius: 3,
      },
    ],
  }
  const options: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, usePointStyle: true } } },
    scales: {
      y: { beginAtZero: true, max: 100, ticks: { callback: (v) => `${v}%` }, grid: { color: 'rgba(148,163,184,0.15)' } },
      x: { grid: { display: false } },
    },
  }
  return (
    <div className="h-72">
      <Line data={data} options={options} />
    </div>
  )
}

export function CategoryBar({ categories }: { categories: Dashboard['category_distribution'] }) {
  const data = {
    labels: categories.map((c) => c.category),
    datasets: [
      {
        label: 'Requirements',
        data: categories.map((c) => c.count),
        backgroundColor: palette.sky,
        borderRadius: 6,
        maxBarThickness: 36,
      },
    ],
  }
  const options: ChartOptions<'bar'> = {
    responsive: true,
    maintainAspectRatio: false,
    indexAxis: 'y',
    plugins: { legend: { display: false } },
    scales: {
      x: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: 'rgba(148,163,184,0.15)' } },
      y: { grid: { display: false } },
    },
  }
  return (
    <div className="h-72">
      <Bar data={data} options={options} />
    </div>
  )
}
