# bratzify fork of Aonsoku

This is a fork of [Aonsoku](https://github.com/victoralvesf/aonsoku) 0.15.0 used for the
bratzify music setup (Navidrome at `https://navidrome.bratzmeister.wtf`).

## Changes on top of upstream

### Share songs, albums, playlists and the current track

Every song, album, playlist and the player bar now have a **Share** action. It opens a dialog that

- creates a **public Navidrome share link** through the Subsonic `createShare` API
  (`https://<server>/share/<id>`), with a 1 day, 7 day, 30 day or unlimited expiry,
- offers **Copy link**, **Open in browser** and **Email**,
- creates an **Aonsoku deep link** (`aonsoku://open?type=album&id=…`) that opens the same item
  directly in a friend's Aonsoku instance.

### Receiving shares (vice versa)

The Electron app registers the `aonsoku://` protocol (already used by the bratzify upload page for
`aonsoku://play?id=…`). Shared links are routed by the deep link observer:

- `aonsoku://open?type=album&id=<albumId>` → album page
- `aonsoku://open?type=playlist&id=<playlistId>` → playlist page
- `aonsoku://open?type=song&id=<songId>` / `aonsoku://play?id=<songId>` → starts playback
- web links to the server containing `#/library/albums/<id>` or `#/library/playlists/<id>` are opened
  in the app as well.

### Autoplay

When the play queue ends the player continues with a similar-songs radio chain instead of stopping
(carried over from the previous bratzify patch).

## Build

```
pnpm install
pnpm build            # web build
pnpm electron:build   # electron main/preload/renderer bundles
pnpm exec electron-builder --linux AppImage --x64
```
