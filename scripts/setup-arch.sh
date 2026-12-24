#!/usr/bin/env bash
# Menyiapkan Arch Linux (dan turunannya: Manjaro, EndeavourOS, CachyOS) untuk build Flogic.
#   ./scripts/setup-arch.sh             # untuk build desktop Linux
#   ./scripts/setup-arch.sh --android   # + JDK 21 dan adb untuk build Android
set -euo pipefail

ANDROID=0
[[ "${1:-}" == "--android" ]] && ANDROID=1

if ! command -v pacman >/dev/null 2>&1; then
  echo "Skrip ini khusus Arch Linux (butuh pacman). Distro lain: lihat BUILD.md." >&2
  exit 1
fi
if [[ $EUID -eq 0 ]]; then
  echo "Jalankan sebagai pengguna biasa (bukan root); sudo dipanggil saat perlu." >&2
  exit 1
fi

echo "==> Memasang paket sistem (pacman)"
PKGS=(
  # Dependensi Tauri v2 di Arch (https://v2.tauri.app/start/prerequisites/#linux)
  webkit2gtk-4.1 base-devel curl wget file openssl appmenu-gtk-module libappindicator-gtk3 librsvg xdotool
  # Tambahan untuk bundel AppImage dan pengembangan
  patchelf git nodejs npm rustup
)
if [[ $ANDROID -eq 1 ]]; then
  PKGS+=(jdk21-openjdk android-tools unzip)
fi
sudo pacman -S --needed "${PKGS[@]}"

echo "==> Menyiapkan Rust (rustup)"
if ! rustc --version >/dev/null 2>&1; then
  rustup default stable
fi
rustup update stable

ver_ge() { [[ "$(printf '%s\n%s\n' "$2" "$1" | sort -V | head -n1)" == "$2" ]]; }
RUST_V="$(rustc --version | awk '{print $2}')"
NODE_V="$(node --version | tr -d v)"
ver_ge "$RUST_V" "1.92.0" || { echo "Rust $RUST_V terlalu lama (butuh >= 1.92). Jalankan: rustup update stable" >&2; exit 1; }
ver_ge "$NODE_V" "20.0.0" || { echo "Node $NODE_V terlalu lama (butuh >= 20)." >&2; exit 1; }
echo "Rust $RUST_V, Node $NODE_V — OK"

if [[ $ANDROID -eq 1 ]]; then
  echo "==> JDK 21 sebagai default"
  sudo archlinux-java set java-21-openjdk || true
  echo
  echo "Lanjutkan dengan SDK Android: ./scripts/setup-android.sh <commandlinetools-linux-*.zip>"
  echo "(unduh dari https://developer.android.com/studio#command-line-tools-only)"
fi

echo
echo "Selesai. Berikutnya:"
echo "  npm install"
echo "  ./scripts/build-linux.sh deb"
