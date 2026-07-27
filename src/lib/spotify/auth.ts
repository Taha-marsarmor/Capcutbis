const CLIENT_ID = import.meta.env.VITE_SPOTIFY_CLIENT_ID as string | undefined

const AUTH_URL = 'https://accounts.spotify.com/authorize'
const TOKEN_URL = 'https://accounts.spotify.com/api/token'

const SCOPES = [
  'user-read-email',
  'user-read-private',
  'user-library-read',
  'user-top-read',
  'user-read-recently-played',
  'playlist-read-private',
  'playlist-read-collaborative',
].join(' ')

const VERIFIER_KEY = 'cadence_spotify_verifier'
const STATE_KEY = 'cadence_spotify_state'
const TOKEN_KEY = 'cadence_spotify_tokens'

export interface SpotifyTokens {
  accessToken: string
  refreshToken: string
  expiresAt: number
  tokenType: string
}

export function isSpotifyConfigured(): boolean {
  return Boolean(CLIENT_ID && CLIENT_ID.trim().length > 0)
}

export function getSpotifyClientId(): string | null {
  return CLIENT_ID?.trim() || null
}

export function getRedirectUri(): string {
  return `${window.location.origin}${window.location.pathname}`
}

function base64UrlEncode(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let str = ''
  bytes.forEach((b) => {
    str += String.fromCharCode(b)
  })
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function randomString(length = 64): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~'
  const values = crypto.getRandomValues(new Uint8Array(length))
  return Array.from(values, (v) => chars[v % chars.length]).join('')
}

async function sha256(plain: string): Promise<ArrayBuffer> {
  const data = new TextEncoder().encode(plain)
  return crypto.subtle.digest('SHA-256', data)
}

export function loadTokens(): SpotifyTokens | null {
  try {
    const raw = localStorage.getItem(TOKEN_KEY)
    if (!raw) return null
    return JSON.parse(raw) as SpotifyTokens
  } catch {
    return null
  }
}

export function saveTokens(tokens: SpotifyTokens) {
  localStorage.setItem(TOKEN_KEY, JSON.stringify(tokens))
}

export function clearTokens() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(VERIFIER_KEY)
  localStorage.removeItem(STATE_KEY)
}

export async function beginSpotifyLogin(): Promise<void> {
  const clientId = getSpotifyClientId()
  if (!clientId) {
    throw new Error('VITE_SPOTIFY_CLIENT_ID manquant')
  }

  const verifier = randomString(64)
  const state = randomString(24)
  const challenge = base64UrlEncode(await sha256(verifier))

  sessionStorage.setItem(VERIFIER_KEY, verifier)
  sessionStorage.setItem(STATE_KEY, state)

  const params = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    redirect_uri: getRedirectUri(),
    scope: SCOPES,
    state,
    code_challenge_method: 'S256',
    code_challenge: challenge,
  })

  window.location.assign(`${AUTH_URL}?${params.toString()}`)
}

export async function completeSpotifyLoginFromUrl(): Promise<SpotifyTokens | null> {
  const url = new URL(window.location.href)
  const code = url.searchParams.get('code')
  const state = url.searchParams.get('state')
  const error = url.searchParams.get('error')

  if (error) {
    url.search = ''
    window.history.replaceState({}, '', url.toString())
    throw new Error(`Connexion Spotify refusée (${error})`)
  }

  if (!code) return null

  const expectedState = sessionStorage.getItem(STATE_KEY)
  const verifier = sessionStorage.getItem(VERIFIER_KEY)
  if (!verifier || !expectedState || state !== expectedState) {
    throw new Error('État OAuth Spotify invalide — réessayez la connexion')
  }

  const clientId = getSpotifyClientId()
  if (!clientId) throw new Error('VITE_SPOTIFY_CLIENT_ID manquant')

  const body = new URLSearchParams({
    client_id: clientId,
    grant_type: 'authorization_code',
    code,
    redirect_uri: getRedirectUri(),
    code_verifier: verifier,
  })

  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  })

  if (!res.ok) {
    const detail = await res.text()
    throw new Error(`Échange du code Spotify impossible (${res.status}) ${detail}`)
  }

  const json = (await res.json()) as {
    access_token: string
    refresh_token: string
    expires_in: number
    token_type: string
  }

  const tokens: SpotifyTokens = {
    accessToken: json.access_token,
    refreshToken: json.refresh_token,
    expiresAt: Date.now() + json.expires_in * 1000,
    tokenType: json.token_type,
  }

  saveTokens(tokens)
  sessionStorage.removeItem(VERIFIER_KEY)
  sessionStorage.removeItem(STATE_KEY)

  url.search = ''
  window.history.replaceState({}, '', url.toString())
  return tokens
}

async function refreshAccessToken(refreshToken: string): Promise<SpotifyTokens> {
  const clientId = getSpotifyClientId()
  if (!clientId) throw new Error('VITE_SPOTIFY_CLIENT_ID manquant')

  const body = new URLSearchParams({
    client_id: clientId,
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
  })

  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  })

  if (!res.ok) {
    clearTokens()
    throw new Error('Session Spotify expirée — reconnectez-vous')
  }

  const json = (await res.json()) as {
    access_token: string
    refresh_token?: string
    expires_in: number
    token_type: string
  }

  const tokens: SpotifyTokens = {
    accessToken: json.access_token,
    refreshToken: json.refresh_token ?? refreshToken,
    expiresAt: Date.now() + json.expires_in * 1000,
    tokenType: json.token_type,
  }
  saveTokens(tokens)
  return tokens
}

export async function getValidAccessToken(): Promise<string | null> {
  let tokens = loadTokens()
  if (!tokens) return null
  if (Date.now() > tokens.expiresAt - 60_000) {
    tokens = await refreshAccessToken(tokens.refreshToken)
  }
  return tokens.accessToken
}
