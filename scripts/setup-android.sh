#!/usr/bin/env bash
# Memasang Android SDK + NDK dari "Command line tools" Google, lalu menyiapkan target Rust.
#   ./scripts/setup-android.sh ~/Downloads/commandlinetools-linux-XXXXXXX_latest.zip
# Tanpa argumen: dipakai SDK yang sudah ada di $ANDROID_HOME (hanya memasang komponen yang kurang).
set -euo pipefail

ZIP="${1:-}"
SDK="${ANDROID_HOME:-$HOME/Android/Sdk}"
ENVDIR="$HOME/.config/flogic"
ENVFILE="$ENVDIR/android-env.sh"
JDK="/usr/lib/jvm/java-21-openjdk"

[[ -d "$JDK" ]] || { echo "JDK 21 belum terpasang. Jalankan: ./scripts/setup-arch.sh --android" >&2; exit 1; }
export JAVA_HOME="$JDK"
mkdir -p "$SDK/cmdline-tools"

if [[ -n "$ZIP" ]]; then
  [[ -f "$ZIP" ]] || { echo "Berkas tidak ditemukan: $ZIP" >&2; exit 1; }
  echo "==> Mengekstrak command line tools ke $SDK/cmdline-tools/latest"
  TMP="$(mktemp -d)"
  unzip -q "$ZIP" -d "$TMP"
  rm -rf "$SDK/cmdline-tools/latest"
  mv "$TMP/cmdline-tools" "$SDK/cmdline-tools/latest"
  rm -rf "$TMP"
fi

SDKM="$SDK/cmdline-tools/latest/bin/sdkmanager"
[[ -x "$SDKM" ]] || { echo "sdkmanager tidak ada di $SDKM. Beri path zip command line tools sebagai argumen." >&2; exit 1; }

echo "==> Menerima lisensi"
yes | "$SDKM" --sdk_root="$SDK" --licenses >/dev/null || true

echo "==> Mencari versi build-tools dan NDK terbaru"
LIST="$("$SDKM" --sdk_root="$SDK" --list 2>/dev/null)"
BT="$(grep -oE 'build-tools;[0-9]+\.[0-9]+\.[0-9]+' <<<"$LIST" | sort -V | tail -n1)"
NDK="$(grep -oE 'ndk;[0-9]+\.[0-9]+\.[0-9]+' <<<"$LIST" | sort -V | tail -n1)"
[[ -n "$BT" && -n "$NDK" ]] || { echo "Gagal membaca daftar paket sdkmanager (cek koneksi)." >&2; exit 1; }
echo "    $BT, $NDK, platforms;android-37"

"$SDKM" --sdk_root="$SDK" "platform-tools" "platforms;android-37" "$BT" "$NDK"

NDK_DIR="$SDK/ndk/${NDK#ndk;}"
[[ -d "$NDK_DIR" ]] || { echo "NDK tidak ditemukan di $NDK_DIR" >&2; exit 1; }

echo "==> Target Rust untuk Android"
rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android

mkdir -p "$ENVDIR"
cat > "$ENVFILE" <<ENV
# Dibuat oleh scripts/setup-android.sh — dibaca otomatis oleh scripts/build-android.sh
export JAVA_HOME="$JDK"
export ANDROID_HOME="$SDK"
export NDK_HOME="$NDK_DIR"
export PATH="\$ANDROID_HOME/platform-tools:\$ANDROID_HOME/cmdline-tools/latest/bin:\$PATH"
ENV
echo
echo "Selesai. Pengaturan disimpan di $ENVFILE"
echo "Untuk memakainya di terminal: source $ENVFILE"
echo "Build APK: ./scripts/build-android.sh debug"
