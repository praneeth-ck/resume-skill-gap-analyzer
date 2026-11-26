import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { LogOut, Menu, Sparkles } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

const PAGE_TITLES = {
  '/dashboard': 'Overview',
  '/resumes': 'Resumes',
  '/jobs': 'Job descriptions',
  '/analyses/new': 'New analysis',
  '/analyses': 'Analysis history',
  '/profile': 'Profile',
}

export default function Navbar({ onToggleSidebar }) {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const title = PAGE_TITLES[location.pathname] || 'Overview'

  async function handleLogout() {
    await logout()
    navigate('/login')
  }

  const initials = (user?.name || 'User')
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <button type="button" className="icon-btn lg:hidden" onClick={onToggleSidebar} aria-label="Open navigation">
            <Menu size={20} />
          </button>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Workspace</p>
            <h1 className="text-base font-semibold text-slate-900">{title}</h1>
          </div>
        </div>
        <div className="relative">
          <button
            type="button"
            className="flex items-center gap-2 rounded-xl px-2 py-1.5 transition hover:bg-slate-100"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-xs font-semibold text-white">
              {initials}
            </span>
            <span className="hidden text-sm font-medium text-slate-700 sm:block">{user?.name}</span>
          </button>
          {menuOpen && (
            <div className="absolute right-0 mt-2 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
              <div className="px-3 py-2">
                <p className="text-sm font-semibold text-slate-900">{user?.name}</p>
                <p className="truncate text-xs text-slate-500">{user?.email}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false)
                  navigate('/profile')
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-slate-600 hover:bg-slate-50"
              >
                <Sparkles size={15} /> Profile
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50"
              >
                <LogOut size={15} /> Log out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
