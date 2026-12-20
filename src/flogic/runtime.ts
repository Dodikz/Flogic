import { evalExpr } from './expr';
import { FlowNode, FlogicProgram, TurtleState, VarEntry, VarType } from './types';

export type StepYield =
  | { type: 'step'; nodeId: string }
  | { type: 'input'; nodeId: string; target: string }
  | { type: 'output'; nodeId: string; text: string }
  | { type: 'breakpoint'; nodeId: string }
  | { type: 'delay'; nodeId: string; ms: number };

export const initialTurtle = (): TurtleState => ({
  x: 0,
  y: 0,
  angle: 90,
  penDown: true,
  color: '#3b82f6',
  segments: [],
});

function defaultValue(t: VarType): unknown {
  if (t === 'Integer' || t === 'Real') return 0;
  if (t === 'Boolean') return false;
  return '';
}

/** Evaluasi ekspresi; bila bukan ekspresi valid, perlakukan sebagai teks biasa (label simbol). */
function evalOrLiteral(raw: string | undefined, env: Record<string, VarEntry>): string {
  const src = (raw ?? '').trim();
  if (!src) return '';
  try {
    return String(evalExpr(src, env));
  } catch {
    return src;
  }
}

/** Baca durasi dari teks bebas, mis. "3 detik", "500 ms", "2s", "1 menit". Default 500 ms. */
export function parseDelayMs(raw: string | undefined): number {
  const m = (raw ?? '').match(/(\d+(?:[.,]\d+)?)\s*(ms|milidetik|detik|sec|s|menit|min|m)?/i);
  if (!m) return 500;
  const n = parseFloat(m[1].replace(',', '.'));
  const unit = (m[2] ?? 's').toLowerCase();
  if (unit === 'ms' || unit === 'milidetik') return Math.round(n);
  if (unit === 'menit' || unit === 'min' || unit === 'm') return Math.round(n * 60000);
  return Math.round(n * 1000);
}

function coerceValue(raw: unknown, t: VarType): unknown {
  if (t === 'Integer') {
    const n = parseInt(String(raw), 10);
    if (isNaN(n)) throw new Error(`Nilai "${raw}" bukan Integer yang valid.`);
    return n;
  }
  if (t === 'Real') {
    const n = Number(raw);
    if (isNaN(n)) throw new Error(`Nilai "${raw}" bukan Real yang valid.`);
    return n;
  }
  if (t === 'Boolean') {
    const s = String(raw).trim().toLowerCase();
    if (s === 'true' || s === '1') return true;
    if (s === 'false' || s === '0') return false;
    throw new Error(`Nilai "${raw}" bukan Boolean (true/false).`);
  }
  return String(raw);
}

export function createRunner(
  program: FlogicProgram,
  env: Record<string, VarEntry>,
  turtle: TurtleState,
  ignoreBreakpoints: boolean
): Generator<StepYield, void, string | undefined> {
  const main = program.functions[0];
  let steps = 0;
  const MAX_STEPS = 5000;
  let openFile: { name: string; mode: 'read' | 'write'; lines: string[]; cursor: number } | null = null;

  function assignTarget(target: string, val: unknown) {
    const arrMatch = target.trim().match(/^([A-Za-z_]\w*)\[(.+)\]$/);
    if (arrMatch) {
      const arrName = arrMatch[1];
      const idx = Number(evalExpr(arrMatch[2], env));
      const entry = env[arrName];
      if (!entry || !entry.isArray || !entry.elements) throw new Error(`Array "${arrName}" belum dideklarasikan.`);
      if (idx < 0 || idx >= entry.elements.length) throw new Error(`Indeks ${arrName}[${idx}] di luar batas.`);
      entry.elements[idx] = coerceValue(val, entry.type);
      return;
    }
    const entry = env[target.trim()];
    if (!entry) throw new Error(`Variabel "${target}" belum dideklarasikan.`);
    entry.value = coerceValue(val, entry.type);
  }

  function* execList(nodes: FlowNode[], depth = 0): Generator<StepYield, void, string | undefined> {
    if (depth > 64) throw new Error('Batas kedalaman rekursi/blok terlampaui (maksimal 64).');
    for (const node of nodes) {
      steps++;
      if (steps > MAX_STEPS) throw new Error('Batas langkah eksekusi terlampaui (kemungkinan infinite loop).');

      yield { type: 'step', nodeId: node.id };

      switch (node.kind) {
        case 'Comment':
          break;
        case 'Breakpoint': {
          if (!ignoreBreakpoints) {
            const cond = node.bpCondition?.trim();
            if (!cond || Boolean(evalExpr(cond, env))) {
              yield { type: 'breakpoint', nodeId: node.id };
            }
          }
          break;
        }
        case 'Declare': {
          const name = (node.varName ?? '').trim();
          const t = node.varType ?? 'Integer';
          if (!name) throw new Error('Nama variabel pada Declare tidak boleh kosong.');
          if (node.isArray) {
            const sz = Number(evalExpr(node.arraySize || '5', env));
            if (sz <= 0 || sz > 500) throw new Error('Ukuran array harus antara 1 dan 500.');
            env[name] = { type: t, isArray: true, value: null, elements: Array.from({ length: sz }, () => defaultValue(t)) };
          } else {
            env[name] = { type: t, isArray: false, value: defaultValue(t) };
          }
          break;
        }
        case 'Input': {
          const target = (node.target ?? '').trim();
          if (!target) throw new Error('Target variabel pada Input kosong.');
          const raw: string | undefined = yield { type: 'input', nodeId: node.id, target };
          assignTarget(target, raw ?? '');
          break;
        }
        case 'Assign': {
          const target = (node.target ?? '').trim();
          const val = evalExpr(node.expr ?? '', env);
          assignTarget(target, val);
          break;
        }
        case 'Output': {
          const val = evalExpr(node.expr ?? '""', env);
          yield { type: 'output', nodeId: node.id, text: String(val) };
          break;
        }
        case 'If': {
          const cond = Boolean(evalExpr(node.condition ?? 'false', env));
          if (cond) yield* execList(node.yesBranch ?? [], depth + 1);
          else yield* execList(node.noBranch ?? [], depth + 1);
          break;
        }
        case 'While': {
          while (Boolean(evalExpr(node.condition ?? 'false', env))) {
            yield* execList(node.body ?? [], depth + 1);
            steps++;
            if (steps > MAX_STEPS) throw new Error('Batas langkah eksekusi terlampaui (infinite loop di While).');
            yield { type: 'step', nodeId: node.id };
          }
          break;
        }
        case 'Do': {
          do {
            yield* execList(node.body ?? [], depth + 1);
            steps++;
            if (steps > MAX_STEPS) throw new Error('Batas langkah eksekusi terlampaui (infinite loop di Do).');
            yield { type: 'step', nodeId: node.id };
          } while (Boolean(evalExpr(node.condition ?? 'false', env)));
          break;
        }
        case 'For': {
          const v = (node.forVar ?? 'i').trim();
          if (!env[v]) throw new Error(`Variabel penghitung "${v}" belum dideklarasikan.`);
          const start = Number(evalExpr(node.forStart ?? '0', env));
          const end = Number(evalExpr(node.forEnd ?? '0', env));
          const stepVal = Math.max(1, Math.abs(Number(evalExpr(node.forStep || '1', env))));
          const down = node.forDir === 'downto';
          env[v].value = start;
          while (down ? Number(env[v].value) >= end : Number(env[v].value) <= end) {
            yield* execList(node.body ?? [], depth + 1);
            env[v].value = Number(env[v].value) + (down ? -stepVal : stepVal);
            steps++;
            if (steps > MAX_STEPS) throw new Error('Batas langkah eksekusi terlampaui (infinite loop di For).');
            yield { type: 'step', nodeId: node.id };
          }
          break;
        }
        case 'Call': {
          const raw = (node.expr ?? '').trim();
          const m = raw.match(/^([A-Za-z_]\w*)\s*(?:\(([\s\S]*)\))?$/);
          const fnName = (m ? m[1] : raw.replace(/\(.*\)$/, '')).trim();
          const fn = program.functions.find((f) => f.name.toLowerCase() === fnName.toLowerCase());
          if (!fn) throw new Error(`Fungsi "${fnName}" tidak ditemukan.`);
          const argsStr = m?.[2]?.trim() ?? '';
          const args: unknown[] = [];
          if (argsStr) {
            let cur = '';
            let depthParen = 0;
            let inQuote = false;
            for (let ci = 0; ci < argsStr.length; ci++) {
              const ch = argsStr[ci];
              if (ch === '"') inQuote = !inQuote;
              else if (!inQuote) {
                if (ch === '(' || ch === '[') depthParen++;
                else if (ch === ')' || ch === ']') depthParen = Math.max(0, depthParen - 1);
                else if (ch === ',' && depthParen === 0) {
                  args.push(evalExpr(cur.trim(), env));
                  cur = '';
                  continue;
                }
              }
              cur += ch;
            }
            if (cur.trim()) args.push(evalExpr(cur.trim(), env));
          }
          const saved = new Map<string, VarEntry | undefined>();
          fn.params.forEach((p, idx) => {
            saved.set(p.name, env[p.name]);
            const v = idx < args.length ? coerceValue(args[idx], p.type) : defaultValue(p.type);
            env[p.name] = { type: p.type, isArray: false, value: v };
          });
          try {
            yield* execList(fn.body, depth + 1);
          } finally {
            for (const [k, prev] of saved.entries()) {
              if (prev === undefined) delete env[k];
              else env[k] = prev;
            }
          }
          break;
        }
        case 'Forward': {
          const dist = Number(evalExpr(node.distance ?? '50', env));
          const rad = (turtle.angle * Math.PI) / 180;
          const nx = turtle.x + Math.cos(rad) * dist;
          const ny = turtle.y - Math.sin(rad) * dist; // SVG y grows down
          if (turtle.penDown) {
            turtle.segments.push({ x1: turtle.x, y1: turtle.y, x2: nx, y2: ny, color: turtle.color });
          }
          turtle.x = nx;
          turtle.y = ny;
          break;
        }
        case 'Turn': {
          const deg = Number(evalExpr(node.angle ?? '90', env));
          turtle.angle = (turtle.angle + (node.turnDir === 'left' ? deg : -deg) + 360) % 360;
          break;
        }
        case 'Pen': {
          turtle.penDown = node.penDown ?? true;
          if (node.penColor) turtle.color = node.penColor;
          break;
        }
        case 'Home': {
          turtle.x = 0;
          turtle.y = 0;
          turtle.angle = 90;
          break;
        }
        case 'Clear': {
          turtle.segments = [];
          break;
        }
        case 'Open': {
          const rawName = (node.fileName ?? 'data.txt').trim();
          const name = rawName.startsWith('"') && rawName.endsWith('"') ? rawName.slice(1, -1) : rawName;
          const mode = node.fileMode ?? 'read';
          let lines: string[] = [];
          if (mode === 'read') {
            try {
              const saved = localStorage.getItem(`flogic-vfs:${name}`);
              lines = saved !== null ? saved.split(/\r?\n/) : [];
            } catch {
              lines = [];
            }
          }
          openFile = { name, mode, lines, cursor: 0 };
          break;
        }
        case 'Read': {
          if (!openFile) throw new Error('Tidak ada file yang dibuka. Jalankan simbol Open terlebih dahulu.');
          if (openFile.mode !== 'read') throw new Error(`File "${openFile.name}" dibuka dalam mode Write, tidak dapat dibaca.`);
          const line = openFile.lines[openFile.cursor] ?? '';
          openFile.cursor += 1;
          assignTarget(node.target ?? 'x', line);
          break;
        }
        case 'Write': {
          if (!openFile) throw new Error('Tidak ada file yang dibuka. Jalankan simbol Open terlebih dahulu.');
          if (openFile.mode !== 'write') throw new Error(`File "${openFile.name}" dibuka dalam mode Read, tidak dapat ditulis.`);
          const val = evalExpr(node.expr ?? '""', env);
          openFile.lines.push(String(val));
          break;
        }
        // ---- Simbol lanjutan ----
        case 'Delay': {
          yield { type: 'delay', nodeId: node.id, ms: parseDelayMs(node.expr) };
          break;
        }
        case 'ManualInput': {
          // Tunggu masukan dari operator. Nilai disimpan ke variabel bila `target` diisi,
          // atau bila label memuat nama variabel skalar yang sudah dideklarasikan.
          let target = (node.target ?? '').trim();
          if (!target) {
            const words = (node.expr ?? '').match(/[A-Za-z_]\w*/g) ?? [];
            target = words.find((w) => env[w] && !env[w].isArray) ?? '';
          }
          const raw: string | undefined = yield {
            type: 'input',
            nodeId: node.id,
            target: target || (node.expr ?? 'Manual Input').trim() || 'Manual Input',
          };
          if (target) assignTarget(target, raw ?? '');
          break;
        }
        case 'Display': {
          yield { type: 'output', nodeId: node.id, text: evalOrLiteral(node.expr, env) };
          break;
        }
        case 'Document':
        case 'MultiDocument': {
          yield { type: 'output', nodeId: node.id, text: `[Dokumen] ${evalOrLiteral(node.expr, env)}` };
          break;
        }
        case 'Sort': {
          // Bila label memuat nama array (mis. "Sort nilai" atau "nilai desc"), array diurutkan.
          const words = (node.expr ?? '').match(/[A-Za-z_]\w*/g) ?? [];
          const arrName = words.find((w) => env[w]?.isArray);
          if (arrName) {
            const entry = env[arrName];
            const desc = /\b(desc|turun|descending)\b/i.test(node.expr ?? '');
            const el = entry.elements ?? [];
            const numeric = entry.type === 'Integer' || entry.type === 'Real';
            el.sort((a, b) => (numeric ? Number(a) - Number(b) : String(a).localeCompare(String(b))));
            if (desc) el.reverse();
          }
          break;
        }
        case 'OnPageConnector':
        case 'OffPageConnector':
        case 'Preparation':
        case 'ManualOperation':
        case 'LoopLimit':
        case 'Merge':
        case 'Extract':
        case 'Collate':
        case 'SummingJunction':
        case 'Or':
        case 'PunchedCard':
        case 'PunchedTape':
        case 'StoredData':
        case 'InternalStorage':
        case 'DirectAccessStorage':
        case 'SequentialAccessStorage':
        case 'Database':
          // Simbol dokumentasi: tidak mengubah state, hanya disorot saat eksekusi.
          break;
        case 'Close': {
          if (openFile && openFile.mode === 'write') {
            try {
              localStorage.setItem(`flogic-vfs:${openFile.name}`, openFile.lines.join('\n'));
            } catch {
              // ignore storage error
            }
          }
          openFile = null;
          break;
        }
      }
    }
  }

  return execList(main?.body ?? []);
}
