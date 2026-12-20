/* Uji regresi linter & runtime Flogic. Jalankan: npm run test:flogic */
import { lintProgram, LintIssue } from '../src/flogic/linter';
import { FLOGIC_PRESETS } from '../src/flogic/presets';
import { runTestCase } from '../src/flogic/testcases';
import { FlogicProgram, FlowFunction, FlowNode, VarType } from '../src/flogic/types';

(globalThis as unknown as { localStorage: unknown }).localStorage = { getItem: () => null, setItem() {} };

let n = 0;
const D = (varName: string, varType: VarType = 'Integer', extra: Partial<FlowNode> = {}): FlowNode => ({ id: `d${++n}`, kind: 'Declare', varName, varType, ...extra });
const A = (target: string, expr: string): FlowNode => ({ id: `a${++n}`, kind: 'Assign', target, expr });
const O = (expr: string): FlowNode => ({ id: `o${++n}`, kind: 'Output', expr });
const I = (target: string): FlowNode => ({ id: `i${++n}`, kind: 'Input', target });
const IF = (condition: string, yes: FlowNode[] = [], no: FlowNode[] = []): FlowNode => ({ id: `f${++n}`, kind: 'If', condition, yesBranch: yes, noBranch: no });
const W = (condition: string, body: FlowNode[]): FlowNode => ({ id: `w${++n}`, kind: 'While', condition, body });
const DO = (condition: string, body: FlowNode[]): FlowNode => ({ id: `u${++n}`, kind: 'Do', condition, body });
const FOR = (forVar: string, forStart: string, forEnd: string, body: FlowNode[], forDir: 'to' | 'downto' = 'to', forStep = ''): FlowNode => ({ id: `r${++n}`, kind: 'For', forVar, forStart, forEnd, forDir, forStep, body });
const CALL = (expr: string): FlowNode => ({ id: `c${++n}`, kind: 'Call', expr });
const prog = (main: FlowNode[], fns: FlowFunction[] = []): FlogicProgram => ({ name: 't', functions: [{ name: 'Main', params: [], body: main }, ...fns] });
const fn = (name: string, params: [string, VarType][], body: FlowNode[], extra: Partial<FlowFunction> = {}): FlowFunction => ({
  name,
  params: params.map(([name, type]) => ({ name, type })),
  body,
  ...extra,
});

let pass = 0;
const failures: string[] = [];
function t(name: string, p: FlogicProgram, expectCodes: string[], forbidCodes: string[] = []) {
  const codes = new Set(lintProgram(p).map((i: LintIssue) => i.code));
  const miss = expectCodes.filter((c) => !codes.has(c));
  const bad = forbidCodes.filter((c) => codes.has(c));
  if (miss.length || bad.length) failures.push(`✗ ${name}${miss.length ? ` — kurang: ${miss.join(',')}` : ''}${bad.length ? ` — tidak seharusnya ada: ${bad.join(',')}` : ''}  [ada: ${[...codes].join(',') || '-'}]`);
  else pass++;
}
function clean(name: string, p: FlogicProgram) {
  const bad = lintProgram(p).filter((i) => i.severity !== 'info');
  if (bad.length) failures.push(`✗ ${name} — seharusnya bersih tetapi ada: ${bad.map((b) => b.code).join(',')}`);
  else pass++;
}
/** Linter menandai error => runtime benar-benar gagal (dan sebaliknya untuk kasus bersih). */
function agree(name: string, p: FlogicProgram, inputs = '', shouldFail = true) {
  const r = runTestCase(p, { id: 'x', name, inputs, expected: '' });
  if ((r.status === 'error') !== shouldFail) failures.push(`✗ [runtime] ${name} — status runtime ${r.status} ${r.message ?? ''}`);
  else pass++;
}

// ---------- Presets harus bersih
for (const preset of FLOGIC_PRESETS) clean(`preset ${preset.id}`, preset.program);

// ---------- Variabel & fungsi
t('undeclared + saran typo', prog([D('total'), O('totl')]), ['undeclared']);
t('huruf besar/kecil', prog([D('total'), A('total', '1'), O('Total')]), ['undeclared']);
t('pakai sebelum declare', prog([O('x'), D('x')]), ['use-before-declare']);
t('declare ganda', prog([D('x'), D('x')]), ['declare-duplicate']);
t('nama variabel tidak valid', prog([D('1abc'), D('my var'), D('true')]), ['declare-name', 'declare-reserved']);
t('declare dalam loop', prog([FOR('i', '1', '3', [D('t')]), D('i')]), ['declare-in-loop']);
t('fungsi tak dikenal di ekspresi', prog([D('x'), A('x', 'foo(1)')]), ['unknown-fn']);
t('fungsi buatan di ekspresi', prog([D('x'), A('x', 'dua(1)')], [fn('dua', [['a', 'Integer']], [])]), ['user-fn-in-expr']);
t('Call fungsi bawaan', prog([CALL('sqrt(4)')]), ['call-undefined']);
t('Call belum dibuat', prog([CALL('nope()')]), ['call-undefined']);
t('arity Call lebih', prog([CALL('f(1,2)')], [fn('f', [['a', 'Integer']], [O('a')])]), ['call-arity']);
t('size & pi valid', prog([D('a', 'Integer', { isArray: true, arraySize: '3' }), D('r', 'Real'), A('r', 'pi'), O('size(a)')]), [], ['unknown-fn', 'undeclared']);
t('nama fungsi ganda', prog([], [fn('f', [], []), fn('f', [], [])]), ['fn-duplicate']);
t('fungsi tak terpanggil', prog([O('1')], [fn('f', [], [O('2')])]), ['fn-unused']);
t('variabel global dari Main', prog([D('g'), A('g', '1'), CALL('f()')], [fn('f', [], [O('g')])]), ['global-var'], ['undeclared']);

// ---------- Tipe & ekspresi
t('plus string', prog([D('s', 'String'), A('s', '"a" + "b"')]), ['plus-string']);
t('teks ke Integer (literal)', prog([D('x'), A('x', '"abc"')]), ['assign-type']);
t('Boolean ke Integer', prog([D('x'), A('x', '1 < 2')]), ['assign-type']);
t('Real ke Integer', prog([D('x'), A('x', '5 / 2')]), ['assign-type']);
t('Integer ke Real aman', prog([D('x', 'Real'), A('x', '5'), O('x')]), [], ['assign-type']);
t('angka ke Boolean salah', prog([D('b', 'Boolean'), A('b', '5')]), ['assign-type']);
t('bandingkan tipe berbeda', prog([D('n'), A('n', '1'), IF('n = "1"', [O('1')])]), ['compare-types']);
t('bandingkan teks dengan <', prog([D('s', 'String'), A('s', '"a"'), IF('s < "b"', [O('1')])]), ['compare-string']);
t('kondisi angka', prog([D('n'), I('n'), IF('n', [O('1')])]), ['cond-type']);
t('syntax error', prog([D('x'), A('x', '(1 + 2')]), ['syntax']);
t('karakter aneh', prog([D('x'), A('x', '1 @ 2')]), ['syntax']);
t('builtin arity', prog([D('x', 'Real'), A('x', 'sqrt(1, 2)')]), ['builtin-arity']);
t('sqrt negatif', prog([D('x', 'Real'), A('x', 'sqrt(-4)')]), ['sqrt-negative']);
t('size non-array', prog([D('x'), A('x', 'size(x)')]), ['size-non-array']);
t('array tanpa indeks', prog([D('a', 'Integer', { isArray: true, arraySize: '3' }), D('x'), A('x', 'a + 1')]), ['array-no-index']);
t('indeks pada skalar', prog([D('x'), D('y'), A('y', 'x[0]')]), ['index-non-array']);
t('assign array utuh', prog([D('a', 'Integer', { isArray: true, arraySize: '3' }), A('a', '1')]), ['array-whole-assign']);

// ---------- Pembagian nol & rentang
t('bagi nol literal', prog([D('x', 'Real'), A('x', '1 / 0')]), ['div-zero']);
t('bagi variabel bernilai 0', prog([D('d'), D('x', 'Real'), A('x', '10 / d')]), ['div-zero']);
t('bagi dengan loop var bisa nol', prog([D('i'), D('x', 'Real'), FOR('i', '0', '3', [A('x', '10 / i')])]), ['div-maybe-zero']);
t('indeks literal di luar batas', prog([D('a', 'Integer', { isArray: true, arraySize: '3' }), A('a[3]', '1')]), ['index-range']);
t('off-by-one pada For', prog([D('a', 'Integer', { isArray: true, arraySize: '5' }), D('i'), FOR('i', '0', '5', [A('a[i]', 'i')])]), ['index-range']);
t('For hingga size(a)', prog([D('a', 'Integer', { isArray: true, arraySize: '5' }), D('i'), FOR('i', '0', 'size(a)', [A('a[i]', 'i')])]), ['index-range']);
t('For hingga size(a)-1 aman', prog([D('a', 'Integer', { isArray: true, arraySize: '5' }), D('i'), FOR('i', '0', 'size(a) - 1', [A('a[i]', 'i')])]), [], ['index-range']);
t('i+1 melewati batas', prog([D('a', 'Integer', { isArray: true, arraySize: '5' }), D('i'), FOR('i', '0', '4', [A('a[i + 1]', 'i')])]), ['index-range']);
t('array ukuran tidak valid', prog([D('a', 'Integer', { isArray: true, arraySize: '0' }), D('b', 'Integer', { isArray: true, arraySize: '501' })]), ['array-size-range']);

// ---------- Loop
t('While true', prog([W('true', [O('1')])]), ['infinite-loop']);
t('Do true', prog([DO('true', [O('1')])]), ['infinite-loop']);
t('Do false hanya sekali', prog([DO('false', [O('1')])]), ['do-once'], ['infinite-loop']);
t('While false', prog([W('false', [O('1')])]), ['loop-never-runs']);
t('While var tak berubah', prog([D('n'), I('n'), W('n > 0', [O('n')])]), ['infinite-loop']);
t('While arah salah', prog([D('i'), A('i', '0'), W('i < 5', [A('i', 'i - 1')])]), ['infinite-loop']);
t('While arah benar', prog([D('i'), A('i', '0'), W('i < 5', [O('i'), A('i', 'i + 1')])]), [], ['infinite-loop']);
t('While countdown benar', prog([D('i'), A('i', '5'), W('i > 0', [O('i'), A('i', 'i - 1')])]), [], ['infinite-loop']);
t('While berhenti oleh Input', prog([D('n'), I('n'), W('n <> 0', [O('n'), I('n')])]), [], ['infinite-loop']);
t('kode setelah loop tak berujung', prog([W('true', [O('1')]), O('2')]), ['unreachable']);
t('For tidak jalan', prog([D('i'), FOR('i', '5', '1', [O('i')])]), ['for-never-runs']);
t('For downto tidak jalan', prog([D('i'), FOR('i', '1', '5', [O('i')], 'downto')]), ['for-never-runs']);
t('For step negatif', prog([D('i'), FOR('i', '1', '5', [O('i')], 'to', '-1')]), ['for-step-negative']);
t('For step nol dianggap 1', prog([D('i'), FOR('i', '1', '3', [O('i')], 'to', '0')]), ['for-step-zero'], ['infinite-loop']);
t('For var diubah', prog([D('i'), FOR('i', '1', '3', [A('i', '1')])]), ['for-var-modified']);
t('For var tidak dideklarasikan', prog([FOR('i', '1', '3', [O('1')])]), ['for-var-undeclared']);
t('For var String', prog([D('s', 'String'), FOR('s', '1', '3', [O('1')])]), ['for-var-type']);
t('batas langkah simulasi', prog([D('i'), D('j'), FOR('i', '1', '100', [FOR('j', '1', '100', [O('j')])])]), ['step-limit']);
t('kondisi If konstan', prog([IF('1 = 1', [O('a')], [O('b')])]), ['cond-constant']);
t('If dengan nilai diketahui', prog([D('x'), A('x', '3'), IF('x > 5', [O('a')])]), ['cond-constant']);
t('If setelah Input tidak konstan', prog([D('x'), I('x'), IF('x > 5', [O('a')])]), [], ['cond-constant']);
t('Variabel berubah di loop tidak konstan', prog([D('x'), A('x', '0'), W('x < 3', [A('x', 'x + 1')]), IF('x = 3', [O('a')])]), [], ['cond-constant', 'infinite-loop']);

// ---------- Alur pengisian variabel
t('dibaca tanpa pernah diisi', prog([D('x'), O('x')]), ['never-assigned']);
t('hanya diisi di satu cabang', prog([D('x'), D('c', 'Boolean'), I('c'), IF('c', [A('x', '1')]), O('x')]), ['maybe-unassigned'], ['never-assigned']);
t('diisi di kedua cabang', prog([D('x'), D('c', 'Boolean'), I('c'), IF('c', [A('x', '1')], [A('x', '2')]), O('x')]), [], ['maybe-unassigned', 'never-assigned']);
t('diisi lewat Input', prog([D('x'), I('x'), O('x')]), [], ['maybe-unassigned', 'never-assigned']);
t('Do mengisi sebelum kondisi', prog([D('x'), DO('x < 0', [I('x')])]), [], ['never-assigned', 'maybe-unassigned']);
t('variabel tak terpakai', prog([D('x'), O('1')]), ['unused-var']);
t('variabel hanya ditulis', prog([D('x'), A('x', '1'), O('1')]), ['write-only-var']);

// ---------- File, rekursi, parameter
t('Read tanpa Open', prog([D('x', 'String'), { id: 'rd', kind: 'Read', target: 'x' }]), ['file-read-before-open']);
t('file tak ditutup', prog([{ id: 'op', kind: 'Open', fileName: 'a.txt', fileMode: 'write' }]), ['file-not-closed']);
t('mode file salah', prog([D('x', 'String'), { id: 'op', kind: 'Open', fileName: 'a', fileMode: 'write' }, { id: 'rd', kind: 'Read', target: 'x' }, { id: 'cl', kind: 'Close' }]), ['file-mode']);
t('rekursi tanpa basis', prog([CALL('f()')], [fn('f', [], [CALL('f()')])]), ['recursion-no-base']);
t('rekursi dengan basis aman', prog([CALL('f(3)')], [fn('f', [['n', 'Integer']], [IF('n > 0', [CALL('f(n - 1)')])])]), [], ['recursion-no-base']);
t('rekursi tidak langsung', prog([CALL('a()')], [fn('a', [], [CALL('b()')]), fn('b', [], [CALL('a()')])]), ['recursion-indirect']);
t('rekursi tidak langsung dgn basis', prog([CALL('a(2)')], [fn('a', [['n', 'Integer']], [IF('n > 0', [CALL('b(n)')])]), fn('b', [['n', 'Integer']], [CALL('a(n - 1)')])]), [], ['recursion-indirect']);
t('tipe argumen Call', prog([CALL('f("abc")')], [fn('f', [['n', 'Integer']], [O('n')])]), ['call-arg-type']);
t('return tanpa ekspresi', prog([CALL('f()')], [fn('f', [], [O('1')], { returnType: 'Integer' })]), ['return-missing']);
t('return tipe salah', prog([CALL('f()')], [fn('f', [], [O('1')], { returnType: 'Integer', returnExpr: '"abc"' })]), ['return-type']);
t('turtle jarak teks', prog([{ id: 'fw', kind: 'Forward', distance: '"x"' }]), ['turtle-type']);
t('Manual Input target tak dideklarasikan', prog([{ id: 'mi', kind: 'ManualInput', expr: 'x', target: 'zz' }]), ['undeclared']);

// ---------- Kecocokan dengan runtime
agree('runtime: teks ke Integer', prog([D('x'), A('x', '"abc"'), O('x')]));
agree('runtime: plus string', prog([D('s', 'String'), A('s', '"a" + "b"')]));
agree('runtime: indeks luar batas', prog([D('a', 'Integer', { isArray: true, arraySize: '3' }), A('a[3]', '1')]));
agree('runtime: off-by-one For', prog([D('a', 'Integer', { isArray: true, arraySize: '3' }), D('i'), FOR('i', '0', '3', [A('a[i]', 'i')])]));
agree('runtime: bagi nol', prog([D('x', 'Real'), A('x', '1 / 0')]));
agree('runtime: variabel belum dideklarasikan', prog([O('zzz')]));
agree('runtime: fungsi buatan di ekspresi', prog([D('x'), A('x', 'dua(1)')], [fn('dua', [['a', 'Integer']], [])]));
agree('runtime: Boolean ke Integer', prog([D('x'), A('x', '1 < 2')]));
agree('runtime: array ukuran 501', prog([D('a', 'Integer', { isArray: true, arraySize: '501' })]));
agree('runtime: While true berhenti oleh batas langkah', prog([W('true', [O('1')])]));
agree('runtime: Do false hanya sekali (tidak error)', prog([DO('false', [O('1')])]), '', false);
agree('runtime: For step 0 tidak infinite', prog([D('i'), FOR('i', '1', '3', [O('i')], 'to', '0')]), '', false);
agree('runtime: size & pi (tidak error)', prog([D('a', 'Integer', { isArray: true, arraySize: '3' }), D('r', 'Real'), A('r', 'pi'), O('size(a)')]), '', false);
agree('runtime: global var lewat fungsi (tidak error)', prog([D('g'), A('g', '1'), CALL('f()')], [fn('f', [], [O('g')])]), '', false);

console.log(`${pass} lulus, ${failures.length} gagal`);
for (const f of failures) console.log(f);
process.exit(failures.length ? 1 : 0);
