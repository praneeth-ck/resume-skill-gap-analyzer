import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import { LogOut, Mail, Shield, User } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import api, { getErrorMessage } from '../lib/api'
import { Alert, Button, Card, Input, Label, PageHeader, SectionHeading } from '../components/ui'
import { formatDate, initials } from '../lib/format'

export default function ProfilePage() {
  const { user, setUser, logout } = useAuth()
  const [name, setName] = useState(user?.full_name || '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!user) return null

  const save = async () => {
    setSaving(true); setError(null)
    try {
      const { data } = await api.put<typeof user>('/auth/me', { full_name: name.trim() || null })
      setUser(data)
      toast.success('Profile updated.')
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Account" title="Profile" description="Manage your account details and session." />

      {error && <Alert variant="danger">{error}</Alert>}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-2">
          <SectionHeading title="Account details" description="Your email address is used for sign-in and cannot be changed here." />
          <div className="space-y-4">
            <div>
              <Label htmlFor="name">Full name</Label>
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" />
            </div>
            <div>
              <Label htmlFor="email">Email</Label>
              <Input id="email" value={user.email} disabled className="opacity-70" />
            </div>
            <Button onClick={() => void save()} loading={saving}>Save changes</Button>
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-100 text-lg font-semibold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200">{initials(user.full_name, user.email)}</span>
            <div>
              <p className="font-semibold text-slate-900 dark:text-white">{user.full_name || 'Unnamed user'}</p>
              <p className="flex items-center gap-1 text-sm text-slate-500"><Mail className="h-3.5 w-3.5" /> {user.email}</p>
            </div>
          </div>
          <dl className="mt-6 space-y-3 border-t border-slate-200 pt-5 text-sm dark:border-slate-800">
            <div className="flex items-center justify-between"><dt className="flex items-center gap-2 text-slate-500"><User className="h-4 w-4" /> Member since</dt><dd className="text-slate-800 dark:text-slate-200">{formatDate(user.created_at)}</dd></div>
            <div className="flex items-center justify-between"><dt className="flex items-center gap-2 text-slate-500"><Shield className="h-4 w-4" /> Authentication</dt><dd className="text-slate-800 dark:text-slate-200">JWT + Argon2</dd></div>
          </dl>
          <div className="mt-6 space-y-2 border-t border-slate-200 pt-5 dark:border-slate-800">
            <Button variant="secondary" className="w-full" onClick={() => void logout()} icon={<LogOut className="h-4 w-4" />}>Sign out</Button>
            <Link to="/dashboard" className="btn btn-ghost w-full">Back to dashboard</Link>
          </div>
        </Card>
      </div>

      <Card className="p-6">
        <SectionHeading title="Privacy" description="How your data is handled" />
        <ul className="list-inside list-disc space-y-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
          <li>Uploaded resume files are stored privately and are never served as static files.</li>
          <li>Gemini receives only document text and prompts for semantic tasks; it is called only from the backend.</li>
          <li>Analyses are immutable snapshots. Re-running creates a new version instead of modifying history.</li>
          <li>Signing out revokes all existing access tokens for your account.</li>
        </ul>
      </Card>
    </div>
  )
}
