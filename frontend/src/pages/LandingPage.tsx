import { Link } from 'react-router-dom'
import { ArrowRight, BarChart3, CheckCircle2, FileSearch, GraduationCap, MessageSquare, ShieldCheck, Sparkles } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { Button } from '../components/ui'

const features = [
  { icon: FileSearch, title: 'Semantic comparison', text: 'Gemini reads your resume and job description to explain direct matches, related evidence, and gaps.' },
  { icon: BarChart3, title: 'Transparent metrics', text: 'See the formula behind every score. We never label scores as employability or hiring probability.' },
  { icon: GraduationCap, title: 'Learning roadmap', text: 'Get a practical, phase-based plan for the gaps that matter. Progress tracks study activity only.' },
  { icon: MessageSquare, title: 'Interview practice', text: 'Generate role-specific questions and receive structured feedback on your answers.' },
]

export default function LandingPage() {
  const { user } = useAuth()
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white"><Sparkles className="h-4.5 w-4.5" /></span>
          <span className="font-semibold text-slate-900 dark:text-white">Skill Gap Analyzer</span>
        </div>
        <div className="flex items-center gap-2">
          {user ? (
            <Link to="/dashboard"><Button>Go to dashboard <ArrowRight className="h-4 w-4" /></Button></Link>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost">Sign in</Link>
              <Link to="/register"><Button>Get started</Button></Link>
            </>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 pb-20 pt-10 sm:pt-16">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div>
            <p className="eyebrow mb-4">Honest, evidence-based career prep</p>
            <h1 className="text-4xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-5xl">
              Understand the gap.
              <span className="block text-indigo-600 dark:text-indigo-400">Plan the next step.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600 dark:text-slate-400">
              Compare your resume against a real job description using Gemini-powered semantic analysis. Get transparent metrics,
              grounded resume suggestions, a learning roadmap, and interview practice — without fake hiring scores.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to={user ? '/dashboard' : '/register'}><Button className="px-6">Analyze my resume <ArrowRight className="h-4 w-4" /></Button></Link>
              <Link to={user ? '/analysis' : '/login'} className="btn btn-secondary">See how it works</Link>
            </div>
            <div className="mt-8 flex flex-col gap-3 text-sm text-slate-600 dark:text-slate-400">
              {['No employability scores', 'Related evidence is never counted as a direct match', 'Resume suggestions use only your real experience'].map((item) => (
                <div key={item} className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" /> {item}
                </div>
              ))}
            </div>
          </div>

          <div className="card overflow-hidden p-2">
            <div className="rounded-xl bg-gradient-to-br from-indigo-600 via-indigo-500 to-violet-600 p-6 text-white">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-indigo-100">Overall estimate</p>
                  <p className="mt-1 text-4xl font-semibold">59.0%</p>
                </div>
                <div className="rounded-xl bg-white/15 px-3 py-2 text-right text-xs">
                  <p className="text-indigo-100">Gemini similarity</p>
                  <p className="mt-1 text-lg font-semibold">80%</p>
                </div>
              </div>
              <p className="mt-4 text-xs leading-5 text-indigo-100">
                Transparent estimate based on weighted coverage and Gemini semantic similarity. Not a hiring prediction.
              </p>
              <div className="mt-6 grid grid-cols-2 gap-3">
                {[
                  { label: 'Direct match', value: '3', tone: 'bg-emerald-400/20 text-emerald-50' },
                  { label: 'Related evidence', value: '1', tone: 'bg-sky-400/20 text-sky-50' },
                  { label: 'Not detected', value: '1', tone: 'bg-rose-400/20 text-rose-50' },
                  { label: 'Needs review', value: '1', tone: 'bg-amber-400/20 text-amber-50' },
                ].map((item) => (
                  <div key={item.label} className={`rounded-xl px-4 py-3 ${item.tone}`}>
                    <p className="text-2xl font-semibold">{item.value}</p>
                    <p className="text-xs opacity-90">{item.label}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="grid gap-3 p-4 sm:grid-cols-3">
              {[
                { label: 'Weighted coverage', value: '50.0%' },
                { label: 'Mandatory coverage', value: '50.0%' },
                { label: 'Preferred coverage', value: '50.0%' },
              ].map((m) => (
                <div key={m.label} className="rounded-xl bg-slate-50 px-4 py-3 dark:bg-slate-800/60">
                  <p className="text-xs text-slate-500 dark:text-slate-400">{m.label}</p>
                  <p className="mt-1 font-semibold text-slate-900 dark:text-white">{m.value}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-20 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {features.map((feature) => (
            <div key={feature.title} className="card p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300">
                <feature.icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-semibold text-slate-900 dark:text-white">{feature.title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">{feature.text}</p>
            </div>
          ))}
        </div>

        <div className="mt-16 card flex flex-col items-start justify-between gap-6 p-8 sm:flex-row sm:items-center">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Built for trust</h2>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400">
                Your files stay private. Gemini is used only on the backend for semantic tasks. When AI is unavailable, the app shows a clear error instead of guessing.
              </p>
            </div>
          </div>
          <Link to={user ? '/dashboard' : '/register'}>
            <Button variant="secondary">Start free <ArrowRight className="h-4 w-4" /></Button>
          </Link>
        </div>
      </main>
    </div>
  )
}
