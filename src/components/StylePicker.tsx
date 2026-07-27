import { STYLE_PRESETS } from '../data/styles'
import type { StylePresetId } from '../types'

interface StylePickerProps {
  value: StylePresetId
  onChange: (id: StylePresetId) => void
}

export function StylePicker({ value, onChange }: StylePickerProps) {
  return (
    <section className="panel">
      <header className="panel__header">
        <div>
          <p className="eyebrow">Étape 3</p>
          <h2>Style CapCut</h2>
        </div>
      </header>
      <div className="style-grid">
        {STYLE_PRESETS.map((style) => (
          <button
            key={style.id}
            type="button"
            className={`style-card ${value === style.id ? 'style-card--active' : ''}`}
            onClick={() => onChange(style.id)}
          >
            <span className={`style-card__swatch style-card__swatch--${style.id}`} />
            <strong>{style.name}</strong>
            <span>{style.description}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
