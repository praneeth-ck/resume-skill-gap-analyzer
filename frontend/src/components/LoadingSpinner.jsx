export default function LoadingSpinner({ label = 'Loading…' }) {
  return (
    <div role="status" className="flex flex-col items-center justify-center py-12">
      <span className="h-8 w-8 animate-spin rounded-full border-[3px] border-slate-200 border-t-brand-600" />
      <p className="muted mt-3">{label}</p>
    </div>
  )
}
