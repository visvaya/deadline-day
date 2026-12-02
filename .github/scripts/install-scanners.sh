#!/usr/bin/env bash
# Installs the named scanners (gitleaks, actionlint, shellcheck) from their release archives into
# $RUNNER_TEMP/bin, checks each archive against the SHA-256 pinned here, and puts the directory on PATH
# for the later steps of the job. One place for the versions, which no bot updates: the weekly freshness
# job (.github/freshness.json) fails when a newer release is old enough.
# Usage: bash .github/scripts/install-scanners.sh <scanner>...
set -euo pipefail

GITLEAKS_VERSION=8.30.1
GITLEAKS_SHA256=551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb
ACTIONLINT_VERSION=1.7.12
ACTIONLINT_SHA256=8aca8db96f1b94770f1b0d72b6dddcb1ebb8123cb3712530b08cc387b349a3d8
SHELLCHECK_VERSION=0.11.0
SHELLCHECK_SHA256=b7af85e41cc99489dcc21d66c6d5f3685138f06d34651e6d34b42ec6d54fe6f6

bin="${RUNNER_TEMP:?}/bin"
mkdir -p "$bin"

# fetch <url> <sha256> <archive path>
fetch() {
  curl -sSfL -o "$3" "$1"
  echo "$2  $3" | sha256sum -c -
}

for scanner in "$@"; do
  archive="$RUNNER_TEMP/$scanner.tar.gz"
  case "$scanner" in
    gitleaks)
      fetch "https://github.com/gitleaks/gitleaks/releases/download/v${GITLEAKS_VERSION}/gitleaks_${GITLEAKS_VERSION}_linux_x64.tar.gz" \
        "$GITLEAKS_SHA256" "$archive"
      tar -xzf "$archive" -C "$bin" gitleaks
      ;;
    actionlint)
      fetch "https://github.com/rhysd/actionlint/releases/download/v${ACTIONLINT_VERSION}/actionlint_${ACTIONLINT_VERSION}_linux_amd64.tar.gz" \
        "$ACTIONLINT_SHA256" "$archive"
      tar -xzf "$archive" -C "$bin" actionlint
      ;;
    shellcheck)
      fetch "https://github.com/koalaman/shellcheck/releases/download/v${SHELLCHECK_VERSION}/shellcheck-v${SHELLCHECK_VERSION}.linux.x86_64.tar.gz" \
        "$SHELLCHECK_SHA256" "$archive"
      tar -xzf "$archive" -C "$bin" --strip-components=1 "shellcheck-v${SHELLCHECK_VERSION}/shellcheck"
      ;;
    *)
      echo "install-scanners.sh: unknown scanner '$scanner'" >&2
      exit 2
      ;;
  esac
done

echo "$bin" >> "$GITHUB_PATH"
