# Flogic — Windows, Linux & Android (Tauri v2)

Panduan build lengkap (Arch Linux lokal dan GitHub Actions): **[BUILD.md](BUILD.md)**.

Aplikasi Flogic untuk **Windows**, **Linux** (x86_64 dan ARM64), dan **Android**. Antarmukanya sama dengan versi web
(`FlogicPage.tsx`, `src/flogic/*`, `index.css`); perbedaan platform hanya ada di `src/platform/`.
macOS dan iOS belum dirilis (Tauri mendukungnya, tinggal diaktifkan nanti).

## Status verifikasi
| Platform | Status |
|---|---|
| Linux x86_64 | Dibangun dan dijalankan nyata (binary + paket `.deb`), tampilan dicek |
| Windows | Kode & konfigurasi sama dengan Linux; **belum** dibangun di Windows |
| Android | Proyek Android (`src-tauri/gen/android`) dihasilkan oleh `tauri android init`; **belum** dibangun/dijalankan di perangkat |

## Pasang (pengguna)
- **Windows:** jalankan `.msi` atau `.exe` dari halaman rilis.
- **Debian/Ubuntu:** `sudo apt install ./Flogic_1.0.0_amd64.deb`
- **Fedora/openSUSE:** `sudo rpm -i Flogic-1.0.0-1.x86_64.rpm`
- **Distro lain:** `chmod +x Flogic_1.0.0_amd64.AppImage && ./Flogic_1.0.0_amd64.AppImage`
- **Android:** salin `.apk` ke ponsel, izinkan "pasang dari sumber tidak dikenal", lalu buka berkasnya.

## Pengembangan
Butuh Node.js 20+ dan Rust stable. Dependensi sistem: https://v2.tauri.app/start/prerequisites/

```bash
npm install
npm run tauri:dev        # desktop, hot reload
npm run tauri:build      # installer desktop → src-tauri/target/release/bundle/
npm run test:flogic      # 107 uji regresi linter & runtime
```

Linux (Debian/Ubuntu) butuh: `libwebkit2gtk-4.1-dev libgtk-3-dev libsoup-3.0-dev libjavascriptcoregtk-4.1-dev libayatana-appindicator3-dev librsvg2-dev libssl-dev patchelf`.

### Android
Prasyarat: Android Studio (SDK + NDK), JDK 17, variabel `ANDROID_HOME` dan `NDK_HOME`, lalu:
```bash
rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android
npm run android:dev           # jalan di emulator / perangkat USB
npm run android:build:debug   # APK debug (langsung bisa dipasang)
npm run android:build         # APK rilis (perlu keystore, lihat di bawah)
```
APK ada di `src-tauri/gen/android/app/build/outputs/apk/`. Folder `gen/android` sengaja ikut di repo; jangan dihapus.

**Menandatangani APK rilis**
```bash
keytool -genkey -v -keystore flogic.jks -keyalg RSA -keysize 2048 -validity 10000 -alias flogic
```
Buat `src-tauri/gen/android/keystore.properties` (sudah di-.gitignore):
```
storeFile=../../../../flogic.jks
storePassword=...
keyAlias=flogic
keyPassword=...
```
Simpan keystore dengan aman: tanpanya pembaruan aplikasi tidak bisa diterbitkan dengan tanda tangan yang sama.

### Rilis otomatis (GitHub Actions)
`.github/workflows/release.yml` membangun Linux (x64 + ARM64), Windows, dan APK Android. Dorong tag `v1.0.0`
untuk draft rilis berisi installer. Untuk APK rilis bertanda tangan, isi secrets repo:
`ANDROID_KEYSTORE_BASE64` (hasil `base64 -w0 flogic.jks`), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`,
`ANDROID_KEY_PASSWORD`. Tanpa secrets, job Android menghasilkan APK debug (artifact `flogic-android-apk`).

## Beda dengan versi web
| Area | Web | Aplikasi |
|---|---|---|
| Simpan berkas | unduhan browser | dialog "Simpan sebagai" OS; Android: dialog dokumen, cadangan share sheet |
| Font & ikon bahasa | Google Fonts / CDN | dibundel lokal (offline) |
| "Beranda", "Download App", "Share via link" | ada | disembunyikan |
| PDF / Cetak | dialog cetak browser | Windows: dialog cetak. Linux & Android: laporan disimpan sebagai `.html` (buka → Cetak → PDF) |
| Tombol "Salin" | Clipboard API | Clipboard API + cadangan `execCommand` bila WebView menolak |
| Layar ≤ 900px | tata letak desktop | tata letak ponsel: header tidak menimpa kanvas, panel jadi bottom sheet, minimap disembunyikan |
| Catatan | satu catatan per project, jendela yang bisa dipindah/dikunci | sama |
| Data project | `localStorage` browser | `localStorage` WebView aplikasi (terpisah dari web) |

Pindahkan project dari web lewat Export di web → Import di aplikasi.

## Catatan
- Linux: `WEBKIT_DISABLE_DMABUF_RENDERER=1` diatur otomatis (mencegah jendela kosong di sebagian Wayland/NVIDIA). Ubah dengan mengaturnya sendiri sebelum menjalankan.
- Installer belum ditandatangani (Windows SmartScreen / sertifikat) — perlu sertifikat sendiri untuk menghilangkan peringatan.
- Android: ikon adaptif (latar amber `#F59E0B`, huruf F gelap), minSdk 24.
