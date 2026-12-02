# bratzify fork of Aonsoku

This is a fork of [Aonsoku](https://github.com/victoralvesf/aonsoku) (upstream 0.15.0) used for the
bratzify music setup (Navidrome at `https://navidrome.bratzmeister.wtf`).

Fork repository: https://gitgud.bratzmeister.wtf/bratzmeister/aonsoku

## Changes on top of upstream

### Share songs, albums, playlists and the current track

Every song, album, playlist and the player bar now have a **Share** action. It opens a dialog that

- creates a **public Navidrome share link** through the Subsonic `createShare` API
  (`https://<server>/share/<id>`), with a 1 day, 7 day, 30 day or unlimited expiry,
- offers **Copy link**, **Open in browser**, **Email** and, for songs, **Download file**
  (original file via the Subsonic `download` endpoint, saved through electron-dl to the
  user's Downloads folder),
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

### Visualizer styles

The Big Player backdrop is the visualizer; a toolbar button (`visualizer-style-button`) cycles
through the styles and Settings -> Appearance -> Visualizer selects one directly:

- **Halo** — the original holographic ring, chromatic ghosts, particles and grid (default).
- **Spectrum Analyzer** — Winamp-style bars with peak caps and a green/yellow/red gradient.
- **Oscilloscope** — phosphor waveform with grid and ghost trace.
- **Inferno** — AIMP-ish flame columns driven by the spectrum.
- **Milkdrop Plasma** — low-resolution psychedelic plasma with a waveform overlay.

There is no separate visualizer screen. The selected style persists.

### Big Player visualizer
A Grimes-ish holographic spectrum fills the Big Player backdrop: mirrored neon ring driven by
the Web Audio analyser, chromatic ghost rings, drifting particles and a synthetic perspective
grid. It reads the audio graph that already exists for ReplayGain (source → gain → analyser →
destination), so it does not affect playback. Toggle it under **Settings → Appearance →
Visualizer**; it falls back to a slow synthetic aurora when nothing is playing or the context is
suspended.

### Autoplay

When the play queue ends the player continues with a similar-songs radio chain instead of stopping
(carried over from the previous bratzify patch).

### Fork branding and update feed

- Version is `0.15.1` so the fork can update itself independently of upstream.
- About dialog and `package.json` link to **gitgud** (`bratzmeister/aonsoku`), not upstream GitHub.
  The About dialog is labelled *bratzify fork*.
- `app-update.yml` uses an electron-updater **generic** feed:
  `https://gitgud.bratzmeister.wtf/bratzmeister/aonsoku/releases/download/latest`.
  The fork therefore never pulls an upstream build over itself.

## Build

```
pnpm install
pnpm electron:build   # electron main/preload/renderer bundles
```

Platform artifacts (all built from this Linux checkout):

```
# Linux AppImage + update feed
pnpm exec electron-builder --linux AppImage --x64 --publish never

# Windows installer (needs wine, e.g. the electronuserland/builder:wine container)
pnpm exec electron-builder --win nsis --x64 -c.npmRebuild=false -c.win.signAndEditExecutable=false --publish never

# Windows portable zip (no wine) + macOS zips
pnpm exec electron-builder --win zip --x64 -c.npmRebuild=false -c.win.signAndEditExecutable=false --publish never
pnpm exec electron-builder --mac zip --x64 --arm64 -c.npmRebuild=false --publish never
```

`-c.npmRebuild=false` is deliberate: the only native dependencies in the tree are optional
(`bufferutil`, `utf-8-validate` for ws and `register-scheme` for discord-rpc, all of which have
working JS/try-catch fallbacks). Cross-compiling them with mingw is not worth the toolchain.

Output in `dist/`:

| platform | files |
|---|---|
| Linux | `Aonsoku-v0.15.1-linux-x86_64.AppImage`, `latest-linux.yml` |
| Windows | `Aonsoku-v0.15.1-win-x64.exe` + `latest.yml` (NSIS installer) and/or `Aonsoku-v0.15.1-win-x64.zip` |
| macOS | `Aonsoku-v0.15.1-mac-x64.zip`, `Aonsoku-v0.15.1-mac-arm64.zip`, `latest-mac.yml` |

macOS builds are unsigned (ad-hoc signing is not possible on Linux); Windows builds are unsigned
too, so SmartScreen/Gatekeeper will show the usual warning. macOS x64 and arm64 are both included
in `latest-mac.yml`, electron-updater picks the right one.

## Releases, history and changelog

- Every version gets a permanent **`v<version>`** release with the platform installers and a
  `SHA512SUMS-<version>.txt`; these releases are never deleted or rewritten.
- The rolling **`latest`** release is only the electron-updater feed target. Its body is updated and
  its assets are replaced on each release; clients on an older version pick it up from
  `releases/download/latest/latest-*.yml`.
- `CHANGELOG.md` holds the human-readable history; release bodies are generated from its sections.
- Publish with:
  ```
  scripts/release-forgejo.py --version 0.15.3 [--update-latest]
  ```
  Without `--update-latest` it only creates/updates the versioned release (safe default). With it,
  it also replaces the assets on `latest`. Neither path deletes a versioned release.

## Install / upgrade (Portage)

The desktop runs `media-sound/aonsoku` from `bratzlay`, not a hand-extracted AppImage:

```
sudo emaint sync -r bratzlay
sudo emerge -u media-sound/aonsoku
```

The ebuild installs the extracted AppImage into `/opt/aonsoku`, creates `/usr/bin/aonsoku` and the
desktop entry, and removes the bundled `app-update.yml` so electron-updater cannot overwrite
Portage-owned files. Restart Aonsoku afterwards; the running process keeps the old binary until
relaunched.

## GitHub mirror CI

The GitHub mirror only runs `windows-signpath.yml` (manual dispatch), which is what SignPath uses
for the trusted build. Upstream's `publish-docker.yml` and `release.yml` were removed: the Docker
image (GHCR) is an upstream deployment artifact we never use, and desktop releases are built here
and published on Forgejo, so their tag-triggered failures were pure noise.

## Windows code signing

Windows installers are signed through the **SignPath Foundation** free open-source program.
The GitHub mirror (`Bratzmeister/aonsoku`) carries a `Windows signed build` workflow that builds the
NSIS installer and submits it to SignPath; `scripts/signpath-sign.sh` does the same through the
SignPath REST API from bratzstation. Setup details: `signpath/README.md`.

Builds without signing credentials are still produced (unsigned) — the signing step is guarded by
the presence of the SignPath project variables.
