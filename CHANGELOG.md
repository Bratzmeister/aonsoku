# Changelog

All notable changes to the bratzify Aonsoku fork. Versions follow the upstream
`0.15.x` line; the fork's own builds are published as versioned releases on
`https://gitgud.bratzmeister.wtf/bratzmeister/aonsoku/releases`.

## 0.15.6 — 2026-12-02

### Added

- Drag-and-drop reordering in the play queue, both in the queue drawer and in the Big Player's
  Queue tab. The currently playing track keeps its identity/index across the reorder; shuffle
  state is preserved.

## 0.15.5 — 2026-12-02

### Changed

- The retro visualizers are now part of the existing **Big Player** view instead of a separate
  full-screen mode: the Halo ring, Spectrum analyzer, Oscilloscope, Inferno and Milkdrop Plasma
  are styles of the same backdrop.
- A visualizer button in the Big Player toolbar cycles the style; Settings -> Appearance ->
  Visualizer also has a style selector. The separate visualizer overlay, its keyboard handling
  and its settings button were removed.

## 0.15.4 — 2026-12-02

### Added

- Dedicated **visualizer mode** (Big Player toolbar button, Settings -> Appearance, `V`/click to
  cycle): retro Winamp/AIMP-style full-screen visuals over the audio graph — spectrum analyzer
  with peak caps and false-colour gradient, phosphor oscilloscope, pixel fire, and a low-res
  Milkdrop-ish plasma. CRT scanlines, vignette and a monochrome HUD with track info.
- Space pauses/plays, Esc closes; the chosen visual persists.

## 0.15.3 — 2026-12-02

### Added

- Share dialog: **Download file** action for song shares. Saves the original
  file through the Subsonic `download` endpoint (not the stream transcode) to
  the user's Downloads folder via electron-dl, with the browser fallback for
  the web build.

### Packaging

- `media-sound/aonsoku-0.15.3` in `bratzlay`; installed through Portage.
- The packaged build removes the AppImage's `app-update.yml`, so electron-updater
  cannot overwrite Portage-owned files under `/opt/aonsoku`.

## 0.15.2 — 2026-12-02

### Added

- Grimes-style holographic spectrum visualizer in the Big Player: mirrored neon
  ring fed by a Web Audio analyser, chromatic ghost rings, drifting particles and
  a perspective grid; idle synthetic aurora, reduced-motion support.
- Settings → Appearance → Visualizer toggle.

### Changed

- The audio graph is `source → gain → analyser → destination`; playback and
  ReplayGain behaviour are unchanged.

## 0.15.1 — 2026-12-02

### Changed

- Fork branding: About dialog and repository links point to gitgud, the About
  entry is labelled as the bratzify fork.
- `electron-builder` publishes to a generic electron-updater feed on the fork's
  Forgejo `latest` release, so installed forks can no longer update themselves
  into upstream.
- Linux AppImage, Windows NSIS/portable zip and macOS x64/arm64 zips published;
  all unsigned (no code signing certificate; the SignPath Foundation application was denied).

## 0.15.0 — 2026-12-01

### Added

- Initial bratzify fork based on upstream Aonsoku 0.15.0.
- Share songs, albums, playlists and the current track: public Navidrome share
  link with expiry, `aonsoku://` deep links, copy/open/email.
- Receiving `aonsoku://` shares and server links for albums/playlists/songs.
- Autoplay of a similar-song radio chain when the play queue ends.
