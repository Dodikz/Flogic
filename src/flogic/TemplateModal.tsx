import { X } from 'lucide-react';
import { Modal } from '../Modal';
import { FLOGIC_PRESETS } from './presets';
import { FlogicProgram } from './types';

interface TemplateModalProps {
  open: boolean;
  onSelect: (program: FlogicProgram, label: string) => void;
  onClose: () => void;
}

function TemplateThumb({ id }: { id: string }) {
  if (id === 'basic') {
    return (
      <svg className="fl-layout-thumb" viewBox="0 0 144 90" aria-hidden="true">
        <rect x={4} y={4} width={136} height={82} rx={4} fill="#181b20" stroke="#363b44" strokeWidth={1.2} />
        <rect x={58} y={10} width={28} height={8} rx={4} fill="#64748b" />
        <line x1={72} y1={18} x2={72} y2={23} stroke="#94a3b8" strokeWidth={1.2} />
        <polygon points="56,23 92,23 88,31 52,31" fill="#2563eb" />
        <line x1={72} y1={31} x2={72} y2={36} stroke="#94a3b8" strokeWidth={1.2} />
        <rect x={54} y={36} width={36} height={8} rx={1.5} fill="#ca8a04" />
        <line x1={72} y1={44} x2={72} y2={49} stroke="#94a3b8" strokeWidth={1.2} />
        <polygon points="72,49 88,57 72,65 56,57" fill="#e11d48" />
        <path d="M 56 57 H 44 V 68" fill="none" stroke="#94a3b8" strokeWidth={1.2} />
        <path d="M 88 57 H 100 V 68" fill="none" stroke="#94a3b8" strokeWidth={1.2} />
        <polygon points="32,68 58,68 55,76 29,76" fill="#16a34a" />
        <polygon points="88,68 114,68 111,76 85,76" fill="#16a34a" />
      </svg>
    );
  }
  if (id === 'array-for') {
    return (
      <svg className="fl-layout-thumb" viewBox="0 0 144 90" aria-hidden="true">
        <rect x={4} y={4} width={136} height={82} rx={4} fill="#181b20" stroke="#363b44" strokeWidth={1.2} />
        <rect x={52} y={11} width={40} height={9} rx={1.5} fill="#ca8a04" />
        <line x1={72} y1={20} x2={72} y2={27} stroke="#94a3b8" strokeWidth={1.2} />
        <polygon points="50,27 94,27 100,35 94,43 50,43 44,35" fill="#ea580c" />
        <path d="M 100 35 H 116 V 65 H 72" fill="none" stroke="#94a3b8" strokeWidth={1.2} />
        <line x1={72} y1={43} x2={72} y2={50} stroke="#94a3b8" strokeWidth={1.2} />
        <rect x={54} y={50} width={36} height={9} rx={1.5} fill="#ca8a04" />
        <line x1={72} y1={59} x2={72} y2={70} stroke="#94a3b8" strokeWidth={1.2} />
        <polygon points="54,70 92,70 88,78 50,78" fill="#16a34a" />
      </svg>
    );
  }
  if (id === 'while-countdown') {
    return (
      <svg className="fl-layout-thumb" viewBox="0 0 144 90" aria-hidden="true">
        <rect x={4} y={4} width={136} height={82} rx={4} fill="#181b20" stroke="#363b44" strokeWidth={1.2} />
        <polygon points="54,11 92,11 88,19 50,19" fill="#2563eb" />
        <line x1={72} y1={19} x2={72} y2={26} stroke="#94a3b8" strokeWidth={1.2} />
        <polygon points="48,26 96,26 102,34 96,42 48,42 42,34" fill="#ea580c" />
        <path d="M 102 34 H 116 V 62 H 72" fill="none" stroke="#94a3b8" strokeWidth={1.2} />
        <line x1={72} y1={42} x2={72} y2={49} stroke="#94a3b8" strokeWidth={1.2} />
        <polygon points="52,49 94,49 90,57 48,57" fill="#16a34a" />
        <line x1={72} y1={57} x2={72} y2={69} stroke="#94a3b8" strokeWidth={1.2} />
        <rect x={54} y={69} width={36} height={9} rx={1.5} fill="#ca8a04" />
      </svg>
    );
  }
  if (id === 'do-validate') {
    return (
      <svg className="fl-layout-thumb" viewBox="0 0 144 90" aria-hidden="true">
        <rect x={4} y={4} width={136} height={82} rx={4} fill="#181b20" stroke="#363b44" strokeWidth={1.2} />
        <circle cx={72} cy={14} r={4} fill="#ea580c" />
        <line x1={72} y1={18} x2={72} y2={26} stroke="#94a3b8" strokeWidth={1.2} />
        <polygon points="54,26 92,26 88,35 50,35" fill="#2563eb" />
        <line x1={72} y1={35} x2={72} y2={44} stroke="#94a3b8" strokeWidth={1.2} />
        <polygon points="48,44 96,44 102,52 96,60 48,60 42,52" fill="#ea580c" />
        <path d="M 102 52 H 116 V 14 H 76" fill="none" stroke="#94a3b8" strokeWidth={1.2} />
        <line x1={72} y1={60} x2={72} y2={69} stroke="#94a3b8" strokeWidth={1.2} />
        <polygon points="54,69 92,69 88,78 50,78" fill="#16a34a" />
      </svg>
    );
  }
  if (id === 'turtle-star') {
    return (
      <svg className="fl-layout-thumb" viewBox="0 0 144 90" aria-hidden="true">
        <rect x={4} y={4} width={136} height={82} rx={4} fill="#181b20" stroke="#363b44" strokeWidth={1.2} />
        <polygon
          points="72,14 80,36 104,36 85,50 92,72 72,58 52,72 59,50 40,36 64,36"
          fill="none"
          stroke="#facc15"
          strokeWidth={2}
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (id === 'turtle-rect') {
    return (
      <svg className="fl-layout-thumb" viewBox="0 0 144 90" aria-hidden="true">
        <rect x={4} y={4} width={136} height={82} rx={4} fill="#181b20" stroke="#363b44" strokeWidth={1.2} />
        <rect x={34} y={20} width={76} height={48} fill="none" stroke="#38bdf8" strokeWidth={2.2} rx={1.5} />
        <polygon points="118,44 104,37 107,44 104,51" fill="#22c55e" />
      </svg>
    );
  }
  if (id === 'call-func') {
    return (
      <svg className="fl-layout-thumb" viewBox="0 0 144 90" aria-hidden="true">
        <rect x={4} y={4} width={72} height={82} rx={4} fill="#181b20" stroke="#363b44" strokeWidth={1.2} />
        <rect x={24} y={12} width={32} height={8} rx={4} fill="#64748b" />
        <line x1={40} y1={20} x2={40} y2={28} stroke="#94a3b8" strokeWidth={1.2} />
        <rect x={18} y={28} width={44} height={12} rx={1.5} fill="#7c3aed" />
        <line x1={40} y1={40} x2={40} y2={48} stroke="#94a3b8" strokeWidth={1.2} />
        <polygon points="22,48 60,48 56,57 18,57" fill="#2563eb" />
        <line x1={40} y1={57} x2={40} y2={65} stroke="#94a3b8" strokeWidth={1.2} />
        <rect x={18} y={65} width={44} height={12} rx={1.5} fill="#7c3aed" />

        <rect x={82} y={4} width={58} height={82} rx={4} fill="#181b20" stroke="#363b44" strokeWidth={1.2} />
        <rect x={95} y={14} width={32} height={8} rx={4} fill="#7c3aed" />
        <line x1={111} y1={22} x2={111} y2={32} stroke="#94a3b8" strokeWidth={1.2} />
        <rect x={92} y={32} width={38} height={11} rx={1.5} fill="#ca8a04" />
        <line x1={111} y1={43} x2={111} y2={53} stroke="#94a3b8" strokeWidth={1.2} />
        <polygon points="94,53 130,53 126,62 90,62" fill="#16a34a" />
      </svg>
    );
  }
  if (id === 'adv-process') {
    return (
      <svg className="fl-layout-thumb" viewBox="0 0 144 90" aria-hidden="true">
        <rect x={4} y={4} width={136} height={82} rx={4} fill="#181b20" stroke="#363b44" strokeWidth={1.2} />
        <polygon points="52,11 92,11 98,16 92,21 52,21 46,16" fill="#4338ca" stroke="#a5b4fc" strokeWidth={1} />
        <line x1={72} y1={21} x2={72} y2={26} stroke="#94a3b8" strokeWidth={1.2} />
        <polygon points="48,26 96,26 90,36 54,36" fill="#0369a1" stroke="#7dd3fc" strokeWidth={1} />
        <line x1={72} y1={36} x2={72} y2={41} stroke="#94a3b8" strokeWidth={1.2} />
        <polygon points="72,41 94,48 72,55 50,48" fill="#0369a1" stroke="#7dd3fc" strokeWidth={1} />
        <line x1={50} y1={48} x2={94} y2={48} stroke="#7dd3fc" strokeWidth={0.9} />
        <line x1={72} y1={55} x2={72} y2={61} stroke="#94a3b8" strokeWidth={1.2} />
        <circle cx={60} cy={70} r={7} fill="#0369a1" stroke="#7dd3fc" strokeWidth={1} />
        <line x1={55} y1={65} x2={65} y2={75} stroke="#7dd3fc" strokeWidth={1} />
        <line x1={65} y1={65} x2={55} y2={75} stroke="#7dd3fc" strokeWidth={1} />
        <circle cx={84} cy={70} r={7} fill="#4338ca" stroke="#a5b4fc" strokeWidth={1} />
      </svg>
    );
  }
  if (id === 'adv-data') {
    return (
      <svg className="fl-layout-thumb" viewBox="0 0 144 90" aria-hidden="true">
        <rect x={4} y={4} width={136} height={82} rx={4} fill="#181b20" stroke="#363b44" strokeWidth={1.2} />
        <polygon points="48,16 96,11 96,23 48,23" fill="#0e7490" stroke="#67e8f9" strokeWidth={1} />
        <line x1={72} y1={23} x2={72} y2={29} stroke="#94a3b8" strokeWidth={1.2} />
        <path d="M52,33 L52,47 A20,4 0 0,0 92,47 L92,33 Z" fill="#0e7490" stroke="#67e8f9" strokeWidth={1} />
        <ellipse cx={72} cy={33} rx={20} ry={4} fill="#0e7490" stroke="#67e8f9" strokeWidth={1} />
        <line x1={72} y1={51} x2={72} y2={58} stroke="#94a3b8" strokeWidth={1.2} />
        <path d="M48,58 L96,58 L96,74 Q84,79 72,74 Q60,69 48,75 Z" fill="#0e7490" stroke="#67e8f9" strokeWidth={1} />
      </svg>
    );
  }
  if (id === 'adv-warehouse') {
    return (
      <svg className="fl-layout-thumb" viewBox="0 0 144 90" aria-hidden="true">
        <rect x={4} y={4} width={136} height={82} rx={4} fill="#181b20" stroke="#363b44" strokeWidth={1.2} />
        <polygon points="52,11 92,11 98,16 92,21 52,21 46,16" fill="#4338ca" stroke="#a5b4fc" strokeWidth={1} />
        <line x1={72} y1={21} x2={72} y2={27} stroke="#94a3b8" strokeWidth={1.2} />
        <path d="M52,31 L52,44 A20,4 0 0,0 92,44 L92,31 Z" fill="#0e7490" stroke="#67e8f9" strokeWidth={1} />
        <ellipse cx={72} cy={31} rx={20} ry={4} fill="#0e7490" stroke="#67e8f9" strokeWidth={1} />
        <line x1={72} y1={48} x2={72} y2={54} stroke="#94a3b8" strokeWidth={1.2} />
        <path d="M56,54 L88,54 A8,6 0 0,1 88,66 L56,66 L48,60 Z" fill="#0e7490" stroke="#67e8f9" strokeWidth={1} />
        <line x1={72} y1={66} x2={72} y2={71} stroke="#94a3b8" strokeWidth={1.2} />
        <rect x={50} y={71} width={44} height={8} rx={1.5} fill="#0369a1" stroke="#7dd3fc" strokeWidth={1} />
      </svg>
    );
  }
  return (
    <svg className="fl-layout-thumb" viewBox="0 0 144 90" aria-hidden="true">
      <rect x={4} y={4} width={136} height={82} rx={4} fill="#181b20" stroke="#363b44" strokeWidth={1.2} />
      <polygon points="46,12 92,12 98,18 98,26 46,26" fill="#0f766e" stroke="#2dd4bf" strokeWidth={1} />
      <line x1={72} y1={26} x2={72} y2={32} stroke="#94a3b8" strokeWidth={1.2} />
      <polygon points="46,32 92,32 98,38 98,46 46,46" fill="#0f766e" stroke="#2dd4bf" strokeWidth={1} />
      <line x1={72} y1={46} x2={72} y2={52} stroke="#94a3b8" strokeWidth={1.2} />
      <polygon points="46,52 92,52 98,58 98,66 46,66" fill="#0f766e" stroke="#2dd4bf" strokeWidth={1} />
      <line x1={72} y1={66} x2={72} y2={71} stroke="#94a3b8" strokeWidth={1.2} />
      <polygon points="52,71 94,71 90,79 48,79" fill="#16a34a" />
    </svg>
  );
}

export function TemplateModal({ open, onSelect, onClose }: TemplateModalProps) {
  return (
    <Modal open={open} onClose={onClose} maxWidth={680}>
        <div className="wb-modal-head">
          <b>Pilih Template</b>
          <button type="button" className="wb-toast-close" onClick={onClose}>
            <X size={15} />
          </button>
        </div>
        <div className="wb-modal-body">
          <div className="fl-layout-grid">
            {FLOGIC_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className="fl-layout-card"
                onClick={() => {
                  onSelect(structuredClone(p.program), p.label);
                  onClose();
                }}
              >
                <TemplateThumb id={p.id} />
                <span>{p.label}</span>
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
