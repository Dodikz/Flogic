import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Info, Plus, Play, Search, Trash2, X, XCircle } from 'lucide-react';
import { Modal } from '../Modal';
import { nodeSummary } from './FlowCanvas';
import { LintIssue, summarizeLint } from './linter';
import { runAllTestCases, TestCase, TestResult } from './testcases';
import { FlogicProgram, FlowNode, VarEntry } from './types';

// ------------------------------------------------------------------ helpers

export interface FlatNode {
  fnIndex: number;
  fnName: string;
  node: FlowNode;
  path: string;
  text: string;
}

export function flattenProgram(program: FlogicProgram): FlatNode[] {
  const out: FlatNode[] = [];
  program.functions.forEach((fn, fnIndex) => {
    const walk = (nodes: FlowNode[], path: string) => {
      nodes.forEach((n, i) => {
        const p = path ? `${path}.${i + 1}` : `${i + 1}`;
        out.push({ fnIndex, fnName: fn.name, node: n, path: p, text: nodeSummary(n) });
        walk(n.yesBranch ?? [], `${p}Y`);
        walk(n.noBranch ?? [], `${p}N`);
        walk(n.body ?? [], p);
      });
    };
    walk(fn.body, '');
  });
  return out;
}

const SEV_ICON = {
  error: <XCircle size={14} style={{ color: 'var(--bad)', flexShrink: 0 }} />,
  warning: <AlertTriangle size={14} style={{ color: '#facc15', flexShrink: 0 }} />,
  info: <Info size={14} style={{ color: 'var(--accent)', flexShrink: 0 }} />,
};

// ------------------------------------------------------------------ Lint

export function LintBadge({ issues, open, onToggle }: { issues: LintIssue[]; open: boolean; onToggle: () => void }) {
  const s = summarizeLint(issues);
  const clean = s.errors + s.warnings === 0;
  return (
    <button
      type="button"
      className={open ? 'on' : ''}
      aria-label="Validasi flowchart"
      title="Validasi flowchart (linter)"
      onClick={onToggle}
    >
      {clean ? <CheckCircle2 size={14} style={{ color: open ? undefined : 'var(--ok)' }} /> : <AlertTriangle size={14} style={{ color: open ? undefined : s.errors ? 'var(--bad)' : '#facc15' }} />}
      <span>{s.errors ? `${s.errors} error` : s.warnings ? `${s.warnings} peringatan` : 'Valid'}</span>
    </button>
  );
}

export function LintPanel({ issues, onJump, onClose }: { issues: LintIssue[]; onJump: (i: LintIssue) => void; onClose: () => void }) {
  const s = summarizeLint(issues);
  return (
    <div className="fl-tool-pop" style={{ top: 56, right: 16, width: 380, maxHeight: '60vh' }} role="dialog" aria-label="Validasi flowchart">
      <div className="fl-tool-head">
        <b>Validasi Flowchart</b>
        <span className="fl-tool-sub">{s.errors} error · {s.warnings} peringatan · {s.infos} info</span>
        <button type="button" className="fl-tool-x" onClick={onClose} aria-label="Tutup"><X size={14} /></button>
      </div>
      <div className="fl-tool-body">
        {issues.length === 0 && (
          <div className="fl-tool-empty"><CheckCircle2 size={16} style={{ color: 'var(--ok)' }} /> Tidak ada masalah ditemukan.</div>
        )}
        {issues.map((i) => (
          <button key={i.id} type="button" className="fl-tool-row" onClick={() => onJump(i)} disabled={!i.nodeId && false}>
            {SEV_ICON[i.severity]}
            <span className="fl-tool-row-txt">
              <span>{i.message}</span>
              <small>{i.fnName}</small>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Search

export function NodeSearch({ program, onJump, onClose }: { program: FlogicProgram; onJump: (f: FlatNode) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const all = useMemo(() => flattenProgram(program), [program]);

  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return all.slice(0, 40);
    return all
      .filter((f) => `${f.node.kind} ${f.text} ${f.fnName} ${f.node.varName ?? ''} ${f.node.target ?? ''}`.toLowerCase().includes(t))
      .slice(0, 60);
  }, [all, q]);

  useEffect(() => inputRef.current?.focus(), []);
  useEffect(() => setSel(0), [q]);
  useEffect(() => {
    document.querySelector('.fl-search-row.is-sel')?.scrollIntoView({ block: 'nearest' });
  }, [sel]);

  return (
    <div className="fl-search-backdrop" onMouseDown={onClose}>
      <div className="fl-search" onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-label="Cari simbol">
        <div className="fl-search-input">
          <Search size={15} />
          <input
            ref={inputRef}
            value={q}
            placeholder="Cari simbol, variabel, atau fungsi… (mis. total, Call, If)"
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              else if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(results.length - 1, s + 1)); }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
              else if (e.key === 'Enter' && results[sel]) { e.preventDefault(); onJump(results[sel]); }
            }}
          />
          <kbd>Esc</kbd>
        </div>
        <div className="fl-search-list">
          {results.length === 0 && <div className="fl-tool-empty">Tidak ada simbol yang cocok.</div>}
          {results.map((f, i) => (
            <button
              key={`${f.fnIndex}-${f.node.id}`}
              type="button"
              className={`fl-search-row ${i === sel ? 'is-sel' : ''}`}
              onMouseEnter={() => setSel(i)}
              onClick={() => onJump(f)}
            >
              <span className="fl-search-kind">{f.node.kind}</span>
              <span className="fl-search-txt">{f.text || '(kosong)'}</span>
              <small>{f.fnName} · #{f.path}</small>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Timeline

export interface TraceEntry {
  n: number;
  nodeId: string;
  label: string;
  vars: Record<string, string>;
  changed: string[];
}

export function snapshotVars(env: Record<string, VarEntry>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(env)) {
    out[k] = v.isArray ? `[${(v.elements ?? []).map(String).join(', ')}]` : String(v.value);
  }
  return out;
}

export function TimelinePanel({
  trace,
  index,
  live,
  onSelect,
  onClose,
}: {
  trace: TraceEntry[];
  index: number | null;
  live: boolean;
  onSelect: (i: number | null) => void;
  onClose: () => void;
}) {
  const cur = index === null ? trace.length - 1 : index;
  const entry = trace[cur];
  const names = useMemo(() => {
    const set = new Set<string>();
    trace.forEach((t) => Object.keys(t.vars).forEach((k) => set.add(k)));
    return [...set];
  }, [trace]);

  return (
    <div className="fl-tool-pop fl-timeline" role="dialog" aria-label="Execution timeline">
      <div className="fl-tool-head">
        <b>Execution Timeline</b>
        <span className="fl-tool-sub">
          {trace.length === 0 ? 'Jalankan program untuk merekam langkah' : `Langkah ${cur + 1} / ${trace.length}${index === null && live ? ' (live)' : ''}`}
        </span>
        <button type="button" className="fl-tool-x" onClick={onClose} aria-label="Tutup"><X size={14} /></button>
      </div>
      {trace.length > 0 && (
        <>
          <div className="fl-tl-ctrl">
            <button type="button" onClick={() => onSelect(Math.max(0, cur - 1))} disabled={cur <= 0} aria-label="Langkah sebelumnya"><ChevronLeft size={14} /> Mundur</button>
            <input
              type="range"
              min={0}
              max={trace.length - 1}
              value={cur}
              onChange={(e) => onSelect(Number(e.target.value))}
              aria-label="Posisi langkah"
            />
            <button type="button" onClick={() => onSelect(cur >= trace.length - 1 ? null : cur + 1)} disabled={cur >= trace.length - 1 && index === null} aria-label="Langkah berikutnya">Maju <ChevronRight size={14} /></button>
          </div>
          <div className="fl-tl-now">
            <b>#{cur + 1}</b> {entry?.label}
            {entry && entry.changed.length > 0 && <span className="fl-tl-chg"> · berubah: {entry.changed.join(', ')}</span>}
          </div>
          <div className="fl-tl-table-wrap">
            <table className="fl-tl-table">
              <thead>
                <tr><th>#</th><th>Simbol</th>{names.map((n) => <th key={n}>{n}</th>)}</tr>
              </thead>
              <tbody>
                {trace.map((t, i) => (
                  <tr key={t.n} className={i === cur ? 'is-cur' : ''} onClick={() => onSelect(i)}>
                    <td>{t.n}</td>
                    <td className="fl-tl-lbl">{t.label}</td>
                    {names.map((n) => (
                      <td key={n} className={t.changed.includes(n) ? 'is-chg' : ''}>{t.vars[n] ?? '—'}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ Test cases

const uid = () => `tc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

export function TestCasesModal({ open, program, onClose }: { open: boolean; program: FlogicProgram; onClose: () => void }) {
  const storeKey = `flogic-tests:${program.name}`;
  const [cases, setCases] = useState<TestCase[]>([]);
  const [results, setResults] = useState<Record<string, TestResult>>({});

  useEffect(() => {
    if (!open) return;
    try {
      const raw = localStorage.getItem(storeKey);
      setCases(raw ? (JSON.parse(raw) as TestCase[]) : [{ id: uid(), name: 'Kasus 1', inputs: '', expected: '' }]);
    } catch {
      setCases([{ id: uid(), name: 'Kasus 1', inputs: '', expected: '' }]);
    }
    setResults({});
  }, [open, storeKey]);

  const update = (next: TestCase[]) => {
    setCases(next);
    try { localStorage.setItem(storeKey, JSON.stringify(next)); } catch { /* ignore */ }
  };
  const patch = (id: string, p: Partial<TestCase>) => update(cases.map((c) => (c.id === id ? { ...c, ...p } : c)));

  const runAll = () => {
    const res = runAllTestCases(program, cases);
    setResults(Object.fromEntries(res.map((r) => [r.id, r])));
  };

  const list = Object.values(results);
  const pass = list.filter((r) => r.status === 'pass').length;

  return (
    <Modal open={open} onClose={onClose} maxWidth={860}>
      <div className="wb-modal-head">
        <b>Ringkasan Test Case</b>
        <button type="button" className="fl-tool-x" onClick={onClose} aria-label="Tutup"><X size={14} /></button>
      </div>
      <div className="fl-tc-body">
        <p className="fl-tc-hint">
          Satu masukan per baris (dipakai berurutan oleh simbol Input). Keluaran yang diharapkan juga satu baris per Output; kosongkan bila hanya ingin memastikan program tidak error.
        </p>
        <div className="fl-tc-actions">
          <button type="button" onClick={() => update([...cases, { id: uid(), name: `Kasus ${cases.length + 1}`, inputs: '', expected: '' }])}><Plus size={14} /> Tambah kasus</button>
          <button type="button" className="on" onClick={runAll} disabled={cases.length === 0}><Play size={14} /> Jalankan semua</button>
          {list.length > 0 && (
            <span className="fl-tc-sum" style={{ color: pass === list.length ? 'var(--ok)' : 'var(--bad)' }}>
              {pass} / {list.length} lulus
            </span>
          )}
        </div>
        <div className="fl-tc-list">
          {cases.map((c) => {
            const r = results[c.id];
            return (
              <div key={c.id} className={`fl-tc-card ${r ? `is-${r.status}` : ''}`}>
                <div className="fl-tc-card-head">
                  <input value={c.name} onChange={(e) => patch(c.id, { name: e.target.value })} aria-label="Nama kasus" />
                  {r && (
                    <span className={`fl-tc-badge is-${r.status}`}>
                      {r.status === 'pass' ? 'Lulus' : r.status === 'fail' ? 'Gagal' : 'Error'} · {r.steps} langkah
                    </span>
                  )}
                  <button type="button" className="fl-tool-x" onClick={() => update(cases.filter((x) => x.id !== c.id))} aria-label="Hapus kasus"><Trash2 size={13} /></button>
                </div>
                <div className="fl-tc-cols">
                  <label>Masukan<textarea rows={3} value={c.inputs} onChange={(e) => patch(c.id, { inputs: e.target.value })} spellCheck={false} /></label>
                  <label>Keluaran diharapkan<textarea rows={3} value={c.expected} onChange={(e) => patch(c.id, { expected: e.target.value })} spellCheck={false} /></label>
                  <label>
                    Keluaran aktual
                    <textarea rows={3} readOnly value={r ? r.actual.join('\n') : ''} placeholder="Belum dijalankan" spellCheck={false} />
                  </label>
                </div>
                {r?.message && <div className="fl-tc-msg">{r.message}</div>}
              </div>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}
