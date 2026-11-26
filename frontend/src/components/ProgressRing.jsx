export default function ProgressRing({ value = 0, size = 200, stroke = 14, label = 'Overall match estimate' }) {
  const percent = Math.max(0, Math.min(100, Number(value) || 0))
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference * (1 - percent / 100)
  const color = percent >= 75 ? '#059669' : percent >= 45 ? '#d97706' : '#e11d48'

  return (
    <div className="flex flex-col items-center" role="img" aria-label={`${label}: ${Math.round(percent)} percent`}>
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90" viewBox={`0 0 ${size} ${size}`}>
          <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#e2e8f0" strokeWidth={stroke} />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            style={{ transition: 'stroke-dashoffset 700ms ease' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-4xl font-semibold tracking-tight text-slate-900">{Math.round(percent)}%</span>
          <span className="mt-1 text-xs text-slate-500">estimate</span>
        </div>
      </div>
      <p className="muted mt-3 text-center">{label}</p>
    </div>
  )
}
