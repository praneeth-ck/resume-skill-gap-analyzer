import { useState } from 'react'
import { Check, MessageSquareQuote, ShieldCheck, X } from 'lucide-react'
import { aiApi } from '../api/aiApi'
import { getErrorMessage } from '../api/axios'
import ErrorMessage from './ErrorMessage'
import AiNotice from './AiNotice'

const TONES = {
  'Direct Match': 'badge-match',
  'Related Evidence': 'badge-missing',
  'Needs Review': 'badge-extra',
  'Not Detected': 'badge-neutral',
}

export default function SemanticReview({ result, onReviewed }) {
  const [overrides, setOverrides] = useState({})
  const [editing, setEditing] = useState('')
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const content = result?.content || {}
  const stored = result?.reviews || []

  function reviewFor(skill) {
    return overrides[skill] || stored.find((item) => item.item_key === skill)
  }

  async function submitReview(skill, status, editedValue) {
    setBusy(skill)
    setError('')
    try {
      const review = await aiApi.reviewSuggestion(result.id, skill, {
        status,
        edited_value: editedValue || null,
      })
      setOverrides((current) => ({ ...current, [skill]: review }))
      setEditing('')
      if (onReviewed) onReviewed()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="space-y-4">
      <AiNotice source={content.source}>{content.notice}</AiNotice>
      {content.summary && <p className="text-sm leading-relaxed text-slate-600">{content.summary}</p>}
      <ErrorMessage message={error} />
      {(content.requirements || []).length === 0 ? (
        <p className="muted">No job requirements were available for semantic review.</p>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {content.requirements.map((item) => {
            const review = reviewFor(item.skill)
            const isEditing = editing === item.skill
            return (
              <article key={item.skill} className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h4 className="font-semibold text-slate-900">
                      {item.skill} <span className="muted font-normal">· {item.requirement_type}</span>
                    </h4>
                    {item.category && <p className="text-xs text-slate-400">{item.category}</p>}
                  </div>
                  <span className={TONES[item.classification] || 'badge-neutral'}>{item.classification}</span>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">{item.explanation}</p>
                {(item.matching_evidence || []).length > 0 && (
                  <div className="mt-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Resume evidence</p>
                    <ul className="mt-1 space-y-1 text-sm text-slate-600">
                      {item.matching_evidence.map((evidence, index) => (
                        <li key={index} className="flex gap-2">
                          <MessageSquareQuote size={13} className="mt-0.5 shrink-0 text-brand-500" /> “{evidence}”
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <p className="muted mt-3">Evidence strength: {item.evidence_strength || 'not stated'}</p>
                {item.suggested_clarification && (
                  <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600">
                    Clarification: {item.suggested_clarification}
                  </p>
                )}
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    className={`btn-secondary px-3 py-1.5 text-xs ${review?.status === 'accepted' ? 'ring-2 ring-emerald-200' : ''}`}
                    disabled={busy === item.skill}
                    onClick={() => submitReview(item.skill, 'accepted')}
                  >
                    <Check size={13} /> Confirm
                  </button>
                  <button
                    type="button"
                    className={`btn-secondary px-3 py-1.5 text-xs ${review?.status === 'rejected' ? 'ring-2 ring-rose-200' : ''}`}
                    disabled={busy === item.skill}
                    onClick={() => submitReview(item.skill, 'rejected')}
                  >
                    <X size={13} /> Reject
                  </button>
                  <button
                    type="button"
                    className="btn-secondary px-3 py-1.5 text-xs"
                    onClick={() => {
                      setEditing(isEditing ? '' : item.skill)
                      setDraft(review?.edited_value || '')
                    }}
                  >
                    Edit
                  </button>
                  {review && <span className="badge-neutral"><ShieldCheck size={12} /> {review.status}</span>}
                </div>
                {isEditing && (
                  <div className="mt-3 space-y-2">
                    <label className="label" htmlFor={`clarify-${item.skill}`}>Your clarification</label>
                    <textarea
                      id={`clarify-${item.skill}`}
                      className="input min-h-20"
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder="Only describe experience you can genuinely demonstrate…"
                    />
                    <button
                      type="button"
                      className="btn-primary px-3 py-1.5 text-xs"
                      disabled={busy === item.skill || !draft.trim()}
                      onClick={() => submitReview(item.skill, 'edited', draft.trim())}
                    >
                      Save clarification
                    </button>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
