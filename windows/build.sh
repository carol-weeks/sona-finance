#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-or-later
# Build the Windows version on Linux:
#   nix-shell -p curl unzip zip nsis librsvg imagemagick python3 --run windows/build.sh
# Makes windows/build/SonaFinance-Setup.exe and SonaFinance-Windows.zip
set -euo pipefail
cd "$(dirname "$0")"
EV=45.4.1   # Electron version
URL=https://github.com/electron/electron/releases/download/v$EV
ZIP=electron-v$EV-win32-x64.zip
VERSION=$(sed -n 's/.*"version": "\([^"]*\)".*/\1/p' app/package.json)
:
mkdir -p cache; rm -rf build; mkdir -p build/SonaFinance
[ -f cache/$ZIP ] || { curl -fL --retry 3 -o cache/$ZIP.part $URL/$ZIP; mv cache/$ZIP.part cache/$ZIP; }
curl -fsSL -o cache/SHASUMS256.txt $URL/SHASUMS256.txt
(cd cache && grep -F "*$ZIP" SHASUMS256.txt | sha256sum -c -)
D=build/SonaFinance
unzip -q cache/$ZIP -d $D
mv $D/electron.exe $D/SonaFinance.exe
mv $D/LICENSE $D/LICENSE.electron.txt
rm -f $D/resources/default_app.asar
cp ../LICENSE $D/LICENSE-SONA-FINANCE.txt
cp -r app $D/resources/app
cp -rL ../www $D/resources/app/www
rsvg-convert -w 256 -h 256 ../data/org.sona.Finance.svg -o build/icon.png
magick build/icon.png -define icon:auto-resize=256,64,48,32,16 $D/resources/app/icon.ico
(cd build && zip -qr9 SonaFinance-Windows.zip SonaFinance)
makensis -V2 -DSRC=build/SonaFinance -DOUT=build/SonaFinance-Setup.exe -DVERSION=$VERSION -NOCD installer.nsi
ls -l build
