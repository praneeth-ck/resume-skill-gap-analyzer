import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FileSearch, Lightbulb, ShieldCheck, Sparkles } from 'lucide-react'
import { aiApi } from '../api/aiApi'
import { getErrorMessage } from '../api/axios'
import { useFetch } from '../hooks/useFetch'
import { useSources } from '../hooks/useSources'
import LoadingSpinner from '../components/LoadingSpinner'
import ErrorMessage from '../components/ErrorMessage'
import AiNotice from '../components/AiNotice'
import SourceSelectors from '../components/SourceSelectors'
import ImprovementCard from '../components/ImprovementCard'

export default function AiResumeImprovement() {
  const { data, loading, error, refresh } = useSources()
  const { data: status } = useFetch(() => aiApi.status(), [])
  const [resumeId, setResumeId] = useState('')
  const [jobId, setJobId] = useState('')
  const [improvements, setImprovements] = useState(null)
  const [sections, setSections] = useState(null)
  const [busy, setBusy] = useState('')
  const [actionError, setActionError] = useState('')

  const selectedResume = resumeId || data?.resumes?.[0]?.id || ''

  function validate(requireJob = false) {
    if (!selectedResume) return 'Select a resume to continue.'
    if (requireJob && !jobId) return 'Select a job description to align suggestions with a role.'
    return ''
  }

  async function runImprovements(event) {
    event.preventDefault()
    const problem = validate()
    if (problem) { setActionError(problem); return }
    setBusy('improvements')
    setActionError('')
    try {
      const result = await aiApi.resumeImprovements({ resume_id: selectedResume, job_id: jobId || null })
      setImprovements(result)
    } catch (err) {
      setActionError(getErrorMessage(err))
    } finally {
      setBusy('')
    }
  }

  async function runSections(event) {
    event.preventDefault()
    const problem = validate()
    if (problem) { setActionError(problem); return }
    setBusy('sections')
    setActionError('')
    try {
      setSections(await aiApi.sectionAnalysis(selectedResume))
    } catch (err) {
      setActionError(getErrorMessage(err))
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">AI resume improvement</h2>
        <p className="muted mt-1">
          Get presentation suggestions based only on text you already supplied. Nothing is added to your resume automatically.
        </p>
      </div>

      {status && !status.available && (
        <AiNotice source="fallback">
          Gemini is not configured on the server. Text-based fallback results are still available. Ask the administrator to add
          {' '}<code className="font-mono">GEMINI_API_KEY</code> to <code className="font-mono">backend/.env</code> to enable deeper analysis.
        </AiNotice>
      )}

      {loading ? (
        <LoadingSpinner label="Loading your resumes and jobs…" />
      ) : error ? (
        <ErrorMessage message={getErrorMessage(error)} onRetry={refresh} />
      ) : (
        <div className="card space-y-5">
          <SourceSelectors
            resumes={data?.resumes || []}
            jobs={data?.jobs || []}
            resumeId={selectedResume}
            onResumeChange={setResumeId}
            jobId={jobId}
            onJobChange={setJobId}
            optionalJob
          />
          <ErrorMessage message={actionError} />
          <div className="flex flex-wrap gap-3">
            <button type="button" className="btn-primary" disabled={Boolean(busy)} onClick={runImprovements}>
              <Sparkles size={16} /> {busy === 'improvements' ? 'Generating…' : 'Suggest improvements'}
            </button>
            <button type="button" className="btn-secondary" disabled={Boolean(busy)} onClick={runSections}>
              <FileSearch size={16} /> {busy === 'sections' ? 'Analyzing…' : 'Analyze resume sections'}
            </button>
            <Link to="/analyses/new" className="btn-secondary self-center">
              <Lightbulb size={16} /> Run a skill gap analysis
            </Link>
          </div>
          <p className="flex items-center gap-2 text-xs text-slate-400">
            <ShieldCheck size={14} /> Suggestions are reviewable and must be confirmed by you before use.
          </p>
        </div>
      )}

      {improvements && (
        <section className="space-y-4">
          <h3 className="section-title">Suggested edits</h3>
          <AiNotice source={improvements.content?.source}>{improvements.content?.notice}</AiNotice>
          {(improvements.content?.suggestions || []).length === 0 ? (
            <p className="muted">No presentation suggestions were returned for this resume.</p>
          ) : (
            <div className="grid gap-4">
              {improvements.content.suggestions.map((suggestion, index) => {
                const review = (improvements.reviews || []).find((item) => item.item_key === suggestion.section)
                return (
                  <ImprovementCard
                    key={`${suggestion.section}-${index}`}
                    resultId={improvements.id}
                    suggestion={suggestion}
                    review={review}
                  />
                )
              })}
            </div>
          )}
        </section>
      )}

      {sections && (
        <section className="card space-y-4">
          <div>
            <h3 className="section-title">Resume section analysis</h3>
            <p className="muted mt-1">Clarity and completeness based on extracted text only.</p>
          </div>
          <AiNotice source={sections.content?.source}>{sections.content?.notice}</AiNotice>
          <div className="grid gap-3 md:grid-cols-2">
            {(sections.content?.sections || []).map((section) => (
              <article key={section.section} className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-semibold text-slate-900">{section.section}</h4>
                  <span className={section.present ? 'badge-match' : 'badge-neutral'}>
                    {section.present ? 'Found' : 'Not clear'}
                  </span>
                </div>
                <p className="muted mt-2">{section.observations}</p>
                {section.missing_or_unclear && <p className="mt-2 text-sm text-amber-700">{section.missing_or_unclear}</p>}
                {section.suggestions && <p className="mt-2 text-sm text-slate-600">Suggestion: {section.suggestions}</p>}
                {section.strengths && <p className="mt-2 text-sm text-emerald-700">Strength: {section.strengths}</p>}
              </article>
            ))}
          </div>
          {(sections.content?.actionable_recommendations || []).length > 0 && (
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="font-medium text-slate-800">Actionable next steps</p>
              <ul className="mt-2 space-y-1 text-sm text-slate-600">
                {sections.content.actionable_recommendations.map((item, index) => <li key={index}>• {item}</li>)}
              </ul>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
