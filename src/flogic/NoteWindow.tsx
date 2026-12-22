import { useCallback, useEffect, useRef, useState } from 'react';
import { Copy, Download, Lock, StickyNote, Unlock, X } from 'lucide-react';

/** Satu catatan per project. Posisi & ukuran disimpan agar jendela muncul di tempat yang sama. */
export interface NoteWindowState {
  text: string;
  open: boolean;
  /** Posisi terkunci: jendela tidak bisa digeser/diubah ukurannya. */
  locked: boolean;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
}

export interface LegacyNote {
  title: string;
  category?: string;
  content: string;
  pinned?: boolean;
  updatedAt: number;
}

/** Gabungkan catatan lama (banyak kartu) menjadi satu teks agar tidak ada isi yang hilang. */
export function legacyNotesToText(notes: LegacyNote[] | undefined): string {
  if (!notes || notes.length === 0) return '';
  return [...notes]
    .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.updatedAt - a.updatedAt)
    .map((n) => `${n.title}${n.category ? ` [${n.category}]` : ''}\n${n.content}`)
    .join('\n\n— — —\n\n');
}

interface Geom {
  x: number;
  y: number;
  w: number;
  h: number;
}

const MIN_W = 240;
const MIN_H = 180;
const DEFAULT_W = 320;
const DEFAULT_H = 300;
const KEEP_VISIBLE = 96; // bagian header yang selalu tetap terjangkau di layar

function clampGeom(g: Geom): Geom {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = Math.min(Math.max(MIN_W, g.w), Math.max(MIN_W, vw - 8));
  const h = Math.min(Math.max(MIN_H, g.h), Math.max(MIN_H, vh - 8));
  const x = Math.min(Math.max(g.x, KEEP_VISIBLE - w), vw - KEEP_VISIBLE);
  const y = Math.min(Math.max(g.y, 0), vh - 40);
  return { x, y, w, h };
}

function initialGeom(s: { x?: number; y?: number; w?: number; h?: number }): Geom {
  const w = s.w ?? DEFAULT_W;
  const h = s.h ?? DEFAULT_H;
  return clampGeom({ w, h, x: s.x ?? window.innerWidth - w - 16, y: s.y ?? 64 });
}

interface Props {
  projectName: string;
  text: string;
  locked: boolean;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  onText: (text: string) => void;
  onGeometry: (g: Geom) => void;
  onLock: (locked: boolean) => void;
  onClose: () => void;
  onDownload: () => void;
  onCopy: () => void;
}

export function NoteWindow({ projectName, text, locked, x, y, w, h, onText, onGeometry, onLock, onClose, onDownload, onCopy }: Props) {
  const [geom, setGeom] = useState<Geom>(() => initialGeom({ x, y, w, h }));
  const geomRef = useRef(geom);
  geomRef.current = geom;
  const [value, setValue] = useState(text);
  const valueRef = useRef(value);
  valueRef.current = value;
  const savedRef = useRef(text);
  const drag = useRef<{ mode: 'move' | 'size'; sx: number; sy: number; start: Geom } | null>(null);

  // Simpan teks otomatis (ditunda) dan pastikan terkirim saat jendela ditutup.
  useEffect(() => {
    if (value === savedRef.current) return;
    const t = window.setTimeout(() => {
      savedRef.current = value;
      onText(value);
    }, 350);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  useEffect(
    () => () => {
      if (valueRef.current !== savedRef.current) onText(valueRef.current);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  // Jaga agar jendela tidak hilang ketika ukuran layar berubah.
  useEffect(() => {
    const onResize = () => setGeom((g) => clampGeom(g));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const begin = (mode: 'move' | 'size') => (e: React.PointerEvent<HTMLElement>) => {
    if (locked || e.button > 0) return;
    if (mode === 'move' && (e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { mode, sx: e.clientX, sy: e.clientY, start: geomRef.current };
  };

  const move = useCallback((e: React.PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.sx;
    const dy = e.clientY - d.sy;
    setGeom(
      clampGeom(
        d.mode === 'move'
          ? { ...d.start, x: d.start.x + dx, y: d.start.y + dy }
          : { ...d.start, w: d.start.w + dx, h: d.start.h + dy }
      )
    );
  }, []);

  const end = (e: React.PointerEvent<HTMLElement>) => {
    if (!drag.current) return;
    drag.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* sudah dilepas */
    }
    onGeometry(geomRef.current);
  };

  const resetPosition = () => {
    const g = clampGeom({ w: DEFAULT_W, h: DEFAULT_H, x: window.innerWidth - DEFAULT_W - 16, y: 64 });
    setGeom(g);
    onGeometry(g);
  };

  return (
    <div
      className={`fl-nw ${locked ? 'is-locked' : ''}`}
      style={{ left: geom.x, top: geom.y, width: geom.w, height: geom.h }}
      role="dialog"
      aria-label={`Catatan ${projectName}`}
    >
      <div
        className="fl-nw-head"
        onPointerDown={begin('move')}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        onDoubleClick={() => {
          if (!locked) resetPosition();
        }}
        title={locked ? 'Posisi terkunci' : 'Seret untuk memindahkan • klik dua kali untuk posisi awal'}
      >
        <StickyNote size={14} />
        <span className="fl-nw-title">Catatan</span>
        <button type="button" onClick={onCopy} aria-label="Salin catatan" title="Salin catatan">
          <Copy size={13} />
        </button>
        <button type="button" onClick={onDownload} aria-label="Unduh catatan (.md)" title="Unduh catatan (.md)">
          <Download size={13} />
        </button>
        <button
          type="button"
          className={locked ? 'is-on' : ''}
          onClick={() => onLock(!locked)}
          aria-pressed={locked}
          aria-label={locked ? 'Buka kunci posisi' : 'Kunci posisi'}
          title={locked ? 'Buka kunci posisi' : 'Kunci posisi (tidak bisa digeser)'}
        >
          {locked ? <Lock size={13} /> : <Unlock size={13} />}
        </button>
        <button type="button" onClick={onClose} aria-label="Tutup catatan" title="Tutup">
          <X size={14} />
        </button>
      </div>
      <textarea
        className="fl-nw-area"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Tulis catatan untuk project ini…"
        spellCheck={false}
        aria-label="Isi catatan"
      />
      <div className="fl-nw-foot">
        <span>{value.length > 0 ? `${value.length} karakter` : 'Kosong'}</span>
        <span>{locked ? 'Posisi terkunci' : 'Tersimpan otomatis'}</span>
      </div>
      {!locked && (
        <div
          className="fl-nw-grip"
          onPointerDown={begin('size')}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
          aria-hidden="true"
        />
      )}
    </div>
  );
}
