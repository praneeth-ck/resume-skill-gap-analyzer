import { AlertTriangle, Lightbulb, Sparkles, TrendingUp } from 'lucide-react'
import AiNotice from './AiNotice'

function GapCard({ gap, mandatory }) {
  return (
    <article className="rounded-xl border border-slate-200 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-semibold text-slate-900">{gap.skill}</h4>
        <span className={mandatory ? 'badge-missing' : 'badge-neutral'}>
          {mandatory ? 'Mandatory' : 'Preferred'}
        </span>
      </div>
      <dl className="mt-3 space-y-2 text-sm text-slate-600">
        {gap.why_required && <p>{gap.why_required}</p>}
        {gap.related_experience && <p><span className="font-medium text-slate-700">Related experience: </span>{gap.related_experience}</p>}
        {gap.missing_evidence && <p><span className="font-medium text-slate-700">Missing or unclear evidence: </span>{gap.missing_evidence}</p>}
        {gap.resume_section && <p><span className="font-medium text-slate-700">Section to improve: </span>{gap.resume_section}</p>}
        {gap.learning_need && <p><span className="font-medium text-slate-700">If not yet known: </span>{gap.learning_need}</p>}
      </dl>
    </article>
  )
}

export default function AIExplanationSection({ content }) {
  if (!content) return null
  return (
    <div className="space-y-5">
      <AiNotice source={content.source}>{content.summary || content.notice}</AiNotice>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-4">
          <h4 className="flex items-center gap-2 font-semibold text-slate-900"><TrendingUp size={16} className="text-emerald-600" /> Strengths identified</h4>
          <ul className="mt-2 space-y-1 text-sm text-slate-600">
            {(content.strengths || []).length ? content.strengths.map((item, index) => <li key={index}>• {item}</li>) : <li className="muted">None identified from the extracted text.</li>}
          </ul>
        </div>
        <div className="rounded-xl border border-amber-100 bg-amber-50/50 p-4">
          <h4 className="flex items-center gap-2 font-semibold text-slate-900"><AlertTriangle size={16} className="text-amber-600" /> Areas that may need improvement</h4>
          <ul className="mt-2 space-y-1 text-sm text-slate-600">
            {(content.improvement_areas || []).length ? content.improvement_areas.map((item, index) => <li key={index}>• {item}</li>) : <li className="muted">No clear improvement areas were identified.</li>}
          </ul>
        </div>
      </div>

      {(content.mandatory_explanations || []).length > 0 && (
        <section>
          <h4 className="section-title flex items-center gap-2"><Sparkles size={17} className="text-brand-600" /> Mandatory requirement explanations</h4>
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            {content.mandatory_explanations.map((gap, index) => <GapCard key={`${gap.skill}-${index}`} gap={gap} mandatory />)}
          </div>
        </section>
      )}
      {(content.preferred_explanations || []).length > 0 && (
        <section>
          <h4 className="flex items-center gap-2 font-semibold text-slate-900"><Lightbulb size={17} className="text-sky-600" /> Preferred requirement explanations</h4>
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            {content.preferred_explanations.map((gap, index) => <GapCard key={`${gap.skill}-${index}`} gap={gap} />)}
          </div>
        </section>
      )}
    </div>
  )
}
