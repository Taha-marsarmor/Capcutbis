import { useEffect, useState } from 'react'
import { Landing } from './components/Landing'
import { Studio } from './components/Studio'
import { completeSpotifyLoginFromUrl, isSpotifyConfigured, loadTokens } from './lib/spotify/auth'
import type { AppView } from './types'
import './index.css'

export default function App() {
  const [view, setView] = useState<AppView>('landing')
  const [bootstrapped, setBootstrapped] = useState(false)

  useEffect(() => {
    let cancelled = false
    const boot = async () => {
      if (isSpotifyConfigured()) {
        try {
          const tokens = await completeSpotifyLoginFromUrl()
          if (!cancelled && (tokens || loadTokens())) {
            setView('studio')
          }
        } catch {
          // MusicPicker surfaces auth errors when the user opens Spotify tab
        }
      }
      if (!cancelled) setBootstrapped(true)
    }
    void boot()
    return () => {
      cancelled = true
    }
  }, [])

  if (!bootstrapped) {
    return (
      <div className="app app--boot">
        <p className="brand">Cadence</p>
        <p className="panel__hint">Préparation du studio…</p>
      </div>
    )
  }

  return (
    <div className="app">
      {view === 'landing' ? (
        <Landing onStart={() => setView('studio')} />
      ) : (
        <Studio onBack={() => setView('landing')} />
      )}
    </div>
  )
}
