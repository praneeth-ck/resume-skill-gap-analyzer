import { useState } from 'react'
import { Check, Pencil, X } from 'lucide-react'
import { aiApi } from '../api/aiApi'
import { getErrorMessage } from '../api/axios'
import ErrorMessage from './ErrorMessage'

export default function ImprovementCard({ resultId, suggestion, review, onReviewed }) {
  const [status, setStatus] = useState(review?.status || '')
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(review?.edited_value ?? suggestion.suggested_version)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function save(nextStatus, value) {
    setBusy(true)
    setError('')
    try {
      const saved = await aiApi.reviewSuggestion(resultId, suggestion.section, {
        status: nextStatus,
        edited_value: value || null,
      })
      setStatus(saved.status)
      setEditing(false)
      if (onReviewed) onReviewed()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <article className="rounded-xl border border-slate-200 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="badge-extra">{suggestion.section}</span>
          {suggestion.existing_reference && (
            <p className="muted mt-2">Current text: “{suggestion.existing_reference}”</p>
          )}
        </div>
        {status && <span className="badge-neutral">{status}</span>}
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Identified issue</p>
          <p className="mt-1 text-sm text-slate-600">{suggestion.issue}</p>
          <p className="muted mt-2">{suggestion.explanation}</p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Suggested version</p>
          {editing ? (
            <textarea
              className="input mt-1 min-h-24"
              aria-label={`Edit suggestion for ${suggestion.section}`}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
          ) : (
            <p className="mt-1 rounded-lg bg-brand-50 px-3 py-2 text-sm leading-relaxed text-slate-700">
              {review?.edited_value || suggestion.suggested_version}
            </p>
          )}
          <p className="muted mt-2">{suggestion.reason}</p>
        </div>
      </div>
      <ErrorMessage message={error} />
      <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
        <button type="button" className="btn-secondary px-3 py-1.5 text-xs" disabled={busy} onClick={() => save('accepted')}>
          <Check size={13} /> Accept
        </button>
        <button type="button" className="btn-secondary px-3 py-1.5 text-xs" disabled={busy} onClick={() => save('rejected')}>
          <X size={13} /> Reject
        </button>
        {editing ? (
          <button type="button" className="btn-primary px-3 py-1.5 text-xs" disabled={busy || !draft.trim()} onClick={() => save('edited', draft.trim())}>
            Save edit
          </button>
        ) : (
          <button type="button" className="btn-secondary px-3 py-1.5 text-xs" onClick={() => setEditing(true)}>
            <Pencil size={13} /> Edit
          </button>
        )}
      </div>
    </article>
  )
}
