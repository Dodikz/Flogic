/**
 * Lapisan platform: satu-satunya tempat yang membedakan perilaku web dan aplikasi (Tauri).
 * - Web: berkas diunduh lewat <a download>.
 * - Aplikasi (Windows/macOS/Linux/Android): dialog "Simpan sebagai" bawaan OS. Webview aplikasi
 *   tidak mendukung <a download> dengan andal. Di Android, bila dialog gagal, dipakai share sheet.
 */
export const IS_APP = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
export const IS_ANDROID = typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent);

function webDownload(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Bagikan berkas lewat share sheet sistem (Web Share API). false = tidak didukung / dibatalkan. */
async function shareFile(filename: string, blob: Blob): Promise<boolean> {
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (!nav.share) return false;
  const file = new File([blob], filename, { type: blob.type || 'application/octet-stream' });
  if (nav.canShare && !nav.canShare({ files: [file] })) return false;
  try {
    await nav.share({ files: [file], title: filename });
    return true;
  } catch {
    return false;
  }
}

/** Simpan blob sebagai berkas. Mengembalikan false bila pengguna membatalkan atau gagal. */
export async function saveBlob(filename: string, blob: Blob): Promise<boolean> {
  if (!IS_APP) {
    webDownload(filename, blob);
    return true;
  }
  try {
    const [{ save }, { writeFile }] = await Promise.all([import('@tauri-apps/plugin-dialog'), import('@tauri-apps/plugin-fs')]);
    const ext = filename.includes('.') ? filename.split('.').pop()! : '';
    const path = await save({
      defaultPath: filename,
      filters: ext ? [{ name: ext.toUpperCase(), extensions: [ext] }] : undefined,
    });
    if (!path) return false;
    await writeFile(path, new Uint8Array(await blob.arrayBuffer()));
    return true;
  } catch (e) {
    console.error('Gagal menyimpan berkas', e);
    if (IS_ANDROID && (await shareFile(filename, blob))) return true;
    window.alert(`Gagal menyimpan berkas: ${e instanceof Error ? e.message : String(e)}`);
    return false;
  }
}

export const saveText = (filename: string, content: string, mime = 'text/plain') =>
  saveBlob(filename, new Blob([content], { type: `${mime};charset=utf-8` }));
