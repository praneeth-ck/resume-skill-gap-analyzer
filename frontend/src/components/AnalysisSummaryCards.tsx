import { BarChart3, CheckCircle2, CircleHelp, ShieldAlert, Target } from 'lucide-react'
import type { AnalysisDetail } from '../lib/types'
import { MetricCard } from './ui'

export function AnalysisSummaryCards({ analysis }: { analysis: AnalysisDetail }) {
  const m = analysis.metrics
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
      <MetricCard
        label="Overall estimate"
        value={m.overall_estimate}
        suffix="%"
        icon={<BarChart3 className="h-5 w-5" />}
        accent="indigo"
        unavailable={m.overall_estimate === null}
        description="Transparent weighted estimate (not hiring prediction)."
      />
      <MetricCard
        label="Weighted coverage"
        value={m.weighted_coverage.value}
        suffix="%"
        icon={<Target className="h-5 w-5" />}
        accent="emerald"
        unavailable={m.weighted_coverage.value === null}
        description="Mandatory = 2, preferred = 1."
      />
      <MetricCard
        label="Mandatory coverage"
        value={m.mandatory_coverage.value}
        suffix="%"
        icon={<ShieldAlert className="h-5 w-5" />}
        accent="rose"
        unavailable={m.mandatory_coverage.value === null}
        description="Direct matches on mandatory skills."
      />
      <MetricCard
        label="Preferred coverage"
        value={m.preferred_coverage.value}
        suffix="%"
        icon={<CheckCircle2 className="h-5 w-5" />}
        accent="sky"
        unavailable={m.preferred_coverage.value === null}
        description="Direct matches on preferred skills."
      />
      <MetricCard
        label="Gemini similarity"
        value={analysis.semantic_similarity_score}
        suffix="%"
        icon={<CircleHelp className="h-5 w-5" />}
        accent="amber"
        description="Gemini's semantic assessment of document overlap."
      />
    </div>
  )
}
