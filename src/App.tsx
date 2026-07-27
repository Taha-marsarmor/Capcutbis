import { useState } from 'react'
import { Landing } from './components/Landing'
import { Studio } from './components/Studio'
import type { AppView } from './types'
import './index.css'

export default function App() {
  const [view, setView] = useState<AppView>('landing')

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
