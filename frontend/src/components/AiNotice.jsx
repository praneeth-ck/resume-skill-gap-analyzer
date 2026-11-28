import { AlertCircle, Info, Sparkles } from 'lucide-react'

export default function AiNotice({ source, children, className = '' }) {
  const fallback = source === 'fallback'
  const Icon = fallback ? AlertCircle : Sparkles
  return (
    <div
      className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${
        fallback
          ? 'border-amber-200 bg-amber-50 text-amber-800'
          : 'border-brand-100 bg-brand-50 text-brand-800'
      } ${className}`}
    >
      <Icon size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
      <p className="leading-relaxed">{children}</p>
    </div>
  )
}

export function AiDisclaimer({ children }) {
  return (
    <div className="flex items-start gap-2 rounded-xl bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-500">
      <Info size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
      <p>{children}</p>
    </div>
  )
}
