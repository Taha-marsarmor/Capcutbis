/**
 * Resolve a playable ~30s preview for beat analysis.
 * Spotify often omits preview_url for new apps — Deezer ISRC fallback fills the gap.
 */

export async function resolvePreviewUrl(options: {
  spotifyPreviewUrl?: string | null
  isrc?: string | null
  title: string
  artist: string
}): Promise<{ url: string; source: 'spotify' | 'deezer'; proxiedUrl: string }> {
  let remote: string | null = null
  let source: 'spotify' | 'deezer' = 'spotify'

  if (options.spotifyPreviewUrl) {
    remote = options.spotifyPreviewUrl
    source = 'spotify'
  } else if (options.isrc) {
    remote = await fetchDeezerByIsrc(options.isrc)
    source = 'deezer'
  }

  if (!remote) {
    remote = await fetchDeezerBySearch(options.title, options.artist)
    source = 'deezer'
  }

  if (!remote) {
    throw new Error(
      'Aperçu audio introuvable pour ce titre Spotify. Choisissez un autre morceau ou importez le fichier.',
    )
  }

  return {
    url: remote,
    source,
    proxiedUrl: `/api/audio-proxy?url=${encodeURIComponent(remote)}`,
  }
}

async function fetchDeezerByIsrc(isrc: string): Promise<string | null> {
  try {
    const res = await fetch(`/api/deezer/track/isrc:${encodeURIComponent(isrc)}`)
    if (!res.ok) return null
    const data = (await res.json()) as { preview?: string; error?: unknown }
    return data.preview || null
  } catch {
    return null
  }
}

async function fetchDeezerBySearch(title: string, artist: string): Promise<string | null> {
  try {
    const q = `track:"${title}" artist:"${artist}"`
    const res = await fetch(`/api/deezer/search/track?q=${encodeURIComponent(q)}&limit=5`)
    if (!res.ok) return null
    const data = (await res.json()) as {
      data?: Array<{ title: string; artist: { name: string }; preview: string }>
    }
    const items = data.data ?? []
    const artistKey = artist.split(',')[0]?.trim().toLowerCase() ?? ''
    const exact = items.find(
      (t) =>
        t.preview &&
        t.title.toLowerCase() === title.toLowerCase() &&
        t.artist.name.toLowerCase().includes(artistKey),
    )
    if (exact?.preview) return exact.preview
    return items.find((t) => t.preview)?.preview ?? null
  } catch {
    return null
  }
}
