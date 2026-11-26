import { useNavigate } from 'react-router-dom'
import { CalendarDays, LogOut, Mail, ShieldCheck, UserRound } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { formatDate } from '../utils/format'

export default function Profile() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  async function handleLogout() {
    await logout()
    navigate('/login')
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Profile</h2>
        <p className="muted mt-1">Your account details and session settings.</p>
      </div>

      <section className="card">
        <div className="flex items-center gap-4 border-b border-slate-100 pb-5">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-600 text-lg font-semibold text-white">
            {(user?.name || 'U').slice(0, 1).toUpperCase()}
          </span>
          <div>
            <p className="text-lg font-semibold text-slate-900">{user?.name}</p>
            <p className="muted">{user?.email}</p>
          </div>
        </div>
        <dl className="mt-5 space-y-4">
          <div className="flex items-center gap-3">
            <UserRound size={17} className="text-slate-400" />
            <dt className="w-28 text-sm text-slate-500">Name</dt>
            <dd className="text-sm font-medium text-slate-800">{user?.name}</dd>
          </div>
          <div className="flex items-center gap-3">
            <Mail size={17} className="text-slate-400" />
            <dt className="w-28 text-sm text-slate-500">Email</dt>
            <dd className="text-sm font-medium text-slate-800">{user?.email}</dd>
          </div>
          <div className="flex items-center gap-3">
            <CalendarDays size={17} className="text-slate-400" />
            <dt className="w-28 text-sm text-slate-500">Member since</dt>
            <dd className="text-sm font-medium text-slate-800">{formatDate(user?.created_at)}</dd>
          </div>
          <div className="flex items-center gap-3">
            <ShieldCheck size={17} className="text-slate-400" />
            <dt className="w-28 text-sm text-slate-500">Authentication</dt>
            <dd className="text-sm font-medium text-slate-800">JWT access token · Argon2 password hashing</dd>
          </div>
        </dl>
      </section>

      <section className="card">
        <h3 className="section-title">Privacy</h3>
        <p className="muted mt-1 leading-relaxed">
          Uploaded files are stored privately and are never served as public static files. Resumes, jobs,
          and analyses are always scoped to your account.
        </p>
      </section>

      <button type="button" onClick={handleLogout} className="btn-danger">
        <LogOut size={16} /> Log out
      </button>
    </div>
  )
}
