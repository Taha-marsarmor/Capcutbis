import { useEffect, useMemo, useRef, useState } from 'react'
import { DEMO_TRACKS } from '../data/tracks'
import { useSpotifyAuth } from '../hooks/useSpotifyAuth'
import {
  artistNames,
  formatDuration,
  getLikedTracks,
  getMyPlaylists,
  getPlaylistTracks,
  getRecentlyPlayed,
  getTopTracks,
  getTrack,
  searchTracks,
  type SpotifyPlaylist,
  type SpotifyTrack,
} from '../lib/spotify/api'
import type { MusicTrack } from '../types'

interface MusicPickerProps {
  selected: MusicTrack | null
  onSelect: (track: MusicTrack) => void
}

type MusicTab = 'spotify' | 'demo' | 'upload'
type SpotifyBrowse = 'top' | 'liked' | 'recent' | 'playlists' | 'search'

function toMusicTrack(track: SpotifyTrack): MusicTrack {
  return {
    id: `spotify-${track.id}`,
    name: track.name,
    artist: artistNames(track),
    durationLabel: formatDuration(track.duration_ms),
    mood: 'Spotify',
    kind: 'spotify',
    spotifyId: track.id,
    imageUrl: track.album.images[0]?.url ?? track.album.images[1]?.url,
    isrc: track.external_ids?.isrc,
    spotifyPreviewUrl: track.preview_url,
  }
}

export function MusicPicker({ selected, onSelect }: MusicPickerProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const spotify = useSpotifyAuth()
  const [tab, setTab] = useState<MusicTab>('demo')
  const [browse, setBrowse] = useState<SpotifyBrowse>('top')
  const [query, setQuery] = useState('')
  const [tracks, setTracks] = useState<SpotifyTrack[]>([])
  const [playlists, setPlaylists] = useState<SpotifyPlaylist[]>([])
  const [activePlaylist, setActivePlaylist] = useState<SpotifyPlaylist | null>(null)
  const [loadingList, setLoadingList] = useState(false)
  const [listError, setListError] = useState<string | null>(null)

  useEffect(() => {
    if (spotify.connected) setTab('spotify')
  }, [spotify.connected])

  useEffect(() => {
    if (!spotify.connected || tab !== 'spotify') return
    let cancelled = false

    const load = async () => {
      setLoadingList(true)
      setListError(null)
      try {
        if (browse === 'playlists' && !activePlaylist) {
          const list = await getMyPlaylists()
          if (!cancelled) {
            setPlaylists(list)
            setTracks([])
          }
          return
        }
        let items: SpotifyTrack[] = []
        if (browse === 'top') items = await getTopTracks()
        else if (browse === 'liked') items = await getLikedTracks()
        else if (browse === 'recent') items = await getRecentlyPlayed()
        else if (browse === 'playlists' && activePlaylist) {
          items = await getPlaylistTracks(activePlaylist.id)
        } else if (browse === 'search' && query.trim().length >= 2) {
          items = await searchTracks(query)
        }
        if (!cancelled) setTracks(items)
      } catch (e) {
        if (!cancelled) {
          setListError(e instanceof Error ? e.message : 'Impossible de charger Spotify')
          setTracks([])
        }
      } finally {
        if (!cancelled) setLoadingList(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [spotify.connected, tab, browse, activePlaylist, query])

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

  const pickSpotifyTrack = async (track: SpotifyTrack) => {
    try {
      // Enrich with ISRC / preview from full track endpoint when possible
      const full = await getTrack(track.id).catch(() => track)
      onSelect(toMusicTrack(full))
    } catch {
      onSelect(toMusicTrack(track))
    }
  }

  const hint = useMemo(() => {
    if (tab === 'spotify') {
      return 'Connecté à Spotify : la piste choisie est calée sur le rythme (aperçu ~30 s).'
    }
    return 'L’IA détecte le BPM et les coups forts pour caler chaque photo.'
  }, [tab])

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
            setTab('upload')
          }}
        />
      </header>

      <div className="music-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          className={`music-tabs__btn ${tab === 'spotify' ? 'music-tabs__btn--active' : ''}`}
          onClick={() => setTab('spotify')}
        >
          Spotify
        </button>
        <button
          type="button"
          role="tab"
          className={`music-tabs__btn ${tab === 'demo' ? 'music-tabs__btn--active' : ''}`}
          onClick={() => setTab('demo')}
        >
          Démos
        </button>
        <button
          type="button"
          role="tab"
          className={`music-tabs__btn ${tab === 'upload' ? 'music-tabs__btn--active' : ''}`}
          onClick={() => setTab('upload')}
        >
          Fichier
        </button>
      </div>

      {tab === 'spotify' && (
        <div className="spotify-box">
          {!spotify.configured && (
            <div className="spotify-empty">
              <p>
                Pour brancher ton compte Spotify, ajoute ton Client ID dans{' '}
                <code>.env</code> :
              </p>
              <pre className="spotify-code">VITE_SPOTIFY_CLIENT_ID=ton_client_id</pre>
              <p className="panel__hint">
                Crée une app sur{' '}
                <a href="https://developer.spotify.com/dashboard" target="_blank" rel="noreferrer">
                  developer.spotify.com
                </a>
                , puis ajoute l’URL de Cadence en Redirect URI.
              </p>
            </div>
          )}

          {spotify.configured && !spotify.connected && (
            <div className="spotify-empty">
              <p>Choisis ta musique directement depuis ton Spotify.</p>
              <button
                type="button"
                className="btn btn--spotify"
                disabled={spotify.busy}
                onClick={() => void spotify.login()}
              >
                {spotify.busy ? 'Connexion…' : 'Se connecter avec Spotify'}
              </button>
              {spotify.error && <p className="studio__error">{spotify.error}</p>}
            </div>
          )}

          {spotify.connected && (
            <>
              <div className="spotify-user">
                <div className="spotify-user__who">
                  {spotify.user?.images?.[0]?.url ? (
                    <img src={spotify.user.images[0].url} alt="" />
                  ) : (
                    <span className="spotify-user__fallback" aria-hidden>
                      ♪
                    </span>
                  )}
                  <strong>{spotify.user?.display_name ?? 'Spotify'}</strong>
                </div>
                <button type="button" className="btn btn--ghost" onClick={spotify.logout}>
                  Déconnexion
                </button>
              </div>

              <div className="spotify-browse">
                {(
                  [
                    ['top', 'Top'],
                    ['liked', 'Likés'],
                    ['recent', 'Récents'],
                    ['playlists', 'Playlists'],
                    ['search', 'Recherche'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    className={`chip ${browse === id ? 'chip--active' : ''}`}
                    onClick={() => {
                      setBrowse(id)
                      setActivePlaylist(null)
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {browse === 'search' && (
                <input
                  className="spotify-search"
                  type="search"
                  placeholder="Titre, artiste…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              )}

              {browse === 'playlists' && !activePlaylist && (
                <ul className="playlist-list">
                  {playlists.map((pl) => (
                    <li key={pl.id}>
                      <button
                        type="button"
                        className="playlist-item"
                        onClick={() => setActivePlaylist(pl)}
                      >
                        {pl.images[0]?.url ? (
                          <img src={pl.images[0].url} alt="" />
                        ) : (
                          <span className="playlist-item__ph" />
                        )}
                        <span>
                          <strong>{pl.name}</strong>
                          <span>
                            {pl.tracks.total} titres · {pl.owner.display_name ?? 'Playlist'}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {browse === 'playlists' && activePlaylist && (
                <button
                  type="button"
                  className="btn btn--ghost spotify-back"
                  onClick={() => setActivePlaylist(null)}
                >
                  ← {activePlaylist.name}
                </button>
              )}

              {loadingList && <p className="panel__hint">Chargement Spotify…</p>}
              {listError && <p className="studio__error">{listError}</p>}

              {(browse !== 'playlists' || activePlaylist) && (
                <ul className="track-list track-list--spotify">
                  {tracks.map((track) => {
                    const active = selected?.id === `spotify-${track.id}`
                    const cover = track.album.images[track.album.images.length - 1]?.url
                    return (
                      <li key={track.id}>
                        <button
                          type="button"
                          className={`track track--spotify ${active ? 'track--active' : ''}`}
                          onClick={() => void pickSpotifyTrack(track)}
                        >
                          {cover ? (
                            <img className="track__cover" src={cover} alt="" />
                          ) : (
                            <span className="track__wave" aria-hidden>
                              <i />
                              <i />
                              <i />
                              <i />
                            </span>
                          )}
                          <span className="track__meta">
                            <strong>{track.name}</strong>
                            <span>{artistNames(track)}</span>
                          </span>
                          <span className="track__duration">{formatDuration(track.duration_ms)}</span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </>
          )}
        </div>
      )}

      {tab === 'demo' && (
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
        </ul>
      )}

      {tab === 'upload' && (
        <div className="spotify-empty">
          <p>Importe un MP3 / WAV / M4A depuis ton appareil.</p>
          <button type="button" className="btn btn--primary" onClick={() => inputRef.current?.click()}>
            Choisir un fichier audio
          </button>
          {selected?.kind === 'upload' && (
            <button
              type="button"
              className="track track--active"
              style={{ marginTop: '0.75rem', width: '100%' }}
              onClick={() => onSelect(selected)}
            >
              <span className="track__meta">
                <strong>{selected.name}</strong>
                <span>Fichier importé</span>
              </span>
            </button>
          )}
        </div>
      )}

      <p className="panel__hint">{hint}</p>
    </section>
  )
}
