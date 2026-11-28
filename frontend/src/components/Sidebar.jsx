import { NavLink } from 'react-router-dom'
import {
  BarChart3,
  BriefcaseBusiness,
  ClipboardCheck,
  FileSearch,
  FileText,
  History,
  LayoutDashboard,
  Map,
  MessageCircle,
  PlusCircle,
  Sparkles,
  UserRound,
  X,
} from 'lucide-react'

const GROUPS = [
  {
    label: 'Workspace',
    links: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/resumes', label: 'Resume Management', icon: FileText },
      { to: '/jobs', label: 'Job Descriptions', icon: BriefcaseBusiness },
      { to: '/analyses/new', label: 'Skill Gap Analysis', icon: PlusCircle },
    ],
  },
  {
    label: 'AI tools',
    links: [
      { to: '/ai/resume-improvement', label: 'AI Resume Improvement', icon: Sparkles },
      { to: '/learning', label: 'Learning Roadmap', icon: Map },
      { to: '/interview/prepare', label: 'AI Interview Preparation', icon: MessageCircle },
      { to: '/interview/mock', label: 'Mock Interview', icon: ClipboardCheck },
    ],
  },
  {
    label: 'History',
    links: [
      { to: '/analyses', label: 'Analysis History', icon: History, end: true },
      { to: '/profile', label: 'Profile', icon: UserRound },
    ],
  },
]

export default function Sidebar({ open, onClose }) {
  return (
    <>
      {open && <div className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden" onClick={onClose} aria-hidden="true" />}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-100 px-5">
          <NavLink to="/dashboard" onClick={onClose} className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white">
              <FileSearch size={19} aria-hidden="true" />
            </span>
            <span className="text-sm font-bold leading-tight tracking-tight text-slate-900">
              Resume Skill
              <br />
              Gap Analyzer
            </span>
          </NavLink>
          <button type="button" className="icon-btn lg:hidden" onClick={onClose} aria-label="Close navigation">
            <X size={18} />
          </button>
        </div>

        <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-5" aria-label="Main navigation">
          {GROUPS.map((group) => (
            <div key={group.label}>
              <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{group.label}</p>
              <div className="space-y-1">
                {group.links.map(({ to, label, icon: Icon, end }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={end}
                    onClick={onClose}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-brand-50 text-brand-700'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      }`
                    }
                  >
                    <Icon size={18} aria-hidden="true" />
                    {label}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="m-3 rounded-xl bg-slate-50 p-4">
          <div className="flex items-center gap-2 text-slate-700">
            <BarChart3 size={16} className="text-brand-600" />
            <p className="text-xs font-semibold">Text-based insights</p>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
            Detected text overlap. AI findings stay separate.
          </p>
        </div>
      </aside>
    </>
  )
}
