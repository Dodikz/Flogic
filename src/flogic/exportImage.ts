import { FlogicProgram, FlowNode, SymbolKind } from './types';

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function summary(n: FlowNode): string {
  switch (n.kind) {
    case 'Declare':
      return `${n.varType ?? 'Integer'} ${n.varName ?? 'x'}${n.isArray ? `[${n.arraySize ?? 5}]` : ''}`;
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
      return `Do ... ${n.condition ?? ''}`;
    case 'For':
      return `${n.forVar ?? 'i'} = ${n.forStart ?? 0} ${n.forDir ?? 'to'} ${n.forEnd ?? 4}`;
    case 'Call':
      return `Call ${n.expr ?? ''}`;
    case 'Comment':
      return n.expr ?? '';
    case 'Breakpoint':
      return 'BP';
    case 'Forward':
      return `Forward ${n.distance ?? 50}`;
    case 'Turn':
      return `Turn ${n.turnDir ?? 'right'} ${n.angle ?? 90}°`;
    case 'Pen':
      return `Pen ${n.penDown ? 'Down' : 'Up'}`;
    case 'Home':
      return 'Home (0,0)';
    case 'Clear':
      return 'Clear';
    case 'Open':
      return `Open "${n.fileName ?? 'data.txt'}" (${n.fileMode === 'write' ? 'Write' : 'Read'})`;
    case 'Read':
      return `Read ${n.target ?? ''}`;
    case 'Write':
      return `Write ${n.expr ?? ''}`;
    case 'Close':
      return 'Close File';
    case 'ManualInput':
      return n.target?.trim() ? `${n.expr ?? ''} → ${n.target.trim()}`.trim() : n.expr ?? '';
    default:
      return n.expr ?? '';
  }
}

function colorsFor(k: SymbolKind): { fill: string; stroke: string } {
  if (k === 'Input') return { fill: '#2563eb', stroke: '#60a5fa' };
  if (k === 'Output' || k === 'Forward' || k === 'Clear') return { fill: '#16a34a', stroke: '#4ade80' };
  if (k === 'Declare' || k === 'Assign' || k === 'Turn' || k === 'Pen' || k === 'Home')
    return { fill: '#ca8a04', stroke: '#facc15' };
  if (k === 'If') return { fill: '#e11d48', stroke: '#fda4af' };
  if (k === 'While' || k === 'Do' || k === 'For') return { fill: '#ea580c', stroke: '#fdba74' };
  if (k === 'Breakpoint') return { fill: '#dc2626', stroke: '#fca5a5' };
  if (k === 'Comment') return { fill: '#334155', stroke: '#94a3b8' };
  if (k === 'Open' || k === 'Read' || k === 'Write' || k === 'Close') return { fill: '#0f766e', stroke: '#2dd4bf' };
  if (k === 'OnPageConnector' || k === 'OffPageConnector' || k === 'Preparation')
    return { fill: '#4338ca', stroke: '#a5b4fc' };
  if (
    k === 'ManualOperation' ||
    k === 'LoopLimit' ||
    k === 'Delay' ||
    k === 'Merge' ||
    k === 'Extract' ||
    k === 'Sort' ||
    k === 'Collate' ||
    k === 'SummingJunction' ||
    k === 'Or'
  )
    return { fill: '#0369a1', stroke: '#7dd3fc' };
  if (
    k === 'ManualInput' ||
    k === 'Display' ||
    k === 'Document' ||
    k === 'MultiDocument' ||
    k === 'PunchedCard' ||
    k === 'PunchedTape' ||
    k === 'StoredData' ||
    k === 'InternalStorage' ||
    k === 'DirectAccessStorage' ||
    k === 'SequentialAccessStorage' ||
    k === 'Database'
  )
    return { fill: '#0e7490', stroke: '#67e8f9' };
  return { fill: '#7c3aed', stroke: '#c4b5fd' };
}

type Box = { left: number; right: number; height: number };

const NODE_W = 240;
const NODE_H = 52;
const DIAMOND_W = 256;
const DIAMOND_H = 64;
const STEP_GAP = 24;

function measureListBox(list: FlowNode[]): Box {
  if (list.length === 0) return { left: 40, right: 40, height: 24 };
  let left = 40;
  let right = 40;
  let height = STEP_GAP;
  for (const n of list) {
    const b = measureNodeBox(n);
    left = Math.max(left, b.left);
    right = Math.max(right, b.right);
    height += b.height + STEP_GAP;
  }
  return { left, right, height };
}

function measureNodeBox(n: FlowNode): Box {
  if (
    n.kind === 'Breakpoint' ||
    n.kind === 'OnPageConnector' ||
    n.kind === 'SummingJunction' ||
    n.kind === 'Or' ||
    n.kind === 'SequentialAccessStorage'
  ) {
    return { left: 28, right: 28, height: 52 };
  }
  if (n.kind === 'Sort') return { left: 132, right: 132, height: DIAMOND_H };
  if (n.kind === 'If') {
    const no = measureListBox(n.noBranch ?? []);
    const yes = measureListBox(n.yesBranch ?? []);
    const noOff = Math.max(172, no.right + 16);
    const yesOff = Math.max(172, yes.left + 16);
    return {
      left: noOff + no.left,
      right: yesOff + yes.right,
      height: DIAMOND_H + Math.max(no.height, yes.height) + 26,
    };
  }
  if (n.kind === 'While' || n.kind === 'For' || n.kind === 'Do') {
    const body = measureListBox(n.body ?? []);
    return {
      left: 120,
      right: 120 + body.left + body.right,
      height: NODE_H + body.height + 28,
    };
  }
  return { left: 120, right: 120, height: NODE_H };
}

export function programToFlowSvg(program: FlogicProgram): { svg: string; width: number; height: number } {
  const nodes = program.functions[0]?.body ?? [];
  const root = measureListBox(nodes);
  const pad = 40;
  const spineX = pad + root.left;
  const totalW = Math.max(360, pad * 2 + root.left + root.right);
  const totalH = pad * 2 + 34 + root.height + 34;

  const out: string[] = [];
  const line = (x1: number, y1: number, x2: number, y2: number, color = '#717987') =>
    out.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="3" stroke-linecap="round"/>`);

  const arrowDown = (x: number, y: number, color = '#717987') =>
    out.push(`<polygon points="${x - 5},${y - 7} ${x + 5},${y - 7} ${x},${y}" fill="${color}"/>`);

  const drawShape = (n: FlowNode, cx: number, y: number) => {
    const { fill, stroke } = colorsFor(n.kind);
    const x = cx - NODE_W / 2;
    const dash = n.kind === 'Comment' ? ' stroke-dasharray="6 4"' : '';
    if (n.kind === 'Input' || n.kind === 'Output') {
      out.push(`<polygon points="${x + 20},${y} ${x + NODE_W},${y} ${x + NODE_W - 20},${y + NODE_H} ${x},${y + NODE_H}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`);
    } else if (n.kind === 'If') {
      const dx = cx - DIAMOND_W / 2;
      out.push(`<polygon points="${cx},${y} ${dx + DIAMOND_W},${y + DIAMOND_H / 2} ${cx},${y + DIAMOND_H} ${dx},${y + DIAMOND_H / 2}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`);
    } else if (n.kind === 'While' || n.kind === 'For' || n.kind === 'Do') {
      out.push(`<polygon points="${x + 18},${y} ${x + NODE_W - 18},${y} ${x + NODE_W},${y + NODE_H / 2} ${x + NODE_W - 18},${y + NODE_H} ${x + 18},${y + NODE_H} ${x},${y + NODE_H / 2}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`);
    } else if (n.kind === 'Breakpoint') {
      out.push(`<polygon points="${cx - 10},${y + 4} ${cx + 10},${y + 4} ${cx + 22},${y + 16} ${cx + 22},${y + 36} ${cx + 10},${y + 48} ${cx - 10},${y + 48} ${cx - 22},${y + 36} ${cx - 22},${y + 16}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`);
    } else if (n.kind === 'OnPageConnector') {
      out.push(`<circle cx="${cx}" cy="${y + NODE_H / 2}" r="24" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`);
    } else if (n.kind === 'SummingJunction') {
      const cy = y + NODE_H / 2;
      out.push(`<circle cx="${cx}" cy="${cy}" r="24" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`);
      line(cx - 16, cy - 16, cx + 16, cy + 16, stroke);
      line(cx + 16, cy - 16, cx - 16, cy + 16, stroke);
    } else if (n.kind === 'Or') {
      const cy = y + NODE_H / 2;
      out.push(`<circle cx="${cx}" cy="${cy}" r="24" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`);
      line(cx, cy - 24, cx, cy + 24, stroke);
      line(cx - 24, cy, cx + 24, cy, stroke);
    } else if (n.kind === 'SequentialAccessStorage') {
      const cy = y + NODE_H / 2;
      out.push(`<circle cx="${cx}" cy="${cy}" r="24" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`);
      line(cx, cy + 24, cx + 34, cy + 24, stroke);
    } else if (n.kind === 'OffPageConnector') {
      out.push(`<polygon points="${x},${y} ${x + NODE_W},${y} ${x + NODE_W},${y + 34} ${cx},${y + NODE_H} ${x},${y + 34}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`);
    } else if (n.kind === 'Preparation') {
      out.push(`<polygon points="${x + 20},${y} ${x + NODE_W - 20},${y} ${x + NODE_W},${y + NODE_H / 2} ${x + NODE_W - 20},${y + NODE_H} ${x + 20},${y + NODE_H} ${x},${y + NODE_H / 2}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`);
    } else if (n.kind === 'ManualOperation') {
      out.push(`<polygon points="${x},${y} ${x + NODE_W},${y} ${x + NODE_W - 24},${y + NODE_H} ${x + 24},${y + NODE_H}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`);
    } else if (n.kind === 'LoopLimit') {
      out.push(`<polygon points="${x + 18},${y} ${x + NODE_W - 18},${y} ${x + NODE_W},${y + 18} ${x + NODE_W},${y + NODE_H} ${x},${y + NODE_H} ${x},${y + 18}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`);
    } else if (n.kind === 'Delay') {
      out.push(`<path d="M${x},${y} L${x + NODE_W - 48},${y} A48,${NODE_H / 2} 0 0,1 ${x + NODE_W - 48},${y + NODE_H} L${x},${y + NODE_H} Z" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`);
    } else if (n.kind === 'Merge') {
      out.push(`<polygon points="${x + 16},${y} ${x + NODE_W - 16},${y} ${cx},${y + NODE_H}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`);
    } else if (n.kind === 'Extract') {
      out.push(`<polygon points="${cx},${y} ${x + NODE_W - 16},${y + NODE_H} ${x + 16},${y + NODE_H}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`);
    } else if (n.kind === 'Sort') {
      const dx = cx - DIAMOND_W / 2;
      out.push(`<polygon points="${cx},${y} ${dx + DIAMOND_W},${y + DIAMOND_H / 2} ${cx},${y + DIAMOND_H} ${dx},${y + DIAMOND_H / 2}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`);
      line(dx, y + DIAMOND_H / 2, dx + DIAMOND_W, y + DIAMOND_H / 2, stroke);
    } else if (n.kind === 'Collate') {
      out.push(`<polygon points="${x + 26},${y} ${x + NODE_W - 26},${y} ${cx},${y + NODE_H / 2} ${x + NODE_W - 26},${y + NODE_H} ${x + 26},${y + NODE_H} ${cx},${y + NODE_H / 2}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`);
    } else if (n.kind === 'ManualInput') {
      out.push(`<polygon points="${x},${y + 14} ${x + NODE_W},${y} ${x + NODE_W},${y + NODE_H} ${x},${y + NODE_H}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`);
    } else if (n.kind === 'Display') {
      out.push(`<path d="M${x + 30},${y} L${x + NODE_W - 30},${y} A30,${NODE_H / 2} 0 0,1 ${x + NODE_W - 30},${y + NODE_H} L${x + 30},${y + NODE_H} L${x},${y + NODE_H / 2} Z" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`);
    } else if (n.kind === 'Document') {
      out.push(`<path d="M${x},${y} L${x + NODE_W},${y} L${x + NODE_W},${y + 40} Q${x + 180},${y + 54} ${cx},${y + 42} Q${x + 60},${y + 30} ${x},${y + 44} Z" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`);
    } else if (n.kind === 'MultiDocument') {
      out.push(`<path d="M${x + 12},${y} L${x + NODE_W},${y} L${x + NODE_W},${y + 34} Q${x + 184},${y + 44} ${x + 132},${y + 34}" fill="${fill}" stroke="${stroke}" stroke-width="1.6" opacity="0.7"/>`);
      out.push(`<path d="M${x},${y + 8} L${x + NODE_W - 12},${y + 8} L${x + NODE_W - 12},${y + 42} Q${x + 170},${y + 54} ${x + 114},${y + 44} Q${x + 58},${y + 34} ${x},${y + 46} Z" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`);
    } else if (n.kind === 'PunchedCard') {
      out.push(`<polygon points="${x + 24},${y} ${x + NODE_W},${y} ${x + NODE_W},${y + NODE_H} ${x},${y + NODE_H} ${x},${y + 18}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`);
    } else if (n.kind === 'PunchedTape') {
      out.push(`<path d="M${x},${y + 6} Q${x + 60},${y - 4} ${cx},${y + 6} Q${x + 180},${y + 16} ${x + NODE_W},${y + 6} L${x + NODE_W},${y + 44} Q${x + 180},${y + 54} ${cx},${y + 44} Q${x + 60},${y + 34} ${x},${y + 44} Z" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`);
    } else if (n.kind === 'StoredData') {
      out.push(`<path d="M${x + 22},${y} L${x + NODE_W},${y} Q${x + NODE_W - 24},${y + NODE_H / 2} ${x + NODE_W},${y + NODE_H} L${x + 22},${y + NODE_H} Q${x},${y + NODE_H / 2} ${x + 22},${y} Z" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`);
    } else if (n.kind === 'DirectAccessStorage') {
      out.push(`<path d="M${x + 22},${y} L${x + NODE_W - 24},${y} A22,${NODE_H / 2} 0 0,1 ${x + NODE_W - 24},${y + NODE_H} L${x + 22},${y + NODE_H} A22,${NODE_H / 2} 0 0,1 ${x + 22},${y} Z" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`);
      out.push(`<ellipse cx="${x + NODE_W - 24}" cy="${y + NODE_H / 2}" rx="12" ry="${NODE_H / 2}" fill="none" stroke="${stroke}" stroke-width="1.6"/>`);
    } else if (n.kind === 'Database') {
      out.push(`<path d="M${x + 16},${y + 10} L${x + 16},${y + NODE_H - 8} A104,10 0 0,0 ${x + NODE_W - 16},${y + NODE_H - 8} L${x + NODE_W - 16},${y + 10} Z" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`);
      out.push(`<ellipse cx="${cx}" cy="${y + 10}" rx="104" ry="10" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`);
    } else {
      out.push(`<rect x="${x}" y="${y}" width="${NODE_W}" height="${NODE_H}" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="2"${dash}/>`);
      if (n.kind === 'Declare' || n.kind === 'InternalStorage') {
        line(x, y + 11, x + NODE_W, y + 11, stroke);
        line(x + 14, y, x + 14, y + NODE_H, stroke);
      } else if (n.kind === 'Call') {
        line(x + 14, y, x + 14, y + NODE_H, stroke);
        line(x + NODE_W - 14, y, x + NODE_W - 14, y + NODE_H, stroke);
      }
    }
    const h = n.kind === 'If' || n.kind === 'Sort' ? DIAMOND_H : NODE_H;
    const label = summary(n);
    const short = label.length > 26 ? `${label.slice(0, 24)}…` : label;
    out.push(
      `<text x="${cx}" y="${y + h / 2 + 4}" text-anchor="middle" fill="#ffffff" font-family="JetBrains Mono, monospace" font-size="12" font-weight="600">${esc(short)}</text>`
    );
  };

  const drawList = (list: FlowNode[], cx: number, startY: number, box: Box) => {
    let y = startY;
    line(cx, y, cx, y + STEP_GAP);
    arrowDown(cx, y + STEP_GAP);
    y += STEP_GAP;
    for (const n of list) {
      const nb = measureNodeBox(n);
      if (n.kind === 'If') {
        const no = measureListBox(n.noBranch ?? []);
        const yes = measureListBox(n.yesBranch ?? []);
        const noOff = Math.max(172, no.right + 16);
        const yesOff = Math.max(172, yes.left + 16);
        drawShape(n, cx, y);
        const midY = y + DIAMOND_H / 2;
        const noX = cx - noOff;
        const yesX = cx + yesOff;
        line(noX, midY, cx - DIAMOND_W / 2, midY);
        line(noX, midY, noX, y + DIAMOND_H);
        out.push(`<text x="${cx - DIAMOND_W / 2 - 12}" y="${midY - 8}" text-anchor="end" fill="#f87171" font-family="sans-serif" font-size="11" font-weight="700">False</text>`);
        line(cx + DIAMOND_W / 2, midY, yesX, midY);
        line(yesX, midY, yesX, y + DIAMOND_H);
        out.push(`<text x="${cx + DIAMOND_W / 2 + 12}" y="${midY - 8}" text-anchor="start" fill="#4ade80" font-family="sans-serif" font-size="11" font-weight="700">True</text>`);

        const bodyH = Math.max(no.height, yes.height);
        drawList(n.noBranch ?? [], noX, y + DIAMOND_H, no);
        line(noX, y + DIAMOND_H + no.height, noX, y + DIAMOND_H + bodyH + 13);
        drawList(n.yesBranch ?? [], yesX, y + DIAMOND_H, yes);
        line(yesX, y + DIAMOND_H + yes.height, yesX, y + DIAMOND_H + bodyH + 13);

        const footY = y + DIAMOND_H + bodyH + 13;
        line(noX, footY, cx, footY);
        line(cx, footY, yesX, footY);
        line(cx, footY, cx, y + nb.height);
        out.push(`<circle cx="${cx}" cy="${footY}" r="7" fill="#181a1f" stroke="#717987" stroke-width="2.5"/>`);
      } else if (n.kind === 'While' || n.kind === 'For' || n.kind === 'Do') {
        const body = measureListBox(n.body ?? []);
        const bx = cx + 120 + body.left;
        drawShape(n, cx, y);
        line(cx + NODE_W / 2, y + NODE_H / 2, bx, y + NODE_H / 2, '#fb923c');
        line(bx, y + NODE_H / 2, bx, y + NODE_H, '#fb923c');
        line(cx, y + NODE_H, cx, y + nb.height);
        drawList(n.body ?? [], bx, y + NODE_H, body);
        const retY = y + NODE_H + body.height + 14;
        line(bx, y + NODE_H + body.height, bx, retY, '#fb923c');
        line(bx, retY, cx + 52, retY, '#fb923c');
        line(cx + 52, retY, cx + 52, y + NODE_H, '#fb923c');
      } else {
        drawShape(n, cx, y);
      }
      y += nb.height;
      line(cx, y, cx, y + STEP_GAP);
      arrowDown(cx, y + STEP_GAP);
      y += STEP_GAP;
    }
    return box;
  };

  // Main & End
  out.push(`<rect x="${spineX - 42}" y="${pad}" width="84" height="34" rx="17" fill="#334155" stroke="#64748b" stroke-width="2"/>`);
  out.push(`<text x="${spineX}" y="${pad + 21}" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="13" font-weight="700">Main</text>`);
  drawList(nodes, spineX, pad + 34, root);
  const endY = pad + 34 + root.height;
  out.push(`<rect x="${spineX - 42}" y="${endY}" width="84" height="34" rx="17" fill="#334155" stroke="#64748b" stroke-width="2"/>`);
  out.push(`<text x="${spineX}" y="${endY + 21}" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="13" font-weight="700">End</text>`);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}" style="background:#1b1b1b">${out.join('')}</svg>`;
  return { svg, width: totalW, height: totalH };
}

export async function svgToPngBlob(svg: string, width: number, height: number): Promise<Blob> {
  const img = new Image();
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Gagal merender gambar PNG'));
      img.src = url;
    });
    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas tidak tersedia');
    ctx.fillStyle = '#1b1b1b';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Gagal membuat PNG'))), 'image/png');
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}
