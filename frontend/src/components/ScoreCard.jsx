import { scoreColor } from '../utils/format'

export default function ScoreCard({ label, value, hint, icon: Icon, tone = 'brand', plain = false }) {
  const tones = {
    brand: 'bg-brand-50 text-brand-600',
    green: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    sky: 'bg-sky-50 text-sky-600',
  }
  return (
    <div className="card transition-transform duration-150 hover:-translate-y-0.5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        {Icon && (
          <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${tones[tone] || tones.brand}`}>
            <Icon size={18} aria-hidden="true" />
          </span>
        )}
      </div>
      <p className={`mt-3 text-3xl font-semibold tracking-tight ${plain ? 'text-slate-900' : scoreColor(value)}`}>
        {Math.round(Number(value || 0))}{plain ? '' : '%'}
      </p>
      {hint && <p className="muted mt-1.5 leading-relaxed">{hint}</p>}
    </div>
  )
}
