import { X } from 'lucide-react';
import { Modal } from '../Modal';

export type WindowLayout =
  | 'chart-only'
  | 'vars'
  | 'turtle'
  | 'code'
  | 'console'
  | 'vars-console'
  | 'turtle-console'
  | 'code-console';

interface LayoutWindowsModalProps {
  open: boolean;
  current: WindowLayout;
  onSelect: (layout: WindowLayout) => void;
  onClose: () => void;
}

function MiniFlowchart({ x, w }: { x: number; w: number }) {
  const cx = x + w / 2;
  return (
    <g>
      <rect x={x} y={4} width={w} height={82} rx={3} fill="#181b20" stroke="#363b44" strokeWidth={1.2} />
      <rect x={cx - 12} y={10} width={24} height={8} rx={4} fill="#c084fc" />
      <line x1={cx} y1={18} x2={cx} y2={24} stroke="#94a3b8" strokeWidth={1.2} />
      <rect x={cx - 14} y={24} width={28} height={9} rx={1.5} fill="#fde047" />
      <line x1={cx} y1={33} x2={cx} y2={39} stroke="#94a3b8" strokeWidth={1.2} />
      <polygon points={`${cx},39 ${cx + 14},47 ${cx},55 ${cx - 14},47`} fill="#fca5a5" />
      <path d={`M ${cx - 14} 47 H ${cx - 21} V 58`} fill="none" stroke="#94a3b8" strokeWidth={1.2} />
      <path d={`M ${cx + 14} 47 H ${cx + 21} V 58`} fill="none" stroke="#94a3b8" strokeWidth={1.2} />
      <polygon points={`${cx - 28},58 ${cx - 10},58 ${cx - 13},66 ${cx - 31},66`} fill="#86efac" />
      <polygon points={`${cx + 11},58 ${cx + 29},58 ${cx + 26},66 ${cx + 8},66`} fill="#86efac" />
      <path d={`M ${cx - 21} 66 V 73 H ${cx - 3}`} fill="none" stroke="#94a3b8" strokeWidth={1.2} />
      <path d={`M ${cx + 21} 66 V 73 H ${cx + 3}`} fill="none" stroke="#94a3b8" strokeWidth={1.2} />
      <circle cx={cx} cy={73} r={3} fill="#fca5a5" />
      <line x1={cx} y1={76} x2={cx} y2={82} stroke="#94a3b8" strokeWidth={1.2} />
    </g>
  );
}

function MiniVars({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={3} fill="#181b20" stroke="#363b44" strokeWidth={1.2} />
      <rect x={x + 6} y={y + 7} width={w - 12} height={11} rx={1.5} fill="#1e3a8a" stroke="#60a5fa" strokeWidth={0.8} />
      <rect x={x + 6} y={y + 13} width={w - 12} height={5} fill="#e2e8f0" />
      {h > 44 && (
        <>
          <rect x={x + 6} y={y + 23} width={w - 12} height={11} rx={1.5} fill="#1e3a8a" stroke="#60a5fa" strokeWidth={0.8} />
          <rect x={x + 6} y={y + 29} width={w - 12} height={5} fill="#e2e8f0" />
          <rect x={x + 6} y={y + 39} width={w - 12} height={11} rx={1.5} fill="#7f1d1d" stroke="#f87171" strokeWidth={0.8} />
          <rect x={x + 6} y={y + 45} width={w - 12} height={5} fill="#e2e8f0" />
        </>
      )}
      {h <= 44 && (
        <>
          <rect x={x + 6} y={y + 22} width={w - 12} height={11} rx={1.5} fill="#7f1d1d" stroke="#f87171" strokeWidth={0.8} />
          <rect x={x + 6} y={y + 28} width={w - 12} height={5} fill="#e2e8f0" />
        </>
      )}
    </g>
  );
}

function MiniTurtle({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const cy = y + h / 2;
  const cx = x + w / 2;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={3} fill="#181b20" stroke="#363b44" strokeWidth={1.2} />
      <line x1={x + 8} y1={cy} x2={cx + 2} y2={cy} stroke="#94a3b8" strokeWidth={1.5} />
      <polygon
        points={`${cx + 12},${cy} ${cx - 4},${cy - 8} ${cx},${cy} ${cx - 4},${cy + 8}`}
        fill="none"
        stroke="#22c55e"
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
    </g>
  );
}

function MiniCode({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const rows = h > 44 ? 8 : 4;
  const colors = ['#c084fc', '#fde047', '#fca5a5', '#86efac', '#fca5a5', '#86efac', '#93c5fd', '#fdba74'];
  const widths = [0.68, 0.48, 0.56, 0.4, 0.3, 0.42, 0.46, 0.6];
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={3} fill="#181b20" stroke="#363b44" strokeWidth={1.2} />
      {Array.from({ length: rows }).map((_, i) => (
        <rect
          key={i}
          x={x + 6 + (i % 3 === 1 ? 4 : i % 3 === 2 ? 8 : 0)}
          y={y + 6 + i * 8.5}
          width={(w - 16) * widths[i % widths.length]}
          height={5}
          rx={1.5}
          fill={colors[i % colors.length]}
        />
      ))}
    </g>
  );
}

function MiniConsole({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const base = y + h - 34;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={3} fill="#181b20" stroke="#363b44" strokeWidth={1.2} />
      <rect x={x + 6} y={base} width={w * 0.55} height={7} rx={2} fill="#86efac" />
      <rect x={x + w * 0.35} y={base + 11} width={w * 0.55} height={7} rx={2} fill="#93c5fd" />
      <rect x={x + 6} y={base + 22} width={w * 0.48} height={7} rx={2} fill="#86efac" />
    </g>
  );
}

const LAYOUTS: { id: WindowLayout; label: string }[] = [
  { id: 'chart-only', label: 'Chart Only' },
  { id: 'vars', label: 'Variables' },
  { id: 'turtle', label: 'Turtle Graphics' },
  { id: 'code', label: 'Code' },
  { id: 'console', label: 'Console' },
  { id: 'vars-console', label: 'Variables & Console' },
  { id: 'turtle-console', label: 'Turtle Graphics & Console' },
  { id: 'code-console', label: 'Code & Console' },
];

export function LayoutWindowsModal({ open, current, onSelect, onClose }: LayoutWindowsModalProps) {
  return (
    <Modal open={open} onClose={onClose} maxWidth={680}>
        <div className="wb-modal-head">
          <b>Layout Windows</b>
          <button type="button" className="wb-toast-close" onClick={onClose}>
            <X size={15} />
          </button>
        </div>
        <div className="wb-modal-body">
          <div className="fl-layout-grid">
            {LAYOUTS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`fl-layout-card ${current === item.id ? 'is-active' : ''}`}
                onClick={() => {
                  onSelect(item.id);
                  onClose();
                }}
              >
                <svg className="fl-layout-thumb" viewBox="0 0 144 90" aria-hidden="true">
                  {item.id === 'chart-only' && <MiniFlowchart x={4} w={136} />}
                  {item.id === 'vars' && (
                    <>
                      <MiniFlowchart x={4} w={88} />
                      <MiniVars x={96} y={4} w={44} h={82} />
                    </>
                  )}
                  {item.id === 'turtle' && (
                    <>
                      <MiniFlowchart x={4} w={74} />
                      <MiniTurtle x={82} y={4} w={58} h={82} />
                    </>
                  )}
                  {item.id === 'code' && (
                    <>
                      <MiniFlowchart x={4} w={74} />
                      <MiniCode x={82} y={4} w={58} h={82} />
                    </>
                  )}
                  {item.id === 'console' && (
                    <>
                      <MiniFlowchart x={4} w={74} />
                      <MiniConsole x={82} y={4} w={58} h={82} />
                    </>
                  )}
                  {item.id === 'vars-console' && (
                    <>
                      <MiniFlowchart x={4} w={74} />
                      <MiniVars x={82} y={4} w={58} h={39} />
                      <MiniConsole x={82} y={47} w={58} h={39} />
                    </>
                  )}
                  {item.id === 'turtle-console' && (
                    <>
                      <MiniFlowchart x={4} w={74} />
                      <MiniTurtle x={82} y={4} w={58} h={39} />
                      <MiniConsole x={82} y={47} w={58} h={39} />
                    </>
                  )}
                  {item.id === 'code-console' && (
                    <>
                      <MiniFlowchart x={4} w={74} />
                      <MiniCode x={82} y={4} w={58} h={39} />
                      <MiniConsole x={82} y={47} w={58} h={39} />
                    </>
                  )}
                </svg>
                <span>{item.label}</span>
              </button>
            ))}
          </div>
          <div className="fl-edit-actions">
            <button type="button" onClick={onClose}>
              Cancel
            </button>
          </div>
        </div>
    </Modal>
  );
}
