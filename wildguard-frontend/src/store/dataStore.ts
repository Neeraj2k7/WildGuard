import type { IncidentReport, Ranger } from '../types'

const REPORTS_KEY = 'wildguard_reports'
const RANGERS_KEY = 'wildguard_rangers'

// ── Rangers ──────────────────────────────────────────────
export function getRangers(): Ranger[] {
  const raw = localStorage.getItem(RANGERS_KEY)
  if (raw) return JSON.parse(raw)
  const demo: Ranger[] = [
    { id: 'R001', name: 'Arjun Mehra', badge: 'WG-2201', zone: 'Zone A – North', phone: '+91-98001-23456', email: 'arjun@wildguard.in', enrolledVoice: true, enrolledAt: '2026-10-15', reportsCount: 14, status: 'active' },
    { id: 'R002', name: 'Priya Nair', badge: 'WG-2202', zone: 'Zone B – East', phone: '+91-98001-23457', email: 'priya@wildguard.in', enrolledVoice: true, enrolledAt: '2026-10-20', reportsCount: 9, status: 'active' },
    { id: 'R003', name: 'Suresh Patel', badge: 'WG-2203', zone: 'Zone C – South', phone: '+91-98001-23458', email: 'suresh@wildguard.in', enrolledVoice: false, reportsCount: 2, status: 'active' },
    { id: 'R004', name: 'Kavitha Rao', badge: 'WG-2204', zone: 'Zone D – West', phone: '+91-98001-23459', email: 'kavitha@wildguard.in', enrolledVoice: true, enrolledAt: '2026-11-01', reportsCount: 7, status: 'active' },
  ]
  saveRangers(demo)
  return demo
}

export function saveRangers(rangers: Ranger[]) {
  localStorage.setItem(RANGERS_KEY, JSON.stringify(rangers))
}

export function addRanger(ranger: Ranger) {
  const rangers = getRangers()
  rangers.push(ranger)
  saveRangers(rangers)
}

export function updateRanger(updated: Ranger) {
  const rangers = getRangers().map(r => r.id === updated.id ? updated : r)
  saveRangers(rangers)
}

// ── Reports ──────────────────────────────────────────────
export function getReports(): IncidentReport[] {
  const raw = localStorage.getItem(REPORTS_KEY)
  if (raw) return JSON.parse(raw)
  const demo: IncidentReport[] = [
    {
      id: 'RPT-2026-001', rangerId: 'R001', rangerName: 'Arjun Mehra',
      incidentType: 'Poaching Attempt', description: 'Spotted three individuals with snares near the northern boundary at grid 24N. Vehicles seen departing towards highway.',
      location: 'Grid 24N – Northern Boundary', latitude: 20.5937, longitude: 78.9629,
      priority: 'critical', timestamp: '2026-11-25T07:42:00+05:30',
      status: 'under_investigation', syncStatus: 'verification_complete',
      eidosResult: { decision: 'match', score: 0.94, message: 'Speaker matches enrolled profile.' },
      aletheiaResult: { verdict: 'real', score: 0.97, message: 'No synthetic speech detected.' },
      actions: [{ action: 'Mark Under Investigation', timestamp: '2026-11-25T08:10:00+05:30', officerId: 'O001', officerName: 'Officer Sharma', remarks: 'Dispatching patrol team.' }],
    },
    {
      id: 'RPT-2026-002', rangerId: 'R002', rangerName: 'Priya Nair',
      incidentType: 'Illegal Logging', description: 'Chainsaw sounds heard in zone B-7. Fresh tree stumps observed near the creek.',
      location: 'Zone B-7 – Creek Area', latitude: 21.1458, longitude: 79.0882,
      priority: 'high', timestamp: '2026-11-25T09:15:00+05:30',
      status: 'pending', syncStatus: 'verification_pending',
    },
    {
      id: 'RPT-2026-003', rangerId: 'R004', rangerName: 'Kavitha Rao',
      incidentType: 'Wildlife Injury', description: 'Found an injured tiger near the watering hole in sector 12. Animal appears to have been caught in a wire trap.',
      location: 'Sector 12 – Watering Hole', latitude: 19.9975, longitude: 73.7898,
      priority: 'critical', timestamp: '2026-11-25T10:30:00+05:30',
      status: 'pending', syncStatus: 'uploaded',
      eidosResult: { decision: 'no_match', score: 0.42, message: 'Speaker does not match enrolled profile.' },
      aletheiaResult: { verdict: 'fake', score: 0.81, message: 'Synthetic speech indicators detected.' },
    },
    {
      id: 'RPT-2026-004', rangerId: 'R001', rangerName: 'Arjun Mehra',
      incidentType: 'Forest Fire', description: 'Smoke spotted in the eastern ridge area. Fire appears to be spreading towards the sanctuary.',
      location: 'Eastern Ridge – Sanctuary Border', latitude: 20.9517, longitude: 85.0985,
      priority: 'critical', timestamp: '2026-11-24T18:22:00+05:30',
      status: 'confirmed', syncStatus: 'verification_complete',
      eidosResult: { decision: 'match', score: 0.91, message: 'Speaker matches enrolled profile.' },
      aletheiaResult: { verdict: 'real', score: 0.95, message: 'No synthetic speech detected.' },
      actions: [{ action: 'Confirm Incident', timestamp: '2026-11-24T18:45:00+05:30', officerId: 'O001', officerName: 'Officer Sharma', remarks: 'Fire brigade alerted. Confirmed via satellite imagery.' }],
    },
  ]
  saveReports(demo)
  return demo
}

export function saveReports(reports: IncidentReport[]) {
  localStorage.setItem(REPORTS_KEY, JSON.stringify(reports))
}

export function addReport(report: IncidentReport) {
  const reports = getReports()
  reports.unshift(report)
  saveReports(reports)
}

export function updateReport(updated: IncidentReport) {
  const reports = getReports().map(r => r.id === updated.id ? updated : r)
  saveReports(reports)
}

export function getReport(id: string): IncidentReport | undefined {
  return getReports().find(r => r.id === id)
}
