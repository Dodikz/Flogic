import { VarEntry } from './types';

export type Token =
  | { t: 'num'; v: number }
  | { t: 'str'; v: string }
  | { t: 'id'; v: string }
  | { t: 'op'; v: string }
  | { t: 'p'; v: string };

const TWO_CHAR = new Set(['==', '!=', '<>', '<=', '>=', '&&', '||']);
const ONE_CHAR = new Set(['+', '-', '*', '/', '^', '%', '&', '=', '<', '>', '!', '×', '÷', '≠', '≤', '≥', '∧', '¬']);

export function tokenize(input: string): Token[] {
  const out: Token[] = [];
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      const q = ch;
      let s = '';
      i++;
      while (i < input.length && input[i] !== q) {
        if (input[i] === '\\' && i + 1 < input.length) {
          s += input[i + 1];
          i += 2;
        } else {
          s += input[i++];
        }
      }
      if (i >= input.length) throw new Error('Tanda kutip string tidak ditutup.');
      i++;
      out.push({ t: 'str', v: s });
      continue;
    }
    if (/\d/.test(ch) || (ch === '.' && /\d/.test(input[i + 1] ?? ''))) {
      let num = '';
      while (i < input.length && /[\d.]/.test(input[i])) num += input[i++];
      out.push({ t: 'num', v: Number(num) });
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let id = '';
      while (i < input.length && /[A-Za-z0-9_]/.test(input[i])) id += input[i++];
      const low = id.toLowerCase();
      if (low === 'and' || low === 'or' || low === 'not' || low === 'mod') {
        out.push({ t: 'op', v: low });
      } else {
        out.push({ t: 'id', v: id });
      }
      continue;
    }
    const two = input.slice(i, i + 2);
    if (TWO_CHAR.has(two)) {
      out.push({ t: 'op', v: two });
      i += 2;
      continue;
    }
    if (ONE_CHAR.has(ch)) {
      out.push({ t: 'op', v: ch });
      i++;
      continue;
    }
    if ('()[],'.includes(ch)) {
      out.push({ t: 'p', v: ch });
      i++;
      continue;
    }
    throw new Error(`Karakter tidak dikenal dalam ekspresi: "${ch}"`);
  }
  return out;
}

const BUILTINS: Record<string, (...args: unknown[]) => unknown> = {
  abs: (x) => Math.abs(Number(x)),
  sqrt: (x) => {
    const n = Number(x);
    if (n < 0) throw new Error('Sqrt tidak menerima bilangan negatif.');
    return Math.sqrt(n);
  },
  int: (x) => Math.trunc(Number(x)),
  sgn: (x) => Math.sign(Number(x)),
  log: (x) => Math.log(Number(x)),
  log10: (x) => Math.log10(Number(x)),
  sin: (x) => Math.sin(Number(x)),
  cos: (x) => Math.cos(Number(x)),
  tan: (x) => Math.tan(Number(x)),
  arcsin: (x) => Math.asin(Number(x)),
  arccos: (x) => Math.acos(Number(x)),
  arctan: (x) => Math.atan(Number(x)),
  random: (n) => Math.floor(Math.random() * Number(n)),
  len: (s) => String(s).length,
  char: (s, i) => String(s).charAt(Number(i)),
  tointeger: (x) => parseInt(String(x), 10) || 0,
  toreal: (x) => parseFloat(String(x)) || 0,
  tostring: (x) => String(x),
  tofixed: (x, d) => Number(x).toFixed(Number(d)),
  tochar: (n) => String.fromCharCode(Number(n)),
  tocode: (s) => String(s).charCodeAt(0) || 0,
};

export const BUILTIN_NAMES: ReadonlySet<string> = new Set(Object.keys(BUILTINS));

export function evalExpr(
  expr: string,
  env: Record<string, VarEntry>,
  callFn?: (name: string, args: unknown[]) => unknown
): unknown {
  const tokens = tokenize(expr);
  if (tokens.length === 0) throw new Error('Ekspresi kosong.');
  let pos = 0;

  const peek = () => tokens[pos];
  const next = () => tokens[pos++];

  const parseOr = (): unknown => {
    let left = parseAnd();
    while (peek()?.t === 'op' && (peek() as { v: string }).v.match(/^(or|\|\|)$/)) {
      next();
      const right = parseAnd();
      left = Boolean(left) || Boolean(right);
    }
    return left;
  };

  const parseAnd = (): unknown => {
    let left = parseEq();
    while (peek()?.t === 'op' && (peek() as { v: string }).v.match(/^(and|&&|∧)$/)) {
      next();
      const right = parseEq();
      left = Boolean(left) && Boolean(right);
    }
    return left;
  };

  const parseEq = (): unknown => {
    let left = parseRel();
    while (peek()?.t === 'op' && ['==', '=', '!=', '<>', '≠'].includes((peek() as { v: string }).v)) {
      const op = (next() as { v: string }).v;
      const right = parseRel();
      left = op === '==' || op === '=' ? left === right : left !== right;
    }
    return left;
  };

  const parseRel = (): unknown => {
    let left = parseConcat();
    while (peek()?.t === 'op' && ['<', '>', '<=', '>=', '≤', '≥'].includes((peek() as { v: string }).v)) {
      const op = (next() as { v: string }).v;
      const right = parseConcat();
      const a = Number(left);
      const b = Number(right);
      if (op === '<') left = a < b;
      else if (op === '>') left = a > b;
      else if (op === '<=' || op === '≤') left = a <= b;
      else left = a >= b;
    }
    return left;
  };

  const parseConcat = (): unknown => {
    let left = parseAdd();
    while (peek()?.t === 'op' && (peek() as { v: string }).v === '&') {
      next();
      const right = parseAdd();
      left = String(left) + String(right);
    }
    return left;
  };

  const parseAdd = (): unknown => {
    let left = parseMul();
    while (peek()?.t === 'op' && ['+', '-'].includes((peek() as { v: string }).v)) {
      const op = (next() as { v: string }).v;
      const right = parseMul();
      if (op === '+') {
        if (typeof left === 'string' || typeof right === 'string') {
          throw new Error('Gunakan "&" untuk menggabung teks, bukan "+".');
        }
        left = Number(left) + Number(right);
      } else {
        left = Number(left) - Number(right);
      }
    }
    return left;
  };

  const parseMul = (): unknown => {
    let left = parsePow();
    while (peek()?.t === 'op' && ['*', '/', '%', 'mod', '×', '÷'].includes((peek() as { v: string }).v)) {
      const op = (next() as { v: string }).v;
      const right = parsePow();
      if (op === '*' || op === '×') left = Number(left) * Number(right);
      else if (op === '/' || op === '÷') {
        const d = Number(right);
        if (d === 0) throw new Error('Pembagian dengan nol tidak diperbolehkan.');
        left = Number(left) / d; // Selalu desimal
      } else {
        left = Number(left) % Number(right);
      }
    }
    return left;
  };

  const parsePow = (): unknown => {
    const left = parseUnary();
    if (peek()?.t === 'op' && (peek() as { v: string }).v === '^') {
      next();
      return Math.pow(Number(left), Number(parsePow()));
    }
    return left;
  };

  const parseUnary = (): unknown => {
    if (peek()?.t === 'op' && ['not', '!', '¬', '-', '+'].includes((peek() as { v: string }).v)) {
      const op = (next() as { v: string }).v;
      const val = parseUnary();
      if (op === '-') return -Number(val);
      if (op === '+') return +Number(val);
      return !Boolean(val);
    }
    return parsePrimary();
  };

  const parsePrimary = (): unknown => {
    const tok = peek();
    if (!tok) throw new Error('Ekspresi tidak lengkap.');
    if (tok.t === 'num') {
      next();
      return tok.v;
    }
    if (tok.t === 'str') {
      next();
      return tok.v;
    }
    if (tok.t === 'p' && tok.v === '(') {
      next();
      const val = parseOr();
      if (peek()?.t !== 'p' || (peek() as { v: string }).v !== ')') throw new Error('Kurung tutup ")" tidak ditemukan.');
      next();
      return val;
    }
    if (tok.t === 'id') {
      next();
      const low = tok.v.toLowerCase();
      if (low === 'true') return true;
      if (low === 'false') return false;
      if (low === 'pi') return Math.PI;

      // Function call
      if (peek()?.t === 'p' && (peek() as { v: string }).v === '(') {
        next();
        const args: unknown[] = [];
        if (!(peek()?.t === 'p' && (peek() as { v: string }).v === ')')) {
          while (true) {
            args.push(parseOr());
            if (peek()?.t === 'p' && (peek() as { v: string }).v === ',') next();
            else break;
          }
        }
        if (peek()?.t !== 'p' || (peek() as { v: string }).v !== ')') throw new Error(`Kurung tutup ")" fungsi ${tok.v} hilang.`);
        next();
        if (low === 'size') {
          const arg = args[0];
          if (Array.isArray(arg)) return arg.length;
          throw new Error('Size() membutuhkan array.');
        }
        if (BUILTINS[low]) return BUILTINS[low](...args);
        if (callFn) return callFn(tok.v, args);
        throw new Error(`Fungsi "${tok.v}" tidak dikenal.`);
      }

      // Array indexing
      if (peek()?.t === 'p' && (peek() as { v: string }).v === '[') {
        next();
        const idx = Number(parseOr());
        if (peek()?.t !== 'p' || (peek() as { v: string }).v !== ']') throw new Error('Kurung tutup "]" tidak ditemukan.');
        next();
        const entry = env[tok.v];
        if (!entry || !entry.isArray || !entry.elements) throw new Error(`Array "${tok.v}" belum dideklarasikan.`);
        if (idx < 0 || idx >= entry.elements.length) throw new Error(`Indeks array ${tok.v}[${idx}] di luar batas.`);
        return entry.elements[idx];
      }

      const entry = env[tok.v];
      if (!entry) throw new Error(`Variabel "${tok.v}" belum dideklarasikan.`);
      return entry.isArray ? entry.elements : entry.value;
    }
    throw new Error('Sintaks ekspresi tidak valid.');
  };

  const result = parseOr();
  if (pos < tokens.length) throw new Error('Terdapat token berlebih di akhir ekspresi.');
  return result;
}
