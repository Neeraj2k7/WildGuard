import type { ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  Leaf, FileText, Users, History,
  BarChart2, LogOut, Shield
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'

const navItems = [
  { label: 'Reports', icon: FileText, to: '/dashboard' },
  { label: 'Rangers', icon: Users, to: '/rangers' },
  { label: 'Verification History', icon: History, to: '/verification-history' },
  { label: 'Analytics', icon: BarChart2, to: '/analytics' },
]

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useAuth()

  const handleLogout = () => { logout(); navigate('/') }

  return (
    <div className="flex h-screen bg-[#f5f7f3] overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-gray-100 flex flex-col py-6 px-4 shrink-0">
        <div className="flex items-center gap-2 px-2 mb-8">
          <div className="w-9 h-9 bg-[#006e0c] rounded-xl flex items-center justify-center">
            <Leaf className="w-5 h-5 text-white" />
          </div>
          <span className="text-lg font-bold text-[#17251a]">WildGuard</span>
        </div>

        <nav className="flex flex-col gap-1 flex-1">
          {navItems.map(({ label, icon: Icon, to }) => (
            <Link
              key={label}
              to={to}
              className={`sidebar-link ${location.pathname === to ? 'active' : ''}`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </Link>
          ))}
        </nav>

        <div className="pt-4 border-t border-gray-100">
          <div className="flex items-center gap-3 px-2 mb-4">
            <div className="w-9 h-9 bg-[#e8f3e8] rounded-full flex items-center justify-center">
              <Shield className="w-4 h-4 text-[#006e0c]" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#17251a]">{user?.name}</p>
              <p className="text-xs text-gray-400">Control Room Officer</p>
            </div>
          </div>
          <button onClick={handleLogout} className="sidebar-link w-full text-red-500 hover:bg-red-50 hover:text-red-600">
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-y-auto">
        {children}
      </main>
    </div>
  )
}
