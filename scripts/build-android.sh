#!/usr/bin/env bash
# Build APK Android.
#   ./scripts/build-android.sh debug             # APK debug (langsung bisa dipasang)
#   ./scripts/build-android.sh release           # APK rilis bertanda tangan (butuh keystore.properties)
#   ./scripts/build-android.sh debug --install   # lalu pasang ke ponsel via adb
set -euo pipefail
cd "$(dirname "$0")/.."

MODE="${1:-debug}"
INSTALL=0; [[ "${2:-}" == "--install" ]] && INSTALL=1
ENVFILE="$HOME/.config/flogic/android-env.sh"
[[ -f "$ENVFILE" ]] && source "$ENVFILE"

for v in JAVA_HOME ANDROID_HOME NDK_HOME; do
  if [[ -z "${!v:-}" || ! -d "${!v}" ]]; then
    echo "Variabel $v belum diatur / folder tidak ada. Jalankan scripts/setup-android.sh atau atur manual (lihat BUILD.md)." >&2
    exit 1
  fi
done
rustup target list --installed | grep -q aarch64-linux-android || {
  echo "Target Rust Android belum terpasang. Jalankan: rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android" >&2; exit 1; }

[[ -d node_modules ]] || npm ci

case "$MODE" in
  debug)   npm run android:build:debug ;;
  release)
    [[ -f src-tauri/gen/android/keystore.properties ]] || {
      echo "keystore.properties belum ada di src-tauri/gen/android/. Lihat bagian 'Menandatangani APK' di BUILD.md." >&2; exit 1; }
    npm run android:build ;;
  *) echo "Mode tidak dikenal: $MODE (debug|release)" >&2; exit 2 ;;
esac

APKS="$(find src-tauri/gen/android/app/build/outputs/apk -name '*.apk' 2>/dev/null)"
echo; echo "APK:"; echo "$APKS" | sed 's/^/  /'
if [[ $INSTALL -eq 1 ]]; then
  APK="$(echo "$APKS" | grep -i arm64 | head -n1)"; [[ -n "$APK" ]] || APK="$(echo "$APKS" | head -n1)"
  adb devices | sed -n '2,$p' | grep -q device || { echo "Tidak ada perangkat adb yang terhubung." >&2; exit 1; }
  adb install -r "$APK"
fi
