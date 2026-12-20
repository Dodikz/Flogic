import { evalExpr } from './expr';
import { analyzeExpr, checkAssignCompat, ExprCtx, ExprResult, KNOWN_BUILTINS, LintSeverity, VarInfo } from './exprCheck';
import { FlogicProgram, FlowFunction, FlowNode, VarEntry, VarType } from './types';

export type { LintSeverity };

export interface LintIssue {
  id: string;
  /** Kode aturan yang stabil (untuk pengujian / penyaringan). */
  code: string;
  severity: LintSeverity;
  message: string;
  fnIndex: number;
  fnName: string;
  nodeId?: string;
}

// Batas runtime (lihat runtime.ts) yang dicerminkan oleh linter.
const MAX_STEPS = 5000;
const MAX_DEPTH = 64;
const MAX_ARRAY = 500;

const RESERVED = new Set(['true', 'false', 'pi', 'and', 'or', 'not', 'mod']);
const IDENT = /^[A-Za-z_]\w*$/;

const isBlank = (s: string | undefined) => !s || !s.trim();
const baseName = (target: string | undefined) => (target ?? '').trim().match(/^[A-Za-z_]\w*/)?.[0] ?? '';

function splitArgs(src: string): string[] {
  const out: string[] = [];
  let cur = '';
  let depth = 0;
  let quote = '';
  for (const ch of src) {
    if (quote) {
      if (ch === quote) quote = '';
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
    else if (ch === ',' && depth === 0) {
      out.push(cur.trim());
      cur = '';
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function editDistance(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)] as number[]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}

function suggest(name: string, candidates: Iterable<string>): string {
  let best = '';
  let bestD = Infinity;
  for (const c of candidates) {
    if (c === name) continue;
    if (c.toLowerCase() === name.toLowerCase()) return ` Maksud Anda "${c}"? (huruf besar/kecil harus sama persis)`;
    const d = editDistance(name.toLowerCase(), c.toLowerCase());
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  const limit = name.length <= 3 ? 1 : 2;
  return best && bestD <= limit ? ` Maksud Anda "${best}"?` : '';
}

/** Semua nama variabel yang bisa berubah di dalam sekumpulan simbol. '*call*' = ada pemanggilan fungsi. */
function assignedIn(nodes: FlowNode[]): Set<string> {
  const out = new Set<string>();
  const walk = (list: FlowNode[]) => {
    for (const n of list) {
      if (n.kind === 'Assign' || n.kind === 'Input' || n.kind === 'Read' || n.kind === 'ManualInput') {
        const b = baseName(n.target);
        if (b) out.add(b);
        if (n.kind === 'ManualInput') (n.expr ?? '').match(/[A-Za-z_]\w*/g)?.forEach((w) => out.add(w));
      }
      if (n.kind === 'For' && n.forVar) out.add(n.forVar.trim());
      if (n.kind === 'Call') out.add('*call*');
      if (n.kind === 'Sort') (n.expr ?? '').match(/[A-Za-z_]\w*/g)?.forEach((w) => out.add(w));
      walk(n.yesBranch ?? []);
      walk(n.noBranch ?? []);
      walk(n.body ?? []);
    }
  };
  walk(nodes);
  return out;
}

function collectNodes(nodes: FlowNode[], out: FlowNode[] = []): FlowNode[] {
  for (const n of nodes) {
    out.push(n);
    collectNodes(n.yesBranch ?? [], out);
    collectNodes(n.noBranch ?? [], out);
    collectNodes(n.body ?? [], out);
  }
  return out;
}

function parseCall(raw: string): { name: string; args: string[]; ok: boolean } {
  const m = raw.trim().match(/^([A-Za-z_]\w*)\s*(?:\(([\s\S]*)\))?$/);
  if (!m) return { name: raw.trim().replace(/\(.*\)$/, '').trim(), args: [], ok: false };
  return { name: m[1], args: m[2]?.trim() ? splitArgs(m[2]) : [], ok: true };
}

type Const = number | string | boolean;

function defaultOf(t: VarType): Const {
  return t === 'Integer' || t === 'Real' ? 0 : t === 'Boolean' ? false : '';
}

/** Hitung ekspresi bila seluruhnya konstan (memakai nilai variabel yang pasti diketahui). */
function tryConst(expr: string | undefined, known: Map<string, Const>, meta: Map<string, VarInfo>): Const | undefined {
  if (isBlank(expr) || /\brandom\b/i.test(expr ?? '')) return undefined;
  const env: Record<string, VarEntry> = {};
  for (const [k, v] of known) {
    const m = meta.get(k);
    if (m && !m.isArray) env[k] = { type: m.type, isArray: false, value: v };
  }
  try {
    const v = evalExpr(expr as string, env);
    return typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean' ? v : undefined;
  } catch {
    return undefined;
  }
}

interface State {
  declared: Set<string>;
  /** Variabel yang PASTI sudah diisi pada semua jalur menuju titik ini. */
  def: Set<string>;
  known: Map<string, Const>;
  ranges: Map<string, [number, number]>;
  loopDepth: number;
}

const copyState = (s: State): State => ({
  declared: new Set(s.declared),
  def: new Set(s.def),
  known: new Map(s.known),
  ranges: new Map(s.ranges),
  loopDepth: s.loopDepth,
});

export function lintProgram(program: FlogicProgram): LintIssue[] {
  const issues: LintIssue[] = [];
  let seq = 0;
  const fnNames = new Set(program.functions.map((f) => f.name.trim().toLowerCase()));
  const fnByName = (n: string) => program.functions.find((f) => f.name.trim().toLowerCase() === n.toLowerCase());

  const base = (fn: FlowFunction, fnIndex: number) => (severity: LintSeverity, code: string, message: string, nodeId?: string) => {
    if (issues.some((i) => i.fnIndex === fnIndex && i.code === code && i.message === message && i.nodeId === nodeId)) return;
    issues.push({ id: `l${seq++}`, code, severity, message, fnIndex, fnName: fn.name, nodeId });
  };

  // ---- Pra-pass: deklarasi per fungsi, deklarasi global (lintas fungsi), graf pemanggilan.
  const declsOf: Map<string, VarInfo>[] = [];
  const globalDecls = new Map<string, VarInfo>();
  const callGraph = new Map<number, Set<number>>();
  const hasIfIn: boolean[] = [];

  program.functions.forEach((fn, fi) => {
    const m = new Map<string, VarInfo>();
    const edges = new Set<number>();
    let hasIf = false;
    for (const n of collectNodes(fn.body)) {
      if (n.kind === 'Declare' && IDENT.test((n.varName ?? '').trim())) {
        const name = n.varName!.trim();
        const szRaw = (n.arraySize ?? '5').trim();
        const info: VarInfo = { type: n.varType ?? 'Integer', isArray: Boolean(n.isArray), size: n.isArray && /^\d+$/.test(szRaw) ? Number(szRaw) : null };
        if (!m.has(name)) m.set(name, info);
        if (!globalDecls.has(name)) globalDecls.set(name, info);
      }
      if (n.kind === 'If') hasIf = true;
      if (n.kind === 'Call') {
        const idx = program.functions.findIndex((f) => f.name.trim().toLowerCase() === parseCall(n.expr ?? '').name.toLowerCase());
        if (idx >= 0) edges.add(idx);
      }
    }
    declsOf.push(m);
    callGraph.set(fi, edges);
    hasIfIn.push(hasIf);
  });

  const calledFns = new Set<number>();
  const seenFn = new Map<string, number>();

  program.functions.forEach((fn, fnIndex) => {
    const push = base(fn, fnIndex);
    const key = fn.name.trim().toLowerCase();
    if (!IDENT.test(fn.name.trim())) push('error', 'fn-name', `Nama fungsi "${fn.name}" tidak valid (gunakan huruf, angka, dan _; tidak diawali angka).`);
    if (seenFn.has(key)) push('error', 'fn-duplicate', `Nama fungsi "${fn.name}" dipakai lebih dari sekali.`);
    seenFn.set(key, fnIndex);

    const isMain = fnIndex === 0;
    const local = declsOf[fnIndex];
    const meta = new Map<string, VarInfo>(); // info variabel yang sudah dideklarasikan (urutan eksekusi)
    const reads = new Set<string>();
    const writes = new Set<string>();
    const maybe = new Set<string>(); // variabel yang MUNGKIN sudah diisi pada suatu jalur
    const declaredAt = new Map<string, string>();
    const warnedGlobal = new Set<string>();
    let currentNode: string | undefined;
    let fileState: { mode: 'read' | 'write' } | null = null;
    let outputs = 0;

    const params = fn.params ?? [];
    const seenParam = new Set<string>();
    for (const p of params) {
      if (!IDENT.test(p.name) || RESERVED.has(p.name.toLowerCase())) push('error', 'param-name', `Nama parameter "${p.name}" tidak valid.`);
      if (seenParam.has(p.name)) push('error', 'param-duplicate', `Parameter "${p.name}" dipakai lebih dari sekali.`);
      seenParam.add(p.name);
    }
    if (isMain && params.length > 0) push('warning', 'main-params', 'Parameter pada Main tidak pernah diberi nilai saat program dijalankan.');

    const init: State = {
      declared: new Set(),
      def: new Set(),
      known: new Map(),
      ranges: new Map(),
      loopDepth: 0,
    };
    if (!isMain) {
      for (const p of params) {
        init.declared.add(p.name);
        init.def.add(p.name);
        maybe.add(p.name);
        meta.set(p.name, { type: p.type, isArray: false, size: null });
      }
    }

    const ctxFor = (st: State): ExprCtx => ({
      fnNames,
      consts: st.known,
      ranges: st.ranges,
      lookup: (name) => {
        if (st.declared.has(name)) return meta.get(name);
        const loc = local.get(name);
        if (loc) {
          if (!meta.has(name)) meta.set(name, loc);
          push('error', 'use-before-declare', `Variabel "${name}" dipakai sebelum dideklarasikan (atau dideklarasikan di dalam blok If/loop yang berbeda).`, currentNode);
          return loc;
        }
        const glob = globalDecls.get(name);
        if (glob) {
          if (!warnedGlobal.has(name)) {
            warnedGlobal.add(name);
            push(
              'warning',
              'global-var',
              `Variabel "${name}" tidak dideklarasikan di fungsi "${fn.name}". Program hanya berjalan bila variabel itu sudah dideklarasikan oleh fungsi pemanggil (Flogic memakai variabel bersama).`,
              currentNode
            );
          }
          return glob;
        }
        return undefined;
      },
    });

    /** Analisis satu ekspresi dan laporkan semua temuannya. */
    const ex = (src: string | undefined, st: State, nodeId: string | undefined, label: string): ExprResult => {
      currentNode = nodeId;
      const r = analyzeExpr(src, ctxFor(st));
      if (r.syntaxError) {
        push('error', 'syntax', `${label}: ${r.syntaxError}`, nodeId);
        return r;
      }
      for (const f of r.findings) push(f.severity, f.code, `${label}: ${f.message}`.replace(/^([^:]+): \1/, '$1'), nodeId);
      const seen = new Set<string>();
      for (const name of r.undeclared) {
        if (seen.has(name)) continue;
        seen.add(name);
        const cands = [...st.declared, ...local.keys(), ...globalDecls.keys()];
        if (local.has(name)) {
          push('error', 'use-before-declare', `Variabel "${name}" dipakai sebelum dideklarasikan (atau dideklarasikan di dalam blok If/loop yang berbeda).`, nodeId);
        } else {
          push('error', 'undeclared', `Variabel "${name}" belum dideklarasikan.${suggest(name, cands)}`, nodeId);
        }
      }
      for (const name of r.reads) {
        reads.add(name);
        if (st.declared.has(name) && !st.def.has(name) && !meta.get(name)?.isArray) {
          if (!maybe.has(name)) push('warning', 'never-assigned', `Variabel "${name}" dibaca padahal belum pernah diisi lewat Input/Assign (memakai nilai bawaan).`, nodeId);
          else push('info', 'maybe-unassigned', `Variabel "${name}" mungkin belum terisi pada sebagian jalur eksekusi (mis. hanya diisi di salah satu cabang If).`, nodeId);
        }
      }
      return r;
    };

    const markWrite = (name: string, st: State) => {
      if (!name) return;
      writes.add(name);
      st.def.add(name);
      maybe.add(name);
    };

    const condition = (n: FlowNode, st: State, label: string): { r: ExprResult; value: Const | undefined } => {
      if (isBlank(n.condition)) {
        push('error', 'empty-condition', `${label} tanpa kondisi.`, n.id);
        return { r: { type: 'Unknown', findings: [], reads: [], undeclared: [] }, value: undefined };
      }
      const r = ex(n.condition, st, n.id, 'Kondisi');
      if (!r.syntaxError) {
        if (r.type === 'String') push('warning', 'cond-type', `Kondisi ${label} bertipe String, seharusnya Boolean (hasil perbandingan).`, n.id);
        else if (r.type === 'Integer' || r.type === 'Real') push('warning', 'cond-type', `Kondisi ${label} berupa angka, bukan perbandingan Boolean (angka selain 0 dianggap benar). Mungkin maksud Anda ${(n.condition ?? '').trim()} > 0 atau sejenisnya.`, n.id);
      }
      const v = r.syntaxError ? undefined : tryConst(n.condition, st.known, meta);
      return { r, value: v };
    };

    /** Sinyal naik/turun variabel kondisi di dalam badan loop. Mengembalikan null bila tak pasti. */
    const loopProgress = (cond: string, body: FlowNode[]): string | null => {
      const m1 = cond.match(/^\s*([A-Za-z_]\w*)\s*(<=|>=|<|>)\s*(.+)$/);
      const m2 = cond.match(/^\s*(.+?)\s*(<=|>=|<|>)\s*([A-Za-z_]\w*)\s*$/);
      let v = '';
      let needs: 'inc' | 'dec' | '' = '';
      let other = '';
      if (m1 && !new RegExp(`\\b${m1[1]}\\b`).test(m1[3])) {
        v = m1[1];
        needs = m1[2].startsWith('<') ? 'inc' : 'dec';
        other = m1[3];
      } else if (m2 && !new RegExp(`\\b${m2[3]}\\b`).test(m2[1])) {
        v = m2[3];
        needs = m2[2].startsWith('<') ? 'dec' : 'inc';
        other = m2[1];
      }
      if (!v) return null;
      const nodes = collectNodes(body);
      let sawInc = false;
      let sawDec = false;
      let unknown = false;
      let any = false;
      for (const n of nodes) {
        if (n.kind === 'Call') unknown = true;
        if ((n.kind === 'Input' || n.kind === 'Read' || n.kind === 'ManualInput') && (baseName(n.target) === v || n.kind === 'ManualInput')) unknown = true;
        if (n.kind === 'For' && (n.forVar ?? '').trim() === v) unknown = true;
        if (n.kind === 'Assign' && baseName(n.target) === v) {
          any = true;
          const e = (n.expr ?? '').trim();
          const inc = e.match(new RegExp(`^${v}\\s*\\+\\s*(\\d+(?:\\.\\d+)?)$`)) ?? e.match(new RegExp(`^(\\d+(?:\\.\\d+)?)\\s*\\+\\s*${v}$`));
          const dec = e.match(new RegExp(`^${v}\\s*-\\s*(\\d+(?:\\.\\d+)?)$`));
          if (inc && Number(inc[1]) > 0) sawInc = true;
          else if (dec && Number(dec[1]) > 0) sawDec = true;
          else if ((inc || dec) && Number(inc?.[1] ?? dec?.[1]) === 0) continue;
          else unknown = true;
        }
      }
      if (unknown || !any) return null;
      if (needs === 'inc' && !sawInc) return `Kondisi "${cond.trim()}" butuh "${v}" bertambah menuju ${other.trim()}, tetapi badan loop hanya mengurangi "${v}" → loop tidak akan pernah selesai.`;
      if (needs === 'dec' && !sawDec) return `Kondisi "${cond.trim()}" butuh "${v}" berkurang menuju ${other.trim()}, tetapi badan loop hanya menambah "${v}" → loop tidak akan pernah selesai.`;
      return null;
    };

    let hasSelfCall = false;

    const walk = (nodes: FlowNode[], st: State, depth: number) => {
      let dead = false;
      let warnedDead = false;
      if (depth > MAX_DEPTH) {
        push('warning', 'nesting-depth', `Blok bersarang melebihi ${MAX_DEPTH} tingkat; program akan berhenti saat dijalankan.`, nodes[0]?.id);
        return;
      }
      for (const n of nodes) {
        currentNode = n.id;
        if (dead && !warnedDead && n.kind !== 'Comment') {
          warnedDead = true;
          push('warning', 'unreachable', 'Simbol ini tidak akan pernah dijalankan karena loop sebelumnya tidak pernah berakhir.', n.id);
        }
        switch (n.kind) {
          case 'Declare': {
            const name = (n.varName ?? '').trim();
            if (!name) {
              push('error', 'declare-empty', 'Declare tanpa nama variabel.', n.id);
              break;
            }
            if (!IDENT.test(name)) push('error', 'declare-name', `Nama variabel "${name}" tidak valid (gunakan huruf, angka, dan _; tidak diawali angka; tanpa spasi).`, n.id);
            else if (RESERVED.has(name.toLowerCase())) push('error', 'declare-reserved', `"${name}" adalah kata cadangan dan tidak bisa dipakai sebagai nama variabel.`, n.id);
            if (st.declared.has(name)) {
              const prev = meta.get(name);
              const t = n.varType ?? 'Integer';
              push('warning', 'declare-duplicate', prev && prev.type !== t ? `Variabel "${name}" dideklarasikan ulang dengan tipe berbeda (${prev.type} → ${t}).` : `Variabel "${name}" dideklarasikan lebih dari sekali.`, n.id);
            }
            if (params.some((p) => p.name === name) && !isMain) push('warning', 'declare-shadow-param', `Variabel "${name}" menimpa parameter dengan nama yang sama.`, n.id);
            if (st.loopDepth > 0) push('warning', 'declare-in-loop', `Declare "${name}" berada di dalam loop: variabel direset ke nilai bawaan pada setiap iterasi. Pindahkan ke luar loop.`, n.id);
            const info: VarInfo = { type: n.varType ?? 'Integer', isArray: Boolean(n.isArray), size: null };
            if (n.isArray) {
              const r = ex(n.arraySize || '5', st, n.id, 'Ukuran array');
              if (!r.syntaxError) {
                if (r.type === 'String' || r.type === 'Boolean') push('error', 'array-size-type', 'Ukuran array harus berupa angka.', n.id);
                const sz = r.lo !== undefined && r.lo === r.hi ? r.lo : (() => { const c = tryConst(n.arraySize || '5', st.known, meta); return typeof c === 'number' ? c : undefined; })();
                if (sz !== undefined) {
                  info.size = Math.trunc(sz);
                  if (sz <= 0 || sz > MAX_ARRAY) push('error', 'array-size-range', `Ukuran array harus antara 1 dan ${MAX_ARRAY} (saat ini ${sz}).`, n.id);
                } else {
                  push('info', 'array-size-dynamic', 'Ukuran array dihitung saat program berjalan; pastikan nilainya antara 1 dan 500.', n.id);
                }
              }
            }
            meta.set(name, info);
            st.declared.add(name);
            if (!declaredAt.has(name)) declaredAt.set(name, n.id);
            st.def.delete(name);
            if (!info.isArray) st.known.set(name, defaultOf(info.type));
            else st.known.delete(name);
            break;
          }
          case 'Input': {
            const b = baseName(n.target);
            if (!b) {
              push('error', 'input-target', 'Input tanpa variabel tujuan.', n.id);
              break;
            }
            checkTarget(n, st, 'Input');
            break;
          }
          case 'ManualInput': {
            const explicit = baseName(n.target);
            let tgt = explicit;
            if (!tgt) {
              const words = (n.expr ?? '').match(/[A-Za-z_]\w*/g) ?? [];
              tgt = words.find((w) => st.declared.has(w) && !meta.get(w)?.isArray) ?? '';
            }
            if (explicit) checkTarget(n, st, 'Manual Input');
            else if (tgt) {
              markWrite(tgt, st);
              st.known.delete(tgt);
              reads.add(tgt);
            } else push('info', 'manual-no-target', 'Manual Input belum punya Target, nilai yang diketik tidak disimpan ke variabel (isi "Variabel Target" pada editor simbol).', n.id);
            break;
          }
          case 'Read': {
            if (!fileState) push('error', 'file-read-before-open', 'Read dipakai sebelum ada simbol Open.', n.id);
            else if (fileState.mode !== 'read') push('error', 'file-mode', 'Read pada file yang dibuka dengan mode Write.', n.id);
            if (!baseName(n.target)) push('error', 'read-target', 'Read tanpa variabel tujuan.', n.id);
            else checkTarget(n, st, 'Read');
            break;
          }
          case 'Assign': {
            const b = baseName(n.target);
            if (!b) push('error', 'assign-target', 'Assign tanpa variabel tujuan.', n.id);
            if (isBlank(n.expr)) push('warning', 'assign-empty', 'Assign tanpa ekspresi nilai.', n.id);
            const r = isBlank(n.expr) ? undefined : ex(n.expr, st, n.id, 'Ekspresi');
            const targetInfo = b ? checkTarget(n, st, 'Assign', r) : undefined;
            if (b && targetInfo && !targetInfo.isArray && !(n.target ?? '').includes('[') && r && !r.syntaxError) {
              const c = tryConst(n.expr, st.known, meta);
              if (c !== undefined && typeof c !== 'object') {
                const t = targetInfo.type;
                if (t === 'Integer' && typeof c === 'number') st.known.set(b, Math.trunc(c));
                else if (t === 'Real' && typeof c === 'number') st.known.set(b, c);
                else if (t === 'String') st.known.set(b, String(c));
                else if (t === 'Boolean' && typeof c === 'boolean') st.known.set(b, c);
                else st.known.delete(b);
              } else st.known.delete(b);
            } else if (b) st.known.delete(b);
            break;
          }
          case 'Output': {
            outputs++;
            if (isBlank(n.expr)) push('warning', 'output-empty', 'Output kosong (tidak ada yang ditampilkan).', n.id);
            else ex(n.expr, st, n.id, 'Ekspresi');
            break;
          }
          case 'Write': {
            if (!fileState) push('error', 'file-write-before-open', 'Write dipakai sebelum ada simbol Open.', n.id);
            else if (fileState.mode !== 'write') push('error', 'file-mode', 'Write pada file yang dibuka dengan mode Read.', n.id);
            if (!isBlank(n.expr)) ex(n.expr, st, n.id, 'Ekspresi');
            break;
          }
          case 'Open':
            if (fileState) push('warning', 'file-open-twice', 'Open dipanggil saat file lain masih terbuka (tambahkan Close).', n.id);
            fileState = { mode: n.fileMode ?? 'read' };
            break;
          case 'Close':
            if (!fileState) push('warning', 'file-close-without-open', 'Close tanpa file yang terbuka.', n.id);
            fileState = null;
            break;
          case 'Comment':
            break;
          case 'Breakpoint':
            if (!isBlank(n.bpCondition)) ex(n.bpCondition, st, n.id, 'Kondisi breakpoint');
            break;
          case 'If': {
            const { value } = condition(n, st, 'If');
            const yes = n.yesBranch ?? [];
            const no = n.noBranch ?? [];
            if (value !== undefined) {
              const truthy = Boolean(value);
              push('warning', 'cond-constant', `Kondisi selalu ${truthy ? 'benar' : 'salah'}, sehingga cabang "${truthy ? 'Tidak' : 'Ya'}" tidak pernah dijalankan.`, n.id);
            }
            if (yes.length === 0 && no.length === 0) push('warning', 'if-empty', 'Kedua cabang If (Ya dan Tidak) kosong.', n.id);
            else if (yes.length === 0) push('warning', 'if-yes-empty', 'Cabang "Ya" pada If kosong.', n.id);
            const a = copyState(st);
            const b = copyState(st);
            walk(yes, a, depth + 1);
            walk(no, b, depth + 1);
            // Definite assignment = irisan kedua cabang.
            for (const name of [...st.def]) if (!a.def.has(name) || !b.def.has(name)) st.def.delete(name);
            for (const name of a.def) if (b.def.has(name)) st.def.add(name);
            for (const name of assignedIn([...yes, ...no])) st.known.delete(name);
            if (assignedIn([...yes, ...no]).has('*call*')) st.known.clear();
            break;
          }
          case 'While':
          case 'Do': {
            const label = n.kind;
            const body = n.body ?? [];
            // Kondisi dievaluasi berulang: variabel yang diubah badan tak lagi konstan.
            const written = assignedIn(body);
            for (const w of written) st.known.delete(w);
            if (written.has('*call*')) st.known.clear();
            const inner = copyState(st);
            inner.loopDepth++;
            // Do: badan berjalan lebih dulu, jadi kondisi dianalisis setelah badan. While: sebelum badan.
            if (label === 'Do') walk(body, inner, depth + 1);
            const { value } = condition(n, label === 'Do' ? inner : st, label);
            if (label === 'While') walk(body, inner, depth + 1);
            if (body.length === 0) push('warning', 'loop-empty', `Badan ${label} kosong.`, n.id);
            let infinite = false;
            if (value !== undefined) {
              const truthy = Boolean(value);
              if (truthy) {
                infinite = true;
                push('error', 'infinite-loop', `Kondisi ${label} selalu benar dan Flogic tidak punya perintah keluar loop → loop tidak akan pernah berakhir.`, n.id);
              } else if (label === 'While') push('warning', 'loop-never-runs', 'Kondisi While selalu salah, sehingga badan loop tidak pernah dijalankan.', n.id);
              else push('info', 'do-once', 'Kondisi Do selalu salah, sehingga badan hanya dijalankan satu kali.', n.id);
            } else if (!isBlank(n.condition) && body.length > 0) {
              const cond = n.condition ?? '';
              const condVars = (cond.replace(/"(?:\\.|[^"\\])*"/g, '').match(/[A-Za-z_]\w*/g) ?? []).filter((w) => st.declared.has(w) || local.has(w));
              if (condVars.length > 0 && !written.has('*call*') && !condVars.some((w) => written.has(w))) {
                infinite = true;
                push('warning', 'infinite-loop', `Tidak ada variabel pada kondisi (${[...new Set(condVars)].join(', ')}) yang diubah di dalam badan ${label} → potensi infinite loop.`, n.id);
              } else {
                const msg = loopProgress(cond, body);
                if (msg) {
                  infinite = true;
                  push('warning', 'infinite-loop', msg, n.id);
                }
              }
            }
            if (label === 'Do') for (const nm of inner.def) st.def.add(nm);
            for (const w of written) st.known.delete(w);
            if (infinite && value !== undefined && value) dead = true;
            break;
          }
          case 'For': {
            const v = (n.forVar ?? '').trim();
            const body = n.body ?? [];
            const vInfo = v ? (st.declared.has(v) ? meta.get(v) : ctxFor(st).lookup(v)) : undefined;
            if (!v) push('error', 'for-var', 'For tanpa variabel penghitung.', n.id);
            else if (!vInfo) push('error', 'for-var-undeclared', `Variabel penghitung "${v}" pada For belum dideklarasikan.${suggest(v, [...st.declared])}`, n.id);
            else {
              reads.add(v);
              if (vInfo.type !== 'Integer' && vInfo.type !== 'Real') push('error', 'for-var-type', `Variabel penghitung "${v}" bertipe ${vInfo.type}; harus Integer atau Real.`, n.id);
              if (vInfo.isArray) push('error', 'for-var-array', `Variabel penghitung "${v}" adalah array.`, n.id);
            }
            const s = ex(n.forStart ?? '0', st, n.id, 'Nilai awal For');
            const e = ex(n.forEnd ?? '0', st, n.id, 'Nilai akhir For');
            for (const [r, nm] of [[s, 'awal'], [e, 'akhir']] as [ExprResult, string][]) {
              if (r.type === 'String' || r.type === 'Boolean') push('error', 'for-bound-type', `Nilai ${nm} For bertipe ${r.type}; harus angka.`, n.id);
            }
            let stepVal = 1;
            if (!isBlank(n.forStep)) {
              const sp = ex(n.forStep, st, n.id, 'Step For');
              if (!sp.syntaxError && sp.lo !== undefined && sp.lo === sp.hi) {
                stepVal = sp.lo;
                if (sp.lo === 0) push('info', 'for-step-zero', 'Step 0 dianggap 1 oleh Flogic.', n.id);
                else if (sp.lo < 0) push('warning', 'for-step-negative', 'Step negatif: tandanya diabaikan oleh Flogic. Gunakan arah "downto" untuk menghitung mundur.', n.id);
                else if (!Number.isInteger(sp.lo) || sp.lo < 1) push('info', 'for-step-fraction', `Step ${sp.lo} dibulatkan menjadi 1 oleh Flogic (minimal step adalah 1).`, n.id);
              }
            }
            const down = n.forDir === 'downto';
            const inner = copyState(st);
            inner.loopDepth++;
            if (v) {
              inner.def.add(v);
              maybe.add(v);
              writes.add(v);
              inner.known.delete(v);
            }
            if (s.lo !== undefined && s.hi !== undefined && e.lo !== undefined && e.hi !== undefined) {
              if (!down && s.lo > e.hi) push('warning', 'for-never-runs', `For ${v} dari ${s.lo} to ${e.hi}: nilai awal lebih besar dari akhir, badan loop tidak pernah dijalankan (pakai "downto" bila ingin menghitung mundur).`, n.id);
              if (down && s.hi < e.lo) push('warning', 'for-never-runs', `For ${v} dari ${s.hi} downto ${e.lo}: nilai awal lebih kecil dari akhir, badan loop tidak pernah dijalankan (pakai "to" bila ingin menghitung maju).`, n.id);
              const written = assignedIn(body);
              if (v && !written.has(v)) {
                const lo = down ? e.lo : s.lo;
                const hi = down ? s.hi : e.hi;
                if (lo <= hi) inner.ranges.set(v, [lo, hi]);
              }
              void stepVal;
            }
            const written = assignedIn(body);
            for (const w of written) st.known.delete(w);
            if (written.has('*call*')) st.known.clear();
            for (const w of written) inner.known.delete(w);
            if (written.has('*call*')) inner.known.clear();
            if (v && written.has(v)) push('warning', 'for-var-modified', `Variabel penghitung "${v}" diubah di dalam badan For (bisa membuat loop tidak terduga).`, n.id);
            if (body.length === 0) push('warning', 'loop-empty', 'Badan For kosong.', n.id);
            walk(body, inner, depth + 1);
            if (v) {
              st.known.delete(v);
              st.ranges.delete(v);
            }
            break;
          }
          case 'Call': {
            const raw = (n.expr ?? '').trim();
            if (!raw) {
              push('error', 'call-empty', 'Call tanpa nama fungsi.', n.id);
              break;
            }
            const call = parseCall(raw);
            if (!call.ok) push('error', 'call-syntax', `Format Call "${raw}" tidak valid (gunakan nama(arg1, arg2)).`, n.id);
            const target = fnByName(call.name);
            const argR = call.args.map((a) => ex(a, st, n.id, 'Argumen'));
            if (!target) {
              const builtin = KNOWN_BUILTINS.has(call.name.toLowerCase());
              push(
                'error',
                'call-undefined',
                builtin
                  ? `Call hanya untuk fungsi buatan; "${call.name}" adalah fungsi bawaan (pakai di dalam ekspresi, mis. Assign atau Output).`
                  : `Call memanggil fungsi "${call.name || raw}" yang belum dibuat.${suggest(call.name, program.functions.map((f) => f.name))}`,
                n.id
              );
            } else {
              const ti = program.functions.indexOf(target);
              calledFns.add(ti);
              if (ti === fnIndex) hasSelfCall = true;
              if (call.args.length > target.params.length) push('error', 'call-arity', `Fungsi "${target.name}" hanya punya ${target.params.length} parameter, tetapi dipanggil dengan ${call.args.length} argumen.`, n.id);
              else if (call.args.length < target.params.length) push('warning', 'call-arity', `Fungsi "${target.name}" butuh ${target.params.length} parameter, hanya ${call.args.length} argumen diberikan (sisanya memakai nilai bawaan).`, n.id);
              argR.forEach((r, i) => {
                const p = target.params[i];
                if (!p || r.syntaxError) return;
                const f = checkAssignCompat(p.type, r, `Argumen ke-${i + 1} untuk parameter "${p.name}"`);
                if (f && f.severity !== 'info') push(f.severity, 'call-arg-type', f.message, n.id);
              });
            }
            st.known.clear();
            break;
          }
          case 'Forward': {
            const r = ex(n.distance ?? '50', st, n.id, 'Jarak Forward');
            if (r.type === 'String' || r.type === 'Boolean') push('error', 'turtle-type', `Jarak Forward bertipe ${r.type}; harus angka.`, n.id);
            break;
          }
          case 'Turn': {
            const r = ex(n.angle ?? '90', st, n.id, 'Sudut Turn');
            if (r.type === 'String' || r.type === 'Boolean') push('error', 'turtle-type', `Sudut Turn bertipe ${r.type}; harus angka.`, n.id);
            break;
          }
          case 'Display':
          case 'Document':
          case 'MultiDocument':
            outputs++;
            if (isBlank(n.expr)) push('info', 'display-empty', `Simbol ${n.kind} tanpa teks.`, n.id);
            break;
          case 'Delay':
            if (!/\d/.test(n.expr ?? '')) push('info', 'delay-no-duration', 'Delay tanpa durasi — simulasi memakai 500 ms. Tulis mis. "3 detik" atau "200 ms".', n.id);
            break;
          case 'Sort': {
            const words = (n.expr ?? '').match(/[A-Za-z_]\w*/g) ?? [];
            const arr = words.find((w) => st.declared.has(w) && meta.get(w)?.isArray);
            if (!arr) push('info', 'sort-no-array', 'Sort tidak menyebut array yang sudah dideklarasikan, jadi hanya berfungsi sebagai dokumentasi (tidak ada yang diurutkan saat simulasi).', n.id);
            else {
              reads.add(arr);
              writes.add(arr);
            }
            break;
          }
          default:
            break;
        }
      }
    };

    /** Periksa target tulis (Assign/Input/Read/ManualInput) dan tipe nilainya. */
    function checkTarget(n: FlowNode, st: State, what: string, r?: ExprResult): VarInfo | undefined {
      const raw = (n.target ?? '').trim();
      const b = baseName(raw);
      currentNode = n.id;
      let info: VarInfo | undefined;
      if (st.declared.has(b)) info = meta.get(b);
      else if (local.has(b)) {
        push('error', 'use-before-declare', `Variabel "${b}" pada ${what} dipakai sebelum dideklarasikan (atau dideklarasikan di dalam blok If/loop yang berbeda).`, n.id);
        info = local.get(b);
      } else if (globalDecls.has(b)) {
        info = ctxFor(st).lookup(b);
      } else {
        push('error', 'undeclared', `Variabel "${b}" pada ${what} belum dideklarasikan.${suggest(b, [...st.declared, ...local.keys(), ...globalDecls.keys()])}`, n.id);
      }
      const idxMatch = raw.match(/^[A-Za-z_]\w*\s*\[([\s\S]*)\]\s*$/);
      if (raw.includes('[') && !idxMatch) push('error', 'target-syntax', `Format target "${raw}" tidak valid (gunakan nama[indeks]).`, n.id);
      if (idxMatch) {
        const ir = ex(idxMatch[1], st, n.id, 'Indeks target');
        if (info) {
          if (!info.isArray) push('error', 'index-non-array', `"${b}" bukan array tetapi diberi indeks.`, n.id);
          else if (!ir.syntaxError) {
            if (ir.type === 'String' || ir.type === 'Boolean') push('warning', 'index-type', `Indeks ${b}[...] bertipe ${ir.type}; harus berupa angka.`, n.id);
            if (info.size !== null && ir.lo !== undefined && ir.hi !== undefined && (ir.lo < 0 || ir.hi >= info.size)) {
              const range = ir.lo === ir.hi ? `[${ir.lo}]` : `[${ir.lo}..${ir.hi}]`;
              push('error', 'index-range', `Indeks ${b}${range} di luar batas (ukuran ${info.size}, indeks valid 0–${info.size - 1}).`, n.id);
            }
          }
        }
      } else if (info?.isArray && b) {
        push('error', 'array-whole-assign', `Array "${b}" harus diisi per elemen (mis. ${b}[0]), bukan sebagai satu nilai.`, n.id);
      }
      if (info && r && !r.syntaxError) {
        const f = checkAssignCompat(info.type, r, `Nilai untuk "${b}"`);
        if (f) push(f.severity, 'assign-type', f.message, n.id);
      }
      if (b) {
        writes.add(b);
        maybe.add(b);
        if (!idxMatch) {
          st.def.add(b);
          if (what !== 'Assign') st.known.delete(b);
        } else {
          st.def.add(b);
        }
      }
      return info;
    }

    // ---- Jalankan analisis badan fungsi
    walk(fn.body, init, 0);

    // ---- Return
    if (fn.returnType && isBlank(fn.returnExpr)) push('warning', 'return-missing', `Fungsi "${fn.name}" bertipe ${fn.returnType} tetapi tidak punya ekspresi Return.`);
    if (fn.returnExpr && !isBlank(fn.returnExpr)) {
      const st: State = { declared: new Set([...init.declared, ...local.keys()]), def: new Set([...init.def, ...local.keys()]), known: new Map(), ranges: new Map(), loopDepth: 0 };
      for (const [k, v] of local) if (!meta.has(k)) meta.set(k, v);
      const r = ex(fn.returnExpr, st, undefined, 'Return');
      if (!fn.returnType) push('info', 'return-ignored', 'Ekspresi Return diabaikan karena tipe kembalian belum dipilih.');
      else if (!r.syntaxError) {
        const f = checkAssignCompat(fn.returnType, r, 'Return');
        if (f && f.severity !== 'info') push(f.severity, 'return-type', f.message);
      }
    }

    if (fn.body.length === 0) push('info', 'fn-empty', 'Fungsi belum berisi simbol apa pun.');
    if (hasSelfCall && !hasIfIn[fnIndex]) push('warning', 'recursion-no-base', `Fungsi "${fn.name}" memanggil dirinya sendiri tanpa kondisi If → rekursi tidak berhenti.`);
    if (fileState) push('warning', 'file-not-closed', 'File yang dibuka dengan Open belum ditutup (tambahkan simbol Close).');

    for (const [name, nodeId] of declaredAt) {
      if (!reads.has(name) && !writes.has(name)) push('info', 'unused-var', `Variabel "${name}" dideklarasikan tetapi tidak pernah dipakai.`, nodeId);
      else if (!reads.has(name)) push('info', 'write-only-var', `Variabel "${name}" diisi tetapi nilainya tidak pernah dibaca.`, nodeId);
    }

    // ---- Estimasi batas langkah simulasi (hanya untuk loop dengan batas konstan)
    if (isMain) {
      const estimate = (list: FlowNode[]): number => {
        let total = 0;
        for (const n of list) {
          total += 1;
          if (n.kind === 'If') total += Math.max(estimate(n.yesBranch ?? []), estimate(n.noBranch ?? []));
          else if (n.kind === 'For') {
            const s = Number(n.forStart);
            const e = Number(n.forEnd);
            const step = Math.max(1, Math.abs(Number(n.forStep || 1)) || 1);
            if (n.forStart !== undefined && n.forEnd !== undefined && !Number.isNaN(s) && !Number.isNaN(e) && /^\s*-?\d+(\.\d+)?\s*$/.test(n.forStart) && /^\s*-?\d+(\.\d+)?\s*$/.test(n.forEnd)) {
              const iters = n.forDir === 'downto' ? Math.floor((s - e) / step) + 1 : Math.floor((e - s) / step) + 1;
              total += Math.max(0, iters) * (estimate(n.body ?? []) + 1);
            } else total += estimate(n.body ?? []);
          } else total += estimate(n.body ?? []);
        }
        return total;
      };
      const est = estimate(fn.body);
      if (est > MAX_STEPS) push('warning', 'step-limit', `Perkiraan jumlah langkah eksekusi (~${est}) melebihi batas simulasi ${MAX_STEPS}; program akan dihentikan sebelum selesai. Kurangi jumlah iterasi saat menguji.`);
      if (outputs === 0 && !collectNodes(fn.body).some((x) => x.kind === 'Forward' || x.kind === 'Write')) {
        push('info', 'no-output', 'Program tidak menampilkan keluaran apa pun (tambahkan simbol Output).');
      }
    }
  });

  // ---- Fungsi tak terpanggil
  program.functions.forEach((fn, fnIndex) => {
    if (fnIndex > 0 && !calledFns.has(fnIndex)) {
      base(fn, fnIndex)('info', 'fn-unused', `Fungsi "${fn.name}" tidak pernah dipanggil.`);
    }
  });

  // ---- Rekursi tidak langsung (siklus A → B → A) tanpa kondisi penghenti
  const reported = new Set<string>();
  const dfs = (start: number, cur: number, path: number[], seen: Set<number>) => {
    for (const nxt of callGraph.get(cur) ?? []) {
      if (nxt === start && path.length > 1) {
        const key = [...path].sort((a, b) => a - b).join(',');
        if (!reported.has(key)) {
          reported.add(key);
          if (!path.some((i) => hasIfIn[i])) {
            const names = [...path, start].map((i) => program.functions[i].name).join(' → ');
            base(program.functions[start], start)('warning', 'recursion-indirect', `Rekursi tidak langsung ${names} tanpa kondisi If pada fungsi mana pun dalam siklus → rekursi tidak berhenti.`);
          }
        }
      } else if (!seen.has(nxt)) {
        seen.add(nxt);
        dfs(start, nxt, [...path, nxt], seen);
      }
    }
  };
  program.functions.forEach((_, i) => dfs(i, i, [i], new Set([i])));

  const rank: Record<LintSeverity, number> = { error: 0, warning: 1, info: 2 };
  return issues.sort((a, b) => rank[a.severity] - rank[b.severity] || a.fnIndex - b.fnIndex);
}

export function summarizeLint(issues: LintIssue[]) {
  return {
    errors: issues.filter((i) => i.severity === 'error').length,
    warnings: issues.filter((i) => i.severity === 'warning').length,
    infos: issues.filter((i) => i.severity === 'info').length,
  };
}
