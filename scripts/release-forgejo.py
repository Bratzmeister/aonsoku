#!/usr/bin/env python3
"""Publish Aonsoku artifacts to Forgejo without deleting release history.

A versioned release (``v<version>``) is immutable-ish: it is created once with the
changelog section and the platform installers, and never deleted. The rolling
``latest`` release exists only as the electron-updater feed target; its body is
updated, and only its assets are replaced when ``--update-latest`` is passed.

Usage:
    FORGEJO_TOKEN=... scripts/release-forgejo.py --version 0.15.3
    FORGEJO_TOKEN=... scripts/release-forgejo.py --version 0.15.3 --update-latest

Without ``FORGEJO_TOKEN`` the token is read from
/home/terry/.config/forgejo/mizu-admin.token.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import pathlib
import re
import sys
import urllib.error
import urllib.request

BASE = "https://gitgud.bratzmeister.wtf"
REPO = "bratzmeister/aonsoku"
TOKEN_FILE = pathlib.Path("/home/terry/.config/forgejo/mizu-admin.token")
CHANGELOG = pathlib.Path(__file__).resolve().parent.parent / "CHANGELOG.md"
LATEST_NAME = "latest"


def token() -> str:
    import os

    value = os.environ.get("FORGEJO_TOKEN", "").strip()
    if value:
        return value
    if TOKEN_FILE.exists():
        return TOKEN_FILE.read_text().strip()
    raise SystemExit("FORGEJO_TOKEN is not set and the token file is missing")


def api(path: str, data: bytes | None = None, method: str = "GET",
        headers: dict | None = None):
    request_headers = {"Authorization": "token " + token()}
    if headers:
        request_headers.update(headers)
    req = urllib.request.Request(BASE + "/api/v1" + path, data=data,
                                 headers=request_headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=120) as response:
            raw = response.read()
            return json.loads(raw) if raw else None
    except urllib.error.HTTPError as error:
        raise SystemExit(f"{method} {path}: HTTP {error.code}: "
                         f"{error.read().decode(errors='replace')}") from error


def changelog_section(version: str) -> str:
    if not CHANGELOG.exists():
        return ""
    text = CHANGELOG.read_text()
    match = re.search(rf"^## {re.escape(version)}\b.*?(?=^## |\Z)", text,
                      re.M | re.S)
    if not match:
        return ""
    return match.group(0).strip()


def asset_paths(dist: pathlib.Path, version: str) -> tuple[list[pathlib.Path], list[pathlib.Path]]:
    prefix = f"Aonsoku-v{version}"
    installers = [
        dist / f"{prefix}-linux-x86_64.AppImage",
        dist / f"{prefix}-win-x64.exe",
        dist / f"{prefix}-win-x64.exe.blockmap",
        dist / f"{prefix}-win-x64.zip",
        dist / f"{prefix}-mac-x64.zip",
        dist / f"{prefix}-mac-x64.zip.blockmap",
        dist / f"{prefix}-mac-arm64.zip",
        dist / f"{prefix}-mac-arm64.zip.blockmap",
    ]
    feeds = [
        dist / "latest-linux.yml",
        dist / "latest.yml",
        dist / "latest-mac.yml",
    ]
    return ([item for item in installers if item.exists()],
            [item for item in feeds if item.exists()])


def checksum_file(paths: list[pathlib.Path], destination: pathlib.Path) -> pathlib.Path:
    lines = []
    for path in paths:
        digest = hashlib.sha512(path.read_bytes()).hexdigest()
        lines.append(f"{digest}  {path.name}")
    destination.write_text("\n".join(lines) + "\n")
    return destination


def find_release(tag: str):
    for release in api(f"/repos/{REPO}/releases?limit=100") or []:
        if release.get("tag_name") == tag:
            return release
    return None


def ensure_versioned_release(version: str, assets: list[pathlib.Path]) -> dict:
    tag = f"v{version}"
    release = find_release(tag)
    section = changelog_section(version)
    body = (
        f"{section}\n\n"
        f"Full changelog: {BASE}/{REPO}/src/branch/main/CHANGELOG.md"
    ).strip()

    if release is None:
        release = api(
            f"/repos/{REPO}/releases",
            data=json.dumps({
                "tag_name": tag,
                "target_commitish": "main",
                "name": f"Aonsoku {version}",
                "body": body,
                "draft": False,
                "prerelease": False,
            }).encode(),
            method="POST",
            headers={"Content-Type": "application/json"},
        )
        print(f"created release {tag}")
    else:
        print(f"release {tag} already exists ({release['id']})")
        release = api(
            f"/repos/{REPO}/releases/{release['id']}",
            data=json.dumps({"body": body}).encode(),
            method="PATCH",
            headers={"Content-Type": "application/json"},
        )

    existing = {asset["name"] for asset in release.get("assets", [])}
    for path in assets:
        if path.name in existing:
            continue
        upload(release["id"], path)
    return release


def upload(release_id: int, path: pathlib.Path) -> None:
    boundary = "----bratzifyboundary"
    body = b"".join([
        (f"--{boundary}\r\nContent-Disposition: form-data; "
         f"name=\"attachment\"; filename=\"{path.name}\"\r\n"
         f"Content-Type: application/octet-stream\r\n\r\n").encode(),
        path.read_bytes(),
        f"\r\n--{boundary}--\r\n".encode(),
    ])
    api(f"/repos/{REPO}/releases/{release_id}/assets?name={path.name}",
        data=body, method="POST",
        headers={"Content-Type": "multipart/form-data; boundary=" + boundary})
    print(f"  uploaded {path.name} ({path.stat().st_size} bytes)")


def update_latest(version: str, assets: list[pathlib.Path]) -> dict:
    release = find_release(LATEST_NAME)
    section = changelog_section(version)
    body = (
        f"Rolling electron-updater feed for the bratzify Aonsoku fork (currently {version}).\n"
        f"Installers and full history live in the versioned `v{version}` release.\n\n"
        f"{section}\n\n"
        f"Full changelog: {BASE}/{REPO}/src/branch/main/CHANGELOG.md"
    ).strip()

    if release is None:
        release = api(
            f"/repos/{REPO}/releases",
            data=json.dumps({
                "tag_name": LATEST_NAME,
                "target_commitish": "main",
                "name": "Latest fork build",
                "body": body,
            }).encode(),
            method="POST",
            headers={"Content-Type": "application/json"},
        )
        print("created rolling latest release")
    else:
        release = api(
            f"/repos/{REPO}/releases/{release['id']}",
            data=json.dumps({"name": f"Latest fork build {version}",
                             "body": body}).encode(),
            method="PATCH",
            headers={"Content-Type": "application/json"},
        )

    for asset in release.get("assets", []):
        api(f"/repos/{REPO}/releases/{release['id']}/assets/{asset['id']}",
            method="DELETE")
        print(f"  removed stale latest asset {asset['name']}")
    for path in assets:
        upload(release["id"], path)
    return release


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--version", required=True)
    parser.add_argument("--dist", type=pathlib.Path,
                        default=pathlib.Path(__file__).resolve().parent.parent / "dist")
    parser.add_argument("--update-latest", action="store_true",
                        help="replace the rolling latest release assets too")
    args = parser.parse_args()

    installers, feeds = asset_paths(args.dist, args.version)
    if not installers:
        raise SystemExit(f"no installers for {args.version} in {args.dist}")
    sums = checksum_file(installers, args.dist / f"SHA512SUMS-{args.version}.txt")
    versioned_assets = installers + [sums]

    ensure_versioned_release(args.version, versioned_assets)

    if args.update_latest:
        update_latest(args.version, installers + feeds + [sums])
    return 0


if __name__ == "__main__":
    sys.exit(main())
