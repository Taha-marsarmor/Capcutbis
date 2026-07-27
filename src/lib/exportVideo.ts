import { renderFrame, type RenderContext } from './renderer'

export interface ExportOptions {
  fps?: number
  audioUrl: string
  duration: number
  onProgress?: (ratio: number) => void
}

/**
 * Export montage as WebM via canvas capture + audio mux (MediaRecorder).
 */
export async function exportMontage(
  rc: RenderContext,
  options: ExportOptions,
): Promise<Blob> {
  const fps = options.fps ?? 30
  const { duration, audioUrl, onProgress } = options

  const stream = rc.canvas.captureStream(fps)
  const audio = new Audio(audioUrl)
  audio.crossOrigin = 'anonymous'
  await audio.play().catch(() => undefined)
  audio.pause()
  audio.currentTime = 0

  const audioCtx = new AudioContext()
  const source = audioCtx.createMediaElementSource(audio)
  const dest = audioCtx.createMediaStreamDestination()
  source.connect(dest)
  source.connect(audioCtx.destination)

  dest.stream.getAudioTracks().forEach((track) => stream.addTrack(track))

  const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
    ? 'video/webm;codecs=vp9,opus'
    : MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
      ? 'video/webm;codecs=vp8,opus'
      : 'video/webm'

  const recorder = new MediaRecorder(stream, {
    mimeType: mime,
    videoBitsPerSecond: 6_000_000,
  })

  const chunks: BlobPart[] = []
  recorder.ondataavailable = (e) => {
    if (e.data.size) chunks.push(e.data)
  }

  const done = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: mime }))
    }
    recorder.onerror = () => reject(new Error("Échec de l'export vidéo"))
  })

  recorder.start(100)
  await audioCtx.resume()
  await audio.play()

  const start = performance.now()
  await new Promise<void>((resolve) => {
    const tick = () => {
      const elapsed = (performance.now() - start) / 1000
      const t = Math.min(duration, elapsed)
      renderFrame(rc, t)
      onProgress?.(t / duration)
      if (elapsed >= duration) {
        resolve()
        return
      }
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })

  audio.pause()
  recorder.stop()
  stream.getTracks().forEach((t) => t.stop())
  await audioCtx.close().catch(() => undefined)

  return done
}
