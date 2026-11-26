import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Leaf, Shield, Radio, Eye, EyeOff, ChevronDown, Loader2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { fetchRangers } from '../api/detectif'
import type { Ranger } from '../types'

type Role = 'ranger' | 'officer'

export default function LoginPage() {
  const navigate = useNavigate()
  const { login } = useAuth()
  const [role, setRole] = useState<Role>('officer')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [error, setError] = useState('')

  // Ranger picker state
  const [rangers, setRangers] = useState<Ranger[]>([])
  const [loadingRangers, setLoadingRangers] = useState(false)
  const [selectedRangerId, setSelectedRangerId] = useState<string>('R001')

  // Load rangers from backend on mount (always, so picker works on both tabs)
  useEffect(() => {
    setLoadingRangers(true)
    fetchRangers()
      .then(list => {
        setRangers(list)
        if (list.length > 0 && !list.find(r => r.id === selectedRangerId)) {
          setSelectedRangerId(list[0].id)
        }
      })
      .catch(() => {
        // Backend offline — keep empty, fallback to R001
      })
      .finally(() => setLoadingRangers(false))
  }, [])

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault()
    if (!email || !password) { setError('Please fill in all fields.'); return }
    if (role === 'ranger') {
      const ranger = rangers.find(r => r.id === email || r.badge === email || r.email === email)
      if (ranger) {
        login({ id: ranger.id, name: ranger.name, role: 'ranger', rangerId: ranger.id, badge: ranger.badge })
        navigate('/ranger')
        return
      }
    }
    login({ id: 'O001', name: 'Officer Sharma', role: 'officer', badge: 'CO-001' })
    navigate(role === 'officer' ? '/dashboard' : '/ranger')
  }

  const demoLoginOfficer = () => {
    login({ id: 'O001', name: 'Officer Sharma', role: 'officer', badge: 'CO-001' })
    navigate('/dashboard')
  }

  const demoLoginRanger = () => {
    const ranger = rangers.find(r => r.id === selectedRangerId)
    if (ranger) {
      login({ id: ranger.id, name: ranger.name, role: 'ranger', rangerId: ranger.id, badge: ranger.badge })
    } else {
      // Fallback if backend is offline
      login({ id: selectedRangerId, name: selectedRangerId, role: 'ranger', rangerId: selectedRangerId, badge: '—' })
    }
    navigate('/ranger')
  }

  return (
    <div className="min-h-screen bg-[#f5f7f3] flex flex-col items-center justify-center px-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-14 h-14 bg-[#006e0c] rounded-2xl flex items-center justify-center mb-3 shadow-lg">
            <Leaf className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-[#17251a]">WildGuard</h1>
          <p className="text-sm text-gray-500 mt-1">Sign in to your portal</p>
        </div>

        {/* Role Switcher */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-1.5 flex mb-6">
          <button
            onClick={() => setRole('officer')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium transition-all ${role === 'officer' ? 'bg-[#006e0c] text-white shadow-sm' : 'text-gray-500 hover:text-[#006e0c]'}`}
          >
            <Shield className="w-4 h-4" /> Control Room Officer
          </button>
          <button
            onClick={() => setRole('ranger')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium transition-all ${role === 'ranger' ? 'bg-[#006e0c] text-white shadow-sm' : 'text-gray-500 hover:text-[#006e0c]'}`}
          >
            <Radio className="w-4 h-4" /> Forest Ranger
          </button>
        </div>

        {/* Form */}
        <div className="card">
          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-2 block">
                {role === 'ranger' ? 'Ranger ID / Email' : 'Officer Email'}
              </label>
              <input
                type="text"
                placeholder={role === 'ranger' ? 'e.g. R001 or arjun@wildguard.in' : 'officer@wildguard.in'}
                value={email}
                onChange={e => { setEmail(e.target.value); setError('') }}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-2 block">Password</label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'} placeholder="••••••••"
                  value={password} onChange={e => { setPassword(e.target.value); setError('') }}
                  className="pr-10"
                />
                <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-3 top-3.5 text-gray-400 hover:text-gray-600">
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            {error && <p className="text-sm text-red-600 bg-red-50 px-4 py-2 rounded-lg">{error}</p>}
            <button type="submit" className="btn-primary w-full justify-center py-3">
              Sign In as {role === 'officer' ? 'Officer' : 'Ranger'}
            </button>
          </form>

          {/* Demo Quick Access */}
          <div className="mt-6 pt-5 border-t border-gray-100">
            <p className="text-xs text-gray-400 text-center mb-3">— Demo Quick Access —</p>

            {/* Two side-by-side demo buttons */}
            <div className="grid grid-cols-2 gap-2 mb-3">
              <button
                onClick={demoLoginOfficer}
                className="flex items-center justify-center gap-2 py-3 px-3 rounded-xl bg-[#006e0c] text-white text-sm font-semibold shadow hover:bg-[#005a0a] transition-colors"
              >
                <Shield className="w-4 h-4 shrink-0" />
                <span>Officer Login</span>
              </button>
              <button
                onClick={() => setRole('ranger')}
                className="flex items-center justify-center gap-2 py-3 px-3 rounded-xl border-2 border-[#006e0c] text-[#006e0c] text-sm font-semibold hover:bg-[#f0faf0] transition-colors"
              >
                <Radio className="w-4 h-4 shrink-0" />
                <span>Ranger Login</span>
              </button>
            </div>

            {/* Officer quick-login label */}
            <p className="text-xs text-gray-400 text-center mb-3">
              Officer Sharma (CO-001) · or pick a ranger below ↓
            </p>

            {/* Ranger demo — with picker */}
            <div className="bg-[#f5f7f3] rounded-xl p-3 space-y-3">
              <p className="text-xs font-semibold text-gray-500 flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5 text-[#006e0c]" /> Select Ranger &amp; Login
              </p>

              {loadingRangers ? (
                <div className="flex items-center gap-2 text-xs text-gray-400 py-1">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading registered rangers…
                </div>
              ) : rangers.length > 0 ? (
                <div className="relative">
                  <select
                    value={selectedRangerId}
                    onChange={e => setSelectedRangerId(e.target.value)}
                    className="text-sm appearance-none pr-8 bg-white"
                  >
                    {rangers.map(r => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.id}) · {r.zone} {r.enrolledVoice ? '✓ Enrolled' : ''}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3 top-3.5 w-4 h-4 text-gray-400 pointer-events-none" />
                </div>
              ) : (
                <div className="text-xs text-amber-600 bg-amber-50 px-3 py-2 rounded-lg">
                  Backend offline — will log in as R001 (Arjun Mehra)
                </div>
              )}

              {rangers.length > 0 && selectedRangerId && (() => {
                const r = rangers.find(r => r.id === selectedRangerId)
                return r ? (
                  <div className="text-xs text-gray-500 bg-white rounded-lg px-3 py-2 border border-gray-100 space-y-0.5">
                    <p><span className="text-gray-400">Badge:</span> {r.badge}</p>
                    <p><span className="text-gray-400">Zone:</span> {r.zone}</p>
                    <p><span className="text-gray-400">Voice Enrolled:</span>{' '}
                      {r.enrolledVoice
                        ? <span className="text-[#006e0c] font-semibold">Yes ✓</span>
                        : <span className="text-amber-600">No — enroll first for Eidos to work</span>
                      }
                    </p>
                  </div>
                ) : null
              })()}

              <button onClick={demoLoginRanger} className="btn-primary w-full justify-center py-2.5 text-sm">
                <Radio className="w-4 h-4" />
                Login as {rangers.find(r => r.id === selectedRangerId)?.name || selectedRangerId}
              </button>
            </div>
          </div>
        </div>

        <p className="text-center text-xs text-gray-400 mt-6">
          WildGuard · Powered by Detectif.ai
        </p>
      </div>
    </div>
  )
}
