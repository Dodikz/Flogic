import { createRunner, initialTurtle } from './runtime';
import { FlogicProgram, VarEntry } from './types';

export interface TestCase {
  id: string;
  name: string;
  /** Satu masukan per baris, dipakai berurutan oleh Input / Manual Input. */
  inputs: string;
  /** Satu baris keluaran yang diharapkan per baris. Kosong = hanya cek tidak error. */
  expected: string;
}

export interface TestResult {
  id: string;
  status: 'pass' | 'fail' | 'error';
  actual: string[];
  message?: string;
  steps: number;
}

const splitLines = (s: string) => s.replace(/\r/g, '').split('\n');
const norm = (s: string) => s.trim().replace(/\s+/g, ' ');

export function runTestCase(program: FlogicProgram, tc: TestCase): TestResult {
  const env: Record<string, VarEntry> = {};
  const gen = createRunner(program, env, initialTurtle(), true);
  const queue = tc.inputs.trim() === '' ? [] : splitLines(tc.inputs);
  const actual: string[] = [];
  let steps = 0;
  let feed: string | undefined;

  try {
    for (;;) {
      const res = gen.next(feed);
      feed = undefined;
      if (res.done) break;
      const ev = res.value;
      if (ev.type === 'step') steps++;
      else if (ev.type === 'output') actual.push(ev.text);
      else if (ev.type === 'input') {
        if (queue.length === 0) {
          return { id: tc.id, status: 'error', actual, steps, message: `Masukan kurang: program meminta "${ev.target}" tetapi daftar masukan habis.` };
        }
        feed = queue.shift();
      }
    }
  } catch (e) {
    return { id: tc.id, status: 'error', actual, steps, message: e instanceof Error ? e.message : String(e) };
  }

  if (tc.expected.trim() === '') return { id: tc.id, status: 'pass', actual, steps };

  const want = splitLines(tc.expected.trim()).map(norm);
  const got = actual.map(norm);
  const same = want.length === got.length && want.every((w, i) => w === got[i]);
  return same
    ? { id: tc.id, status: 'pass', actual, steps }
    : { id: tc.id, status: 'fail', actual, steps, message: `Diharapkan ${want.length} baris, keluaran program ${got.length} baris.` };
}

export function runAllTestCases(program: FlogicProgram, cases: TestCase[]): TestResult[] {
  return cases.map((tc) => runTestCase(program, tc));
}
