export type TransitionKind =
  | 'cut'
  | 'zoomPunch'
  | 'kenBurns'
  | 'slide'
  | 'flash'
  | 'whip'
  | 'blurPop'

export type StylePresetId =
  | 'viral'
  | 'cinematic'
  | 'pulse'
  | 'dream'
  | 'hype'

export interface PhotoAsset {
  id: string
  name: string
  url: string
  file?: File
}

export interface MusicTrack {
  id: string
  name: string
  artist: string
  durationLabel: string
  mood: string
  /** Built-in procedural demo, or uploaded file */
  kind: 'demo' | 'upload'
  url?: string
  file?: File
  demoPattern?: DemoBeatPattern
}

export interface DemoBeatPattern {
  bpm: number
  bars: number
  /** Relative onset strengths 0-1 across the track */
  accentEvery: number
}

export interface BeatMarker {
  time: number
  intensity: number
  isDownbeat: boolean
}

export interface BeatAnalysis {
  duration: number
  bpm: number
  beats: BeatMarker[]
  energyCurve: Float32Array
  sampleRate: number
}

export interface MontageClip {
  photoId: string
  start: number
  end: number
  transition: TransitionKind
  intensity: number
  panX: number
  panY: number
  zoomFrom: number
  zoomTo: number
}

export interface MontagePlan {
  clips: MontageClip[]
  styleId: StylePresetId
  totalDuration: number
  bpm: number
}

export interface StylePreset {
  id: StylePresetId
  name: string
  description: string
  transitions: TransitionKind[]
  cutDensity: number
  motion: number
  flashOnStrong: boolean
  grade: {
    contrast: number
    saturation: number
    warmth: number
    vignette: number
  }
}

export type AppView = 'landing' | 'studio'
