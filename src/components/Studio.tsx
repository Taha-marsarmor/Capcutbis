import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { loadAndAnalyzeTrack } from '../lib/beatDetection'
import { exportMontage } from '../lib/exportVideo'
import { buildMontagePlan } from '../lib/montageEngine'
import { createRenderContext, loadImages, renderFrame } from '../lib/renderer'
import type {
  BeatAnalysis,
  MontagePlan,
  MusicTrack,
  PhotoAsset,
  StylePresetId,
} from '../types'
import { MusicPicker } from './MusicPicker'
import { PhotoPicker } from './PhotoPicker'
import { PreviewPlayer } from './PreviewPlayer'
import { StylePicker } from './StylePicker'
import { Timeline } from './Timeline'

interface StudioProps {
  onBack: () => void
}

export function Studio({ onBack }: StudioProps) {
  const [photos, setPhotos] = useState<PhotoAsset[]>([])
  const [track, setTrack] = useState<MusicTrack | null>(null)
  const [styleId, setStyleId] = useState<StylePresetId>('viral')
  const [analysis, setAnalysis] = useState<BeatAnalysis | null>(null)
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [plan, setPlan] = useState<MontagePlan | null>(null)
  const [imageMap, setImageMap] = useState<Map<string, HTMLImageElement> | null>(null)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('Importez des photos et une musique')
  const [error, setError] = useState<string | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [exportProgress, setExportProgress] = useState<number | null>(null)

  const audioRef = useRef<HTMLAudioElement | null>(null)
  const rafRef = useRef<number | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)

  const duration = analysis?.duration ?? 0

  const getAudioContext = () => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioContext()
    }
    return audioCtxRef.current
  }

  // Analyze track when selected
  useEffect(() => {
    let cancelled = false
    const run = async () => {
      if (!track) {
        setAnalysis(null)
        setAudioUrl(null)
        setPlan(null)
        return
      }
      setBusy(true)
      setError(null)
      setStatus('Analyse du rythme…')
      try {
        const ctx = getAudioContext()
        await ctx.resume()
        const result = await loadAndAnalyzeTrack(track, ctx)
        if (cancelled) return
        setAnalysis(result.analysis)
        setAudioUrl(result.audioUrl)
        setStatus(
          `${Math.round(result.analysis.bpm)} BPM · ${result.analysis.beats.length} beats détectés${
            result.previewSource ? ` · aperçu ${result.previewSource}` : ''
          }`,
        )
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Analyse audio impossible')
          setStatus('Erreur audio')
        }
      } finally {
        if (!cancelled) setBusy(false)
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [track])

  // Rebuild montage when inputs change
  useEffect(() => {
    let cancelled = false
    const run = async () => {
      if (!photos.length || !analysis) {
        setPlan(null)
        setImageMap(null)
        return
      }
      setBusy(true)
      setStatus('L’IA compose le montage…')
      try {
        const images = await loadImages(photos)
        if (cancelled) return
        const nextPlan = buildMontagePlan(photos, analysis, styleId)
        setImageMap(images)
        setPlan(nextPlan)
        setCurrentTime(0)
        setIsPlaying(false)
        setStatus(`Montage prêt · ${nextPlan.clips.length} plans synchronisés`)
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Montage impossible')
        }
      } finally {
        if (!cancelled) setBusy(false)
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [photos, analysis, styleId])

  // Playback loop
  useEffect(() => {
    if (!isPlaying || !audioRef.current) return
    const audio = audioRef.current
    const tick = () => {
      setCurrentTime(audio.currentTime)
      if (audio.ended || (duration && audio.currentTime >= duration)) {
        setIsPlaying(false)
        setCurrentTime(duration)
        return
      }
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
    }
  }, [isPlaying, duration])

  const togglePlay = useCallback(async () => {
    if (!audioRef.current || !plan || !audioUrl) return
    const audio = audioRef.current
    if (isPlaying) {
      audio.pause()
      setIsPlaying(false)
      return
    }
    if (currentTime >= duration - 0.05) {
      audio.currentTime = 0
      setCurrentTime(0)
    }
    await getAudioContext().resume()
    await audio.play()
    setIsPlaying(true)
  }, [isPlaying, plan, audioUrl, currentTime, duration])

  const seek = useCallback(
    (time: number) => {
      if (!audioRef.current) return
      audioRef.current.currentTime = time
      setCurrentTime(time)
    },
    [],
  )

  const canGenerate = photos.length > 0 && !!track
  const canPlay = !!plan && !!audioUrl

  const onExport = async () => {
    if (!plan || !imageMap || !audioUrl) return
    setExportProgress(0)
    setError(null)
    setIsPlaying(false)
    audioRef.current?.pause()
    try {
      const canvas = document.createElement('canvas')
      canvas.width = 1080
      canvas.height = 1920
      const rc = createRenderContext(canvas, photos, imageMap, plan)
      renderFrame(rc, 0)
      const blob = await exportMontage(rc, {
        audioUrl,
        duration: plan.totalDuration,
        onProgress: setExportProgress,
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `cadence-${styleId}.webm`
      a.click()
      URL.revokeObjectURL(url)
      setStatus('Export terminé')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Export échoué')
    } finally {
      setExportProgress(null)
    }
  }

  const stats = useMemo(() => {
    if (!plan || !analysis) return null
    return {
      clips: plan.clips.length,
      bpm: Math.round(plan.bpm),
      beats: analysis.beats.length,
    }
  }, [plan, analysis])

  return (
    <div className="studio">
      <header className="studio__top">
        <button type="button" className="btn btn--ghost" onClick={onBack}>
          ← Accueil
        </button>
        <a className="brand brand--sm" href="#studio" onClick={(e) => e.preventDefault()}>
          <span className="brand__mark" aria-hidden />
          Cadence
        </a>
        <div className="studio__status">
          {busy && <span className="pulse-dot" aria-hidden />}
          <span>{status}</span>
        </div>
      </header>

      <div className="studio__layout">
        <aside className="studio__sidebar">
          <PhotoPicker photos={photos} onChange={setPhotos} />
          <MusicPicker selected={track} onSelect={setTrack} />
          <StylePicker value={styleId} onChange={setStyleId} />
        </aside>

        <main className="studio__stage">
          <PreviewPlayer
            photos={photos}
            imageMap={imageMap}
            plan={plan}
            currentTime={currentTime}
            isPlaying={isPlaying}
          />

          <div className="transport">
            <button
              type="button"
              className="btn btn--primary btn--lg"
              disabled={!canPlay}
              onClick={() => void togglePlay()}
            >
              {isPlaying ? 'Pause' : 'Lecture'}
            </button>
            <button
              type="button"
              className="btn btn--ghost"
              disabled={!canPlay}
              onClick={() => seek(0)}
            >
              Début
            </button>
            <button
              type="button"
              className="btn btn--accent"
              disabled={!canPlay || exportProgress !== null}
              onClick={() => void onExport()}
            >
              {exportProgress !== null
                ? `Export ${Math.round(exportProgress * 100)}%`
                : 'Exporter la vidéo'}
            </button>
          </div>

          <Timeline
            analysis={analysis}
            plan={plan}
            currentTime={currentTime}
            duration={duration}
            onSeek={seek}
          />

          {stats && (
            <div className="studio__stats">
              <span>{stats.clips} plans</span>
              <span>{stats.bpm} BPM</span>
              <span>{stats.beats} beats</span>
              <span>{photos.length} photos</span>
            </div>
          )}

          {!canGenerate && (
            <p className="studio__nudge">Ajoutez au moins une photo et choisissez une musique.</p>
          )}
          {error && <p className="studio__error">{error}</p>}
        </main>
      </div>

      {audioUrl && (
        <audio
          ref={audioRef}
          src={audioUrl}
          preload="auto"
          onEnded={() => setIsPlaying(false)}
        />
      )}
    </div>
  )
}
