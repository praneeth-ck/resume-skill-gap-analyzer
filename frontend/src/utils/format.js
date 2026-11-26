export function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

export function formatScore(value) {
  const number = Number(value || 0)
  return `${Math.round(number)}%`
}

export function scoreColor(value) {
  const number = Number(value || 0)
  if (number >= 75) return 'text-emerald-600'
  if (number >= 45) return 'text-amber-600'
  return 'text-rose-600'
}

export function skillName(skill) {
  return typeof skill === 'string' ? skill : skill?.name || ''
}

export function skillNames(skills = []) {
  return skills.map(skillName).filter(Boolean)
}
