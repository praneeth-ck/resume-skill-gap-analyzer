import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, Check, Circle, Flag, Map, Plus, Target } from 'lucide-react'
import { learningApi } from '../api/learningApi'
import { getErrorMessage } from '../api/axios'
import { useSources } from '../hooks/useSources'
import { formatDate } from '../utils/format'
import LoadingSpinner from '../components/LoadingSpinner'
import ErrorMessage from '../components/ErrorMessage'
import SourceSelectors from '../components/SourceSelectors'

const PRIORITY_BADGES = {
  mandatory: 'badge-missing',
  related: 'badge-extra',
  preferred: 'badge-neutral',
  supplementary: 'badge-neutral',
}

function Resource({ resource, index }) {
  const label = resource.title || resource.search_term || 'Learning resource'
  if (resource.url) {
    return (
      <a key={index} href={resource.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200">
        <BookOpen size={12} /> {label}
      </a>
    )
  }
  return (
    <span key={index} className="badge-neutral" title={resource.search_term || label}>
      <BookOpen size={12} /> {label} · search: {resource.search_term || label}
    </span>
  )
}

export default function LearningRoadmap() {
  const { data: sources, loading: sourcesLoading, error: sourcesError, refresh: refreshSources } = useSources()
  const [roadmap, setRoadmap] = useState(null)
  const [progress, setProgress] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [resumeId, setResumeId] = useState('')
  const [jobId, setJobId] = useState('')
  const [analysisId, setAnalysisId] = useState('')
  const [level, setLevel] = useState('beginner')
  const [weeks, setWeeks] = useState(4)
  const [busy, setBusy] = useState('')
  const [actionError, setActionError] = useState('')

  async function loadLatest() {
    setLoading(true)
    setLoadError('')
    try {
      setRoadmap(await learningApi.latest())
    } catch (err) {
      if (err?.response?.status !== 404) setLoadError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    learningApi.latest()
      .then((result) => active && setRoadmap(result))
      .catch((err) => {
        if (active && err?.response?.status !== 404) setLoadError(getErrorMessage(err))
      })
      .finally(() => active && setLoading(false))
    return () => { active = false }
  }, [])

  async function generate(event) {
    event.preventDefault()
    const selectedResume = resumeId || sources?.resumes?.[0]?.id || ''
    if (!selectedResume || !jobId) {
      setActionError('Select a resume and a job description to generate a roadmap.')
      return
    }
    setBusy('generate')
    setActionError('')
    try {
      const created = await learningApi.generate({
        resume_id: selectedResume,
        job_id: jobId,
        analysis_id: analysisId || null,
        experience_level: level,
        weeks: Number(weeks),
      })
      setRoadmap(created)
      setProgress(null)
      setShowForm(false)
    } catch (err) {
      setActionError(getErrorMessage(err))
    } finally {
      setBusy('')
    }
  }

  async function toggleTopic(topic) {
    setBusy(topic.key)
    setActionError('')
    try {
      await learningApi.updateProgress(roadmap.id, topic.key, !topic.completed)
      const [updated, latestProgress] = await Promise.all([
        learningApi.get(roadmap.id),
        learningApi.progress(roadmap.id),
      ])
      setRoadmap(updated)
      setProgress(latestProgress)
    } catch (err) {
      setActionError(getErrorMessage(err))
    } finally {
      setBusy('')
    }
  }

  if (loading) return <LoadingSpinner label="Loading your learning roadmap…" />

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Learning roadmap</h2>
          <p className="muted mt-1">A staged plan for skills that were not detected. Completing a topic records study progress only.</p>
        </div>
        <div className="flex gap-2">
          {roadmap && !showForm && (
            <button type="button" className="btn-secondary" onClick={() => setShowForm(true)}><Plus size={16} /> New roadmap</button>
          )}
          {roadmap && <button type="button" className="btn-secondary" onClick={loadLatest}>Refresh</button>}
        </div>
      </div>

      <ErrorMessage message={loadError || actionError} onRetry={loadError ? loadLatest : undefined} />

      {(showForm || !roadmap) && (
        <form onSubmit={generate} className="card space-y-5">
          {sourcesLoading ? (
            <LoadingSpinner label="Loading your resumes and jobs…" />
          ) : sourcesError ? (
            <ErrorMessage message={getErrorMessage(sourcesError)} onRetry={refreshSources} />
          ) : (
            <SourceSelectors
              resumes={sources?.resumes || []}
              jobs={sources?.jobs || []}
              resumeId={resumeId}
              onResumeChange={setResumeId}
              jobId={jobId}
              onJobChange={setJobId}
            />
          )}
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="label" htmlFor="roadmap-level">Experience level</label>
              <select id="roadmap-level" className="input" value={level} onChange={(event) => setLevel(event.target.value)}>
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="roadmap-weeks">Planning horizon (weeks)</label>
              <select id="roadmap-weeks" className="input" value={weeks} onChange={(event) => setWeeks(event.target.value)}>
                {[2, 4, 6, 8, 12].map((value) => <option key={value} value={value}>{value} weeks</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="roadmap-analysis">Use analysis (optional)</label>
              <input
                id="roadmap-analysis"
                className="input"
                placeholder="Analysis ID from history"
                value={analysisId}
                onChange={(event) => setAnalysisId(event.target.value)}
              />
            </div>
          </div>
          <button type="submit" className="btn-primary" disabled={Boolean(busy) || sourcesLoading}>
            <Map size={16} /> {busy === 'generate' ? 'Building roadmap…' : 'Generate roadmap'}
          </button>
        </form>
      )}

      {!roadmap && !loadError && !showForm && (
        <p className="muted">No roadmap yet. Use the form above to create one.</p>
      )}

      {roadmap && (
        <>
          <section className="card">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="section-title">{roadmap.title}</h3>
                <p className="muted mt-1">Created {formatDate(roadmap.created_at)} · {roadmap.phases?.length || 0} phases</p>
              </div>
              {progress && (
                <span className="badge-match">
                  <Check size={13} /> {progress.completed_count} / {progress.total_count} topics done
                </span>
              )}
            </div>
            {(roadmap.priority_skills || []).length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {roadmap.priority_skills.map((item, index) => (
                  <span key={`${item.skill}-${index}`} className={PRIORITY_BADGES[item.priority] || 'badge-neutral'} title={item.reason}>
                    <Target size={12} /> {item.skill} · {item.priority}
                  </span>
                ))}
              </div>
            )}
            <p className="muted mt-4">{roadmap.notice || 'Completing a topic records study progress only, not skill acquisition.'}</p>
          </section>

          <div className="space-y-4">
            {(roadmap.phases || []).map((phase, phaseIndex) => (
              <section key={`${phase.phase}-${phaseIndex}`} className="card">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="section-title flex items-center gap-2"><Flag size={17} className="text-brand-600" /> Phase {phaseIndex + 1}: {phase.phase}</h3>
                  <span className={PRIORITY_BADGES[phase.priority] || 'badge-neutral'}>{phase.priority}</span>
                </div>
                {phase.focus && <p className="muted mt-2">{phase.focus}</p>}
                <div className="mt-4 space-y-3">
                  {(phase.topics || []).map((topic) => (
                    <article key={topic.key} className={`rounded-xl border p-4 ${topic.completed ? 'border-emerald-200 bg-emerald-50/40' : 'border-slate-200'}`}>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h4 className="font-semibold text-slate-900">{topic.title}</h4>
                          <p className="muted">Week {topic.week}{topic.duration ? ` · ${topic.duration}` : ''}</p>
                        </div>
                        <button
                          type="button"
                          className={topic.completed ? 'btn-secondary px-3 py-1.5 text-xs' : 'btn-primary px-3 py-1.5 text-xs'}
                          disabled={busy === topic.key}
                          onClick={() => toggleTopic(topic)}
                        >
                          {topic.completed ? <><Check size={13} /> Mark not done</> : <><Circle size={13} /> Mark topic done</>}
                        </button>
                      </div>
                      <ul className="mt-3 space-y-1 text-sm text-slate-600">
                        {(topic.topics || []).map((item, index) => <li key={index}>• {item}</li>)}
                      </ul>
                      {topic.exercise && <p className="mt-2 text-sm text-slate-600"><span className="font-medium">Exercise: </span>{topic.exercise}</p>}
                      {topic.mini_project && <p className="mt-2 text-sm text-slate-600"><span className="font-medium">Portfolio project: </span>{topic.mini_project}</p>}
                      {topic.milestone && <p className="mt-2 text-sm text-slate-600"><span className="font-medium">Milestone: </span>{topic.milestone}</p>}
                      {(topic.resources || []).length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {topic.resources.map((resource, index) => <Resource key={index} resource={resource} index={index} />)}
                        </div>
                      )}
                      {topic.completed_at && <p className="muted mt-2">Marked done {formatDate(topic.completed_at)}</p>}
                    </article>
                  ))}
                </div>
              </section>
            ))}
          </div>

          <p className="text-center text-xs text-slate-400">
            Do not add a skill to your resume until you can honestly demonstrate it.
            <Link to="/ai/resume-improvement" className="ml-1 text-brand-600 hover:underline">Review resume wording</Link>
          </p>
        </>
      )}
    </div>
  )
}
