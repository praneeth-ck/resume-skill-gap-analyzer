import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, FileSearch, LockKeyhole, Mail } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { getErrorMessage } from '../api/axios'
import ErrorMessage from '../components/ErrorMessage'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    if (!form.email || !form.password) {
      setError('Enter both your email and password.')
      return
    }
    setSubmitting(true)
    setError('')
    try {
      await login(form)
      navigate('/dashboard')
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 flex items-center justify-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-600 text-white">
            <FileSearch size={22} />
          </span>
          <div>
            <p className="text-base font-bold tracking-tight text-slate-900">Resume Skill Gap Analyzer</p>
            <p className="text-xs text-slate-500">Understand your resume against real job descriptions</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="card space-y-5 p-7">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-slate-900">Welcome back</h2>
            <p className="muted mt-1">Sign in to continue to your workspace.</p>
          </div>
          <ErrorMessage message={error} />
          <div>
            <label className="label" htmlFor="email">Email address</label>
            <div className="relative">
              <Mail size={17} className="absolute left-3.5 top-3.5 text-slate-400" aria-hidden="true" />
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                className="input pl-10"
                placeholder="you@example.com"
                value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="password">Password</label>
            <div className="relative">
              <LockKeyhole size={17} className="absolute left-3.5 top-3.5 text-slate-400" aria-hidden="true" />
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                className="input pl-10"
                placeholder="Your password"
                value={form.password}
                onChange={(event) => setForm({ ...form, password: event.target.value })}
              />
            </div>
          </div>
          <button type="submit" className="btn-primary w-full" disabled={submitting}>
            {submitting ? 'Signing in…' : 'Sign in'}
            {!submitting && <ArrowRight size={16} aria-hidden="true" />}
          </button>
          <p className="text-center text-sm text-slate-500">
            New here?{' '}
            <Link to="/register" className="font-semibold text-brand-600 hover:text-brand-700">
              Create an account
            </Link>
          </p>
        </form>
        <p className="mt-6 text-center text-xs leading-relaxed text-slate-400">
          This tool reports text-based comparison signals. It is not a hiring predictor.
        </p>
      </div>
    </div>
  )
}
