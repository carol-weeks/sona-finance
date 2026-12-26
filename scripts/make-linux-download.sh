#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-or-later
# Builds the Linux download for a release: dist/SonaFinance-Linux.tar.gz
# and dist/SonaFinance-Linux-Installer.sh.
#   bash scripts/make-linux-download.sh [TAG]     (default: the newest tag)
# The download holds the app's code from TAG, with the Linux installer
# scripts from the current branch. The starter "sona-finance" at the top runs it.
set -euo pipefail
cd "$(dirname "$0")/.."
TAG=${1:-$(git describe --tags --abbrev=0)}
OUT=dist; mkdir -p "$OUT"
W=$(mktemp -d); trap 'rm -rf "$W"' EXIT
git archive --prefix=SonaFinance/ "$TAG" | tar x -C "$W"
mkdir -p "$W/SonaFinance/scripts"
cp scripts/build-linux.sh scripts/linux-installer.sh scripts/make-linux-download.sh "$W/SonaFinance/scripts/"
cp sona-finance "$W/SonaFinance/sona-finance"
# Only the starter and the .sh scripts may be marked as programs.
find "$W/SonaFinance" -type f ! -name '*.sh' -exec chmod a-x {} +
chmod +x "$W/SonaFinance/sona-finance" "$W/SonaFinance"/scripts/*.sh
tar czf "$OUT/SonaFinance-Linux.tar.gz" --owner=0 --group=0 --sort=name -C "$W" SonaFinance
cp scripts/linux-installer.sh "$OUT/SonaFinance-Linux-Installer.sh"
echo "Made $OUT/SonaFinance-Linux.tar.gz and $OUT/SonaFinance-Linux-Installer.sh from $TAG."
