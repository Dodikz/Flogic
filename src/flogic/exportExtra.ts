import { generateCode } from './codegen';
import { programToFlowSvg } from './exportImage';
import { CodeLang, FlogicProgram, FlowNode } from './types';

// ---------------------------------------------------------------- Mermaid

const q = (s: string) => `"${s.replace(/"/g, '#quot;').replace(/[\r\n]+/g, ' ').trim() || ' '}"`;

function label(n: FlowNode): string {
  switch (n.kind) {
    case 'Declare':
      return `${n.varType ?? 'Integer'} ${n.varName ?? ''}${n.isArray ? `[${n.arraySize ?? 5}]` : ''}`;
    case 'Input':
      return `Input ${n.target ?? ''}`;
    case 'Assign':
      return `${n.target ?? ''} = ${n.expr ?? ''}`;
    case 'Output':
      return `Output ${n.expr ?? ''}`;
    case 'If':
      return `${n.condition ?? ''}?`;
    case 'While':
      return `While ${n.condition ?? ''}`;
    case 'Do':
      return `While ${n.condition ?? ''}`;
    case 'For':
      return `For ${n.forVar ?? 'i'} = ${n.forStart ?? 0} ${n.forDir ?? 'to'} ${n.forEnd ?? 0}`;
    case 'Call':
      return `Call ${n.expr ?? ''}`;
    case 'Comment':
      return `// ${n.expr ?? ''}`;
    case 'Breakpoint':
      return 'Breakpoint';
    case 'Forward':
      return `Forward ${n.distance ?? 50}`;
    case 'Turn':
      return `Turn ${n.turnDir ?? 'right'} ${n.angle ?? 90}°`;
    case 'Pen':
      return `Pen ${n.penDown ? 'Down' : 'Up'}`;
    case 'Home':
      return 'Home';
    case 'Clear':
      return 'Clear';
    case 'Open':
      return `Open ${n.fileName ?? 'data.txt'} (${n.fileMode ?? 'read'})`;
    case 'Read':
      return `Read ${n.target ?? ''}`;
    case 'Write':
      return `Write ${n.expr ?? ''}`;
    case 'Close':
      return 'Close file';
    default:
      return n.expr?.trim() ? `${n.kind}: ${n.expr}` : n.kind;
  }
}

function shape(n: FlowNode, id: string): string {
  const t = q(label(n));
  switch (n.kind) {
    case 'If':
      return `${id}{${t}}`;
    case 'While':
    case 'For':
      return `${id}{{${t}}}`;
    case 'Do':
      return `${id}{${t}}`;
    case 'Input':
    case 'Output':
    case 'ManualInput':
    case 'Display':
    case 'Read':
    case 'Write':
      return `${id}[/${t}/]`;
    case 'Call':
      return `${id}[[${t}]]`;
    case 'Database':
    case 'DirectAccessStorage':
    case 'StoredData':
    case 'InternalStorage':
    case 'SequentialAccessStorage':
      return `${id}[(${t})]`;
    case 'OnPageConnector':
    case 'OffPageConnector':
      return `${id}((${t}))`;
    case 'Comment':
      return `${id}>${t}]`;
    default:
      return `${id}[${t}]`;
  }
}

interface Edge {
  from: string;
  label?: string;
}

export function programToMermaid(program: FlogicProgram): string {
  const lines: string[] = ['flowchart TD'];
  let counter = 0;
  const nextId = (prefix: string) => `${prefix}${++counter}`;

  const connect = (edges: Edge[], to: string, out: string[]) => {
    for (const e of edges) out.push(`  ${e.from} -->${e.label ? `|${e.label}|` : ''} ${to}`);
  };

  const emitList = (nodes: FlowNode[], from: Edge[], out: string[]): Edge[] => {
    let cur = from;
    for (const n of nodes) cur = emitNode(n, cur, out);
    return cur;
  };

  const emitNode = (n: FlowNode, from: Edge[], out: string[]): Edge[] => {
    const id = nextId('n');
    if (n.kind === 'If') {
      out.push(`  ${shape(n, id)}`);
      connect(from, id, out);
      const yes = emitList(n.yesBranch ?? [], [{ from: id, label: 'Ya' }], out);
      const no = emitList(n.noBranch ?? [], [{ from: id, label: 'Tidak' }], out);
      return [...yes, ...no];
    }
    if (n.kind === 'While' || n.kind === 'For') {
      out.push(`  ${shape(n, id)}`);
      connect(from, id, out);
      const tails = emitList(n.body ?? [], [{ from: id, label: 'Ya' }], out);
      connect(tails, id, out);
      return [{ from: id, label: 'Selesai' }];
    }
    if (n.kind === 'Do') {
      const start = nextId('s');
      out.push(`  ${start}((" "))`);
      connect(from, start, out);
      const tails = emitList(n.body ?? [], [{ from: start }], out);
      out.push(`  ${shape(n, id)}`);
      connect(tails, id, out);
      out.push(`  ${id} -->|Ulangi| ${start}`);
      return [{ from: id, label: 'Selesai' }];
    }
    out.push(`  ${shape(n, id)}`);
    connect(from, id, out);
    return [{ from: id }];
  };

  const multi = program.functions.length > 1;
  program.functions.forEach((fn, fi) => {
    const out: string[] = [];
    const s = nextId('start');
    const e = nextId('end');
    const params = fn.params.map((p) => `${p.name}: ${p.type}`).join(', ');
    out.push(`  ${s}([${q(fi === 0 ? 'Main' : `${fn.name}(${params})`)}])`);
    const tails = emitList(fn.body, [{ from: s }], out);
    out.push(`  ${e}([${q(fn.returnExpr ? `Return ${fn.returnExpr}` : 'End')}])`);
    connect(tails, e, out);
    if (multi) {
      lines.push(`  subgraph ${q(fi === 0 ? 'Main' : fn.name)}`);
      lines.push(...out.map((l) => `  ${l}`));
      lines.push('  end');
    } else {
      lines.push(...out);
    }
  });
  return lines.join('\n');
}

export const programToMermaidMarkdown = (program: FlogicProgram) =>
  `\`\`\`mermaid\n${programToMermaid(program)}\n\`\`\`\n`;

// ------------------------------------------------------------ Source code

const EXT: Record<CodeLang, string> = {
  Pseudocode: 'txt',
  Gaddis: 'txt',
  IBO: 'txt',
  Python: 'py',
  JavaScript: 'js',
  TypeScript: 'ts',
  Java: 'java',
  'C++': 'cpp',
  'C#': 'cs',
  Go: 'go',
  Rust: 'rs',
  PHP: 'php',
  Ruby: 'rb',
  Swift: 'swift',
  Kotlin: 'kt',
  Bash: 'sh',
  PowerShell: 'ps1',
  Lua: 'lua',
  Perl: 'pl',
  Pascal: 'pas',
  'Visual Basic .NET': 'vb',
  Scala: 'scala',
  MATLAB: 'm',
  Groovy: 'groovy',
  Nim: 'nim',
};

export function sourceFileFor(program: FlogicProgram, lang: CodeLang, baseName: string) {
  const ext = EXT[lang] ?? 'txt';
  let name = baseName;
  // Java mensyaratkan nama file = nama kelas publik.
  if (lang === 'Java') {
    const cls = generateCode(program, lang).map((l) => l.text).join('\n').match(/class\s+([A-Za-z_]\w*)/)?.[1];
    if (cls) name = cls;
  }
  return {
    filename: `${name}.${ext}`,
    content: generateCode(program, lang).map((l) => l.text).join('\n') + '\n',
  };
}

// ------------------------------------------------------- Print / PDF

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * Membuka dialog cetak browser untuk laporan (diagram + kode). Pilih "Simpan sebagai PDF"
 * pada dialog cetak untuk menghasilkan berkas PDF.
 */
export function buildReportHtml(program: FlogicProgram, lang: CodeLang, meta?: { author?: string }): string {
  const { svg } = programToFlowSvg(program);
  const code = generateCode(program, lang).map((l) => l.text).join('\n');
  const date = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(program.name)}</title>
<style>
  @page { size: A4; margin: 16mm; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, 'Segoe UI', Roboto, sans-serif; color: #111; margin: 0; }
  h1 { font-size: 20px; margin: 0 0 2px; }
  .meta { font-size: 11px; color: #555; margin-bottom: 14px; }
  h2 { font-size: 13px; margin: 18px 0 6px; border-bottom: 1px solid #ccc; padding-bottom: 3px; }
  .diagram { border: 1px solid #ddd; border-radius: 6px; padding: 8px; background: #fff; text-align: center; }
  .diagram svg { max-width: 100%; max-height: 210mm; height: auto; }
  pre { font: 11px/1.45 ui-monospace, Menlo, Consolas, monospace; background: #f6f6f6; padding: 10px;
        border-radius: 6px; white-space: pre-wrap; word-break: break-word; page-break-inside: auto; }
</style></head><body>
<h1>${esc(program.name)}</h1>
<div class="meta">${meta?.author ? esc(meta.author) + ' · ' : ''}${date} · Flogic (Notura)</div>
<h2>Flowchart</h2><div class="diagram">${svg}</div>
<h2>Kode (${esc(lang)})</h2><pre>${esc(code)}</pre>
</body></html>`;
  return html;
}

export function printProgramReport(program: FlogicProgram, lang: CodeLang, meta?: { author?: string }) {
  const html = buildReportHtml(program, lang, meta);
  const iframe = document.createElement('iframe');
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
  document.body.appendChild(iframe);
  const doc = iframe.contentDocument;
  const win = iframe.contentWindow;
  if (!doc || !win) {
    iframe.remove();
    throw new Error('Tidak dapat menyiapkan dokumen cetak.');
  }
  doc.open();
  doc.write(html);
  doc.close();
  const go = () => {
    win.focus();
    win.print();
    window.setTimeout(() => iframe.remove(), 2000);
  };
  window.setTimeout(go, 250);
}
