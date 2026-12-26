# Panduan Build Flogic — Arch Linux (lokal) dan GitHub Actions

Panduan ini untuk membangun **Linux** (`.deb`, `.rpm`, `.AppImage`, paket **pacman**), **Android** (`.apk`), dan
cara mendapatkan **Windows** (`.msi`/`.exe`) dari mesin Arch.

> **Status verifikasi.** Build Linux sudah saya jalankan sendiri di Ubuntu (biner, paket `.deb`, jendela berjalan).
> Perintah khusus Arch (`pacman`, `PKGBUILD`, skrip `scripts/*.sh`) belum pernah dijalankan di mesin Arch, hanya dicek
> sintaksnya, dan nama paket mengikuti dokumentasi resmi Tauri. Build Windows dan Android belum pernah saya jalankan.
> Jika ada langkah yang gagal, tempel pesan errornya agar bisa diperbaiki.

## Isi
1. [Pilih jalur](#1-pilih-jalur)
2. [Build lokal di Arch — Linux](#2-build-lokal-di-arch--linux)
3. [Build lokal di Arch — Android](#3-build-lokal-di-arch--android)
4. [Windows dari Arch](#4-windows-dari-arch)
5. [Build lewat GitHub Actions](#5-build-lewat-github-actions)
6. [Troubleshooting](#6-troubleshooting)

---

## 1. Pilih jalur

| Kebutuhan | Jalur tercepat |
|---|---|
| Pakai Flogic di Arch sendiri | `./scripts/build-linux.sh pkg-install` (paket pacman) |
| Installer Linux untuk dibagikan | `./scripts/build-linux.sh deb` / `rpm` / `appimage` |
| APK untuk ponsel | `./scripts/build-android.sh debug` |
| **Windows** (.msi/.exe) | **GitHub Actions** (bagian 5). Dari Arch tidak bisa langsung. |
| Semuanya sekaligus tanpa memasang apa pun | **GitHub Actions** (bagian 5) |

Build lokal memakai komputer Anda (butuh ±5–10 GB disk dan 10–30 menit pada build pertama). GitHub Actions memakai
server GitHub: tidak perlu memasang Rust/Android SDK, hasilnya Windows + Linux + Android sekaligus.

---

## 2. Build lokal di Arch — Linux

### 2.1 Siapkan sistem (sekali saja)
```bash
./scripts/setup-arch.sh
```
Skrip ini memasang paket yang disyaratkan Tauri v2 untuk Arch, menyiapkan Rust lewat `rustup`, dan memeriksa versi
(Rust ≥ 1.92, Node ≥ 20). Jika ingin manual:
```bash
sudo pacman -Syu
sudo pacman -S --needed webkit2gtk-4.1 base-devel curl wget file openssl appmenu-gtk-module \
  libappindicator-gtk3 librsvg xdotool patchelf git nodejs npm rustup
rustup default stable        # atau: rustup update stable
rustc --version              # harus >= 1.92
```
> Pakai `rustup`, bukan paket `rust`: target Android hanya bisa ditambahkan lewat `rustup`.

Lalu pasang dependensi JavaScript:
```bash
npm install
```

### 2.2 Coba langsung tanpa membuat installer
```bash
npm run tauri:dev
```
Jendela aplikasi terbuka dengan hot reload.

### 2.3 Paket pacman (disarankan di Arch)
```bash
./scripts/build-linux.sh pkg            # hasil: packaging/arch/flogic-1.0.0-1-x86_64.pkg.tar.zst
./scripts/build-linux.sh pkg-install    # bangun lalu pasang
sudo pacman -U packaging/arch/flogic-*.pkg.tar.zst   # pasang paket yang sudah ada
sudo pacman -R flogic                   # copot
```
Ini menjalankan `makepkg` dengan `packaging/arch/PKGBUILD` (membangun dari folder proyek ini). Sebelum dibagikan,
ubah `url`, `license`, dan `# Maintainer` di PKGBUILD. Versi di PKGBUILD harus sama dengan
`src-tauri/tauri.conf.json` dan `package.json`.

### 2.4 Installer `.deb` / `.rpm` / `.AppImage`
```bash
./scripts/build-linux.sh deb         # paling cepat dan paling jarang bermasalah
./scripts/build-linux.sh rpm
./scripts/build-linux.sh appimage
./scripts/build-linux.sh all         # ketiganya
./scripts/build-linux.sh bin         # hanya biner tanpa installer
```
Hasil ada di `src-tauri/target/release/bundle/{deb,rpm,appimage}/`. Skrip otomatis mengatur
`NO_STRIP=true` dan `APPIMAGE_EXTRACT_AND_RUN=1` (kedua variabel ini mencegah kegagalan AppImage di distro rolling).

Menjalankan AppImage: `chmod +x Flogic_*.AppImage && ./Flogic_*.AppImage`.
`.deb` dan `.rpm` hanya untuk distro lain; di Arch pakai paket pacman (2.3).

---

## 3. Build lokal di Arch — Android

### 3.1 Siapkan JDK, adb, dan Rust
```bash
./scripts/setup-arch.sh --android
```
Ini memasang `jdk21-openjdk` (Gradle 9 membutuhkan JDK ≥ 17; 21 yang paling aman), `android-tools` (untuk `adb`), dan
menjadikan JDK 21 sebagai default (`archlinux-java set java-21-openjdk`).

### 3.2 Pasang Android SDK + NDK
Pilih **salah satu**:

**Opsi A — command line tools (tanpa GUI, dipakai skrip):**
1. Buka https://developer.android.com/studio#command-line-tools-only dan unduh **Command line tools → Linux**
   (`commandlinetools-linux-XXXXXXX_latest.zip`).
2. Jalankan:
   ```bash
   ./scripts/setup-android.sh ~/Downloads/commandlinetools-linux-*_latest.zip
   ```
   Skrip ini mengekstrak ke `~/Android/Sdk`, menerima lisensi, memasang `platform-tools`, `platforms;android-37`,
   build-tools dan NDK terbaru, menambah target Rust Android, dan menulis `~/.config/flogic/android-env.sh`.

**Opsi B — Android Studio (GUI):**
```bash
yay -S android-studio        # AUR; atau paru -S android-studio
```
Buka Android Studio → *More Actions → SDK Manager* → pasang **Android SDK Platform 37**, tab *SDK Tools*: **Build-Tools**,
**Command-line Tools**, **NDK (Side by side)**. Lalu atur variabel sendiri (di `~/.bashrc` atau `~/.zshrc`):
```bash
export JAVA_HOME=/usr/lib/jvm/java-21-openjdk
export ANDROID_HOME=$HOME/Android/Sdk
export NDK_HOME=$ANDROID_HOME/ndk/<nama-folder-versi-ndk>
export PATH=$ANDROID_HOME/platform-tools:$PATH
```
untuk **fish**: `set -Ux ANDROID_HOME $HOME/Android/Sdk` (dan seterusnya dengan `set -Ux`).
Tambahkan target Rust sekali:
```bash
rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android
```

### 3.3 Build APK
```bash
./scripts/build-android.sh debug                # APK debug (bisa langsung dipasang, bertanda tangan debug)
./scripts/build-android.sh debug --install      # lalu pasang ke ponsel via adb
```
APK ada di `src-tauri/gen/android/app/build/outputs/apk/`. Build pertama mengunduh Gradle dan komponen Android
(beberapa ratus MB) dan bisa 15–30 menit.

Pasang manual: aktifkan *Developer options → USB debugging* di ponsel, sambungkan USB, lalu
`adb devices` (izinkan di ponsel) dan `adb install -r <file>.apk`. Atau salin APK ke ponsel dan buka.

Jalankan langsung di perangkat/emulator dengan hot reload: `npm run android:dev`.

### 3.4 APK rilis (bertanda tangan) untuk dibagikan
```bash
keytool -genkey -v -keystore ~/flogic.jks -keyalg RSA -keysize 2048 -validity 10000 -alias flogic
```
Buat `src-tauri/gen/android/keystore.properties` (sudah masuk `.gitignore`; **jangan di-commit**):
```properties
storeFile=/home/NAMA_ANDA/flogic.jks
storePassword=PASSWORD_ANDA
keyAlias=flogic
keyPassword=PASSWORD_ANDA
```
Lalu:
```bash
./scripts/build-android.sh release
```
**Cadangkan `flogic.jks` dan passwordnya.** Tanpa file yang sama, pembaruan aplikasi tidak bisa diterbitkan dengan tanda
tangan yang sama dan pengguna harus mencopot-pasang ulang.

---

## 4. Windows dari Arch

Build Windows normal harus di Windows. Pilihan:

1. **GitHub Actions (disarankan)** — bagian 5; menghasilkan `.msi` dan `.exe` tanpa mesin Windows.
2. **Mesin/VM Windows** — di sana: pasang *Microsoft C++ Build Tools*, Node 20+, Rust (rustup.rs), lalu
   `npm install` dan `npm run tauri:build`.
3. **Cross-compile dari Linux (eksperimental, belum pernah saya coba)** — hanya installer NSIS (`.exe`):
   ```bash
   sudo pacman -S --needed nsis lld llvm clang
   cargo install --locked cargo-xwin
   rustup target add x86_64-pc-windows-msvc
   npm run tauri:build -- --runner cargo-xwin --target x86_64-pc-windows-msvc --bundles nsis
   ```
   Hasilnya belum teruji di Windows sungguhan. Untuk rilis, tetap gunakan jalur 1 atau 2.

---

## 5. Build lewat GitHub Actions

Workflow ada di `.github/workflows/release.yml` dan membangun: Linux x64 (`.deb`, `.rpm`, `.AppImage`),
Linux ARM64, Windows (`.msi`, `.exe`), dan Android (`.apk`).

### 5.1 Buat repo dan unggah kode
1. Buat akun di github.com. Buat repo baru (misalnya `flogic`).
   - **Publik:** menit Actions gratis tak terbatas, dan build Linux ARM64 tersedia.
   - **Privat:** jatah gratis terbatas (2.000 menit/bulan; Windows dihitung 2×). **Hapus dua baris
     `ubuntu-22.04-arm` di workflow**, karena runner ARM hanya untuk repo publik.
2. Pasang alat dan masuk akun:
   ```bash
   sudo pacman -S --needed git github-cli
   gh auth login                 # pilih GitHub.com → HTTPS → login lewat browser
   git config --global user.name  "Nama Anda"
   git config --global user.email "email@anda.com"
   ```
3. Dari folder proyek (yang berisi `package.json`):
   ```bash
   git init
   git add .
   git commit -m "Flogic"
   git branch -M main
   gh repo create flogic --public --source=. --push      # ganti --public dengan --private bila perlu
   ```
   Tanpa `gh`: buat repo kosong di situs GitHub, lalu
   `git remote add origin https://github.com/USERNAME/flogic.git && git push -u origin main`
   (GitHub meminta *Personal Access Token* sebagai password, atau gunakan SSH key).

   Pastikan file ini ikut ter-commit: `package-lock.json`, `src-tauri/Cargo.lock`, `src-tauri/gen/android/` (jangan dihapus).

### 5.2 Jalankan build
- **Uji tanpa rilis:** buka repo → tab **Actions** → **Build Flogic (Windows, Linux, Android)** → **Run workflow**.
- **Rilis resmi:** beri tag, dan GitHub membuat *draft release* berisi installer:
  ```bash
  git tag v1.0.0
  git push origin v1.0.0
  ```
Build pertama 20–40 menit (selanjutnya lebih cepat karena cache). Pantau di tab Actions.

### 5.3 Ambil hasilnya
- **Windows & Linux:** tab **Releases** → draft rilis (untuk tag), atau buka run → bagian **Artifacts** di bawah halaman.
- **Android:** run → **Artifacts** → `flogic-android-apk` (zip berisi `.apk`). APK tidak otomatis masuk Releases;
  unduh dari Artifacts lalu unggah manual ke rilis jika mau.
- Untuk menerbitkan draft: buka Releases → Edit → **Publish release**.
- Artifacts disimpan 90 hari.

### 5.4 APK bertanda tangan di GitHub
Tanpa pengaturan ini, job Android membuat **APK debug** (tetap bisa dipasang). Untuk APK rilis bertanda tangan:
1. Buat keystore (langkah 3.4) dan ubah jadi teks: `base64 -w0 ~/flogic.jks`
2. Repo → **Settings → Secrets and variables → Actions → New repository secret**, buat empat secret:

   | Nama | Isi |
   |---|---|
   | `ANDROID_KEYSTORE_BASE64` | keluaran `base64 -w0 ~/flogic.jks` |
   | `ANDROID_KEYSTORE_PASSWORD` | password keystore |
   | `ANDROID_KEY_ALIAS` | `flogic` |
   | `ANDROID_KEY_PASSWORD` | password kunci |
3. Jalankan ulang workflow. Job Android otomatis memakai mode rilis.

### 5.5 Mengubah apa yang dibangun
Edit `.github/workflows/release.yml`: hapus baris `- platform: ...` untuk OS yang tidak perlu, atau hapus seluruh
job `android:`. macOS/iOS belum diaktifkan (ada contoh baris di komentar workflow).

### 5.6 Kalau build gagal
Buka run yang merah → klik job yang gagal → klik langkah yang merah → salin 30–50 baris terakhir lognya.
Penyebab yang paling sering: versi SDK Android, runner ARM pada repo privat, atau `package-lock.json`/`Cargo.lock`
belum ter-commit. **Re-run failed jobs** setelah memperbaiki.

---

## 6. Troubleshooting

| Gejala | Penyebab / solusi |
|---|---|
| `The system library 'webkit2gtk-4.1' ... was not found` | `sudo pacman -S webkit2gtk-4.1 base-devel`; pastikan `pkgconf` terpasang. |
| `requires rustc 1.92` / `rustc is too old` | `rustup update stable`; pastikan `which rustc` menunjuk `~/.cargo/bin` atau rustup, bukan paket lama. |
| `linker 'cc' not found` | `sudo pacman -S base-devel` |
| AppImage gagal (`failed to run linuxdeploy`, `strip`) | Gunakan `./scripts/build-linux.sh appimage` (mengatur `NO_STRIP=true`). Jika masih gagal pakai `deb` atau paket pacman. |
| Jendela kosong/hitam saat dijalankan (NVIDIA / Wayland) | Aplikasi sudah mengatur `WEBKIT_DISABLE_DMABUF_RENDERER=1`. Jika masih: `WEBKIT_DISABLE_COMPOSITING_MODE=1 flogic`, atau `GDK_BACKEND=x11 flogic`. |
| `makepkg` menolak dijalankan | Jangan pakai `sudo`/root. Jalankan sebagai pengguna biasa. |
| `JAVA_HOME ... not found` / Gradle error versi Java | `sudo archlinux-java set java-21-openjdk`, lalu buka terminal baru dan `source ~/.config/flogic/android-env.sh`. |
| `NDK_HOME` / `ndk not found` | Cek `ls $ANDROID_HOME/ndk`; set `NDK_HOME` ke folder versi di dalamnya. |
| `Failed to install the following Android SDK packages... licenses` | `yes \| $ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager --licenses` |
| `rustup target ... android` hilang | `rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android` |
| `adb: no devices` / `unauthorized` | Aktifkan USB debugging, cabut-colok USB, setujui dialog di ponsel; cek `adb devices`. |
| APK tidak bisa dipasang ("aplikasi tidak terpasang") | Debug dan rilis ditandatangani kunci berbeda: copot versi lama dulu (`adb uninstall id.notura.flogic`). |
| Build Android ke-2 jauh lebih cepat | Normal (Gradle dan Rust menyimpan cache di `~/.gradle` dan `target/`). |

### Peta berkas
```
scripts/setup-arch.sh        pasang dependensi Arch (+ --android)
scripts/setup-android.sh     pasang Android SDK/NDK + target Rust, tulis env
scripts/build-linux.sh       deb | rpm | appimage | all | bin | pkg | pkg-install
scripts/build-android.sh     debug | release [--install]
packaging/arch/PKGBUILD      paket pacman
.github/workflows/release.yml  build otomatis GitHub
src-tauri/gen/android/       proyek Android (jangan dihapus)
```
