import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Leaf, Radio, MapPin, Clock, LogOut, User, FileText,
  Wifi, WifiOff, CheckCircle, AlertTriangle, Shield, RefreshCw,
  Upload, FileAudio, Loader2, Mic, Volume2, VolumeX,
  RotateCcw, Square
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { fetchReports, fetchRadioDevices, submitTestAudioReport } from '../api/detectif'
import { WavRecorder } from '../utils/wavRecorder'
import type { IncidentReport } from '../types'

const incidentTypes = [
  'Poaching Attempt', 'Illegal Logging', 'Forest Fire', 'Wildlife Injury',
  'Encroachment', 'Illegal Mining', 'Drought Stress', 'Other'
]

export default function RangerPortal() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [reports, setReports] = useState<IncidentReport[]>([])
  const [radioInputs, setRadioInputs] = useState<{ index: number; name: string }[]>([])
  const [loading, setLoading] = useState(true)
  const [isOnline, setIsOnline] = useState(navigator.onLine)

  // Test Audio Upload state
  const [audioFile, setAudioFile] = useState<File | null>(null)
  const [audioPreview, setAudioPreview] = useState<string | null>(null)
  const [incidentType, setIncidentType] = useState('Poaching Attempt')
  const [priority, setPriority] = useState<'low' | 'medium' | 'high' | 'critical'>('high')
  const [location, setLocation] = useState('Grid 24N – Northern Boundary')
  const [description, setDescription] = useState('Test audio upload for Detectif.ai voice verification.')
  const [autoVerify, setAutoVerify] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  // Method 3: In-Browser Walkie-Talkie (PTT Voice Recorder) state
  const [isRecording, setIsRecording] = useState(false)
  const [recordDuration, setRecordDuration] = useState(0)
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null)
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null)
  const [sfxEnabled, setSfxEnabled] = useState(true)
  const [micError, setMicError] = useState<string | null>(null)
  const [pttMode, setPttMode] = useState<'toggle' | 'hold'>('toggle')
  const [liveVolume, setLiveVolume] = useState<number>(0)
  const [isSilentAudio, setIsSilentAudio] = useState<boolean>(false)

  const [pttIncidentType, setPttIncidentType] = useState('Poaching Attempt')
  const [pttPriority, setPttPriority] = useState<'low' | 'medium' | 'high' | 'critical'>('high')
  const [pttLocation, setPttLocation] = useState('Grid 24N – Northern Boundary')
  const [pttDescription, setPttDescription] = useState('Walkie-talkie field transmission captured via Web PTT.')
  const [pttAutoVerify, setPttAutoVerify] = useState(true)
  const [pttTransmitting, setPttTransmitting] = useState(false)
  const [pttSuccess, setPttSuccess] = useState<string | null>(null)

  const wavRecorderRef = useRef<WavRecorder | null>(null)
  const timerRef = useRef<any>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const animFrameRef = useRef<number | null>(null)

  // Realistic Walkie-Talkie Roger Beep & Chirp Sound Effects via Web Audio API
  const playWalkieTalkieBeep = (type: 'start' | 'stop') => {
    if (!sfxEnabled) return
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext
      if (!AudioCtx) return
      const ctx = new AudioCtx()
      if (type === 'start') {
        // VHF Mic Key Chirp (800Hz -> 1300Hz burst)
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'sawtooth'
        osc.frequency.setValueAtTime(750, ctx.currentTime)
        osc.frequency.exponentialRampToValueAtTime(1300, ctx.currentTime + 0.07)
        gain.gain.setValueAtTime(0.12, ctx.currentTime)
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.07)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(ctx.currentTime)
        osc.stop(ctx.currentTime + 0.07)
      } else {
        // Classic Baofeng / Motorola Dual-Tone Roger Beep (1150Hz followed by 880Hz)
        const osc1 = ctx.createOscillator()
        const gain1 = ctx.createGain()
        osc1.type = 'sine'
        osc1.frequency.setValueAtTime(1150, ctx.currentTime)
        gain1.gain.setValueAtTime(0.12, ctx.currentTime)
        gain1.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.11)
        osc1.connect(gain1)
        gain1.connect(ctx.destination)
        osc1.start(ctx.currentTime)
        osc1.stop(ctx.currentTime + 0.11)

        const osc2 = ctx.createOscillator()
        const gain2 = ctx.createGain()
        osc2.type = 'sine'
        osc2.frequency.setValueAtTime(880, ctx.currentTime + 0.11)
        gain2.gain.setValueAtTime(0.12, ctx.currentTime + 0.11)
        gain2.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.25)
        osc2.connect(gain2)
        gain2.connect(ctx.destination)
        osc2.start(ctx.currentTime + 0.11)
        osc2.stop(ctx.currentTime + 0.25)
      }
    } catch {
      // Audio context restricted or unavailable
    }
  }

  // Start in-browser Walkie-Talkie recording using PCM 16-bit WAV with live VU Meter
  const startRecording = async () => {
    if (isRecording) return
    setMicError(null)
    setPttSuccess(null)
    setIsSilentAudio(false)
    setLiveVolume(0)
    try {
      const recorder = new WavRecorder()
      wavRecorderRef.current = recorder
      const stream = await recorder.start()

      // Setup Web Audio AnalyserNode for Live VU Meter
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext
        if (AudioCtx) {
          const actx = new AudioCtx()
          audioCtxRef.current = actx
          const source = actx.createMediaStreamSource(stream)
          const analyser = actx.createAnalyser()
          analyser.fftSize = 256
          source.connect(analyser)

          const pcmData = new Uint8Array(analyser.frequencyBinCount)
          const checkVolume = () => {
            if (!analyser) return
            analyser.getByteFrequencyData(pcmData)
            let sum = 0
            for (let i = 0; i < pcmData.length; i++) sum += pcmData[i]
            const avg = sum / pcmData.length
            setLiveVolume(Math.min(100, Math.round((avg / 64) * 100)))
            animFrameRef.current = requestAnimationFrame(checkVolume)
          }
          animFrameRef.current = requestAnimationFrame(checkVolume)
        }
      } catch {
        // VU meter non-critical
      }

      setIsRecording(true)
      setRecordDuration(0)
      playWalkieTalkieBeep('start')

      const startTime = Date.now()
      timerRef.current = setInterval(() => {
        setRecordDuration(Math.floor((Date.now() - startTime) / 1000))
      }, 250)
    } catch (err: any) {
      setMicError(err?.message || 'Microphone access denied or not available. Please allow mic permissions in your browser.')
      setIsRecording(false)
      wavRecorderRef.current = null
    }
  }

  // Stop in-browser Walkie-Talkie recording and produce PCM WAV Blob
  const stopRecording = async () => {
    if (!isRecording) return
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current)
      animFrameRef.current = null
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      audioCtxRef.current.close().catch(() => {})
      audioCtxRef.current = null
    }
    setLiveVolume(0)

    try {
      if (wavRecorderRef.current) {
        const analysis = await wavRecorderRef.current.stop()
        wavRecorderRef.current = null
        if (analysis && analysis.blob && analysis.blob.size > 0) {
          setRecordedBlob(analysis.blob)
          setRecordedAudioUrl(URL.createObjectURL(analysis.blob))
          setIsSilentAudio(analysis.isSilent)
          if (analysis.isSilent) {
            setMicError('Warning: The microphone recorded near-silent audio. Please speak louder, check Windows microphone volume, or click "Load Sample Voice (Testing)" below.')
          }
        }
      }
    } catch (err: any) {
      setMicError(err?.message || 'Error processing recorded audio.')
    } finally {
      setIsRecording(false)
      playWalkieTalkieBeep('stop')
    }
  }

  // Reset current recorded PTT audio
  const handleResetRecording = () => {
    setRecordedBlob(null)
    setRecordedAudioUrl(null)
    setRecordDuration(0)
    setMicError(null)
    setIsSilentAudio(false)
    setLiveVolume(0)
  }

  // Load sample voice (for instant testing without microphone hardware)
  const handleLoadSampleVoice = async () => {
    try {
      setMicError(null)
      setPttSuccess(null)
      setIsSilentAudio(false)
      const res = await fetch('/api/audio/RPT-2026-04655_poornima.mp3')
      if (!res.ok) throw new Error('Could not fetch sample voice from server.')
      const blob = await res.blob()
      setRecordedBlob(blob)
      setRecordedAudioUrl(URL.createObjectURL(blob))
      setRecordDuration(5)
    } catch (err: any) {
      setMicError('Error loading sample audio: ' + err.message)
    }
  }

  // Transmit recorded PTT report to backend API
  const handlePttTransmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    if (!recordedBlob) {
      setMicError('Please record your voice message first using the Walkie-Talkie PTT button.')
      return
    }
    setPttTransmitting(true)
    setPttSuccess(null)
    setMicError(null)
    try {
      const fileName = `ptt_radio_${Date.now()}.wav`
      const file = new File([recordedBlob], fileName, { type: 'audio/wav' })

      const fd = new FormData()
      fd.append('ranger_id', user?.rangerId || user?.id || 'R001')
      fd.append('ranger_name', user?.name || 'Arjun Mehra')
      fd.append('incident_type', pttIncidentType)
      fd.append('description', pttDescription)
      fd.append('location', pttLocation)
      fd.append('priority', pttPriority)
      fd.append('source', 'web_ptt_radio')
      fd.append('radio_channel', 'VHF CH-04 (Web PTT)')
      fd.append('auto_verify', String(pttAutoVerify))
      fd.append('audio', file, file.name)

      const created = await submitTestAudioReport(fd)
      setPttSuccess(`✓ Successfully transmitted ${created.id} (${pttAutoVerify ? 'Auto-verified via Detectif.ai' : 'Pending manual check in Control Room'})`)
      setRecordedBlob(null)
      setRecordedAudioUrl(null)
      setRecordDuration(0)
      await loadData()
    } catch (err: any) {
      alert(err?.response?.data?.detail || 'Transmission failed.')
    } finally {
      setPttTransmitting(false)
    }
  }

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
      if (wavRecorderRef.current) {
        try {
          wavRecorderRef.current.stop()
        } catch {}
      }
    }
  }, [])

  const loadData = async () => {
    try {
      const [rpts, devs] = await Promise.all([fetchReports(), fetchRadioDevices()])
      setReports(rpts.filter(r => r.rangerId === (user?.rangerId || user?.id)))
      setRadioInputs(devs.inputs || [])
    } catch {
      // keep existing state if backend momentarily unreachable
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
    const interval = setInterval(loadData, 5000)
    const on = () => setIsOnline(true)
    const off = () => setIsOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      clearInterval(interval)
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [user])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setAudioFile(file)
    setAudioPreview(URL.createObjectURL(file))
    setUploadSuccess(null)
  }

  const handleTestUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!audioFile) {
      alert('Please select an audio file to upload.')
      return
    }
    setUploading(true)
    setUploadSuccess(null)
    try {
      const fd = new FormData()
      fd.append('ranger_id', user?.rangerId || user?.id || 'R001')
      fd.append('ranger_name', user?.name || 'Arjun Mehra')
      fd.append('incident_type', incidentType)
      fd.append('description', description)
      fd.append('location', location)
      fd.append('priority', priority)
      fd.append('source', 'test_upload')
      fd.append('radio_channel', 'Test Audio Upload')
      fd.append('auto_verify', String(autoVerify))
      fd.append('audio', audioFile, audioFile.name)

      const created = await submitTestAudioReport(fd)
      setUploadSuccess(`Uploaded ${created.id} (${autoVerify ? 'Auto-verified via Detectif.ai' : 'Pending manual API check in Control Room'})`)
      setAudioFile(null)
      setAudioPreview(null)
      await loadData()
    } catch (err: any) {
      alert(err?.response?.data?.detail || 'Upload failed.')
    } finally {
      setUploading(false)
    }
  }

  const statusColor = (s: string) => ({
    pending: 'badge-yellow', under_investigation: 'badge-yellow', confirmed: 'badge-green', unverified: 'badge-red'
  }[s] || 'badge-gray')

  const priorityColor = (p: string) => ({
    critical: 'badge-red', high: 'badge-yellow', medium: 'badge-gray', low: 'badge-green'
  }[p] || 'badge-gray')

  return (
    <div className="min-h-screen bg-[#f5f7f3]">
      {/* Header */}
      <header className="bg-white border-b border-gray-100 sticky top-0 z-40">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-[#006e0c] rounded-xl flex items-center justify-center">
              <Leaf className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="font-bold text-[#17251a]">WildGuard</span>
              <span className="ml-2 text-xs text-gray-400">Ranger Field Portal</span>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className={`flex items-center gap-1.5 text-xs font-medium ${isOnline ? 'text-[#006e0c]' : 'text-amber-600'}`}>
              {isOnline ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
              {isOnline ? 'Backend Connected' : 'Offline'}
            </div>
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <User className="w-4 h-4" /> {user?.name}
              <span className="badge-green">{user?.badge}</span>
            </div>
            <button onClick={() => { logout(); navigate('/') }} className="text-gray-400 hover:text-red-500 transition-colors">
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-6 py-8 space-y-6">
        {/* Walkie-Talkie Submission Notice */}
        <div className="card border border-[#006e0c]/20 bg-white">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 bg-[#e8f3e8] rounded-2xl flex items-center justify-center shrink-0">
              <Radio className="w-6 h-6 text-[#006e0c]" />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h2 className="text-lg font-bold text-[#17251a] flex items-center gap-2">
                  Walkie-Talkie Radio Reporting Active
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-gray-100 text-gray-700 font-semibold border border-gray-200">
                    METHOD 1 · RADIO HARDWARE
                  </span>
                </h2>
                <span className="badge-green">VHF CH-04 · 156.2 MHz</span>
              </div>
              <p className="text-sm text-gray-600 mt-1">
                Field incident reports are transmitted via <strong>walkie-talkie</strong> and automatically verified by Eidos &amp; Aletheia.
              </p>

              <div className="mt-4 bg-[#f5f7f3] rounded-xl p-3 text-xs text-gray-600 flex flex-wrap items-center gap-2 font-mono">
                <span className="px-2 py-1 bg-white rounded border border-gray-200">Walkie-Talkie</span>
                <span>→</span>
                <span className="px-2 py-1 bg-white rounded border border-gray-200">Radio Receiver</span>
                <span>→</span>
                <span className="px-2 py-1 bg-white rounded border border-gray-200">Audio Interface</span>
                <span>→</span>
                <span className="px-2 py-1 bg-white rounded border border-gray-200">Python Capture</span>
                <span>→</span>
                <span className="px-2 py-1 bg-[#e8f3e8] text-[#006e0c] rounded border border-[#006e0c]/20 font-semibold">Auto-Verified</span>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-gray-500">
                <span className="flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-[#006e0c]" />
                  Audio Interfaces Detected: <strong>{radioInputs.length}</strong>
                  {radioInputs.length > 0 && ` (${radioInputs[0].name})`}
                </span>
                <span className="text-gray-400">
                  CLI: <code className="bg-gray-100 px-1.5 py-0.5 rounded">python radio_capture.py --ptt --ranger {user?.rangerId || 'R001'}</code>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Test Audio Upload Card */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-[#17251a] flex items-center gap-2">
              <Upload className="w-4 h-4 text-[#006e0c]" /> Test Audio Upload
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-gray-100 text-gray-700 font-semibold border border-gray-200">
                METHOD 2 · FILE UPLOAD
              </span>
            </h3>
            <span className="badge-yellow">For API &amp; Pipeline Testing</span>
          </div>

          <form onSubmit={handleTestUpload} className="grid md:grid-cols-2 gap-5">
            <div>
              <div
                onClick={() => fileRef.current?.click()}
                className="border-2 border-dashed border-gray-200 rounded-xl p-6 text-center cursor-pointer hover:border-[#006e0c] transition-colors"
              >
                <FileAudio className="w-9 h-9 text-gray-300 mx-auto mb-2" />
                <p className="text-sm font-medium text-gray-600">
                  {audioFile ? audioFile.name : 'Click to select audio file'}
                </p>
                <p className="text-xs text-gray-400 mt-1">WAV, MP3, OGG, WebM (min 3s for Eidos)</p>
              </div>
              <input ref={fileRef} type="file" accept="audio/*" className="hidden" onChange={handleFileChange} />

              {audioPreview && (
                <div className="mt-3 bg-[#f5f7f3] rounded-xl p-3">
                  <audio controls src={audioPreview} className="w-full h-9" />
                </div>
              )}

              <label className="mt-4 flex items-center gap-2 text-xs text-gray-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoVerify}
                  onChange={e => setAutoVerify(e.target.checked)}
                  className="rounded border-gray-300 text-[#006e0c] focus:ring-[#006e0c]"
                />
                Automatically run Eidos + Aletheia on upload (uncheck to test Manual Check in Control Room)
              </label>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase mb-1 block">Incident Type</label>
                  <select value={incidentType} onChange={e => setIncidentType(e.target.value)}>
                    {incidentTypes.map(t => <option key={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase mb-1 block">Priority</label>
                  <select value={priority} onChange={e => setPriority(e.target.value as any)}>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase mb-1 block">Location</label>
                <input type="text" value={location} onChange={e => setLocation(e.target.value)} />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase mb-1 block">Description</label>
                <textarea rows={2} value={description} onChange={e => setDescription(e.target.value)} className="resize-none" />
              </div>
              <button type="submit" disabled={uploading} className="btn-primary w-full justify-center">
                {uploading ? <><Loader2 className="w-4 h-4 animate-spin" /> Uploading &amp; Calling API…</> : <><Upload className="w-4 h-4" /> Upload Test Audio</>}
              </button>
              {uploadSuccess && (
                <p className="text-xs text-[#006e0c] bg-[#e8f3e8] px-3 py-2 rounded-lg font-medium">{uploadSuccess}</p>
              )}
            </div>
          </form>
        </div>

        {/* Method 3: In-Browser Walkie-Talkie (Push-to-Talk Voice Recorder) */}
        <div className="card overflow-hidden border border-[#006e0c]/30 shadow-md p-0 bg-white">
          {/* Radio Top Banner / Status */}
          <div className="bg-[#121c14] text-white px-5 py-3 flex items-center justify-between border-b border-[#233527]">
            <div className="flex items-center gap-2">
              <Radio className="w-5 h-5 text-[#38d454]" />
              <div>
                <h3 className="font-bold text-sm tracking-wide text-white flex items-center gap-2">
                  Walkie-Talkie Push-to-Talk (Web PTT)
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#1f3623] text-[#4ae067] border border-[#38d454]/30">
                    METHOD 3
                  </span>
                </h3>
                <p className="text-[11px] text-gray-400">Direct In-Browser Voice Transmission Simulator</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSfxEnabled(!sfxEnabled)}
                className={`text-xs px-2.5 py-1 rounded-lg border transition-all flex items-center gap-1.5 ${
                  sfxEnabled
                    ? 'border-[#38d454]/40 bg-[#17291a] text-[#4ae067]'
                    : 'border-gray-700 bg-gray-800 text-gray-400'
                }`}
                title="Toggle Walkie-Talkie Roger Beep & Chirp sound effects"
              >
                {sfxEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                <span className="font-mono text-[10px]">ROGER BEEP {sfxEnabled ? 'ON' : 'OFF'}</span>
              </button>
            </div>
          </div>

          <div className="p-6">
            <div className="grid md:grid-cols-2 gap-6">
              {/* Left Column: Radio Terminal LCD & PTT Button */}
              <div className="flex flex-col justify-between space-y-4">
                {/* Tactical LCD Screen */}
                <div className="bg-[#0b140d] border-2 border-[#1e3822] rounded-xl p-4 text-emerald-400 font-mono relative overflow-hidden shadow-inner">
                  <div className="flex items-center justify-between text-xs border-b border-[#1b3320] pb-2 mb-3">
                    <span className="text-gray-400 tracking-wider">CH-04 · 156.200 MHz VHF</span>
                    <span className={`flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-bold ${
                      isRecording
                        ? 'bg-red-950/80 text-red-400 border border-red-500/50 animate-pulse'
                        : recordedBlob
                        ? 'bg-[#18311e] text-[#4ae067] border border-[#38d454]/30'
                        : 'bg-[#152418] text-amber-400 border border-amber-500/30'
                    }`}>
                      <span className={`w-2 h-2 rounded-full ${
                        isRecording ? 'bg-red-500 animate-ping' : recordedBlob ? 'bg-[#38d454]' : 'bg-amber-400'
                      }`} />
                      {isRecording ? 'TRANSMITTING (TX)' : recordedBlob ? 'MESSAGE READY' : 'STANDBY (RX)'}
                    </span>
                  </div>

                  {/* LCD Main Readout */}
                  <div className="flex items-center justify-between my-2">
                    <div>
                      <p className="text-[10px] text-gray-500 uppercase">TRANSMISSION DURATION</p>
                      <p className="text-3xl font-bold tracking-widest text-[#4ae067]">
                        {Math.floor(recordDuration / 60).toString().padStart(2, '0')}:
                        {(recordDuration % 60).toString().padStart(2, '0')}
                      </p>
                    </div>

                    {/* Equalizer animation / Real-time VU meter */}
                    <div className="flex flex-col items-end gap-1">
                      <div className="flex items-end gap-1 h-8">
                        {[15, 30, 45, 60, 75, 90, 100].map((level, i) => (
                          <div
                            key={i}
                            className={`w-1.5 rounded-t transition-all duration-75 ${
                              isRecording
                                ? liveVolume >= level
                                  ? 'bg-[#38d454]'
                                  : 'bg-emerald-950'
                                : recordedBlob
                                ? 'bg-[#38d454]'
                                : 'bg-emerald-950'
                            }`}
                            style={{
                              height: isRecording ? `${level}%` : recordedBlob ? '40%' : '15%'
                            }}
                          />
                        ))}
                      </div>
                      {isRecording && (
                        <span className={`text-[9px] font-mono ${liveVolume > 10 ? 'text-[#38d454]' : 'text-amber-400 animate-pulse'}`}>
                          {liveVolume > 10 ? `MIC: ${liveVolume}%` : 'MIC: SILENT'}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Requirements / Warning notice */}
                  <div className="text-[11px] pt-2 border-t border-[#1b3320] flex items-center justify-between text-gray-400">
                    <span>CALLSIGN: {user?.badge || 'CO-001'} ({user?.name || 'Ranger'})</span>
                    <span className={recordDuration > 0 && recordDuration < 3 ? 'text-amber-400 font-semibold' : 'text-gray-400'}>
                      {recordDuration > 0 && recordDuration < 3 ? '⚠ Min 3s for Eidos' : 'Eidos Min: 3s speech'}
                    </span>
                  </div>
                </div>

                {/* Microphone error display */}
                {micError && (
                  <div className="bg-red-50 border border-red-200 text-red-600 px-3 py-2 rounded-lg text-xs flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{micError}</span>
                  </div>
                )}

                {/* Tactile PTT (Push-to-Talk) Action Area */}
                <div className="space-y-3">
                  {!recordedBlob ? (
                    <div className="space-y-2">
                      {/* Mode Selector Tabs */}
                      <div className="flex items-center justify-between text-xs bg-gray-100 p-1 rounded-xl">
                        <button
                          type="button"
                          onClick={() => { if (!isRecording) setPttMode('toggle') }}
                          className={`flex-1 py-1 px-2 rounded-lg font-medium text-center transition-all ${
                            pttMode === 'toggle' ? 'bg-white text-[#006e0c] shadow-sm font-semibold' : 'text-gray-500 hover:text-gray-800'
                          }`}
                        >
                          ⏺ Click to Start / Stop
                        </button>
                        <button
                          type="button"
                          onClick={() => { if (!isRecording) setPttMode('hold') }}
                          className={`flex-1 py-1 px-2 rounded-lg font-medium text-center transition-all ${
                            pttMode === 'hold' ? 'bg-white text-[#006e0c] shadow-sm font-semibold' : 'text-gray-500 hover:text-gray-800'
                          }`}
                        >
                          🎙 Press &amp; Hold (PTT)
                        </button>
                      </div>

                      {/* Mode A: Toggle (Click to Start / Click to Stop) */}
                      {pttMode === 'toggle' && (
                        <button
                          type="button"
                          onClick={() => {
                            if (isRecording) {
                              stopRecording()
                            } else {
                              startRecording()
                            }
                          }}
                          className={`w-full py-5 px-6 rounded-2xl flex flex-col items-center justify-center gap-1.5 shadow-lg select-none transition-all duration-150 cursor-pointer active:scale-95 ${
                            isRecording
                              ? 'bg-red-600 hover:bg-red-700 text-white shadow-red-500/30 animate-pulse border-2 border-red-400'
                              : 'bg-[#006e0c] hover:bg-[#005a0a] text-white shadow-[#006e0c]/20 hover:shadow-xl border-2 border-[#38d454]/40'
                          }`}
                        >
                          <div className="flex items-center gap-2 text-base font-bold tracking-wide">
                            {isRecording ? <Square className="w-5 h-5 fill-current" /> : <Mic className="w-5 h-5" />}
                            <span>{isRecording ? 'STOP RECORDING & FINISH (ROGER)' : 'CLICK TO RECORD VOICE (PTT)'}</span>
                          </div>
                          <span className="text-[11px] opacity-80 font-normal">
                            {isRecording
                              ? 'Recording in progress... click here when finished'
                              : 'Click once to start recording your transmission'}
                          </span>
                        </button>
                      )}

                      {/* Mode B: Press & Hold (PTT) */}
                      {pttMode === 'hold' && (
                        <button
                          type="button"
                          onPointerDown={(e) => {
                            e.preventDefault()
                            startRecording()
                          }}
                          onPointerUp={(e) => {
                            e.preventDefault()
                            stopRecording()
                          }}
                          onPointerLeave={(e) => {
                            e.preventDefault()
                            if (isRecording) stopRecording()
                          }}
                          onContextMenu={(e) => e.preventDefault()}
                          className={`w-full py-5 px-6 rounded-2xl flex flex-col items-center justify-center gap-1.5 shadow-lg select-none transition-all duration-150 cursor-pointer active:scale-95 touch-none ${
                            isRecording
                              ? 'bg-red-600 text-white shadow-red-500/30 animate-pulse border-2 border-red-400'
                              : 'bg-[#006e0c] hover:bg-[#005a0a] text-white shadow-[#006e0c]/20 hover:shadow-xl border-2 border-[#38d454]/40'
                          }`}
                        >
                          <div className="flex items-center gap-2 text-base font-bold tracking-wide">
                            {isRecording ? <Square className="w-5 h-5 fill-current" /> : <Mic className="w-5 h-5" />}
                            <span>{isRecording ? 'TRANSMITTING... RELEASE TO FINISH' : 'PRESS & HOLD TO TRANSMIT (PTT)'}</span>
                          </div>
                          <span className="text-[11px] opacity-80 font-normal">
                            {isRecording
                              ? 'Hold button while speaking, release when done'
                              : 'Hold down mouse/finger to speak, release to send'}
                          </span>
                        </button>
                      )}

                      {/* Load Sample Voice for testing without mic hardware */}
                      <button
                        type="button"
                        onClick={handleLoadSampleVoice}
                        className="w-full text-xs py-2 px-3 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 flex items-center justify-center gap-2 font-medium transition-colors"
                      >
                        <Volume2 className="w-3.5 h-3.5 text-[#006e0c]" />
                        <span>Load Demo Voice Sample (for Testing)</span>
                      </button>
                    </div>
                  ) : (
                    /* Recorded Audio Review & Actions */
                    <div className="bg-[#f5f7f3] border border-gray-200 rounded-xl p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-gray-700 flex items-center gap-1.5">
                          <CheckCircle className="w-3.5 h-3.5 text-[#006e0c]" />
                          Audio Captured ({recordDuration}s · PCM WAV)
                        </span>
                        <button
                          type="button"
                          onClick={handleResetRecording}
                          className="text-xs text-red-600 hover:text-red-700 flex items-center gap-1 hover:underline font-medium"
                        >
                          <RotateCcw className="w-3 h-3" /> Discard &amp; Re-record
                        </button>
                      </div>

                      {recordedAudioUrl && (
                        <audio controls src={recordedAudioUrl} className="w-full h-9" />
                      )}

                      {isSilentAudio && (
                        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 space-y-1">
                          <p className="font-semibold flex items-center gap-1.5 text-red-800">
                            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                            Silent Microphone Audio Detected!
                          </p>
                          <p>
                            The recording contains <strong>0 voice volume</strong>. Detectif.ai requires audible human speech and will reject this with <code>The audio is silent (422)</code>.
                          </p>
                          <p className="text-[11px] text-gray-600">
                            Check if your microphone is unmuted in Windows, or click the button below to load a real sample voice for testing.
                          </p>
                          <button
                            type="button"
                            onClick={handleLoadSampleVoice}
                            className="mt-1 px-3 py-1.5 rounded-lg bg-red-600 text-white font-medium hover:bg-red-700 text-xs flex items-center gap-1.5"
                          >
                            <Volume2 className="w-3.5 h-3.5" /> Replace with Demo Voice Sample
                          </button>
                        </div>
                      )}

                      {!isSilentAudio && recordDuration < 3 ? (
                        <p className="text-[11px] text-amber-700 bg-amber-50 p-2 rounded border border-amber-200">
                          <strong>Note:</strong> Audio is under 3 seconds. Detectif.ai Eidos requires at least 3 seconds of speech for speaker identification. You may re-record for best results.
                        </p>
                      ) : !isSilentAudio ? (
                        <p className="text-[11px] text-[#006e0c] bg-[#e8f3e8] p-2 rounded border border-[#006e0c]/20">
                          ✓ Audio meets minimum duration for Eidos voice verification.
                        </p>
                      ) : null}

                      {/* Quick Transmit Action Button in Audio Card */}
                      <button
                        type="button"
                        onClick={() => handlePttTransmit()}
                        disabled={pttTransmitting}
                        className="btn-primary w-full justify-center py-2.5 text-xs shadow-md"
                      >
                        {pttTransmitting ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" /> Transmitting &amp; Verifying via Detectif.ai…
                          </>
                        ) : (
                          <>
                            <Radio className="w-3.5 h-3.5" /> Transmit This Audio Now (VHF CH-04)
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  <label className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer select-none pt-1">
                    <input
                      type="checkbox"
                      checked={pttAutoVerify}
                      onChange={e => setPttAutoVerify(e.target.checked)}
                      className="rounded border-gray-300 text-[#006e0c] focus:ring-[#006e0c]"
                    />
                    Automatically run Eidos + Aletheia verification upon radio transmission
                  </label>
                </div>
              </div>

              {/* Right Column: Incident Report Form */}
              <form onSubmit={handlePttTransmit} className="space-y-3 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-gray-500 uppercase mb-1 block">Incident Type</label>
                      <select value={pttIncidentType} onChange={e => setPttIncidentType(e.target.value)}>
                        {incidentTypes.map(t => <option key={t}>{t}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-gray-500 uppercase mb-1 block">Priority</label>
                      <select value={pttPriority} onChange={e => setPttPriority(e.target.value as any)}>
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                        <option value="critical">Critical</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-500 uppercase mb-1 block">Location</label>
                    <input type="text" value={pttLocation} onChange={e => setPttLocation(e.target.value)} />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-500 uppercase mb-1 block">Description</label>
                    <textarea
                      rows={2}
                      value={pttDescription}
                      onChange={e => setPttDescription(e.target.value)}
                      className="resize-none"
                    />
                  </div>
                </div>

                <div className="space-y-2 pt-2">
                  <button
                    type="submit"
                    disabled={pttTransmitting}
                    className={`w-full justify-center py-3 text-sm font-semibold rounded-xl flex items-center gap-2 transition-all ${
                      pttTransmitting
                        ? 'bg-gray-300 text-gray-500 cursor-wait'
                        : recordedBlob
                        ? 'btn-primary shadow-md hover:shadow-lg'
                        : 'bg-amber-100 hover:bg-amber-200 text-amber-800 border border-amber-300 cursor-pointer'
                    }`}
                  >
                    {pttTransmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" /> Transmitting &amp; Verifying via Detectif.ai…
                      </>
                    ) : recordedBlob ? (
                      <>
                        <Radio className="w-4 h-4" /> Transmit Recorded Report (VHF CH-04)
                      </>
                    ) : (
                      <>
                        <Mic className="w-4 h-4 text-amber-600" /> Transmit Report (Record Audio First)
                      </>
                    )}
                  </button>

                  {!recordedBlob && !pttSuccess && (
                    <p className="text-[11px] text-gray-400 text-center">
                      Tip: Use the PTT button on the left to record your voice before transmitting.
                    </p>
                  )}

                  {pttSuccess && (
                    <p className="text-xs text-[#006e0c] bg-[#e8f3e8] px-3 py-2 rounded-lg font-medium border border-[#006e0c]/20">
                      {pttSuccess}
                    </p>
                  )}
                </div>
              </form>
            </div>
          </div>
        </div>

        {/* My Transmitted Reports */}
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-[#17251a] flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#006e0c]" /> Transmissions &amp; Test Uploads ({reports.length})
          </h3>
          <button onClick={loadData} className="text-xs text-[#006e0c] hover:underline flex items-center gap-1">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>

        {loading ? (
          <div className="card text-center py-12 text-gray-400">Loading transmissions…</div>
        ) : reports.length === 0 ? (
          <div className="card text-center py-12 text-gray-400">
            No transmissions recorded for {user?.name} yet.
          </div>
        ) : (
          <div className="space-y-4">
            {reports.map(r => (
              <div key={r.id} className="card space-y-3 hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="font-mono text-xs text-gray-400">{r.id}</span>
                      <span className="badge-gray">{r.radioChannel || 'Walkie-Talkie'}</span>
                      <span className={priorityColor(r.priority)}>{r.priority.toUpperCase()}</span>
                      <span className={statusColor(r.status)}>{r.status.replace('_', ' ')}</span>
                    </div>
                    <p className="font-semibold text-[#17251a]">{r.incidentType}</p>
                    <p className="text-sm text-gray-500 mt-1">{r.description}</p>
                  </div>
                  <div className="text-right shrink-0 space-y-1">
                    {r.eidosResult && (
                      <div className={r.eidosResult.decision === 'match' ? 'badge-green' : r.eidosResult.decision === 'no_match' ? 'badge-red' : 'badge-gray'}>
                        {r.eidosResult.decision === 'match' ? <CheckCircle className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
                        Eidos: {r.eidosResult.decision}
                      </div>
                    )}
                    {r.aletheiaResult && (
                      <div className={r.aletheiaResult.verdict === 'real' ? 'badge-green' : r.aletheiaResult.verdict === 'fake' ? 'badge-red' : 'badge-gray'}>
                        Aletheia: {r.aletheiaResult.verdict}
                      </div>
                    )}
                  </div>
                </div>
                {r.audioUrl && <audio controls src={r.audioUrl} className="w-full h-9" />}
                <div className="flex items-center gap-4 text-xs text-gray-400">
                  <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {r.location}</span>
                  <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {new Date(r.timestamp).toLocaleString()}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
