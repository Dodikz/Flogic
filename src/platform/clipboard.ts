/**
 * WebView Android/Linux kadang menolak navigator.clipboard (konteks tidak aman / izin).
 * Pasang cadangan berbasis document.execCommand('copy') agar semua tombol "Salin" tetap bekerja.
 */
function legacyCopy(text: string): boolean {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
  document.body.appendChild(ta);
  ta.select();
  ta.setSelectionRange(0, text.length);
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  ta.remove();
  return ok;
}

export function installClipboardFallback() {
  if (typeof navigator === 'undefined') return;
  const original = navigator.clipboard?.writeText?.bind(navigator.clipboard);
  const patched = async (text: string) => {
    try {
      if (original) return await original(text);
    } catch {
      /* jatuh ke cadangan */
    }
    if (!legacyCopy(text)) throw new Error('Tidak dapat menyalin ke clipboard.');
  };
  try {
    if (navigator.clipboard) navigator.clipboard.writeText = patched;
    else Object.defineProperty(navigator, 'clipboard', { value: { writeText: patched }, configurable: true });
  } catch {
    /* properti hanya-baca: biarkan */
  }
}
