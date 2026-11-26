import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, FileSearch, LockKeyhole, Mail, UserRound } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { getErrorMessage } from '../api/axios'
import ErrorMessage from '../components/ErrorMessage'

export default function Register() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm_password: '' })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    if (form.name.trim().length < 2) return setError('Enter your name (at least 2 characters).')
    if (!/^\S+@\S+\.\S+$/.test(form.email)) return setError('Enter a valid email address.')
    if (form.password.length < 8) return setError('Password must be at least 8 characters.')
    if (form.password !== form.confirm_password) return setError('Passwords do not match.')

    setSubmitting(true)
    setError('')
    try {
      await register(form)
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
            <p className="text-xs text-slate-500">Private, account-scoped analysis workspace</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="card space-y-4 p-7">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-slate-900">Create your account</h2>
            <p className="muted mt-1">Upload a resume and compare it with a job description.</p>
          </div>
          <ErrorMessage message={error} />
          <div>
            <label className="label" htmlFor="name">Full name</label>
            <div className="relative">
              <UserRound size={17} className="absolute left-3.5 top-3.5 text-slate-400" aria-hidden="true" />
              <input
                id="name"
                type="text"
                autoComplete="name"
                required
                className="input pl-10"
                placeholder="Jane Doe"
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
              />
            </div>
          </div>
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
                autoComplete="new-password"
                required
                minLength={8}
                className="input pl-10"
                placeholder="At least 8 characters"
                value={form.password}
                onChange={(event) => setForm({ ...form, password: event.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="confirm_password">Confirm password</label>
            <div className="relative">
              <LockKeyhole size={17} className="absolute left-3.5 top-3.5 text-slate-400" aria-hidden="true" />
              <input
                id="confirm_password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                className="input pl-10"
                placeholder="Repeat your password"
                value={form.confirm_password}
                onChange={(event) => setForm({ ...form, confirm_password: event.target.value })}
              />
            </div>
          </div>
          <button type="submit" className="btn-primary w-full" disabled={submitting}>
            {submitting ? 'Creating account…' : 'Create account'}
            {!submitting && <ArrowRight size={16} aria-hidden="true" />}
          </button>
          <p className="text-center text-sm text-slate-500">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-brand-600 hover:text-brand-700">
              Sign in
            </Link>
          </p>
        </form>
      </div>
    </div>
  )
}
