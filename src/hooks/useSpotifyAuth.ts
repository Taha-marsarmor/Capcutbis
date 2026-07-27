import { useCallback, useEffect, useState } from 'react'
import {
  beginSpotifyLogin,
  clearTokens,
  completeSpotifyLoginFromUrl,
  getValidAccessToken,
  isSpotifyConfigured,
  loadTokens,
} from '../lib/spotify/auth'
import { getMe, type SpotifyUser } from '../lib/spotify/api'

export function useSpotifyAuth() {
  const configured = isSpotifyConfigured()
  const [user, setUser] = useState<SpotifyUser | null>(null)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refreshProfile = useCallback(async () => {
    const token = await getValidAccessToken()
    if (!token) {
      setUser(null)
      return null
    }
    const me = await getMe()
    setUser(me)
    return me
  }, [])

  useEffect(() => {
    let cancelled = false
    const boot = async () => {
      if (!configured) {
        setReady(true)
        return
      }
      setBusy(true)
      try {
        await completeSpotifyLoginFromUrl()
        if (loadTokens()) {
          await refreshProfile()
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Erreur Spotify')
        }
      } finally {
        if (!cancelled) {
          setBusy(false)
          setReady(true)
        }
      }
    }
    void boot()
    return () => {
      cancelled = true
    }
  }, [configured, refreshProfile])

  const login = useCallback(async () => {
    setError(null)
    setBusy(true)
    try {
      await beginSpotifyLogin()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Connexion impossible')
      setBusy(false)
    }
  }, [])

  const logout = useCallback(() => {
    clearTokens()
    setUser(null)
  }, [])

  return {
    configured,
    ready,
    busy,
    error,
    user,
    connected: Boolean(user),
    login,
    logout,
    setError,
  }
}
