import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Check,
  ExternalLink,
  FileText,
  Info,
  Lightbulb,
  ScanSearch,
  Sparkles,
  Trophy,
} from 'lucide-react'
import { analysisApi } from '../api/analysisApi'
import { aiApi } from '../api/aiApi'
import { getErrorMessage } from '../api/axios'
import { useFetch } from '../hooks/useFetch'
import { formatDate } from '../utils/format'
import LoadingSpinner from '../components/LoadingSpinner'
import ErrorMessage from '../components/ErrorMessage'
import ScoreCard from '../components/ScoreCard'
import SkillBadge from '../components/SkillBadge'
import ProgressRing from '../components/ProgressRing'
import SkillDoughnut from '../components/charts/SkillDoughnut'
import CategoryBar from '../components/charts/CategoryBar'
import CategoryRadar from '../components/charts/CategoryRadar'
import AiNotice, { AiDisclaimer } from '../components/AiNotice'
import AIExplanationSection from '../components/AIExplanationSection'
import SemanticReview from '../components/SemanticReview'

function SkillGroup({ title, description, icon: Icon, tone, skills, variant }) {
  return (
    <div className="card">
      <div className="flex items-start gap-3">
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tone}`}>
          <Icon size={18} aria-hidden="true" />
        </span>
        <div>
          <h3 className="section-title">{title}</h3>
          <p className="muted mt-1">{description}</p>
        </div>
      </div>
      <div className="mt-4 flex min-h-[44px] flex-wrap gap-2">
        {skills?.length ? (
          skills.map((skill, index) => (
            <SkillBadge key={`${skill.name || skill}-${index}`} skill={skill} variant={variant} showCategory />
          ))
        ) : (
          <span className="muted">None detected</span>
        )}
      </div>
    </div>
  )
}

function CoverageBar({ label, value }) {
  return (
    <div>
      <div className="mb-1.5 flex justify-between text-sm">
        <span className="font-medium text-slate-700">{label}</span>
        <span className="font-semibold text-slate-900">{Math.round(Number(value || 0))}%</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full bg-brand-600 transition-all duration-500" style={{ width: `${Math.max(0, Math.min(100, Number(value || 0)))}%` }} />
      </div>
    </div>
  )
}

export default function AnalysisResult() {
  const { id } = useParams()
  const { data: analysis, loading, error, refresh } = useFetch(() => analysisApi.get(id), [id])
  const [activeAi, setActiveAi] = useState('')
  const [aiResults, setAiResults] = useState({})
  const [aiBusy, setAiBusy] = useState('')
  const [aiError, setAiError] = useState('')

  async function runAi(kind) {
    if (!analysis) return
    if (kind === 'semantic' && (!analysis.resume_id || !analysis.job_id)) {
      setAiError('This saved analysis does not have a linked resume and job for semantic review.')
      return
    }
    setAiBusy(kind)
    setAiError('')
    try {
      let result
      if (kind === 'explanations') result = await aiApi.explanations(id)
      else if (kind === 'semantic') {
        result = await aiApi.semanticAnalysis({
          resume_id: analysis.resume_id,
          job_id: analysis.job_id,
          analysis_id: id,
        })
      } else {
        result = await aiApi.recommendations({ analysis_id: id, experience_level: 'beginner' })
      }
      setAiResults((current) => ({ ...current, [kind]: result }))
      setActiveAi(kind)
    } catch (err) {
      setAiError(getErrorMessage(err))
    } finally {
      setAiBusy('')
    }
  }

  if (loading) return <LoadingSpinner label="Loading analysis…" />
  if (error) return <ErrorMessage message={getErrorMessage(error)} onRetry={refresh} />
  if (!analysis) return null

  const categories = analysis.category_coverage || []
  const matching = analysis.matching_skills || []
  const missing = analysis.missing_skills || []

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link to="/analyses" className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:underline">
            <ArrowLeft size={14} /> Back to history
          </Link>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">{analysis.job_title}</h2>
          <p className="muted mt-1 flex flex-wrap items-center gap-2">
            <FileText size={14} /> {analysis.resume_filename} · {formatDate(analysis.created_at)}
          </p>
        </div>
        <Link to="/analyses/new" className="btn-secondary self-start">Analyze another job</Link>
      </div>

      <section className="card">
        <div className="grid items-center gap-8 md:grid-cols-[240px_1fr]">
          <ProgressRing value={analysis.overall_score} size={210} />
          <div>
            <h3 className="section-title">Overall match estimate</h3>
            <p className="muted mt-2 max-w-2xl leading-relaxed">
              A weighted combination of skill coverage (70%) and TF-IDF text similarity (30%). It is a
              text-based comparison metric, not a measure of candidate quality, employability, or hiring probability.
            </p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <CoverageBar label="Mandatory skill coverage" value={analysis.mandatory_coverage} />
              <CoverageBar label="Preferred skill coverage" value={analysis.preferred_coverage} />
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-3">
        <ScoreCard label="Skill coverage" value={analysis.skill_coverage} hint="Matching skills ÷ all detected job skills" icon={Check} tone="green" />
        <ScoreCard label="Weighted coverage" value={analysis.weighted_coverage} hint="Mandatory skills weigh twice as much as preferred" icon={Trophy} tone="brand" />
        <ScoreCard label="Text similarity" value={analysis.text_similarity} hint="TF-IDF cosine similarity between the two texts" icon={Info} tone="sky" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <SkillGroup
          title="Matching skills"
          description="Detected in both your resume and the job description."
          icon={Check}
          tone="bg-emerald-50 text-emerald-600"
          skills={matching}
          variant="match"
        />
        <SkillGroup
          title="Missing / undetected skills"
          description="Detected in the job description but not in your resume text. They may be present but described differently."
          icon={AlertTriangle}
          tone="bg-amber-50 text-amber-600"
          skills={missing}
          variant="missing"
        />
        <SkillGroup
          title="Additional skills"
          description="Detected in your resume but not required by this job description."
          icon={Lightbulb}
          tone="bg-sky-50 text-sky-600"
          skills={analysis.additional_skills}
          variant="additional"
        />
      </div>

      <section className="card space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="section-title flex items-center gap-2"><Sparkles size={18} className="text-brand-600" /> AI-assisted review</h3>
            <p className="muted mt-1">
              Optional, separate findings from Gemini. The original text-based results and all scores above remain unchanged.
            </p>
          </div>
          <span className="badge-neutral">Separate from text-based results</span>
        </div>
        <AiDisclaimer>
          Not Detected means evidence was not found in the supplied resume text, not that you lack the skill. Review and confirm every AI suggestion before using it.
        </AiDisclaimer>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secondary px-3 py-2 text-xs" disabled={Boolean(aiBusy)} onClick={() => runAi('explanations')}>
            <Sparkles size={14} /> {aiBusy === 'explanations' ? 'Explaining…' : 'Explain gaps with AI'}
          </button>
          <button type="button" className="btn-secondary px-3 py-2 text-xs" disabled={Boolean(aiBusy)} onClick={() => runAi('semantic')}>
            <ScanSearch size={14} /> {aiBusy === 'semantic' ? 'Reviewing…' : 'Semantic skill review'}
          </button>
          <button type="button" className="btn-secondary px-3 py-2 text-xs" disabled={Boolean(aiBusy)} onClick={() => runAi('recommendations')}>
            <BookOpen size={14} /> {aiBusy === 'recommendations' ? 'Preparing…' : 'AI recommendations'}
          </button>
          <Link to="/learning" className="btn-secondary px-3 py-2 text-xs">Open learning roadmap</Link>
        </div>
        {aiError && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{aiError}</p>}
        {activeAi === 'explanations' && aiResults.explanations && (
          <AIExplanationSection content={aiResults.explanations.content} />
        )}
        {activeAi === 'semantic' && aiResults.semantic && (
          <SemanticReview result={aiResults.semantic} onReviewed={() => {
            aiApi.getResult(aiResults.semantic.id).then((result) =>
              setAiResults((current) => ({ ...current, semantic: result })),
            ).catch(() => {})
          }} />
        )}
        {activeAi === 'recommendations' && aiResults.recommendations && (
          <div className="space-y-4">
            <AiNotice source={aiResults.recommendations.content?.source}>
              {aiResults.recommendations.content?.notice}
            </AiNotice>
            {(aiResults.recommendations.content?.recommendations || []).length === 0 ? (
              <p className="muted">No undetected skills need learning recommendations for this job.</p>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {aiResults.recommendations.content.recommendations.map((rec, index) => (
                  <article key={`${rec.skill}-${index}`} className="rounded-xl border border-slate-200 p-4">
                    <h4 className="font-semibold text-slate-900">{rec.skill}</h4>
                    <p className="muted mt-1">{rec.why_it_matters}</p>
                    <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Beginner topics</p>
                    <p className="mt-1 text-sm text-slate-600">{(rec.beginner_topics || []).join(' · ') || '—'}</p>
                    <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Next steps</p>
                    <ul className="mt-1 space-y-1 text-sm text-slate-600">
                      {(rec.intermediate_topics || []).slice(0, 3).map((topic, i) => <li key={i}>• {topic}</li>)}
                      {(rec.milestones || []).slice(0, 2).map((item, i) => <li key={`m-${i}`}>• Milestone: {item}</li>)}
                    </ul>
                    {rec.estimated_duration && <p className="muted mt-3">Indicative time: {rec.estimated_duration}</p>}
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {categories.length > 0 && (
        <section className="grid gap-5 lg:grid-cols-3">
          <div className="card lg:col-span-2">
            <h3 className="section-title">Skill category coverage</h3>
            <p className="muted mt-1">Matched versus undetected skills per category</p>
            <div className="mt-4 h-72"><CategoryBar categories={categories} /></div>
          </div>
          <div className="card">
            <h3 className="section-title">Coverage profile</h3>
            <p className="muted mt-1">Percentage detected per category</p>
            <div className="mt-4 h-72"><CategoryRadar categories={categories} /></div>
          </div>
        </section>
      )}

      <section className="card">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-600"><Lightbulb size={18} /></span>
            <div>
              <h3 className="section-title">Personalized learning recommendations</h3>
              <p className="muted mt-1">Generated from skills that were not detected in your resume</p>
            </div>
          </div>
          <div className="h-64 w-64 shrink-0"><SkillDoughnut matching={matching.length} missing={missing.length} additional={(analysis.additional_skills || []).length} /></div>
        </div>

        {(analysis.recommendations || []).length === 0 ? (
          <p className="muted mt-5">No learning recommendations: no missing skills were detected for this job.</p>
        ) : (
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {analysis.recommendations.map((rec, index) => (
              <article key={`${rec.skill}-${index}`} className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-semibold text-slate-900">{rec.skill}</h4>
                  <span className={rec.priority === 'High' ? 'badge-missing' : 'badge-neutral'}>
                    {rec.priority} priority · {rec.category}
                  </span>
                </div>
                <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Suggested topics</p>
                <ul className="mt-1.5 space-y-1 text-sm text-slate-600">
                  {rec.topics.map((topic) => <li key={topic} className="flex gap-2"><span className="text-brand-500">•</span>{topic}</li>)}
                </ul>
                <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Practice project</p>
                <p className="mt-1 text-sm text-slate-600">{rec.project}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {(rec.resources || []).map((resource, idx) => (
                    <a key={`${resource.url}-${idx}`} href={resource.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200">
                      <BookOpen size={12} /> {resource.title} <ExternalLink size={11} />
                    </a>
                  ))}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-brand-100 bg-brand-50/60 p-5">
        <h3 className="flex items-center gap-2 font-semibold text-slate-900"><Info size={17} className="text-brand-600" /> How to interpret these results</h3>
        <ul className="mt-3 space-y-2 text-sm leading-relaxed text-slate-600">
          {(analysis.notes || []).map((note, index) => <li key={index}>• {note}</li>)}
        </ul>
      </section>
    </div>
  )
}
