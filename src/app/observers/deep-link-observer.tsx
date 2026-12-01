import { useEffect } from 'react'
import { ROUTES } from '@/routes/routesList'
import { songs } from '@/service/songs'
import { usePlayerStore } from '@/store/player.store'

function routeFromHash(hash: string) {
  const album = hash.match(/#\/library\/albums\/([^/?]+)/)
  if (album) return `#${ROUTES.ALBUM.PAGE(album[1])}`

  const playlist = hash.match(/#\/library\/playlists\/([^/?]+)/)
  if (playlist) return `#${ROUTES.PLAYLIST.PAGE(playlist[1])}`

  return null
}

export function DeepLinkObserver() {
  useEffect(() => {
    if (!window.api?.onDeepLink) return

    window.api.onDeepLink(async (url: string) => {
      try {
        const parsed = new URL(url)
        const type = parsed.searchParams.get('type') ?? ''
        const id = parsed.searchParams.get('id')

        if (type === 'album' && id) {
          window.location.hash = `#${ROUTES.ALBUM.PAGE(id)}`
          return
        }

        if (type === 'playlist' && id) {
          window.location.hash = `#${ROUTES.PLAYLIST.PAGE(id)}`
          return
        }

        const routed = routeFromHash(parsed.hash)
        if (routed) {
          window.location.hash = routed
          return
        }

        if (!id) return

        const song = await songs.getSong(id)
        if (!song) return

        usePlayerStore.getState().actions.playSong(song)
      } catch {
        // ignore malformed links
      }
    })
  }, [])

  return null
}
