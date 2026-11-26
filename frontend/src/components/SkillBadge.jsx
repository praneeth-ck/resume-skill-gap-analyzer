const VARIANTS = {
  match: 'badge-match',
  matching: 'badge-match',
  missing: 'badge-missing',
  additional: 'badge-extra',
  neutral: 'badge-neutral',
}

export default function SkillBadge({ skill, variant = 'neutral', showCategory = false }) {
  const name = typeof skill === 'string' ? skill : skill?.name
  const category = typeof skill === 'string' ? '' : skill?.category
  if (!name) return null
  return (
    <span className={VARIANTS[variant] || VARIANTS.neutral} title={category || undefined}>
      {name}
      {showCategory && category && <span className="opacity-60">· {category}</span>}
    </span>
  )
}
