import { useEffect, useState } from 'react'
import { CheckCircle, XCircle, AlertTriangle, HelpCircle } from 'lucide-react'
import DashboardLayout from '../components/DashboardLayout'
import { fetchReports } from '../api/detectif'
import type { IncidentReport } from '../types'

export default function VerificationHistory() {
  const [reports, setReports] = useState<IncidentReport[]>([])

  useEffect(() => {
    fetchReports()
      .then(list => setReports(list.filter(r => r.eidosResult || r.aletheiaResult)))
      .catch(() => {})
  }, [])

  const getOverall = (r: IncidentReport) => {
    const e = r.eidosResult
    const a = r.aletheiaResult
    if (!e || !a) return 'inconclusive'
    if (e.decision === 'match' && a.verdict === 'real') return 'checks_passed'
    if (e.decision === 'no_match' && a.verdict === 'fake') return 'high_concern'
    if (e.decision === 'no_match') return 'identity_mismatch'
    if (a.verdict === 'fake') return 'possible_synthetic'
    return 'inconclusive'
  }

  const cfg: Record<string, { icon: React.ReactNode; color: string; label: string }> = {
    checks_passed: { icon: <CheckCircle className="w-4 h-4" />, color: 'text-[#006e0c]', label: 'Checks Passed' },
    identity_mismatch: { icon: <AlertTriangle className="w-4 h-4" />, color: 'text-amber-600', label: 'Identity Mismatch' },
    possible_synthetic: { icon: <AlertTriangle className="w-4 h-4" />, color: 'text-orange-600', label: 'Possible Synthetic' },
    high_concern: { icon: <XCircle className="w-4 h-4" />, color: 'text-[#d94242]', label: 'High Concern' },
    inconclusive: { icon: <HelpCircle className="w-4 h-4" />, color: 'text-gray-400', label: 'Inconclusive' },
  }

  return (
    <DashboardLayout>
      <div className="p-8">
        <h1 className="text-2xl font-bold text-[#17251a] mb-2">Verification History</h1>
        <p className="text-sm text-gray-500 mb-8">{reports.length} walkie-talkie reports with automatic AI verification results</p>

        <div className="card">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-gray-400 uppercase tracking-wide border-b border-gray-100">
                  <th className="text-left pb-3 pr-4">Report</th>
                  <th className="text-left pb-3 pr-4">Ranger</th>
                  <th className="text-left pb-3 pr-4">Eidos</th>
                  <th className="text-left pb-3 pr-4">Score</th>
                  <th className="text-left pb-3 pr-4">Aletheia</th>
                  <th className="text-left pb-3 pr-4">Score</th>
                  <th className="text-left pb-3 pr-4">Assessment</th>
                  <th className="text-left pb-3">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {reports.map(r => {
                  const overall = getOverall(r)
                  const c = cfg[overall]
                  return (
                    <tr key={r.id} className="hover:bg-[#f5f7f3]">
                      <td className="py-3 pr-4 font-mono text-xs text-gray-500">{r.id}</td>
                      <td className="py-3 pr-4 font-medium text-[#17251a]">{r.rangerName}</td>
                      <td className="py-3 pr-4">
                        <span className={r.eidosResult?.decision === 'match' ? 'badge-green' : r.eidosResult?.decision === 'no_match' ? 'badge-red' : 'badge-gray'}>
                          {r.eidosResult?.decision || '—'}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-xs">{r.eidosResult ? `${(r.eidosResult.score * 100).toFixed(0)}%` : '—'}</td>
                      <td className="py-3 pr-4">
                        <span className={r.aletheiaResult?.verdict === 'real' ? 'badge-green' : r.aletheiaResult?.verdict === 'fake' ? 'badge-red' : 'badge-gray'}>
                          {r.aletheiaResult?.verdict || '—'}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-xs">{r.aletheiaResult ? `${(r.aletheiaResult.score * 100).toFixed(0)}%` : '—'}</td>
                      <td className="py-3 pr-4">
                        <span className={`flex items-center gap-1 text-xs font-semibold ${c.color}`}>
                          {c.icon} {c.label}
                        </span>
                      </td>
                      <td className="py-3 text-xs text-gray-400">{new Date(r.timestamp).toLocaleDateString('en-IN')}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {reports.length === 0 && <div className="text-center py-12 text-gray-400">No verification results yet.</div>}
        </div>
      </div>
    </DashboardLayout>
  )
}
