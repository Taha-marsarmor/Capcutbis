import { useEffect, useRef } from 'react'
import { createRenderContext, renderFrame, type RenderContext } from '../lib/renderer'
import type { MontagePlan, PhotoAsset } from '../types'

interface PreviewPlayerProps {
  photos: PhotoAsset[]
  imageMap: Map<string, HTMLImageElement> | null
  plan: MontagePlan | null
  currentTime: number
  isPlaying: boolean
}

export function PreviewPlayer({
  photos,
  imageMap,
  plan,
  currentTime,
}: PreviewPlayerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rcRef = useRef<RenderContext | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !plan || !imageMap) {
      rcRef.current = null
      return
    }
    canvas.width = 1080
    canvas.height = 1920
    try {
      rcRef.current = createRenderContext(canvas, photos, imageMap, plan)
      renderFrame(rcRef.current, currentTime)
    } catch {
      rcRef.current = null
    }
  }, [photos, imageMap, plan, currentTime])

  useEffect(() => {
    if (!rcRef.current || !plan) return
    renderFrame(rcRef.current, currentTime)
  }, [currentTime, plan])

  return (
    <div className="preview">
      <div className="preview__frame">
        <canvas ref={canvasRef} className="preview__canvas" />
        {!plan && (
          <div className="preview__placeholder">
            <p>Ajoutez des photos et une musique,</p>
            <p>puis lancez le montage IA.</p>
          </div>
        )}
        {plan && currentTime === 0 && (
          <div className="preview__badge">Prêt · {plan.clips.length} plans</div>
        )}
      </div>
    </div>
  )
}
