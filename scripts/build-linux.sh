#!/usr/bin/env bash
# Build Flogic untuk Linux.
#   ./scripts/build-linux.sh deb        # paket .deb
#   ./scripts/build-linux.sh rpm        # paket .rpm
#   ./scripts/build-linux.sh appimage   # .AppImage
#   ./scripts/build-linux.sh all        # deb + rpm + appimage
#   ./scripts/build-linux.sh bin        # hanya biner (tanpa installer): src-tauri/target/release/flogic
#   ./scripts/build-linux.sh pkg        # paket pacman (.pkg.tar.zst) lewat makepkg — khusus Arch
#   ./scripts/build-linux.sh pkg-install# seperti pkg, lalu langsung dipasang (pacman -U)
set -euo pipefail
cd "$(dirname "$0")/.."

TARGET="${1:-deb}"
RUN() { echo "+ $*"; [[ "${DRY_RUN:-0}" == "1" ]] || "$@"; }

# NO_STRIP: linuxdeploy (AppImage) gagal pada binutils baru di distro rolling seperti Arch.
# APPIMAGE_EXTRACT_AND_RUN: tidak butuh FUSE untuk menjalankan alat AppImage saat build.
export NO_STRIP=true
export APPIMAGE_EXTRACT_AND_RUN=1

if [[ ! -d node_modules ]]; then
  RUN npm ci
fi

case "$TARGET" in
  deb|rpm|appimage) RUN npm run tauri:build -- --bundles "$TARGET" ;;
  all)              RUN npm run tauri:build ;;
  bin)              RUN npm run tauri:build -- --no-bundle ;;
  pkg)              (cd packaging/arch && RUN makepkg -sf) ;;
  pkg-install)      (cd packaging/arch && RUN makepkg -sfi) ;;
  *) echo "Target tidak dikenal: $TARGET (deb|rpm|appimage|all|bin|pkg|pkg-install)" >&2; exit 2 ;;
esac

[[ "${DRY_RUN:-0}" == "1" ]] && exit 0
echo
echo "Hasil build:"
find src-tauri/target/release/bundle packaging/arch -maxdepth 3 \( -name '*.deb' -o -name '*.rpm' -o -name '*.AppImage' -o -name '*.pkg.tar.*' \) 2>/dev/null | sed 's/^/  /'
[[ "$TARGET" == "bin" ]] && echo "  src-tauri/target/release/flogic"
exit 0
