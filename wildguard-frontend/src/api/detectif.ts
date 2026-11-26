import axios from 'axios'
import type { IncidentReport, Ranger } from '../types'

const api = axios.create({ baseURL: '/api' })

export async function fetchHealth() {
  const { data } = await api.get('/health')
  return data as { status: string; api_configured: boolean; demo_mode: boolean; auto_verify: boolean }
}

export async function fetchRadioDevices() {
  const { data } = await api.get('/radio/devices')
  return data as { available: boolean; inputs: { index: number; name: string; channels: number; sample_rate: number }[]; error?: string }
}

export async function fetchReports(): Promise<IncidentReport[]> {
  const { data } = await api.get('/reports')
  return data
}

export async function fetchReport(id: string): Promise<IncidentReport> {
  const { data } = await api.get(`/reports/${id}`)
  return data
}

export async function submitTestAudioReport(formData: FormData): Promise<IncidentReport> {
  const { data } = await api.post('/reports', formData)
  return data
}

export async function manualVerifyReport(reportId: string): Promise<IncidentReport> {
  const { data } = await api.post(`/reports/${reportId}/verify`)
  return data
}

export async function submitOfficerReview(
  reportId: string,
  officerId: string,
  officerName: string,
  action: string,
  remarks: string
): Promise<IncidentReport> {
  const form = new FormData()
  form.append('officer_id', officerId)
  form.append('officer_name', officerName)
  form.append('action', action)
  form.append('remarks', remarks)
  const { data } = await api.post(`/reports/${reportId}/review`, form)
  return data
}

export async function fetchRangers(): Promise<Ranger[]> {
  const { data } = await api.get('/rangers')
  return data
}

export async function createRanger(payload: { name: string; badge: string; zone: string; phone: string; email: string }) {
  const form = new FormData()
  form.append('name', payload.name)
  form.append('badge', payload.badge)
  form.append('zone', payload.zone)
  form.append('phone', payload.phone)
  form.append('email', payload.email)
  const { data } = await api.post('/rangers', form)
  return data
}

export async function enrollVoice(rangerId: string, audioBlob: Blob, filename = 'enroll.wav') {
  const form = new FormData()
  form.append('ranger_id', rangerId)
  form.append('audio', audioBlob, filename)
  const { data } = await api.post('/enroll', form)
  return data
}
