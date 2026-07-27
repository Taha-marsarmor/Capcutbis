import { STYLE_PRESETS } from '../data/styles'
import { findActiveClip } from './montageEngine'
import type { MontageClip, MontagePlan, PhotoAsset, StylePreset } from '../types'

export interface RenderContext {
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
  photos: Map<string, HTMLImageElement>
  plan: MontagePlan
  style: StylePreset
  width: number
  height: number
}

export function createRenderContext(
  canvas: HTMLCanvasElement,
  _photos: PhotoAsset[],
  imageMap: Map<string, HTMLImageElement>,
  plan: MontagePlan,
): RenderContext {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D indisponible')
  const style = STYLE_PRESETS.find((s) => s.id === plan.styleId) ?? STYLE_PRESETS[0]
  return {
    canvas,
    ctx,
    photos: imageMap,
    plan,
    style,
    width: canvas.width,
    height: canvas.height,
  }
}

export async function loadImages(photos: PhotoAsset[]): Promise<Map<string, HTMLImageElement>> {
  const map = new Map<string, HTMLImageElement>()
  await Promise.all(
    photos.map(
      (photo) =>
        new Promise<void>((resolve, reject) => {
          const img = new Image()
          img.onload = () => {
            map.set(photo.id, img)
            resolve()
          }
          img.onerror = () => reject(new Error(`Impossible de charger ${photo.name}`))
          img.src = photo.url
        }),
    ),
  )
  return map
}

function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3
}

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cx: number,
  cy: number,
  scale: number,
  rotation: number,
  canvasW: number,
  canvasH: number,
) {
  const imgRatio = img.width / img.height
  const canvasRatio = canvasW / canvasH
  let drawW: number
  let drawH: number
  if (imgRatio > canvasRatio) {
    drawH = canvasH
    drawW = canvasH * imgRatio
  } else {
    drawW = canvasW
    drawH = canvasW / imgRatio
  }

  drawW *= scale
  drawH *= scale

  ctx.save()
  ctx.translate(canvasW / 2 + cx * canvasW, canvasH / 2 + cy * canvasH)
  ctx.rotate(rotation)
  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH)
  ctx.restore()
}

function applyGrade(ctx: CanvasRenderingContext2D, style: StylePreset, w: number, h: number) {
  const { contrast, saturation, warmth, vignette } = style.grade

  // Contrast / saturation via overlay tricks
  if (contrast !== 1) {
    ctx.save()
    ctx.globalCompositeOperation = 'overlay'
    ctx.fillStyle = `rgba(${contrast > 1 ? 255 : 0},${contrast > 1 ? 255 : 0},${contrast > 1 ? 255 : 0},${Math.abs(contrast - 1) * 0.35})`
    ctx.fillRect(0, 0, w, h)
    ctx.restore()
  }

  if (saturation > 1) {
    ctx.save()
    ctx.globalCompositeOperation = 'saturation'
    ctx.fillStyle = `rgba(128,128,128,${Math.min(1, (saturation - 1) * 0.8)})`
    ctx.fillRect(0, 0, w, h)
    ctx.restore()
  }

  if (warmth !== 0) {
    ctx.save()
    ctx.globalCompositeOperation = 'soft-light'
    if (warmth > 0) {
      ctx.fillStyle = `rgba(255, 170, 80, ${warmth * 0.45})`
    } else {
      ctx.fillStyle = `rgba(80, 140, 255, ${Math.abs(warmth) * 0.45})`
    }
    ctx.fillRect(0, 0, w, h)
    ctx.restore()
  }

  if (vignette > 0) {
    const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.25, w / 2, h / 2, h * 0.75)
    g.addColorStop(0, 'rgba(0,0,0,0)')
    g.addColorStop(1, `rgba(0,0,0,${vignette * 0.7})`)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  }
}

function transitionParams(clip: MontageClip, localT: number) {
  const intro = Math.min(1, localT / 0.18)
  let scale = clip.zoomFrom + (clip.zoomTo - clip.zoomFrom) * easeInOut(localT)
  let panX = clip.panX * easeInOut(localT)
  let panY = clip.panY * easeInOut(localT)
  let rotation = 0
  let flash = 0
  let blur = 0
  let slideX = 0

  switch (clip.transition) {
    case 'zoomPunch': {
      const punch = Math.sin(Math.min(1, localT / 0.12) * Math.PI) * 0.12 * clip.intensity
      scale += punch
      break
    }
    case 'flash': {
      flash = (1 - easeOutCubic(Math.min(1, localT / 0.15))) * clip.intensity
      scale += flash * 0.06
      break
    }
    case 'whip': {
      rotation = (1 - easeOutCubic(intro)) * 0.12 * (clip.panX >= 0 ? 1 : -1)
      slideX = (1 - easeOutCubic(intro)) * 0.35 * (clip.panX >= 0 ? 1 : -1)
      scale += (1 - intro) * 0.08
      break
    }
    case 'slide': {
      slideX = (1 - easeOutCubic(intro)) * 0.5
      break
    }
    case 'blurPop': {
      blur = (1 - easeOutCubic(intro)) * 8
      scale = clip.zoomFrom * (0.92 + intro * 0.08) + (clip.zoomTo - clip.zoomFrom) * localT
      break
    }
    case 'kenBurns':
    default:
      break
  }

  return { scale, panX: panX + slideX, panY, rotation, flash, blur }
}

export function renderFrame(rc: RenderContext, time: number) {
  const { ctx, width: w, height: h, plan, style, photos } = rc
  ctx.fillStyle = '#050608'
  ctx.fillRect(0, 0, w, h)

  const clip = findActiveClip(plan, time)
  if (!clip) return

  const img = photos.get(clip.photoId)
  if (!img) return

  const duration = Math.max(0.001, clip.end - clip.start)
  const localT = Math.min(1, Math.max(0, (time - clip.start) / duration))
  const params = transitionParams(clip, localT)

  if (params.blur > 0.5) {
    ctx.filter = `blur(${params.blur}px)`
  } else {
    ctx.filter = 'none'
  }

  drawCoverImage(ctx, img, params.panX, params.panY, params.scale, params.rotation, w, h)
  ctx.filter = 'none'

  applyGrade(ctx, style, w, h)

  if (params.flash > 0.01) {
    ctx.fillStyle = `rgba(255,255,255,${params.flash * 0.55})`
    ctx.fillRect(0, 0, w, h)
  }

  // Subtle film grain
  if (style.id === 'cinematic' || style.id === 'dream') {
    ctx.save()
    ctx.globalAlpha = 0.04
    for (let i = 0; i < 40; i++) {
      const x = Math.random() * w
      const y = Math.random() * h
      ctx.fillStyle = Math.random() > 0.5 ? '#fff' : '#000'
      ctx.fillRect(x, y, 1.5, 1.5)
    }
    ctx.restore()
  }
}
