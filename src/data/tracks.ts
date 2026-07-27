import type { MusicTrack } from '../types'

export const DEMO_TRACKS: MusicTrack[] = [
  {
    id: 'demo-pulse',
    name: 'Neon Pulse',
    artist: 'Cadence Lab',
    durationLabel: '0:32',
    mood: 'Électro',
    kind: 'demo',
    demoPattern: { bpm: 128, bars: 16, accentEvery: 4 },
  },
  {
    id: 'demo-lofi',
    name: 'Soft Frames',
    artist: 'Cadence Lab',
    durationLabel: '0:40',
    mood: 'Lo-fi',
    kind: 'demo',
    demoPattern: { bpm: 84, bars: 14, accentEvery: 4 },
  },
  {
    id: 'demo-hype',
    name: 'Drop Theory',
    artist: 'Cadence Lab',
    durationLabel: '0:28',
    mood: 'Hype',
    kind: 'demo',
    demoPattern: { bpm: 150, bars: 14, accentEvery: 2 },
  },
  {
    id: 'demo-cinematic',
    name: 'Golden Hour',
    artist: 'Cadence Lab',
    durationLabel: '0:36',
    mood: 'Cinéma',
    kind: 'demo',
    demoPattern: { bpm: 72, bars: 12, accentEvery: 4 },
  },
]
