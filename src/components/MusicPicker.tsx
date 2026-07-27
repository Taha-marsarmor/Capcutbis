import { useRef } from 'react'
import { DEMO_TRACKS } from '../data/tracks'
import type { MusicTrack } from '../types'

interface MusicPickerProps {
  selected: MusicTrack | null
  onSelect: (track: MusicTrack) => void
}

export function MusicPicker({ selected, onSelect }: MusicPickerProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  const onUpload = (files: FileList | null) => {
    const file = files?.[0]
    if (!file) return
    onSelect({
      id: `upload-${file.lastModified}`,
      name: file.name.replace(/\.[^.]+$/, ''),
      artist: 'Importé',
      durationLabel: '—',
      mood: 'Perso',
      kind: 'upload',
      url: URL.createObjectURL(file),
      file,
    })
  }

  return (
    <section className="panel">
      <header className="panel__header">
        <div>
          <p className="eyebrow">Étape 2</p>
          <h2>Musique</h2>
        </div>
        <button type="button" className="btn btn--ghost" onClick={() => inputRef.current?.click()}>
          Importer
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="audio/*"
          hidden
          onChange={(e) => {
            onUpload(e.target.files)
            e.target.value = ''
          }}
        />
      </header>

      <ul className="track-list">
        {DEMO_TRACKS.map((track) => {
          const active = selected?.id === track.id
          return (
            <li key={track.id}>
              <button
                type="button"
                className={`track ${active ? 'track--active' : ''}`}
                onClick={() => onSelect(track)}
              >
                <span className="track__wave" aria-hidden>
                  <i />
                  <i />
                  <i />
                  <i />
                </span>
                <span className="track__meta">
                  <strong>{track.name}</strong>
                  <span>
                    {track.artist} · {track.mood}
                  </span>
                </span>
                <span className="track__duration">{track.durationLabel}</span>
              </button>
            </li>
          )
        })}
        {selected?.kind === 'upload' && (
          <li>
            <button type="button" className="track track--active" onClick={() => onSelect(selected)}>
              <span className="track__wave track__wave--upload" aria-hidden>
                <i />
                <i />
                <i />
                <i />
              </span>
              <span className="track__meta">
                <strong>{selected.name}</strong>
                <span>Fichier importé</span>
              </span>
              <span className="track__duration">Audio</span>
            </button>
          </li>
        )}
      </ul>
      <p className="panel__hint">
        L’IA détecte le BPM et les coups forts pour caler chaque photo.
      </p>
    </section>
  )
}
