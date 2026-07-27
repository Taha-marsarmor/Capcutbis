import { resolvePreviewUrl } from './spotify/preview'
import type { BeatAnalysis, BeatMarker, DemoBeatPattern, MusicTrack } from '../types'

function mean(values: number[]): number {
  if (!values.length) return 0
  return values.reduce((a, b) => a + b, 0) / values.length
}

function std(values: number[], avg = mean(values)): number {
  if (!values.length) return 0
  return Math.sqrt(mean(values.map((v) => (v - avg) ** 2)))
}

/** Analyze decoded PCM for onset / beat markers. */
export function analyzeBeatsFromBuffer(buffer: AudioBuffer): BeatAnalysis {
  const channel = buffer.getChannelData(0)
  const sampleRate = buffer.sampleRate
  const duration = buffer.duration

  const hop = Math.floor(sampleRate * 0.01) // 10ms
  const windowSize = Math.floor(sampleRate * 0.04) // 40ms
  const energies: number[] = []

  for (let i = 0; i + windowSize < channel.length; i += hop) {
    let sum = 0
    for (let j = 0; j < windowSize; j++) {
      const s = channel[i + j]
      sum += s * s
    }
    energies.push(Math.sqrt(sum / windowSize))
  }

  const flux: number[] = [0]
  for (let i = 1; i < energies.length; i++) {
    flux.push(Math.max(0, energies[i] - energies[i - 1]))
  }

  const smoothWindow = 5
  const smoothed = flux.map((_, i) => {
    let s = 0
    let c = 0
    for (let k = -smoothWindow; k <= smoothWindow; k++) {
      const idx = i + k
      if (idx >= 0 && idx < flux.length) {
        s += flux[idx]
        c++
      }
    }
    return s / c
  })

  const avg = mean(smoothed)
  const deviation = std(smoothed, avg)
  const threshold = avg + deviation * 1.15

  const minGapSec = 0.18
  const minGapFrames = Math.floor(minGapSec / 0.01)
  const rawPeaks: { frame: number; value: number }[] = []

  for (let i = 1; i < smoothed.length - 1; i++) {
    if (
      smoothed[i] > threshold &&
      smoothed[i] >= smoothed[i - 1] &&
      smoothed[i] >= smoothed[i + 1]
    ) {
      rawPeaks.push({ frame: i, value: smoothed[i] })
    }
  }

  const peaks: { frame: number; value: number }[] = []
  for (const peak of rawPeaks) {
    const last = peaks[peaks.length - 1]
    if (!last || peak.frame - last.frame >= minGapFrames) {
      peaks.push(peak)
    } else if (peak.value > last.value) {
      peaks[peaks.length - 1] = peak
    }
  }

  const maxVal = Math.max(...peaks.map((p) => p.value), 1e-6)
  const intervals: number[] = []
  for (let i = 1; i < peaks.length; i++) {
    intervals.push((peaks[i].frame - peaks[i - 1].frame) * 0.01)
  }

  const bpm = estimateBpm(intervals)

  const beats: BeatMarker[] = peaks.map((p, index) => {
    const time = p.frame * 0.01
    const intensity = Math.min(1, p.value / maxVal)
    const isDownbeat = index % 4 === 0 || intensity > 0.78
    return { time, intensity, isDownbeat }
  })

  // Ensure we have at least some markers for short/quiet audio
  if (beats.length < 4) {
    const fallbackBpm = 110
    const step = 60 / fallbackBpm
    for (let t = 0; t < duration; t += step) {
      beats.push({
        time: t,
        intensity: 0.5,
        isDownbeat: Math.round(t / step) % 4 === 0,
      })
    }
  }

  return {
    duration,
    bpm,
    beats,
    energyCurve: new Float32Array(energies),
    sampleRate,
  }
}

function estimateBpm(intervals: number[]): number {
  if (!intervals.length) return 120
  const filtered = intervals.filter((i) => i > 0.25 && i < 1.2)
  const source = filtered.length ? filtered : intervals
  const avgInterval = mean(source)
  let bpm = 60 / avgInterval
  while (bpm < 70) bpm *= 2
  while (bpm > 180) bpm /= 2
  return Math.round(bpm)
}

/** Synthesize a procedural demo track and analyze its beats. */
export async function createDemoAudio(
  pattern: DemoBeatPattern,
  audioContext: AudioContext,
): Promise<{ buffer: AudioBuffer; analysis: BeatAnalysis; blobUrl: string }> {
  const { bpm, bars, accentEvery } = pattern
  const secondsPerBeat = 60 / bpm
  const beatsTotal = bars * 4
  const duration = beatsTotal * secondsPerBeat
  const sampleRate = audioContext.sampleRate
  const length = Math.floor(duration * sampleRate)
  const buffer = audioContext.createBuffer(2, length, sampleRate)
  const left = buffer.getChannelData(0)
  const right = buffer.getChannelData(1)

  const beats: BeatMarker[] = []

  for (let b = 0; b < beatsTotal; b++) {
    const t = b * secondsPerBeat
    const isDownbeat = b % accentEvery === 0
    const isKick = b % 2 === 0
    const intensity = isDownbeat ? 1 : isKick ? 0.72 : 0.45
    beats.push({ time: t, intensity, isDownbeat })

    const start = Math.floor(t * sampleRate)
    // Kick
    if (isKick) {
      const kickLen = Math.floor(0.12 * sampleRate)
      for (let i = 0; i < kickLen && start + i < length; i++) {
        const env = Math.exp(-i / (sampleRate * 0.04))
        const freq = 90 * Math.exp(-i / (sampleRate * 0.03))
        const sample = Math.sin((2 * Math.PI * freq * i) / sampleRate) * env * (isDownbeat ? 0.9 : 0.55)
        left[start + i] += sample
        right[start + i] += sample * 0.95
      }
    }
    // Snare / clap on offbeats
    if (!isKick) {
      const snareLen = Math.floor(0.08 * sampleRate)
      for (let i = 0; i < snareLen && start + i < length; i++) {
        const env = Math.exp(-i / (sampleRate * 0.025))
        const noise = (Math.random() * 2 - 1) * env * 0.35
        left[start + i] += noise
        right[start + i] += noise * 0.9
      }
    }
    // Soft hat every beat
    const hatLen = Math.floor(0.03 * sampleRate)
    for (let i = 0; i < hatLen && start + i < length; i++) {
      const env = Math.exp(-i / (sampleRate * 0.008))
      const noise = (Math.random() * 2 - 1) * env * 0.12
      left[start + i] += noise
      right[start + i] += noise
    }
    // Bass tone
    if (isDownbeat) {
      const toneLen = Math.floor(secondsPerBeat * 0.7 * sampleRate)
      const baseFreq = bpm > 120 ? 55 : 48
      for (let i = 0; i < toneLen && start + i < length; i++) {
        const env = Math.sin((Math.PI * i) / toneLen) * 0.18
        const sample = Math.sin((2 * Math.PI * baseFreq * i) / sampleRate) * env
        left[start + i] += sample
        right[start + i] += sample
      }
    }
  }

  // Soft pad / melody for style
  const melodyFreqs = [220, 247, 277, 330, 277, 247]
  for (let b = 0; b < beatsTotal; b += 2) {
    const t = b * secondsPerBeat
    const start = Math.floor(t * sampleRate)
    const freq = melodyFreqs[(b / 2) % melodyFreqs.length]
    const toneLen = Math.floor(secondsPerBeat * 1.6 * sampleRate)
    for (let i = 0; i < toneLen && start + i < length; i++) {
      const env = Math.sin((Math.PI * i) / toneLen) * 0.08
      const sample = Math.sin((2 * Math.PI * freq * i) / sampleRate) * env
      left[start + i] += sample
      right[start + i] += sample * 0.85
    }
  }

  const analysis: BeatAnalysis = {
    duration,
    bpm,
    beats,
    energyCurve: new Float32Array(beats.map((b) => b.intensity)),
    sampleRate,
  }

  const wav = audioBufferToWav(buffer)
  const blobUrl = URL.createObjectURL(new Blob([wav], { type: 'audio/wav' }))

  return { buffer, analysis, blobUrl }
}

export async function loadAndAnalyzeTrack(
  track: MusicTrack,
  audioContext: AudioContext,
): Promise<{ analysis: BeatAnalysis; audioUrl: string; buffer: AudioBuffer; previewSource?: string }> {
  if (track.kind === 'demo' && track.demoPattern) {
    const demo = await createDemoAudio(track.demoPattern, audioContext)
    return { analysis: demo.analysis, audioUrl: demo.blobUrl, buffer: demo.buffer }
  }

  if (track.kind === 'spotify') {
    const preview = await resolvePreviewUrl({
      spotifyPreviewUrl: track.spotifyPreviewUrl,
      isrc: track.isrc,
      title: track.name,
      artist: track.artist,
    })
    const arrayBuffer = await (await fetch(preview.proxiedUrl)).arrayBuffer()
    const buffer = await audioContext.decodeAudioData(arrayBuffer.slice(0))
    const analysis = analyzeBeatsFromBuffer(buffer)
    return {
      analysis,
      audioUrl: preview.proxiedUrl,
      buffer,
      previewSource: preview.source,
    }
  }

  const file = track.file
  if (!file && !track.url) {
    throw new Error('Piste audio introuvable')
  }

  const arrayBuffer = file
    ? await file.arrayBuffer()
    : await (await fetch(track.url!)).arrayBuffer()

  const buffer = await audioContext.decodeAudioData(arrayBuffer.slice(0))
  const analysis = analyzeBeatsFromBuffer(buffer)
  const audioUrl = file ? URL.createObjectURL(file) : track.url!

  return { analysis, audioUrl, buffer }
}

function audioBufferToWav(buffer: AudioBuffer): ArrayBuffer {
  const numChannels = buffer.numberOfChannels
  const sampleRate = buffer.sampleRate
  const format = 1
  const bitDepth = 16
  const samples = buffer.length
  const blockAlign = (numChannels * bitDepth) / 8
  const byteRate = sampleRate * blockAlign
  const dataSize = samples * blockAlign
  const headerSize = 44
  const arrayBuffer = new ArrayBuffer(headerSize + dataSize)
  const view = new DataView(arrayBuffer)

  writeString(view, 0, 'RIFF')
  view.setUint32(4, 36 + dataSize, true)
  writeString(view, 8, 'WAVE')
  writeString(view, 12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, format, true)
  view.setUint16(22, numChannels, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, byteRate, true)
  view.setUint16(32, blockAlign, true)
  view.setUint16(34, bitDepth, true)
  writeString(view, 36, 'data')
  view.setUint32(40, dataSize, true)

  const channels: Float32Array[] = []
  for (let c = 0; c < numChannels; c++) channels.push(buffer.getChannelData(c))

  let offset = 44
  for (let i = 0; i < samples; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]))
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true)
      offset += 2
    }
  }

  return arrayBuffer
}

function writeString(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i))
}
