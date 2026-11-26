export interface IncidentReport {
  id: string
  rangerId: string
  rangerName: string
  incidentType: string
  description: string
  location: string
  latitude?: number
  longitude?: number
  priority: 'low' | 'medium' | 'high' | 'critical'
  timestamp: string
  audioUrl?: string
  source?: string
  radioChannel?: string
  status: 'pending' | 'under_investigation' | 'confirmed' | 'unverified'
  syncStatus: 'saved_offline' | 'uploading' | 'uploaded' | 'verification_pending' | 'verification_complete'
  eidosResult?: EidosResult
  aletheiaResult?: AletheiaResult
  officerRemarks?: string
  actions?: OfficerAction[]
}

export interface EidosResult {
  decision: 'match' | 'no_match' | 'inconclusive'
  score: number
  message: string
}

export interface AletheiaResult {
  verdict: 'real' | 'fake' | 'inconclusive'
  score: number
  message: string
}

export interface OfficerAction {
  action: string
  timestamp: string
  officerId: string
  officerName: string
  remarks?: string
}

export interface Ranger {
  id: string
  name: string
  badge: string
  zone: string
  phone: string
  email: string
  enrolledVoice: boolean
  enrolledAt?: string
  reportsCount: number
  status: 'active' | 'inactive'
}

export type VoiceAssessment =
  | 'checks_passed'
  | 'identity_mismatch'
  | 'possible_synthetic'
  | 'high_concern'
  | 'inconclusive'
