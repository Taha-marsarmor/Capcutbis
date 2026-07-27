import { useId, useRef } from 'react'
import type { PhotoAsset } from '../types'

interface PhotoPickerProps {
  photos: PhotoAsset[]
  onChange: (photos: PhotoAsset[]) => void
}

export function PhotoPicker({ photos, onChange }: PhotoPickerProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const id = useId()

  const addFiles = (files: FileList | null) => {
    if (!files?.length) return
    const next: PhotoAsset[] = [...photos]
    Array.from(files).forEach((file) => {
      if (!file.type.startsWith('image/')) return
      next.push({
        id: `${file.name}-${file.lastModified}-${Math.random().toString(36).slice(2, 7)}`,
        name: file.name,
        url: URL.createObjectURL(file),
        file,
      })
    })
    onChange(next)
  }

  const removeAt = (index: number) => {
    const copy = [...photos]
    const [removed] = copy.splice(index, 1)
    if (removed) URL.revokeObjectURL(removed.url)
    onChange(copy)
  }

  const move = (index: number, dir: -1 | 1) => {
    const target = index + dir
    if (target < 0 || target >= photos.length) return
    const copy = [...photos]
    ;[copy[index], copy[target]] = [copy[target], copy[index]]
    onChange(copy)
  }

  return (
    <section className="panel">
      <header className="panel__header">
        <div>
          <p className="eyebrow">Étape 1</p>
          <h2>Photos</h2>
        </div>
        <button type="button" className="btn btn--ghost" onClick={() => inputRef.current?.click()}>
          Ajouter
        </button>
        <input
          id={id}
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            addFiles(e.target.files)
            e.target.value = ''
          }}
        />
      </header>

      <div
        className={`dropzone ${photos.length ? 'dropzone--filled' : ''}`}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          addFiles(e.dataTransfer.files)
        }}
        onClick={() => !photos.length && inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click()
        }}
      >
        {!photos.length ? (
          <div className="dropzone__empty">
            <span className="dropzone__icon" aria-hidden>
              ⊞
            </span>
            <p>Glissez vos photos ici</p>
            <span>JPG, PNG, WEBP — plusieurs à la fois</span>
          </div>
        ) : (
          <ul className="photo-grid">
            {photos.map((photo, index) => (
              <li key={photo.id} className="photo-thumb">
                <img src={photo.url} alt={photo.name} />
                <div className="photo-thumb__actions">
                  <button type="button" aria-label="Monter" onClick={() => move(index, -1)}>
                    ↑
                  </button>
                  <button type="button" aria-label="Descendre" onClick={() => move(index, 1)}>
                    ↓
                  </button>
                  <button type="button" aria-label="Supprimer" onClick={() => removeAt(index)}>
                    ×
                  </button>
                </div>
                <span className="photo-thumb__index">{index + 1}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      {photos.length > 0 && (
        <p className="panel__hint">{photos.length} photo{photos.length > 1 ? 's' : ''} — l’IA les placera sur les beats</p>
      )}
    </section>
  )
}
