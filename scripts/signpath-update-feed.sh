#!/usr/bin/env bash
# Refresh electron-updater's latest.yml after an installer was signed out-of-band.
#
# Code signing changes the installer bytes, so the sha512/size recorded by electron-builder are
# stale and the blockmap (used for differential updates) no longer matches. electron-updater falls
# back to a full download when the blockmap is absent, so we drop it.
#
# usage: signpath-update-feed.sh <signed-installer.exe> [dist-dir]
set -euo pipefail

EXE="${1:?usage: signpath-update-feed.sh <signed-installer.exe> [dist-dir]}"
DIST="${2:-dist}"
[ -f "$EXE" ] || { echo "no such artifact: $EXE" >&2; exit 1; }
mkdir -p "$DIST"
NAME="$(basename "$EXE")"
cp -f "$EXE" "$DIST/$NAME"
rm -f "$DIST"/*.exe.blockmap

python3 - "$DIST/$NAME" "$DIST/latest.yml" <<'PY'
import base64
import datetime
import hashlib
import pathlib
import re
import sys

artifact = pathlib.Path(sys.argv[1])
feed = pathlib.Path(sys.argv[2])

version = ""
if feed.exists():
    match = re.search(r"^version:\s*(\S+)", feed.read_text(), re.M)
    if match:
        version = match.group(1)
if not version:
    version = "0.0.0"

data = artifact.read_bytes()
sha512 = base64.b64encode(hashlib.sha512(data).digest()).decode()
release_date = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z")

feed.write_text(
    f"version: {version}\n"
    f"files:\n"
    f"  - url: {artifact.name}\n"
    f"    sha512: {sha512}\n"
    f"    size: {len(data)}\n"
    f"path: {artifact.name}\n"
    f"sha512: {sha512}\n"
    f"releaseDate: '{release_date}'\n"
)
print(f"updated {feed} for {artifact.name} ({len(data)} bytes)")
PY
