import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  ArrowLeft, Mic, Shield, AlertTriangle, CheckCircle, XCircle,
  HelpCircle, Phone, Repeat, Users, Clipboard, Flag, Ban,
  Clock, MapPin, User, FileAudio, Radio, Loader2, RefreshCw
} from 'lucide-react'
import DashboardLayout from '../components/DashboardLayout'
import { fetchReport, submitOfficerReview, manualVerifyReport } from '../api/detectif'
import type { IncidentReport, VoiceAssessment } from '../types'
import { useAuth } from '../context/AuthContext'

function assessVoice(r: IncidentReport): VoiceAssessment {
  const e = r.eidosResult
  const a = r.aletheiaResult
  if (!e || !a) return 'inconclusive'
  if (e.decision === 'match' && a.verdict === 'real') return 'checks_passed'
  if (e.decision === 'no_match' && a.verdict === 'fake') return 'high_concern'
  if (e.decision === 'no_match') return 'identity_mismatch'
  if (a.verdict === 'fake') return 'possible_synthetic'
  return 'inconclusive'
}

const assessmentConfig: Record<VoiceAssessment, { label: string; color: string; bg: string; icon: React.ReactNode }> = {
  checks_passed: { label: 'Checks Passed', color: 'text-[#006e0c]', bg: 'bg-[#e8f3e8]', icon: <CheckCircle className="w-5 h-5" /> },
  identity_mismatch: { label: 'Identity Mismatch', color: 'text-amber-700', bg: 'bg-amber-50', icon: <AlertTriangle className="w-5 h-5" /> },
  possible_synthetic: { label: 'Possible Synthetic Audio', color: 'text-orange-700', bg: 'bg-orange-50', icon: <AlertTriangle className="w-5 h-5" /> },
  high_concern: { label: 'High Concern – Both Checks Failed', color: 'text-[#d94242]', bg: 'bg-red-50', icon: <XCircle className="w-5 h-5" /> },
  inconclusive: { label: 'Inconclusive', color: 'text-gray-600', bg: 'bg-gray-100', icon: <HelpCircle className="w-5 h-5" /> },
}

const officerActionsList = [
  { key: 'Request Callback', icon: <Phone className="w-4 h-4" />, cls: 'btn-secondary' },
  { key: 'Request Fresh Recording', icon: <Repeat className="w-4 h-4" />, cls: 'btn-secondary' },
  { key: 'Seek Corroboration', icon: <Users className="w-4 h-4" />, cls: 'btn-secondary' },
  { key: 'Mark Under Investigation', icon: <Clipboard className="w-4 h-4" />, cls: 'btn-secondary' },
  { key: 'Confirm Incident', icon: <Flag className="w-4 h-4" />, cls: 'btn-primary' },
  { key: 'Mark Unverified', icon: <Ban className="w-4 h-4" />, cls: 'btn-danger' },
]

export default function ReportDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [report, setReport] = useState<IncidentReport | null>(null)
  const [remarks, setRemarks] = useState('')
  const [savingAction, setSavingAction] = useState(false)
  const [verifying, setVerifying] = useState(false)

  useEffect(() => {
    if (!id) return
    fetchReport(id).then(setReport).catch(() => setReport(null))
  }, [id])

  if (!report) return <DashboardLayout><div className="p-8 text-gray-400">Loading report…</div></DashboardLayout>

  const assessment = assessVoice(report)
  const asmCfg = assessmentConfig[assessment]

  const handleManualVerify = async () => {
    setVerifying(true)
    try {
      const updated = await manualVerifyReport(report.id)
      setReport(updated)
    } catch (err: any) {
      alert(err?.response?.data?.detail || 'Manual API check failed.')
    } finally {
      setVerifying(false)
    }
  }

  const handleAction = async (action: string) => {
    setSavingAction(true)
    try {
      const updated = await submitOfficerReview(
        report.id,
        user?.id || 'O001',
        user?.name || 'Officer',
        action,
        remarks
      )
      setReport(updated)
      setRemarks('')
    } catch {
      alert('Failed to save officer review.')
    } finally {
      setSavingAction(false)
    }
  }

  const priorityColor = (p: string) => ({ critical: 'badge-red', high: 'badge-yellow', medium: 'badge-gray', low: 'badge-green' }[p] || 'badge-gray')

  return (
    <DashboardLayout>
      <div className="p-8">
        <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-sm text-gray-500 hover:text-[#006e0c] mb-6 transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back to Dashboard
        </button>

        {/* Header */}
        <div className="flex items-start justify-between mb-6 flex-wrap gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2 flex-wrap">
              <span className="font-mono text-sm text-gray-400">{report.id}</span>
              <span className={priorityColor(report.priority)}>{report.priority.toUpperCase()}</span>
              <span className="badge-gray flex items-center gap-1"><Radio className="w-3 h-3" /> {report.radioChannel || 'Walkie-Talkie'}</span>
            </div>
            <h1 className="text-2xl font-bold text-[#17251a]">{report.incidentType}</h1>
          </div>
          <div className="flex items-center gap-3">
            {report.eidosResult || report.aletheiaResult ? (
              <span className="badge-green py-1.5 px-3">
                <CheckCircle className="w-3.5 h-3.5" /> Auto-Verified on Submission
              </span>
            ) : (
              <span className="badge-yellow py-1.5 px-3">Pending Verification</span>
            )}
            <button onClick={handleManualVerify} disabled={verifying} className="btn-primary text-sm py-2">
              {verifying ? <><Loader2 className="w-4 h-4 animate-spin" /> Checking API…</> : <><RefreshCw className="w-4 h-4" /> Manual API Check</>}
            </button>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {/* Left col */}
          <div className="md:col-span-2 space-y-5">
            {/* Ranger Info */}
            <div className="card">
              <h3 className="font-semibold text-[#17251a] mb-4 flex items-center gap-2"><User className="w-4 h-4 text-[#006e0c]" /> Ranger Information</h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div><span className="text-gray-400">Name</span><p className="font-semibold mt-0.5">{report.rangerName}</p></div>
                <div><span className="text-gray-400">Ranger ID</span><p className="font-mono font-semibold mt-0.5">{report.rangerId}</p></div>
                <div><span className="text-gray-400 flex items-center gap-1"><MapPin className="w-3 h-3" /> Location</span><p className="font-semibold mt-0.5">{report.location}</p></div>
                <div><span className="text-gray-400 flex items-center gap-1"><Clock className="w-3 h-3" /> Timestamp</span><p className="font-semibold mt-0.5">{new Date(report.timestamp).toLocaleString('en-IN')}</p></div>
              </div>
            </div>

            {/* Description & Audio */}
            <div className="card">
              <h3 className="font-semibold text-[#17251a] mb-3 flex items-center gap-2"><FileAudio className="w-4 h-4 text-[#006e0c]" /> Walkie-Talkie Transmission</h3>
              <p className="text-sm text-gray-600 leading-relaxed">{report.description}</p>
              {report.audioUrl ? (
                <div className="mt-4">
                  <p className="text-xs font-semibold text-gray-400 mb-2">RECORDED RADIO AUDIO</p>
                  <audio controls src={report.audioUrl} className="w-full" />
                </div>
              ) : (
                <div className="mt-4 bg-[#f5f7f3] rounded-xl p-4 flex items-center gap-3 text-sm text-gray-400">
                  <Mic className="w-5 h-5" /> No audio file attached
                </div>
              )}
            </div>

            {/* AI Results (Auto-populated on submission) */}
            <div className="card">
              <h3 className="font-semibold text-[#17251a] mb-4 flex items-center gap-2"><Shield className="w-4 h-4 text-[#006e0c]" /> Automatic AI Verification Results</h3>
              <div className="grid md:grid-cols-2 gap-4">
                {/* Eidos */}
                <div className="bg-[#f5f7f3] rounded-xl p-4">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">Eidos – Speaker Identity</p>
                    {report.eidosResult && (
                      <span className={report.eidosResult.decision === 'match' ? 'badge-green' : report.eidosResult.decision === 'no_match' ? 'badge-red' : 'badge-gray'}>
                        {report.eidosResult.decision === 'match' ? 'Match' : report.eidosResult.decision === 'no_match' ? 'No Match' : 'Inconclusive'}
                      </span>
                    )}
                  </div>
                  {report.eidosResult && (
                    <>
                      <div className="mb-3">
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-gray-500">Similarity Score</span>
                          <span className="font-bold text-[#17251a]">{(report.eidosResult.score * 100).toFixed(0)}%</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div className={`h-2 rounded-full ${report.eidosResult.decision === 'match' ? 'bg-[#006e0c]' : 'bg-[#d94242]'}`} style={{ width: `${Math.min(100, report.eidosResult.score * 100)}%` }} />
                        </div>
                      </div>
                      <p className="text-xs text-gray-500">{report.eidosResult.message}</p>
                    </>
                  )}
                </div>

                {/* Aletheia */}
                <div className="bg-[#f5f7f3] rounded-xl p-4">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">Aletheia – AI Detection</p>
                    {report.aletheiaResult && (
                      <span className={report.aletheiaResult.verdict === 'real' ? 'badge-green' : report.aletheiaResult.verdict === 'fake' ? 'badge-red' : 'badge-gray'}>
                        {report.aletheiaResult.verdict}
                      </span>
                    )}
                  </div>
                  {report.aletheiaResult && (
                    <>
                      <div className="mb-3">
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-gray-500">Authenticity Score</span>
                          <span className="font-bold text-[#17251a]">{(report.aletheiaResult.score * 100).toFixed(0)}%</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div className={`h-2 rounded-full ${report.aletheiaResult.verdict === 'real' ? 'bg-[#006e0c]' : 'bg-[#d94242]'}`} style={{ width: `${Math.min(100, report.aletheiaResult.score * 100)}%` }} />
                        </div>
                      </div>
                      <p className="text-xs text-gray-500">{report.aletheiaResult.message}</p>
                    </>
                  )}
                </div>
              </div>

              {/* Combined Assessment */}
              <div className={`mt-4 rounded-xl p-4 flex items-center gap-3 ${asmCfg.bg}`}>
                <span className={asmCfg.color}>{asmCfg.icon}</span>
                <div>
                  <p className={`font-semibold text-sm ${asmCfg.color}`}>Voice Authenticity Assessment: {asmCfg.label}</p>
                  <p className="text-xs text-gray-500 mt-0.5">This assesses voice authenticity only. The officer must independently verify the incident.</p>
                </div>
              </div>
            </div>

            {/* Action History */}
            {report.actions && report.actions.length > 0 && (
              <div className="card">
                <h3 className="font-semibold text-[#17251a] mb-4">Review History</h3>
                <div className="space-y-3">
                  {report.actions.map((a, i) => (
                    <div key={i} className="flex gap-3 text-sm">
                      <div className="w-7 h-7 bg-[#e8f3e8] rounded-full flex items-center justify-center shrink-0 mt-0.5">
                        <CheckCircle className="w-3.5 h-3.5 text-[#006e0c]" />
                      </div>
                      <div>
                        <p className="font-semibold text-[#17251a]">{a.action} <span className="font-normal text-gray-400">by {a.officerName}</span></p>
                        {a.remarks && <p className="text-gray-500 text-xs mt-0.5">{a.remarks}</p>}
                        <p className="text-xs text-gray-300 mt-0.5">{new Date(a.timestamp).toLocaleString('en-IN')}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right col – Officer Actions */}
          <div className="space-y-5">
            <div className="card">
              <h3 className="font-semibold text-[#17251a] mb-4 flex items-center gap-2"><Shield className="w-4 h-4 text-[#006e0c]" /> Officer Actions</h3>
              <div className="space-y-2">
                {officerActionsList.map(({ key, icon, cls }) => (
                  <button key={key} disabled={savingAction} onClick={() => handleAction(key)} className={`${cls} w-full justify-start text-sm py-2.5 px-4`}>
                    {icon} {key}
                  </button>
                ))}
              </div>
              <div className="mt-4">
                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5 block">Add Remarks</label>
                <textarea
                  rows={3} placeholder="Officer remarks…"
                  value={remarks} onChange={e => setRemarks(e.target.value)}
                  className="resize-none text-sm"
                />
              </div>
            </div>

            <div className="p-4 bg-amber-50 rounded-xl border border-amber-100">
              <p className="text-xs text-amber-700 font-semibold mb-1 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" /> Important
              </p>
              <p className="text-xs text-amber-600 leading-relaxed">
                AI verification assesses <strong>voice authenticity only</strong>. Even when both checks pass, the incident remains unconfirmed until an officer independently verifies it. Never discard emergency reports based solely on AI results.
              </p>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}
