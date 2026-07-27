import { useEffect, useRef } from 'react'
import type { BeatAnalysis, MontagePlan } from '../types'

interface TimelineProps {
  analysis: BeatAnalysis | null
  plan: MontagePlan | null
  currentTime: number
  duration: number
  onSeek: (time: number) => void
}

export function Timeline({ analysis, plan, currentTime, duration, onSeek }: TimelineProps) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const onClick = (e: MouseEvent) => {
      if (!duration) return
      const rect = el.getBoundingClientRect()
      const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width))
      onSeek(ratio * duration)
    }
    el.addEventListener('click', onClick)
    return () => el.removeEventListener('click', onClick)
  }, [duration, onSeek])

  const progress = duration ? (currentTime / duration) * 100 : 0

  return (
    <div className="timeline" ref={ref} role="slider" aria-valuenow={currentTime} aria-valuemin={0} aria-valuemax={duration}>
      <div className="timeline__track">
        {analysis?.beats.map((beat, i) => (
          <span
            key={`${beat.time}-${i}`}
            className={`timeline__beat ${beat.isDownbeat ? 'timeline__beat--down' : ''}`}
            style={{
              left: `${(beat.time / Math.max(duration, 0.001)) * 100}%`,
              height: `${30 + beat.intensity * 70}%`,
            }}
          />
        ))}
        {plan?.clips.map((clip, i) => (
          <span
            key={`${clip.photoId}-${clip.start}-${i}`}
            className="timeline__clip"
            style={{
              left: `${(clip.start / Math.max(duration, 0.001)) * 100}%`,
              width: `${((clip.end - clip.start) / Math.max(duration, 0.001)) * 100}%`,
            }}
            title={`${clip.transition} · ${clip.end - clip.start}s`}
          />
        ))}
        <span className="timeline__playhead" style={{ left: `${progress}%` }} />
      </div>
      <div className="timeline__meta">
        <span>{formatTime(currentTime)}</span>
        <span>
          {plan ? `${plan.clips.length} plans · ${Math.round(plan.bpm)} BPM` : 'En attente du montage'}
        </span>
        <span>{formatTime(duration)}</span>
      </div>
    </div>
  )
}

function formatTime(t: number) {
  const m = Math.floor(t / 60)
  const s = Math.floor(t % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}
