import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  FileText, CheckCircle, AlertTriangle, Users, Clock,
  MapPin, ChevronRight, Radio, RefreshCw
} from 'lucide-react'
import { fetchReports, fetchRangers } from '../api/detectif'
import type { IncidentReport, Ranger } from '../types'
import DashboardLayout from '../components/DashboardLayout'

function StatCard({ label, value, icon, color }: { label: string; value: number | string; icon: React.ReactNode; color: string }) {
  return (
    <div className="card flex items-center gap-4">
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${color}`}>{icon}</div>
      <div>
        <p className="text-2xl font-bold text-[#17251a]">{value}</p>
        <p className="text-sm text-gray-500">{label}</p>
      </div>
    </div>
  )
}

const statusColor = (s: string) => ({ pending: 'badge-yellow', under_investigation: 'badge-yellow', confirmed: 'badge-green', unverified: 'badge-red' }[s] || 'badge-gray')
const priorityColor = (p: string) => ({ critical: 'badge-red', high: 'badge-yellow', medium: 'badge-gray', low: 'badge-green' }[p] || 'badge-gray')

export default function ControlRoomDashboard() {
  const navigate = useNavigate()
  const [reports, setReports] = useState<IncidentReport[]>([])
  const [rangers, setRangers] = useState<Ranger[]>([])
  const [filter, setFilter] = useState<string>('all')
  const [loading, setLoading] = useState(true)

  const loadData = async () => {
    try {
      const [rpts, rngs] = await Promise.all([fetchReports(), fetchRangers()])
      setReports(rpts)
      setRangers(rngs)
    } catch {
      // backend offline
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
    const interval = setInterval(loadData, 5000)
    return () => clearInterval(interval)
  }, [])

  const total = reports.length
  const pending = reports.filter(r => r.status === 'pending').length
  const passed = reports.filter(r => r.eidosResult?.decision === 'match' && r.aletheiaResult?.verdict === 'real').length
  const suspicious = reports.filter(r => r.eidosResult?.decision === 'no_match' || r.aletheiaResult?.verdict === 'fake').length

  const filtered = filter === 'all' ? reports : reports.filter(r => r.priority === filter || r.status === filter)

  return (
    <DashboardLayout>
      <div className="p-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-[#17251a]">Control Room Dashboard</h1>
            <p className="text-sm text-gray-500 mt-1">
              Auto-verified walkie-talkie reports · {new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={loadData} className="text-xs text-gray-500 hover:text-[#006e0c] flex items-center gap-1">
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
            <div className="flex items-center gap-2 text-xs bg-[#e8f3e8] text-[#006e0c] px-3 py-1.5 rounded-full font-semibold">
              <div className="w-2 h-2 bg-[#006e0c] rounded-full animate-pulse" /> Radio Auto-Verify Active
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
          <StatCard label="Total Reports" value={total} icon={<FileText className="w-6 h-6 text-[#006e0c]" />} color="bg-[#e8f3e8]" />
          <StatCard label="Pending Officer Review" value={pending} icon={<Clock className="w-6 h-6 text-amber-600" />} color="bg-amber-50" />
          <StatCard label="Voice Checks Passed" value={passed} icon={<CheckCircle className="w-6 h-6 text-[#006e0c]" />} color="bg-green-50" />
          <StatCard label="Suspicious Recordings" value={suspicious} icon={<AlertTriangle className="w-6 h-6 text-[#d94242]" />} color="bg-red-50" />
          <StatCard label="Registered Rangers" value={rangers.length} icon={<Users className="w-6 h-6 text-blue-600" />} color="bg-blue-50" />
        </div>

        {/* Reports Table */}
        <div className="card">
          <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
            <h2 className="font-semibold text-[#17251a] flex items-center gap-2">
              <Radio className="w-4 h-4 text-[#006e0c]" /> Incoming Walkie-Talkie Reports
            </h2>
            <div className="flex gap-2">
              {['all', 'critical', 'high', 'pending', 'confirmed'].map(f => (
                <button
                  key={f} onClick={() => setFilter(f)}
                  className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-all capitalize ${filter === f ? 'bg-[#006e0c] text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-gray-400 uppercase tracking-wide border-b border-gray-100">
                  <th className="text-left pb-3 pr-4">Report ID</th>
                  <th className="text-left pb-3 pr-4">Ranger</th>
                  <th className="text-left pb-3 pr-4">Source</th>
                  <th className="text-left pb-3 pr-4">Incident</th>
                  <th className="text-left pb-3 pr-4">Priority</th>
                  <th className="text-left pb-3 pr-4">Status</th>
                  <th className="text-left pb-3 pr-4">Eidos (Auto)</th>
                  <th className="text-left pb-3 pr-4">Aletheia (Auto)</th>
                  <th className="text-left pb-3">Time</th>
                  <th className="pb-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filtered.map(r => (
                  <tr key={r.id} className="hover:bg-[#f5f7f3] transition-colors cursor-pointer" onClick={() => navigate(`/report/${r.id}`)}>
                    <td className="py-3 pr-4 font-mono text-xs text-gray-500">{r.id}</td>
                    <td className="py-3 pr-4 font-medium text-[#17251a]">{r.rangerName}</td>
                    <td className="py-3 pr-4"><span className="badge-gray text-xs">📻 {r.radioChannel || 'Walkie-Talkie'}</span></td>
                    <td className="py-3 pr-4 text-gray-600">{r.incidentType}</td>
                    <td className="py-3 pr-4"><span className={priorityColor(r.priority)}>{r.priority}</span></td>
                    <td className="py-3 pr-4"><span className={statusColor(r.status)}>{r.status.replace('_', ' ')}</span></td>
                    <td className="py-3 pr-4">
                      {r.eidosResult ? (
                        <span className={r.eidosResult.decision === 'match' ? 'badge-green' : r.eidosResult.decision === 'no_match' ? 'badge-red' : 'badge-gray'}>
                          {r.eidosResult.decision === 'match' ? 'Match' : r.eidosResult.decision === 'no_match' ? 'No Match' : 'Inconclusive'}
                        </span>
                      ) : <span className="text-gray-300 text-xs">—</span>}
                    </td>
                    <td className="py-3 pr-4">
                      {r.aletheiaResult ? (
                        <span className={r.aletheiaResult.verdict === 'real' ? 'badge-green' : r.aletheiaResult.verdict === 'fake' ? 'badge-red' : 'badge-gray'}>
                          {r.aletheiaResult.verdict}
                        </span>
                      ) : <span className="text-gray-300 text-xs">—</span>}
                    </td>
                    <td className="py-3 text-xs text-gray-400">{new Date(r.timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</td>
                    <td className="py-3 pl-2"><ChevronRight className="w-4 h-4 text-gray-300" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {!loading && filtered.length === 0 && (
            <div className="text-center py-12 text-gray-400">
              No walkie-talkie reports yet. Transmit a report via <code className="bg-gray-100 px-1.5 py-0.5 rounded">radio_capture.py</code>.
            </div>
          )}
        </div>

        {/* Map placeholder */}
        <div className="card mt-6">
          <h2 className="font-semibold text-[#17251a] flex items-center gap-2 mb-4">
            <MapPin className="w-4 h-4 text-[#006e0c]" /> Incident Locations
          </h2>
          <div className="bg-[#f5f7f3] rounded-xl h-56 flex items-center justify-center border border-dashed border-gray-200">
            <div className="text-center">
              <MapPin className="w-10 h-10 text-gray-300 mx-auto mb-2" />
              <p className="text-sm text-gray-400 font-medium">Interactive Map</p>
              <p className="text-xs text-gray-300 mt-1">{reports.length} incidents tracked · Connect Leaflet / Google Maps to enable</p>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}
