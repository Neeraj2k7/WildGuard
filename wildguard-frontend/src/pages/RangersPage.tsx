import { useState, useEffect, useRef } from 'react'
import { Plus, X, Shield, Upload, Loader2 } from 'lucide-react'
import DashboardLayout from '../components/DashboardLayout'
import { fetchRangers, createRanger, enrollVoice } from '../api/detectif'
import type { Ranger } from '../types'

export default function RangersPage() {
  const [rangers, setRangers] = useState<Ranger[]>([])
  const [showAdd, setShowAdd] = useState(false)
  const [enrollingId, setEnrollingId] = useState<string | null>(null)
  const [form, setForm] = useState({ name: '', badge: '', zone: '', phone: '', email: '' })
  const fileInputRef = useRef<HTMLInputElement>(null)
  const targetRangerRef = useRef<string | null>(null)

  const loadRangers = () => {
    fetchRangers().then(setRangers).catch(() => {})
  }

  useEffect(() => { loadRangers() }, [])

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createRanger(form)
      loadRangers()
      setShowAdd(false)
      setForm({ name: '', badge: '', zone: '', phone: '', email: '' })
    } catch (err: any) {
      alert(err?.response?.data?.detail || 'Failed to register ranger.')
    }
  }

  const triggerEnrollUpload = (rangerId: string) => {
    targetRangerRef.current = rangerId
    fileInputRef.current?.click()
  }

  const handleEnrollFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    const rangerId = targetRangerRef.current
    if (!file || !rangerId) return
    setEnrollingId(rangerId)
    try {
      await enrollVoice(rangerId, file, file.name)
      loadRangers()
    } catch (err: any) {
      alert(err?.response?.data?.detail || 'Eidos voice enrolment failed.')
    } finally {
      setEnrollingId(null)
      e.target.value = ''
    }
  }

  return (
    <DashboardLayout>
      <div className="p-8">
        <input ref={fileInputRef} type="file" accept="audio/*" className="hidden" onChange={handleEnrollFile} />

        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-[#17251a]">Rangers</h1>
            <p className="text-sm text-gray-500 mt-1">{rangers.length} registered · {rangers.filter(r => r.enrolledVoice).length} voice enrolled with Eidos</p>
          </div>
          <button onClick={() => setShowAdd(true)} className="btn-primary"><Plus className="w-4 h-4" /> Add Ranger</button>
        </div>

        {showAdd && (
          <div className="card mb-6 border border-[#006e0c]/20">
            <h3 className="font-semibold text-[#17251a] mb-4 flex items-center gap-2"><Plus className="w-4 h-4 text-[#006e0c]" /> Register New Ranger</h3>
            <form onSubmit={handleAdd} className="grid md:grid-cols-3 gap-4">
              <div><label className="text-xs font-semibold text-gray-500 uppercase mb-1 block">Full Name *</label><input type="text" placeholder="Name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required /></div>
              <div><label className="text-xs font-semibold text-gray-500 uppercase mb-1 block">Badge ID *</label><input type="text" placeholder="WG-XXXX" value={form.badge} onChange={e => setForm({ ...form, badge: e.target.value })} required /></div>
              <div><label className="text-xs font-semibold text-gray-500 uppercase mb-1 block">Zone *</label><input type="text" placeholder="Zone A – North" value={form.zone} onChange={e => setForm({ ...form, zone: e.target.value })} required /></div>
              <div><label className="text-xs font-semibold text-gray-500 uppercase mb-1 block">Phone</label><input type="text" placeholder="+91-" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></div>
              <div><label className="text-xs font-semibold text-gray-500 uppercase mb-1 block">Email</label><input type="email" placeholder="ranger@wildguard.in" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></div>
              <div className="flex items-end gap-2">
                <button type="submit" className="btn-primary flex-1 justify-center">Register</button>
                <button type="button" onClick={() => setShowAdd(false)} className="btn-secondary px-3 py-3"><X className="w-4 h-4" /></button>
              </div>
            </form>
          </div>
        )}

        <div className="grid md:grid-cols-2 gap-5">
          {rangers.map(r => (
            <div key={r.id} className="card hover:shadow-md transition-shadow">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 bg-[#e8f3e8] rounded-xl flex items-center justify-center shrink-0">
                  <Shield className="w-6 h-6 text-[#006e0c]" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-semibold text-[#17251a]">{r.name}</p>
                    <span className="badge-green text-xs">{r.badge}</span>
                    {r.enrolledVoice ? <span className="badge-green">Voice Enrolled</span> : <span className="badge-yellow">Not Enrolled</span>}
                  </div>
                  <p className="text-sm text-gray-500 mt-0.5">{r.zone}</p>
                  <div className="flex items-center gap-4 mt-2 text-xs text-gray-400">
                    <span>{r.phone}</span>
                    <span>{r.email}</span>
                  </div>
                  <div className="flex items-center gap-4 mt-2 text-xs text-gray-400">
                    <span>ID: {r.id}</span>
                    <span>{r.reportsCount} reports</span>
                    {r.enrolledAt && <span>Enrolled {r.enrolledAt}</span>}
                  </div>
                </div>
              </div>
              <div className="mt-4 pt-4 border-t border-gray-100 flex gap-2">
                <button
                  disabled={enrollingId === r.id}
                  onClick={() => triggerEnrollUpload(r.id)}
                  className="text-xs flex items-center gap-1.5 px-3 py-2 rounded-lg font-medium transition-all bg-[#e8f3e8] text-[#006e0c] hover:bg-[#d0e8d0]"
                >
                  {enrollingId === r.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  {r.enrolledVoice ? 'Re-enroll Voice Sample (Eidos)' : 'Upload Voice Sample (Eidos)'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </DashboardLayout>
  )
}
