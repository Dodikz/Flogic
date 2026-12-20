import { Token, tokenize } from './expr';
import { VarType } from './types';

export type LintSeverity = 'error' | 'warning' | 'info';
export type SType = VarType | 'Unknown';

export interface VarInfo {
  type: VarType;
  isArray: boolean;
  size: number | null;
}

export interface ExprCtx {
  lookup(name: string): VarInfo | undefined;
  consts: Map<string, number | string | boolean>;
  ranges: Map<string, [number, number]>;
  fnNames: Set<string>;
}

export interface ExprFinding {
  severity: LintSeverity;
  code: string;
  message: string;
}

export interface ExprResult {
  type: SType;
  lo?: number;
  hi?: number;
  literal?: string | number | boolean;
  findings: ExprFinding[];
  reads: string[];
  undeclared: string[];
  syntaxError?: string;
}

interface Val {
  type: SType;
  lo?: number;
  hi?: number;
  arr?: boolean;
  arrName?: string;
  arrSize?: number | null;
}

const isNum = (t: SType) => t === 'Integer' || t === 'Real';
const known = (v: Val) => v.type !== 'Unknown';

class SyntaxErr extends Error {}

const BUILTIN_SIG: Record<string, { arity: number; num?: number[]; ret: SType | 'same' }> = {
  abs: { arity: 1, num: [0], ret: 'same' },
  sqrt: { arity: 1, num: [0], ret: 'Real' },
  int: { arity: 1, num: [0], ret: 'Integer' },
  sgn: { arity: 1, num: [0], ret: 'Integer' },
  log: { arity: 1, num: [0], ret: 'Real' },
  log10: { arity: 1, num: [0], ret: 'Real' },
  sin: { arity: 1, num: [0], ret: 'Real' },
  cos: { arity: 1, num: [0], ret: 'Real' },
  tan: { arity: 1, num: [0], ret: 'Real' },
  arcsin: { arity: 1, num: [0], ret: 'Real' },
  arccos: { arity: 1, num: [0], ret: 'Real' },
  arctan: { arity: 1, num: [0], ret: 'Real' },
  random: { arity: 1, num: [0], ret: 'Integer' },
  len: { arity: 1, ret: 'Integer' },
  char: { arity: 2, num: [1], ret: 'String' },
  tointeger: { arity: 1, ret: 'Integer' },
  toreal: { arity: 1, ret: 'Real' },
  tostring: { arity: 1, ret: 'String' },
  tofixed: { arity: 2, num: [0, 1], ret: 'String' },
  tochar: { arity: 1, num: [0], ret: 'String' },
  tocode: { arity: 1, ret: 'Integer' },
  size: { arity: 1, ret: 'Integer' },
};

export const KNOWN_BUILTINS: ReadonlySet<string> = new Set(Object.keys(BUILTIN_SIG));

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : String(Number(n.toFixed(4))));

/** Analisis statis sebuah ekspresi dengan gramatika yang sama persis dengan evalExpr (expr.ts). */
export function analyzeExpr(src: string | undefined, ctx: ExprCtx): ExprResult {
  const out: ExprResult = { type: 'Unknown', findings: [], reads: [], undeclared: [] };
  const text = (src ?? '').trim();
  if (!text) {
    out.syntaxError = 'Ekspresi kosong.';
    return out;
  }
  const add = (severity: LintSeverity, code: string, message: string) => {
    if (!out.findings.some((f) => f.code === code && f.message === message)) out.findings.push({ severity, code, message });
  };

  let tokens: Token[];
  try {
    tokens = tokenize(text);
  } catch (e) {
    out.syntaxError = e instanceof Error ? e.message : String(e);
    return out;
  }
  if (tokens.length === 0) {
    out.syntaxError = 'Ekspresi kosong.';
    return out;
  }

  let pos = 0;
  const peek = () => tokens[pos];
  const next = () => tokens[pos++];
  const isOp = (t: Token | undefined, vals: string[]) => t?.t === 'op' && vals.includes(t.v);
  const isP = (t: Token | undefined, v: string) => t?.t === 'p' && t.v === v;

  /** Pastikan operan berupa nilai tunggal (bukan array utuh). */
  const scalar = (v: Val): Val => {
    if (v.arr) {
      add('warning', 'array-no-index', `Array "${v.arrName}" dipakai tanpa indeks (tulis ${v.arrName}[indeks]).`);
      return { type: v.type };
    }
    return v;
  };

  const interval = (a: Val, b: Val, op: '+' | '-' | '*'): Pick<Val, 'lo' | 'hi'> => {
    if (a.lo === undefined || a.hi === undefined || b.lo === undefined || b.hi === undefined) return {};
    if (op === '+') return { lo: a.lo + b.lo, hi: a.hi + b.hi };
    if (op === '-') return { lo: a.lo - b.hi, hi: a.hi - b.lo };
    const ps = [a.lo * b.lo, a.lo * b.hi, a.hi * b.lo, a.hi * b.hi];
    return { lo: Math.min(...ps), hi: Math.max(...ps) };
  };

  const parseOr = (): Val => {
    let left = parseAnd();
    let used = false;
    while (isOp(peek(), ['or', '||'])) {
      next();
      const right = parseAnd();
      boolOperand(used ? { type: 'Boolean' } : left, 'or');
      boolOperand(right, 'or');
      used = true;
      left = { type: 'Boolean' };
    }
    return left;
  };

  const boolOperand = (v: Val, op: string) => {
    const s = scalar(v);
    if (s.type === 'String') add('warning', 'bool-operand', `Operan "${op}" bertipe String, bukan Boolean.`);
    else if (isNum(s.type)) add('info', 'bool-operand', `Operan "${op}" berupa angka; angka selain 0 dianggap benar. Pakai pembanding (mis. x > 0) agar jelas.`);
  };

  const parseAnd = (): Val => {
    let left = parseEq();
    let used = false;
    while (isOp(peek(), ['and', '&&', '∧'])) {
      next();
      const right = parseEq();
      boolOperand(used ? { type: 'Boolean' } : left, 'and');
      boolOperand(right, 'and');
      used = true;
      left = { type: 'Boolean' };
    }
    return left;
  };

  const parseEq = (): Val => {
    let left = parseRel();
    while (isOp(peek(), ['==', '=', '!=', '<>', '≠'])) {
      const op = (next() as { v: string }).v;
      const right = parseRel();
      const a = scalar(left);
      const b = scalar(right);
      if (known(a) && known(b)) {
        const mismatch = (isNum(a.type) !== isNum(b.type)) || (a.type === 'String') !== (b.type === 'String') || (a.type === 'Boolean') !== (b.type === 'Boolean');
        if (mismatch) {
          const eq = op === '==' || op === '=';
          add('warning', 'compare-types', `Membandingkan ${a.type} dengan ${b.type}: hasilnya selalu ${eq ? 'salah' : 'benar'} karena tipenya berbeda.`);
        }
      }
      left = { type: 'Boolean' };
    }
    return left;
  };

  const parseRel = (): Val => {
    let left = parseConcat();
    while (isOp(peek(), ['<', '>', '<=', '>=', '≤', '≥'])) {
      next();
      const right = parseConcat();
      for (const v of [scalar(left), scalar(right)]) {
        if (v.type === 'String') add('warning', 'compare-string', 'Pembanding < > <= >= bekerja pada angka; teks dibandingkan sebagai angka (NaN) sehingga hasilnya selalu salah.');
        else if (v.type === 'Boolean') add('info', 'compare-bool', 'Membandingkan nilai Boolean dengan < > <= >= tidak lazim.');
      }
      left = { type: 'Boolean' };
    }
    return left;
  };

  const parseConcat = (): Val => {
    let left = parseAdd();
    while (isOp(peek(), ['&'])) {
      next();
      const right = parseAdd();
      if (left.arr || right.arr) scalar(left.arr ? left : right);
      left = { type: 'String' };
    }
    return left;
  };

  const parseAdd = (): Val => {
    let left = parseMul();
    while (isOp(peek(), ['+', '-'])) {
      const op = (next() as { v: string }).v as '+' | '-';
      const right = parseMul();
      const a = scalar(left);
      const b = scalar(right);
      if (op === '+' && (a.type === 'String' || b.type === 'String')) {
        add('error', 'plus-string', 'Gunakan "&" untuk menggabung teks, bukan "+".');
        left = { type: 'Unknown' };
        continue;
      }
      for (const v of [a, b]) {
        if (v.type === 'String') add('warning', 'arith-string', 'Operasi aritmetika pada teks menghasilkan NaN (bukan angka).');
        else if (v.type === 'Boolean') add('warning', 'arith-bool', 'Operasi aritmetika pada nilai Boolean tidak bermakna.');
      }
      const t: SType = a.type === 'Integer' && b.type === 'Integer' ? 'Integer' : known(a) && known(b) ? 'Real' : 'Unknown';
      left = { type: t, ...interval(a, b, op) };
    }
    return left;
  };

  const parseMul = (): Val => {
    let left = parsePow();
    while (isOp(peek(), ['*', '/', '%', 'mod', '×', '÷'])) {
      const op = (next() as { v: string }).v;
      const right = parsePow();
      const a = scalar(left);
      const b = scalar(right);
      for (const v of [a, b]) {
        if (v.type === 'String') add('warning', 'arith-string', 'Operasi aritmetika pada teks menghasilkan NaN (bukan angka).');
        else if (v.type === 'Boolean') add('warning', 'arith-bool', 'Operasi aritmetika pada nilai Boolean tidak bermakna.');
      }
      if (op === '*' || op === '×') {
        left = { type: a.type === 'Integer' && b.type === 'Integer' ? 'Integer' : known(a) && known(b) ? 'Real' : 'Unknown', ...interval(a, b, '*') };
        continue;
      }
      const isDiv = op === '/' || op === '÷';
      if (b.lo !== undefined && b.hi !== undefined) {
        if (b.lo === 0 && b.hi === 0) {
          add('error', 'div-zero', isDiv ? 'Pembagian dengan nol: pembagi pasti bernilai 0.' : 'Operasi mod/% dengan pembagi 0 menghasilkan NaN.');
        } else if (b.lo < 0 && b.hi > 0 || b.lo === 0 || b.hi === 0) {
          if (b.lo !== b.hi) add('warning', 'div-maybe-zero', `Pembagi bisa bernilai 0 (rentang ${fmt(b.lo)}..${fmt(b.hi)}).`);
        }
      }
      left = { type: isDiv ? 'Real' : a.type === 'Integer' && b.type === 'Integer' ? 'Integer' : known(a) && known(b) ? 'Real' : 'Unknown' };
    }
    return left;
  };

  const parsePow = (): Val => {
    const left = parseUnary();
    if (isOp(peek(), ['^'])) {
      next();
      const l = scalar(left);
      const r = scalar(parsePow());
      for (const v of [l, r]) if (v.type === 'String') add('warning', 'arith-string', 'Operasi aritmetika pada teks menghasilkan NaN (bukan angka).');
      return { type: 'Real' };
    }
    return left;
  };

  const parseUnary = (): Val => {
    if (isOp(peek(), ['not', '!', '¬', '-', '+'])) {
      const op = (next() as { v: string }).v;
      const v = scalar(parseUnary());
      if (op === '-' || op === '+') {
        if (v.type === 'String') add('warning', 'arith-string', 'Tanda +/- pada teks menghasilkan NaN.');
        if (op === '-') return { type: isNum(v.type) ? v.type : 'Unknown', lo: v.hi === undefined ? undefined : -v.hi, hi: v.lo === undefined ? undefined : -v.lo };
        return { type: isNum(v.type) ? v.type : 'Unknown', lo: v.lo, hi: v.hi };
      }
      boolOperand(v, 'not');
      return { type: 'Boolean' };
    }
    return parsePrimary();
  };

  const parsePrimary = (): Val => {
    const tok = peek();
    if (!tok) throw new SyntaxErr('Ekspresi tidak lengkap.');
    if (tok.t === 'num') {
      next();
      return { type: Number.isInteger(tok.v) ? 'Integer' : 'Real', lo: tok.v, hi: tok.v };
    }
    if (tok.t === 'str') {
      next();
      return { type: 'String' };
    }
    if (isP(tok, '(')) {
      next();
      const val = parseOr();
      if (!isP(peek(), ')')) throw new SyntaxErr('Kurung tutup ")" tidak ditemukan.');
      next();
      return val;
    }
    if (tok.t === 'id') {
      next();
      const low = tok.v.toLowerCase();
      if (low === 'true' || low === 'false') return { type: 'Boolean' };
      if (low === 'pi') return { type: 'Real', lo: Math.PI, hi: Math.PI };

      if (isP(peek(), '(')) {
        next();
        const args: Val[] = [];
        if (!isP(peek(), ')')) {
          for (;;) {
            args.push(parseOr());
            if (isP(peek(), ',')) next();
            else break;
          }
        }
        if (!isP(peek(), ')')) throw new SyntaxErr(`Kurung tutup ")" fungsi ${tok.v} hilang.`);
        next();
        const sig = BUILTIN_SIG[low];
        if (!sig) {
          if (ctx.fnNames.has(low)) {
            add('error', 'user-fn-in-expr', `Fungsi buatan "${tok.v}" tidak bisa dipakai di dalam ekspresi (hasilnya tidak dikembalikan). Panggil lewat simbol Call.`);
          } else {
            add('error', 'unknown-fn', `Fungsi "${tok.v}" tidak dikenal.`);
          }
          args.forEach(scalar);
          return { type: 'Unknown' };
        }
        if (args.length !== sig.arity) {
          add('error', 'builtin-arity', `${tok.v}() membutuhkan ${sig.arity} argumen, tetapi diberi ${args.length}.`);
        }
        if (low === 'size') {
          const a = args[0];
          if (a && !a.arr && a.type !== 'Unknown') add('error', 'size-non-array', 'Size() membutuhkan array.');
          if (a?.arr && a.arrSize != null) return { type: 'Integer', lo: a.arrSize, hi: a.arrSize };
          return { type: 'Integer' };
        }
        const sa = args.map(scalar);
        sig.num?.forEach((i) => {
          if (sa[i]?.type === 'String') add('warning', 'builtin-arg-type', `Argumen ke-${i + 1} ${tok.v}() harus angka, tetapi bertipe String.`);
        });
        if (low === 'sqrt' && sa[0]?.hi !== undefined && sa[0].hi < 0) add('error', 'sqrt-negative', 'Sqrt tidak menerima bilangan negatif.');
        if ((low === 'log' || low === 'log10') && sa[0]?.hi !== undefined && sa[0].hi <= 0) add('warning', 'log-domain', `${tok.v}() hanya terdefinisi untuk bilangan positif.`);
        if (low === 'random' && sa[0]?.hi !== undefined && sa[0].hi <= 0) add('warning', 'random-domain', 'random(n) membutuhkan n > 0.');
        const ret: SType = sig.ret === 'same' ? (sa[0] && isNum(sa[0].type) ? sa[0].type : 'Unknown') : sig.ret;
        return { type: ret };
      }

      if (isP(peek(), '[')) {
        next();
        const idx = scalar(parseOr());
        if (!isP(peek(), ']')) throw new SyntaxErr('Kurung tutup "]" tidak ditemukan.');
        next();
        const info = ctx.lookup(tok.v);
        if (!info) {
          out.undeclared.push(tok.v);
          return { type: 'Unknown' };
        }
        out.reads.push(tok.v);
        if (!info.isArray) {
          add('error', 'index-non-array', `"${tok.v}" bukan array tetapi diberi indeks.`);
          return { type: info.type };
        }
        if (idx.type === 'String') add('warning', 'index-type', `Indeks ${tok.v}[...] bertipe String; harus berupa angka.`);
        else if (idx.type === 'Boolean') add('warning', 'index-type', `Indeks ${tok.v}[...] bertipe Boolean; harus berupa angka.`);
        else if (idx.type === 'Real' && idx.lo !== undefined && idx.lo === idx.hi && !Number.isInteger(idx.lo)) {
          add('warning', 'index-type', `Indeks ${tok.v}[${fmt(idx.lo)}] bukan bilangan bulat.`);
        }
        if (info.size !== null && idx.lo !== undefined && idx.hi !== undefined) {
          if (idx.lo < 0 || idx.hi >= info.size) {
            const range = idx.lo === idx.hi ? `[${fmt(idx.lo)}]` : `[${fmt(idx.lo)}..${fmt(idx.hi)}]`;
            add('error', 'index-range', `Indeks ${tok.v}${range} di luar batas (ukuran ${info.size}, indeks valid 0–${info.size - 1}).`);
          }
        }
        return { type: info.type };
      }

      const info = ctx.lookup(tok.v);
      if (!info) {
        out.undeclared.push(tok.v);
        return { type: 'Unknown' };
      }
      out.reads.push(tok.v);
      if (info.isArray) return { type: info.type, arr: true, arrName: tok.v, arrSize: info.size };
      const c = ctx.consts.get(tok.v);
      const rg = ctx.ranges.get(tok.v);
      if (typeof c === 'number') return { type: info.type, lo: c, hi: c };
      if (rg) return { type: info.type, lo: rg[0], hi: rg[1] };
      return { type: info.type };
    }
    throw new SyntaxErr('Sintaks ekspresi tidak valid.');
  };

  try {
    const res = scalar(parseOr());
    if (pos < tokens.length) throw new SyntaxErr('Terdapat token berlebih di akhir ekspresi.');
    out.type = res.type;
    out.lo = res.lo;
    out.hi = res.hi;
    if (tokens.length === 1) {
      const t = tokens[0];
      if (t.t === 'num' || t.t === 'str') out.literal = t.v;
      else if (t.t === 'id' && /^(true|false)$/i.test(t.v)) out.literal = t.v.toLowerCase() === 'true';
    } else if (tokens.length === 2 && tokens[0].t === 'op' && tokens[0].v === '-' && tokens[1].t === 'num') {
      out.literal = -tokens[1].v;
    }
  } catch (e) {
    if (e instanceof SyntaxErr) {
      out.syntaxError = e.message;
      out.type = 'Unknown';
      out.findings = [];
    } else throw e;
  }
  return out;
}

export interface CompatFinding {
  severity: LintSeverity;
  message: string;
}

/** Periksa apakah nilai `r` aman disimpan ke tipe `target` (meniru coerceValue di runtime). */
export function checkAssignCompat(target: VarType, r: ExprResult, what: string): CompatFinding | null {
  const t = r.type;
  if (t === 'Unknown' || t === target) return null;
  const lit = r.literal;
  if (target === 'String') return { severity: 'info', message: `${what}: nilai ${t} disimpan ke variabel String (otomatis menjadi teks).` };
  if (target === 'Integer') {
    if (t === 'Boolean') return { severity: 'error', message: `${what}: nilai Boolean tidak bisa disimpan ke Integer — program akan error saat dijalankan.` };
    if (t === 'String') {
      if (typeof lit === 'string') {
        return Number.isNaN(parseInt(lit, 10))
          ? { severity: 'error', message: `${what}: teks "${lit}" bukan Integer yang valid — program akan error saat dijalankan.` }
          : { severity: 'info', message: `${what}: teks "${lit}" dikonversi menjadi Integer.` };
      }
      return { severity: 'warning', message: `${what}: nilai String disimpan ke Integer; error saat dijalankan bila isinya bukan angka.` };
    }
    if (t === 'Real') {
      if (typeof lit === 'number' && Number.isInteger(lit)) return null;
      return { severity: 'warning', message: `${what}: nilai Real disimpan ke Integer — bagian desimal akan dibuang (gunakan int() agar eksplisit).` };
    }
  }
  if (target === 'Real') {
    if (t === 'Integer') return null;
    if (t === 'Boolean') return { severity: 'error', message: `${what}: nilai Boolean tidak bisa disimpan ke Real — program akan error saat dijalankan.` };
    if (t === 'String') {
      if (typeof lit === 'string') {
        return Number.isNaN(Number(lit))
          ? { severity: 'error', message: `${what}: teks "${lit}" bukan Real yang valid — program akan error saat dijalankan.` }
          : { severity: 'info', message: `${what}: teks "${lit}" dikonversi menjadi Real.` };
      }
      return { severity: 'warning', message: `${what}: nilai String disimpan ke Real; error saat dijalankan bila isinya bukan angka.` };
    }
  }
  if (target === 'Boolean') {
    if (isNum(t)) {
      if (typeof lit === 'number') {
        return lit === 0 || lit === 1
          ? { severity: 'info', message: `${what}: angka ${lit} dikonversi menjadi Boolean.` }
          : { severity: 'error', message: `${what}: angka ${lit} bukan Boolean (hanya 0/1 atau true/false) — program akan error saat dijalankan.` };
      }
      return { severity: 'warning', message: `${what}: angka disimpan ke Boolean; hanya 0 dan 1 yang valid, selain itu error saat dijalankan.` };
    }
    if (t === 'String') {
      if (typeof lit === 'string') {
        return /^\s*(true|false|0|1)\s*$/i.test(lit)
          ? { severity: 'info', message: `${what}: teks "${lit}" dikonversi menjadi Boolean.` }
          : { severity: 'error', message: `${what}: teks "${lit}" bukan Boolean (true/false) — program akan error saat dijalankan.` };
      }
      return { severity: 'warning', message: `${what}: nilai String disimpan ke Boolean; error saat dijalankan bila isinya bukan true/false/0/1.` };
    }
  }
  return null;
}
