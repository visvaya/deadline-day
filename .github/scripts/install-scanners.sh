#!/usr/bin/env bash
# Installs the named scanners (gitleaks, actionlint, shellcheck, lychee) from their release archives into
# $RUNNER_TEMP/bin, checks each archive against the SHA-256 pinned here, and puts the directory on PATH
# for the later steps of the job. One place for the versions, which no bot updates: the weekly freshness
# job (.github/freshness.json) fails when a newer release is old enough.
# Usage: bash .github/scripts/install-scanners.sh <scanner>...
set -euo pipefail

GITLEAKS_VERSION=8.30.1
GITLEAKS_SHA256=551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb
ACTIONLINT_VERSION=1.7.12
ACTIONLINT_SHA256=8aca8db96f1b94770f1b0d72b6dddcb1ebb8123cb3712530b08cc387b349a3d8
SHELLCHECK_VERSION=0.12.0
SHELLCHECK_SHA256=11b3672390576d2dc9d7172d52d51a90f917100b07e0f840a1a96bcc6bc9294e
LYCHEE_VERSION=0.24.2
LYCHEE_SHA256=1f4e0ef7f6554a6ed33dd7ac144fb2e1bbed98598e7af973042fc5cd43951c9a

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
    lychee)
      fetch "https://github.com/lycheeverse/lychee/releases/download/lychee-v${LYCHEE_VERSION}/lychee-x86_64-unknown-linux-gnu.tar.gz" \
        "$LYCHEE_SHA256" "$archive"
      tar -xzf "$archive" -C "$bin" --strip-components=1 lychee-x86_64-unknown-linux-gnu/lychee
      ;;
    *)
      echo "install-scanners.sh: unknown scanner '$scanner'" >&2
      exit 2
      ;;
  esac
done

echo "$bin" >> "$GITHUB_PATH"
