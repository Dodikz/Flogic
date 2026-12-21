import { useRef, useState } from 'react';
import { Eraser, MousePointer2, Pencil, Sun, Trash2, Type, Undo2, X } from 'lucide-react';
import { Modal } from '../Modal';
import { Tooltip } from '../Tooltip';

export type DrawTool = 'select' | 'pen' | 'highlighter' | 'text' | 'eraser';

export interface DrawStroke {
  id: string;
  kind: 'path' | 'text';
  color: string;
  width: number;
  opacity: number;
  points?: { x: number; y: number }[];
  x?: number;
  y?: number;
  text?: string;
}

const COLORS = ['#f87171', '#60a5fa', '#4ade80', '#f8fafc'];

interface DrawLayerProps {
  active: boolean;
  tool: DrawTool;
  color: string;
  strokeWidth: number;
  strokes: DrawStroke[];
  onChange: (next: DrawStroke[]) => void;
}

export function DrawLayer({ active, tool, color, strokeWidth, strokes, onChange }: DrawLayerProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [draft, setDraft] = useState<DrawStroke | null>(null);
  const [textModal, setTextModal] = useState<{ x: number; y: number; value: string } | null>(null);

  const getPt = (e: React.PointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const r = svg.getBoundingClientRect();
    const scaleX = svg.clientWidth > 0 ? svg.clientWidth / r.width : 1;
    const scaleY = svg.clientHeight > 0 ? svg.clientHeight / r.height : 1;
    return {
      x: Math.round((e.clientX - r.left) * scaleX),
      y: Math.round((e.clientY - r.top) * scaleY),
    };
  };

  const eraseAt = (pt: { x: number; y: number }) => {
    const hit = strokes.filter((s) => {
      if (s.kind === 'text' && s.x !== undefined && s.y !== undefined) {
        return Math.hypot(s.x - pt.x, s.y - pt.y) > 28;
      }
      if (s.points) {
        return !s.points.some((p) => Math.hypot(p.x - pt.x, p.y - pt.y) < 16);
      }
      return true;
    });
    if (hit.length !== strokes.length) onChange(hit);
  };

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!active || tool === 'select' || e.button !== 0) return;
    e.stopPropagation();
    const pt = getPt(e);

    if (tool === 'text') {
      setTextModal({ x: pt.x, y: pt.y, value: '' });
      return;
    }

    if (tool === 'eraser') {
      eraseAt(pt);
      const onMove = (ev: PointerEvent) => {
        const svg = svgRef.current;
        if (!svg) return;
        const r = svg.getBoundingClientRect();
        const scaleX = svg.clientWidth > 0 ? svg.clientWidth / r.width : 1;
        const scaleY = svg.clientHeight > 0 ? svg.clientHeight / r.height : 1;
        eraseAt({ x: (ev.clientX - r.left) * scaleX, y: (ev.clientY - r.top) * scaleY });
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      return;
    }

    const isHi = tool === 'highlighter';
    const cur: DrawStroke = {
      id: `d_${Date.now()}`,
      kind: 'path',
      color,
      width: isHi ? strokeWidth * 3.5 : strokeWidth,
      opacity: isHi ? 0.35 : 1,
      points: [pt],
    };
    setDraft(cur);

    const onMove = (ev: PointerEvent) => {
      const svg = svgRef.current;
      if (!svg) return;
      const r = svg.getBoundingClientRect();
      const scaleX = svg.clientWidth > 0 ? svg.clientWidth / r.width : 1;
      const scaleY = svg.clientHeight > 0 ? svg.clientHeight / r.height : 1;
      const p = { x: Math.round((ev.clientX - r.left) * scaleX), y: Math.round((ev.clientY - r.top) * scaleY) };
      cur.points = [...(cur.points ?? []), p];
      setDraft({ ...cur });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (cur.points && cur.points.length > 0) {
        onChange([...strokes, cur]);
      }
      setDraft(null);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const renderStroke = (s: DrawStroke) => {
    if (s.kind === 'text') {
      return (
        <text
          key={s.id}
          x={s.x}
          y={s.y}
          fill={s.color}
          fontSize={s.width > 3 ? 18 : 14}
          fontWeight={700}
          fontFamily="Varela Round, sans-serif"
        >
          {s.text}
        </text>
      );
    }
    const pts = s.points ?? [];
    if (pts.length === 0) return null;
    const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x} ${p.y}`).join(' ');
    return (
      <path
        key={s.id}
        d={d}
        fill="none"
        stroke={s.color}
        strokeWidth={s.width}
        strokeOpacity={s.opacity}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    );
  };

  const commitTextModal = () => {
    if (!textModal) return;
    const trimmed = textModal.value.trim();
    if (trimmed) {
      onChange([
        ...strokes,
        {
          id: `d_${Date.now()}`,
          kind: 'text',
          color,
          width: strokeWidth,
          opacity: 1,
          x: textModal.x,
          y: textModal.y,
          text: trimmed,
        },
      ]);
    }
    setTextModal(null);
  };

  const interactive = active && tool !== 'select';
  return (
    <>
      <svg
        ref={svgRef}
        className={`fl-draw-layer ${interactive ? 'is-active' : ''}`}
        onPointerDown={onPointerDown}
      >
        {strokes.map(renderStroke)}
        {draft && renderStroke(draft)}
      </svg>
      <Modal open={Boolean(textModal)} onClose={() => setTextModal(null)} maxWidth={380}>
        <div className="wb-modal-head">
          <b>Tambah Teks Anotasi</b>
          <button type="button" className="wb-toast-close" onClick={() => setTextModal(null)}>
            <X size={15} />
          </button>
        </div>
        <div className="wb-modal-body fl-edit-form">
          <label>Teks</label>
          <input
            autoFocus
            value={textModal?.value ?? ''}
            placeholder="Tulis catatan atau label di kanvas..."
            onChange={(e) => textModal && setTextModal({ ...textModal, value: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitTextModal();
              if (e.key === 'Escape') setTextModal(null);
            }}
          />
          <div className="fl-edit-actions">
            <button type="button" onClick={() => setTextModal(null)}>
              Batal
            </button>
            <button type="button" className="btn-run" onClick={commitTextModal}>
              Tambahkan
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}

interface DrawToolbarProps {
  tool: DrawTool;
  color: string;
  strokeWidth: number;
  canUndo: boolean;
  onTool: (t: DrawTool) => void;
  onColor: (c: string) => void;
  onWidth: (w: number) => void;
  onUndo: () => void;
  onClear: () => void;
  onClose: () => void;
}

export function DrawToolbar({
  tool,
  color,
  strokeWidth,
  canUndo,
  onTool,
  onColor,
  onWidth,
  onUndo,
  onClear,
  onClose,
}: DrawToolbarProps) {
  return (
    <div className="fl-draw-bar" role="toolbar" aria-label="Alat gambar kanvas">
      <Tooltip label="Pilih / Geser">
        <button type="button" className={tool === 'select' ? 'on' : ''} onClick={() => onTool('select')}>
          <MousePointer2 size={15} />
        </button>
      </Tooltip>
      <Tooltip label="Pena">
        <button type="button" className={tool === 'pen' ? 'on' : ''} onClick={() => onTool('pen')}>
          <Pencil size={15} />
        </button>
      </Tooltip>
      <Tooltip label="Stabilo">
        <button type="button" className={tool === 'highlighter' ? 'on' : ''} onClick={() => onTool('highlighter')}>
          <Sun size={15} />
        </button>
      </Tooltip>
      <Tooltip label="Teks">
        <button type="button" className={tool === 'text' ? 'on' : ''} onClick={() => onTool('text')}>
          <Type size={15} />
        </button>
      </Tooltip>
      <Tooltip label="Hapus coretan">
        <button type="button" className={tool === 'eraser' ? 'on' : ''} onClick={() => onTool('eraser')}>
          <Eraser size={15} />
        </button>
      </Tooltip>

      <span className="fl-draw-sep" />

      {COLORS.map((c) => (
        <Tooltip key={c} label={`Warna ${c}`}>
          <button
            type="button"
            className={`fl-draw-swatch ${color === c ? 'on' : ''}`}
            onClick={() => onColor(c)}
          >
            <span style={{ background: c }} />
          </button>
        </Tooltip>
      ))}

      <span className="fl-draw-sep" />

      <Tooltip label="Garis tipis">
        <button type="button" className={strokeWidth === 2.5 ? 'on' : ''} onClick={() => onWidth(2.5)}>
          <span className="fl-draw-line thin" />
        </button>
      </Tooltip>
      <Tooltip label="Garis tebal">
        <button type="button" className={strokeWidth === 5 ? 'on' : ''} onClick={() => onWidth(5)}>
          <span className="fl-draw-line thick" />
        </button>
      </Tooltip>

      <span className="fl-draw-sep" />

      <Tooltip label="Undo coretan">
        <button type="button" disabled={!canUndo} onClick={onUndo}>
          <Undo2 size={15} />
        </button>
      </Tooltip>
      <Tooltip label="Hapus semua coretan">
        <button type="button" onClick={onClear}>
          <Trash2 size={15} />
        </button>
      </Tooltip>

      <span className="fl-draw-sep" />

      <Tooltip label="Tutup Draw" shortcut="V">
        <button type="button" onClick={onClose}>
          <X size={15} />
        </button>
      </Tooltip>
    </div>
  );
}
