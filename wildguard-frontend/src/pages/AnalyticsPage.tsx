import { useEffect, useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts'
import DashboardLayout from '../components/DashboardLayout'
import { fetchReports } from '../api/detectif'
import type { IncidentReport } from '../types'

const COLORS = ['#006e0c', '#2e8b45', '#e5a000', '#d94242', '#94a3b8']

export default function AnalyticsPage() {
  const [reports, setReports] = useState<IncidentReport[]>([])

  useEffect(() => { fetchReports().then(setReports).catch(() => {}) }, [])

  const byType = Object.entries(
    reports.reduce((acc, r) => { acc[r.incidentType] = (acc[r.incidentType] || 0) + 1; return acc }, {} as Record<string, number>)
  ).map(([name, value]) => ({ name, value }))

  const byPriority = [
    { name: 'Critical', value: reports.filter(r => r.priority === 'critical').length },
    { name: 'High', value: reports.filter(r => r.priority === 'high').length },
    { name: 'Medium', value: reports.filter(r => r.priority === 'medium').length },
    { name: 'Low', value: reports.filter(r => r.priority === 'low').length },
  ]

  const verificationData = [
    { name: 'Checks Passed', value: reports.filter(r => r.eidosResult?.decision === 'match' && r.aletheiaResult?.verdict === 'real').length },
    { name: 'Identity Mismatch', value: reports.filter(r => r.eidosResult?.decision === 'no_match').length },
    { name: 'Possible Synthetic', value: reports.filter(r => r.aletheiaResult?.verdict === 'fake').length },
    { name: 'Inconclusive / Pending', value: reports.filter(r => !r.eidosResult || r.eidosResult.decision === 'inconclusive').length },
  ]

  return (
    <DashboardLayout>
      <div className="p-8">
        <h1 className="text-2xl font-bold text-[#17251a] mb-2">Analytics</h1>
        <p className="text-sm text-gray-500 mb-8">Overview of incidents and automatic voice verification trends</p>

        <div className="grid md:grid-cols-2 gap-6">
          <div className="card">
            <h3 className="font-semibold text-[#17251a] mb-4">Incidents by Type</h3>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={byType}>
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="value" fill="#006e0c" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="card">
            <h3 className="font-semibold text-[#17251a] mb-4">Priority Distribution</h3>
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={byPriority} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label>
                  {byPriority.map((_, i) => <Cell key={i} fill={COLORS[i]} />)}
                </Pie>
                <Legend />
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="card md:col-span-2">
            <h3 className="font-semibold text-[#17251a] mb-4">Voice Verification Outcomes</h3>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={verificationData} layout="vertical">
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis dataKey="name" type="category" tick={{ fontSize: 11 }} width={150} />
                <Tooltip />
                <Bar dataKey="value" fill="#2e8b45" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}
