import { STYLE_PRESETS } from '../data/styles'
import type {
  BeatAnalysis,
  MontageClip,
  MontagePlan,
  PhotoAsset,
  StylePresetId,
  TransitionKind,
} from '../types'

function hashUnit(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

function pickTransition(
  transitions: TransitionKind[],
  intensity: number,
  index: number,
  flashOnStrong: boolean,
): TransitionKind {
  if (flashOnStrong && intensity > 0.82) {
    return transitions.includes('flash') ? 'flash' : transitions[0]
  }
  if (intensity > 0.7 && transitions.includes('zoomPunch')) return 'zoomPunch'
  if (intensity > 0.65 && transitions.includes('whip')) return 'whip'
  const idx = Math.floor(hashUnit(index * 17.3) * transitions.length)
  return transitions[idx] ?? 'cut'
}

/**
 * AI montage planner: maps photos onto musical beats with CapCut-like pacing.
 * Strong beats trigger cuts; softer sections get longer Ken Burns holds.
 */
export function buildMontagePlan(
  photos: PhotoAsset[],
  analysis: BeatAnalysis,
  styleId: StylePresetId,
): MontagePlan {
  const style = STYLE_PRESETS.find((s) => s.id === styleId) ?? STYLE_PRESETS[0]
  if (!photos.length) {
    return { clips: [], styleId, totalDuration: analysis.duration, bpm: analysis.bpm }
  }

  const beats = analysis.beats.filter((b) => b.time < analysis.duration - 0.05)
  const usableBeats =
    beats.length > 0
      ? beats
      : Array.from({ length: Math.max(8, photos.length) }, (_, i) => ({
          time: (i / Math.max(8, photos.length)) * analysis.duration,
          intensity: 0.5,
          isDownbeat: i % 4 === 0,
        }))

  // Target number of cuts based on style density and photo count
  const idealCuts = Math.min(
    usableBeats.length,
    Math.max(
      photos.length,
      Math.round(photos.length * (0.8 + style.cutDensity * 0.6)),
    ),
  )

  // Prefer strong / downbeat markers for cut points
  const ranked = [...usableBeats]
    .map((b, i) => ({ ...b, i, score: b.intensity + (b.isDownbeat ? 0.35 : 0) }))
    .sort((a, b) => b.score - a.score)

  const selectedIdx = new Set<number>()
  // Always include start
  selectedIdx.add(0)
  for (const beat of ranked) {
    if (selectedIdx.size >= idealCuts) break
    // Keep spacing so clips aren't microscopic
    const tooClose = [...selectedIdx].some(
      (idx) => Math.abs(usableBeats[idx].time - beat.time) < 0.28 / style.cutDensity,
    )
    if (!tooClose) selectedIdx.add(beat.i)
  }

  const cutTimes = [...selectedIdx]
    .map((i) => usableBeats[i])
    .sort((a, b) => a.time - b.time)

  // Ensure we end at track duration
  if (cutTimes[cutTimes.length - 1].time < analysis.duration - 0.15) {
    cutTimes.push({
      time: analysis.duration,
      intensity: 0.4,
      isDownbeat: false,
    })
  } else {
    cutTimes[cutTimes.length - 1] = {
      ...cutTimes[cutTimes.length - 1],
      time: analysis.duration,
    }
  }

  // If first cut isn't at 0, prepend
  if (cutTimes[0].time > 0.02) {
    cutTimes.unshift({ time: 0, intensity: 0.6, isDownbeat: true })
  } else {
    cutTimes[0] = { ...cutTimes[0], time: 0 }
  }

  const clips: MontageClip[] = []
  for (let i = 0; i < cutTimes.length - 1; i++) {
    const start = cutTimes[i].time
    const end = cutTimes[i + 1].time
    if (end - start < 0.12) continue

    const photo = photos[i % photos.length]
    const intensity = cutTimes[i].intensity
    const transition = pickTransition(
      style.transitions,
      intensity,
      i,
      style.flashOnStrong,
    )

    const panSeed = hashUnit(i * 3.1 + 1)
    const panX = (panSeed - 0.5) * 0.18 * style.motion
    const panY = (hashUnit(i * 5.7) - 0.5) * 0.14 * style.motion
    const zoomBase = 1 + style.motion * 0.08
    const zoomPunch = transition === 'zoomPunch' ? 0.18 * intensity : 0.06 * style.motion

    clips.push({
      photoId: photo.id,
      start,
      end,
      transition,
      intensity,
      panX,
      panY,
      zoomFrom: zoomBase,
      zoomTo: zoomBase + zoomPunch + (hashUnit(i * 9.2) * 0.1 * style.motion),
    })
  }

  // If we have fewer clips than photos, stretch remaining photos into longer holds on soft beats
  if (clips.length < photos.length && clips.length > 0) {
    // Already cycling photos; leave as is — denser styles will cycle more
  }

  return {
    clips,
    styleId,
    totalDuration: analysis.duration,
    bpm: analysis.bpm,
  }
}

export function findActiveClip(plan: MontagePlan, time: number): MontageClip | null {
  for (const clip of plan.clips) {
    if (time >= clip.start && time < clip.end) return clip
  }
  return plan.clips[plan.clips.length - 1] ?? null
}
