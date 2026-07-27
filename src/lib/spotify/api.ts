import { getValidAccessToken } from './auth'

const API = 'https://api.spotify.com/v1'

export interface SpotifyImage {
  url: string
  width: number | null
  height: number | null
}

export interface SpotifyArtistRef {
  id: string
  name: string
}

export interface SpotifyAlbumRef {
  id: string
  name: string
  images: SpotifyImage[]
}

export interface SpotifyTrack {
  id: string
  name: string
  duration_ms: number
  preview_url: string | null
  explicit: boolean
  artists: SpotifyArtistRef[]
  album: SpotifyAlbumRef
  external_ids?: { isrc?: string }
  uri: string
}

export interface SpotifyPlaylist {
  id: string
  name: string
  images: SpotifyImage[]
  tracks: { total: number }
  owner: { display_name: string | null }
}

export interface SpotifyUser {
  id: string
  display_name: string | null
  images: SpotifyImage[]
}

async function spotifyFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await getValidAccessToken()
  if (!token) throw new Error('Connectez-vous à Spotify')

  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init?.headers ?? {}),
    },
  })

  if (res.status === 401) {
    throw new Error('Session Spotify expirée — reconnectez-vous')
  }
  if (!res.ok) {
    const text = await res.text()
    throw new Error(`Spotify API ${res.status}: ${text.slice(0, 180)}`)
  }
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

export async function getMe(): Promise<SpotifyUser> {
  return spotifyFetch<SpotifyUser>('/me')
}

export async function searchTracks(query: string, limit = 20): Promise<SpotifyTrack[]> {
  if (!query.trim()) return []
  const data = await spotifyFetch<{ tracks: { items: SpotifyTrack[] } }>(
    `/search?type=track&limit=${limit}&q=${encodeURIComponent(query.trim())}`,
  )
  return data.tracks.items.filter(Boolean)
}

export async function getMyPlaylists(limit = 30): Promise<SpotifyPlaylist[]> {
  const data = await spotifyFetch<{ items: SpotifyPlaylist[] }>(`/me/playlists?limit=${limit}`)
  return data.items.filter(Boolean)
}

export async function getPlaylistTracks(playlistId: string, limit = 50): Promise<SpotifyTrack[]> {
  const data = await spotifyFetch<{
    items: Array<{ track: SpotifyTrack | null }>
  }>(`/playlists/${playlistId}/tracks?limit=${limit}`)
  return data.items.map((i) => i.track).filter((t): t is SpotifyTrack => Boolean(t?.id))
}

export async function getLikedTracks(limit = 30): Promise<SpotifyTrack[]> {
  const data = await spotifyFetch<{
    items: Array<{ track: SpotifyTrack }>
  }>(`/me/tracks?limit=${limit}`)
  return data.items.map((i) => i.track).filter(Boolean)
}

export async function getTopTracks(limit = 20): Promise<SpotifyTrack[]> {
  const data = await spotifyFetch<{ items: SpotifyTrack[] }>(
    `/me/top/tracks?limit=${limit}&time_range=short_term`,
  )
  return data.items.filter(Boolean)
}

export async function getRecentlyPlayed(limit = 20): Promise<SpotifyTrack[]> {
  const data = await spotifyFetch<{
    items: Array<{ track: SpotifyTrack }>
  }>(`/me/player/recently-played?limit=${limit}`)
  return data.items.map((i) => i.track).filter(Boolean)
}

export async function getTrack(id: string): Promise<SpotifyTrack> {
  return spotifyFetch<SpotifyTrack>(`/tracks/${id}`)
}

export function formatDuration(ms: number): string {
  const m = Math.floor(ms / 60000)
  const s = Math.floor((ms % 60000) / 1000)
  return `${m}:${s.toString().padStart(2, '0')}`
}

export function artistNames(track: SpotifyTrack): string {
  return track.artists.map((a) => a.name).join(', ')
}
