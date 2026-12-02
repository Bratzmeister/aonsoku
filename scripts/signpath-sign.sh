#!/usr/bin/env bash
# Sign a Windows artifact through the SignPath Foundation REST API and refresh latest.yml.
#
# Requires (in /home/terry/signpath.env or the environment):
#   SIGNPATH_API_TOKEN=...
#   SIGNPATH_ORGANIZATION_ID=...            # GUID from SignPath, org settings
#   SIGNPATH_PROJECT_SLUG=aonsoku
#   SIGNPATH_SIGNING_POLICY_SLUG=release-signing
#   SIGNPATH_ARTIFACT_CONFIGURATION_SLUG=windows-installer
#
# usage: signpath-sign.sh <artifact.exe> [dist-dir]
set -euo pipefail

ENV_FILE="${SIGNPATH_ENV_FILE:-/home/terry/signpath.env}"
if [ -f "$ENV_FILE" ]; then
  # shellcheck disable=SC1090
  . "$ENV_FILE"
fi
for var in SIGNPATH_API_TOKEN SIGNPATH_ORGANIZATION_ID SIGNPATH_PROJECT_SLUG \
           SIGNPATH_SIGNING_POLICY_SLUG SIGNPATH_ARTIFACT_CONFIGURATION_SLUG; do
  if [ -z "${!var:-}" ]; then
    echo "missing $var (put it in $ENV_FILE)" >&2
    exit 1
  fi
done

ARTIFACT="${1:?usage: signpath-sign.sh <artifact.exe> [dist-dir]}"
DIST="${2:-$(dirname "$ARTIFACT")}"
[ -f "$ARTIFACT" ] || { echo "no such artifact: $ARTIFACT" >&2; exit 1; }

BASE="https://app.signpath.io/Api/v1/${SIGNPATH_ORGANIZATION_ID}"
AUTH="Authorization: Bearer ${SIGNPATH_API_TOKEN}"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

echo "submitting $(basename "$ARTIFACT") to SignPath…"
curl -sS -D "$WORK/headers" -o "$WORK/submit.json" -X POST \
  -H "$AUTH" \
  -F "projectSlug=${SIGNPATH_PROJECT_SLUG}" \
  -F "signingPolicySlug=${SIGNPATH_SIGNING_POLICY_SLUG}" \
  -F "artifactConfigurationSlug=${SIGNPATH_ARTIFACT_CONFIGURATION_SLUG}" \
  -F "description=$(basename "$ARTIFACT") built on $(hostname) $(date -Iseconds)" \
  -F "artifact=@${ARTIFACT}" \
  "$BASE/SigningRequests/SubmitWithArtifact"

LOCATION="$(awk 'BEGIN{IGNORECASE=1} /^location:/ {print $2}' "$WORK/headers" | tr -d '\r' | tail -1)"
if [ -z "$LOCATION" ]; then
  echo "submission failed:" >&2
  cat "$WORK/submit.json" >&2
  exit 1
fi
echo "signing request: $LOCATION"

status=""
signed_link=""
for _ in $(seq 1 240); do
  curl -sS -H "$AUTH" -o "$WORK/status.json" "$LOCATION/Status"
  status="$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1])).get("status",""))' "$WORK/status.json")"
  case "$status" in
    Completed)
      signed_link="$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1])).get("signedArtifactLink",""))' "$WORK/status.json")"
      break
      ;;
    WaitingForApproval)
      echo "  status: WaitingForApproval — approve the request in SignPath: https://app.signpath.io"
      ;;
    Failed|Denied|Canceled)
      echo "signing $status:" >&2
      cat "$WORK/status.json" >&2
      exit 1
      ;;
    *)
      echo "  status: ${status:-unknown}"
      ;;
  esac
  sleep 5
done
if [ "$status" != "Completed" ]; then
  echo "timed out waiting for signing (last status: ${status:-unknown})" >&2
  exit 1
fi
if [ -z "$signed_link" ]; then
  signed_link="$LOCATION/SignedArtifact"
fi

OUT="$WORK/signed-$(basename "$ARTIFACT")"
curl -sS -L -H "$AUTH" -o "$OUT" "$signed_link"
echo "downloaded signed artifact ($(stat -c%s "$OUT") bytes)"
if command -v osslsigncode >/dev/null 2>&1; then
  osslsigncode verify -in "$OUT" || echo "warning: osslsigncode verification failed" >&2
fi

cp -f "$OUT" "$ARTIFACT"
"$(dirname "$0")/signpath-update-feed.sh" "$ARTIFACT" "$DIST"
echo "signed artifact installed: $ARTIFACT"
