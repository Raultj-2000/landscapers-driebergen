import { NavLink } from 'react-router-dom'
import { LayoutDashboard, Kanban, Users, Building2, FileText } from 'lucide-react'

const nav = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/kanban', label: 'Jobs', icon: Kanban },
  { to: '/leads', label: 'Leads', icon: Users },
  { to: '/clients', label: 'Clients', icon: Building2 },
  { to: '/invoices', label: 'Invoices', icon: FileText },
]

const TEAM = [
  { name: 'Raul', color: 'bg-violet-400' },
  { name: 'Diede', color: 'bg-blue-400' },
  { name: 'Tom', color: 'bg-emerald-400' },
]

export default function Sidebar() {
  return (
    <aside className="w-52 border-r border-gray-100 bg-white flex flex-col h-full shrink-0">
      <div className="h-14 flex items-center px-4 border-b border-gray-100">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 bg-emerald-500 rounded-lg flex items-center justify-center text-white font-bold text-xs">
            LD
          </div>
          <div>
            <div className="text-xs font-semibold text-gray-900 leading-tight">Landscapers</div>
            <div className="text-xs text-gray-400 leading-tight">Driebergen</div>
          </div>
        </div>
      </div>

      <nav className="flex-1 px-2 py-3">
        {nav.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-sm mb-0.5 transition-colors ${
                isActive
                  ? 'bg-gray-100 text-gray-900 font-medium'
                  : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'
              }`
            }
          >
            <Icon className="w-4 h-4 shrink-0" />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="px-4 py-4 border-t border-gray-100">
        <div className="text-xs text-gray-400 mb-2 font-medium uppercase tracking-wide">Team</div>
        {TEAM.map(({ name, color }) => (
          <div key={name} className="flex items-center gap-2 mb-1.5">
            <div className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-medium text-white ${color}`}>
              {name[0]}
            </div>
            <span className="text-xs text-gray-600">{name}</span>
          </div>
        ))}
      </div>
    </aside>
  )
}
