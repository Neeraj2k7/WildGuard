// Robust in-browser Audio Recorder with PCM 16-bit Mono WAV conversion & Silence Detection

export interface AudioAnalysis {
  blob: Blob
  rms: number
  peak: number
  isSilent: boolean
  duration: number
}

export async function convertBlobToWav(blob: Blob): Promise<AudioAnalysis> {
  const AudioCtx = window.AudioContext || (window as any).webkitAudioContext
  if (!AudioCtx) {
    return { blob, rms: 0.1, peak: 0.5, isSilent: false, duration: 0 }
  }
  const ctx = new AudioCtx()
  try {
    const arrayBuffer = await blob.arrayBuffer()
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer)
    return encodeAudioBufferToWav(audioBuffer)
  } finally {
    if (ctx.state !== 'closed') {
      ctx.close().catch(() => {})
    }
  }
}

export function encodeAudioBufferToWav(audioBuffer: AudioBuffer): AudioAnalysis {
  const length = audioBuffer.length
  const sampleRate = audioBuffer.sampleRate
  const monoSamples = new Float32Array(length)
  const numInputChannels = audioBuffer.numberOfChannels

  if (numInputChannels === 1) {
    monoSamples.set(audioBuffer.getChannelData(0))
  } else {
    const left = audioBuffer.getChannelData(0)
    const right = audioBuffer.getChannelData(1)
    for (let i = 0; i < length; i++) {
      monoSamples[i] = (left[i] + right[i]) / 2
    }
  }

  // Calculate RMS and Peak amplitude
  let sumSquares = 0
  let peak = 0
  for (let i = 0; i < length; i++) {
    const abs = Math.abs(monoSamples[i])
    if (abs > peak) peak = abs
    sumSquares += monoSamples[i] * monoSamples[i]
  }
  const rms = length > 0 ? Math.sqrt(sumSquares / length) : 0
  // Detect silence (less than 0.005 RMS amplitude indicates dead mic or zero input)
  const isSilent = rms < 0.005 || peak < 0.01
  const duration = length / sampleRate

  const buffer = new ArrayBuffer(44 + length * 2)
  const view = new DataView(buffer)

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i))
    }
  }

  writeString(0, 'RIFF')
  view.setUint32(4, 36 + length * 2, true)
  writeString(8, 'WAVE')
  writeString(12, 'fmt ')
  view.setUint32(16, 16, true) // Subchunk1Size (16 for PCM)
  view.setUint16(20, 1, true) // AudioFormat (1 for PCM)
  view.setUint16(22, 1, true) // NumChannels (1 = Mono)
  view.setUint32(24, sampleRate, true) // SampleRate
  view.setUint32(28, sampleRate * 2, true) // ByteRate (SampleRate * 1 * 2)
  view.setUint16(32, 2, true) // BlockAlign (1 * 16/8)
  view.setUint16(34, 16, true) // BitsPerSample (16 bits)
  writeString(36, 'data')
  view.setUint32(40, length * 2, true)

  let offset = 44
  for (let i = 0; i < length; i++) {
    const s = Math.max(-1, Math.min(1, monoSamples[i]))
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true)
    offset += 2
  }

  return {
    blob: new Blob([buffer], { type: 'audio/wav' }),
    rms,
    peak,
    isSilent,
    duration,
  }
}

export class WavRecorder {
  private mediaRecorder: MediaRecorder | null = null
  private mediaStream: MediaStream | null = null
  private chunks: Blob[] = []

  async start(deviceId?: string): Promise<MediaStream> {
    this.chunks = []
    const constraints: MediaStreamConstraints = {
      audio: deviceId ? { deviceId: { exact: deviceId } } : true,
    }
    this.mediaStream = await navigator.mediaDevices.getUserMedia(constraints)

    let mimeType = ''
    if (typeof MediaRecorder !== 'undefined') {
      if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
        mimeType = 'audio/webm;codecs=opus'
      } else if (MediaRecorder.isTypeSupported('audio/webm')) {
        mimeType = 'audio/webm'
      } else if (MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')) {
        mimeType = 'audio/ogg;codecs=opus'
      } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
        mimeType = 'audio/mp4'
      }
    }

    const recorder = mimeType ? new MediaRecorder(this.mediaStream, { mimeType }) : new MediaRecorder(this.mediaStream)
    this.mediaRecorder = recorder

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        this.chunks.push(e.data)
      }
    }

    recorder.start(100)
    return this.mediaStream
  }

  async stop(): Promise<AudioAnalysis> {
    return new Promise((resolve) => {
      if (!this.mediaRecorder || this.mediaRecorder.state === 'inactive') {
        if (this.mediaStream) {
          this.mediaStream.getTracks().forEach((t) => t.stop())
          this.mediaStream = null
        }
        resolve({
          blob: new Blob([], { type: 'audio/wav' }),
          rms: 0,
          peak: 0,
          isSilent: true,
          duration: 0,
        })
        return
      }

      this.mediaRecorder.onstop = async () => {
        if (this.mediaStream) {
          this.mediaStream.getTracks().forEach((t) => t.stop())
          this.mediaStream = null
        }
        try {
          const rawBlob = new Blob(this.chunks, { type: this.mediaRecorder?.mimeType || 'audio/webm' })
          const analysis = await convertBlobToWav(rawBlob)
          resolve(analysis)
        } catch (err) {
          console.warn('WAV conversion fallback:', err)
          resolve({
            blob: new Blob(this.chunks, { type: 'audio/wav' }),
            rms: 0.05,
            peak: 0.1,
            isSilent: false,
            duration: 0,
          })
        }
      }

      this.mediaRecorder.stop()
    })
  }
}
