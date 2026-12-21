import { Plus } from 'lucide-react';
import { FlowNode, FlowStyle, SymbolKind } from './types';

interface FlowCanvasProps {
  nodes: FlowNode[];
  activeNodeId: string | null;
  selectedIds: string[];
  styleMode: FlowStyle;
  functionTitle?: string;
  endTitle?: string;
  draggingIds?: string[];
  justDroppedIds?: string[];
  dropTarget?: { parentId: string | null; branch: 'body' | 'yes' | 'no'; index: number } | null;
  onSelect: (node: FlowNode, e: React.MouseEvent) => void;
  onDoubleClick?: (node: FlowNode) => void;
  onContextMenu?: (node: FlowNode, e: React.MouseEvent) => void;
  onEdgeContextMenu?: (parentId: string | null, branch: 'body' | 'yes' | 'no', index: number, e: React.MouseEvent) => void;
  onNodeDragStart?: (node: FlowNode, e: React.DragEvent) => void;
  onNodeDragEnd?: () => void;
  onEdgeDragOver?: (parentId: string | null, branch: 'body' | 'yes' | 'no', index: number, e: React.DragEvent) => void;
  onEdgeDrop?: (parentId: string | null, branch: 'body' | 'yes' | 'no', index: number, e: React.DragEvent) => void;
  onOpenAdd: (parentId: string | null, branch: 'body' | 'yes' | 'no', index: number) => void;
}

export function nodeSummary(n: FlowNode): string {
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
      return `Do ... While ${n.condition ?? ''}`;
    case 'For':
      return `${n.forVar ?? 'i'} = ${n.forStart ?? 0} ${n.forDir ?? 'to'} ${n.forEnd ?? 4}`;
    case 'Call':
      return `Call ${n.expr ?? ''}`;
    case 'Comment':
      return n.expr ?? '';
    case 'Breakpoint':
      return n.bpCondition ? `BP: ${n.bpCondition}` : 'BP';
    case 'Forward':
      return `Forward ${n.distance ?? 50}`;
    case 'Turn':
      return `Turn ${n.turnDir ?? 'right'} ${n.angle ?? 90}°`;
    case 'Pen':
      return `Pen ${n.penDown ? 'Down' : 'Up'}`;
    case 'Home':
      return 'Home (0,0)';
    case 'Clear':
      return 'Clear Canvas';
    case 'Open':
      return `Open "${n.fileName ?? 'data.txt'}" (${n.fileMode === 'write' ? 'Write' : 'Read'})`;
    case 'Read':
      return `Read ${n.target ?? ''}`;
    case 'Write':
      return `Write ${n.expr ?? ''}`;
    case 'Close':
      return 'Close File';
    case 'SummingJunction':
    case 'Or':
      return '';
    case 'ManualInput':
      return n.target?.trim() ? `${n.expr ?? ''} → ${n.target.trim()}`.trim() : n.expr ?? '';
    default:
      return n.expr ?? '';
  }
}

export function kindColorClass(k: SymbolKind): string {
  if (k === 'Input') return 'fl-sym-input';
  if (k === 'Output') return 'fl-sym-output';
  if (k === 'Assign') return 'fl-sym-assign';
  if (k === 'Declare') return 'fl-sym-declare';
  if (k === 'If') return 'fl-sym-if';
  if (k === 'While' || k === 'Do' || k === 'For') return 'fl-sym-loop';
  if (k === 'Breakpoint') return 'fl-sym-bp';
  if (k === 'Comment') return 'fl-sym-comment';
  if (k === 'Forward' || k === 'Clear') return 'fl-sym-turtle-green';
  if (k === 'Turn' || k === 'Pen' || k === 'Home') return 'fl-sym-turtle-yellow';
  if (k === 'Open' || k === 'Read' || k === 'Write' || k === 'Close') return 'fl-sym-file';
  if (k === 'OnPageConnector' || k === 'OffPageConnector' || k === 'Preparation') return 'fl-sym-adv-conn';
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
  ) {
    return 'fl-sym-adv-proc';
  }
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
  ) {
    return 'fl-sym-adv-data';
  }
  return 'fl-sym-call';
}

export function ShapeBg({ kind, styleMode = 'classic' }: { kind: SymbolKind; styleMode?: FlowStyle }) {
  // IBM Style
  if (styleMode === 'ibm') {
    if (kind === 'Input') {
      // IBM Punched Card (sudut kiri atas terpotong miring)
      return (
        <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
          <polygon className="fl-shape-geom" points="26,2 238,2 238,54 2,54 2,20" />
        </svg>
      );
    }
    if (kind === 'Output') {
      // IBM Document (bawah bergelombang)
      return (
        <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
          <path className="fl-shape-geom" d="M2,2 L238,2 L238,44 Q180,58 120,46 Q60,34 2,48 Z" />
        </svg>
      );
    }
    if (kind === 'While' || kind === 'For') {
      // IBM Loop Limit Start (atap terpotong miring, bawah rata)
      return (
        <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
          <polygon className="fl-shape-geom" points="20,2 220,2 238,20 238,54 2,54 2,20" />
        </svg>
      );
    }
    if (kind === 'Do') {
      // IBM Loop Limit End (atas rata, bawah terpotong miring)
      return (
        <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
          <polygon className="fl-shape-geom" points="2,2 238,2 238,36 220,54 20,54 2,36" />
        </svg>
      );
    }
  }

  // SDL Style
  if (styleMode === 'sdl') {
    if (kind === 'Input') {
      // SDL Input (lekukan masuk di kanan)
      return (
        <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
          <polygon className="fl-shape-geom" points="2,2 238,2 216,28 238,54 2,54" />
        </svg>
      );
    }
    if (kind === 'Output') {
      // SDL Output (ujung lancip keluar di kanan)
      return (
        <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
          <polygon className="fl-shape-geom" points="2,2 216,2 238,28 216,54 2,54" />
        </svg>
      );
    }
    if (kind === 'If') {
      // SDL Decision (heksagon melebar)
      return (
        <svg className="fl-shape-svg" viewBox="0 0 240 64" preserveAspectRatio="none" aria-hidden="true">
          <polygon className="fl-shape-geom" points="32,2 208,2 238,32 208,62 32,62 2,32" />
        </svg>
      );
    }
    if (kind === 'While' || kind === 'For' || kind === 'Do') {
      // SDL State / Loop (kapsul penuh)
      return (
        <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
          <rect className="fl-shape-geom" x="2" y="2" width="236" height="52" rx="26" />
        </svg>
      );
    }
    if (kind === 'Assign' || kind === 'Comment') {
      return (
        <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
          <rect className="fl-shape-geom" x="2" y="2" width="236" height="52" rx="12" />
        </svg>
      );
    }
  }

  // Classic (Flowgorithm default) 240 x 56 coordinate space
  if (kind === 'Input' || kind === 'Output') {
    // Jajar genjang (Parallelogram)
    return (
      <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
        <polygon className="fl-shape-geom" points="22,2 238,2 218,54 2,54" />
      </svg>
    );
  }
  if (kind === 'Declare') {
    // Persegi panjang dengan garis pembagi atas & kiri (Flowgorithm Declare)
    return (
      <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
        <rect className="fl-shape-geom" x="2" y="2" width="236" height="52" rx="2" />
        <line className="fl-shape-inner" x1="2" y1="12" x2="238" y2="12" />
        <line className="fl-shape-inner" x1="16" y1="2" x2="16" y2="54" />
      </svg>
    );
  }
  if (kind === 'If') {
    // Belah ketupat (Decision Diamond)
    return (
      <svg className="fl-shape-svg" viewBox="0 0 240 64" preserveAspectRatio="none" aria-hidden="true">
        <polygon className="fl-shape-geom" points="120,2 238,32 120,62 2,32" />
      </svg>
    );
  }
  if (kind === 'While' || kind === 'Do' || kind === 'For') {
    // Segi enam (Looping Hexagon)
    return (
      <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
        <polygon className="fl-shape-geom" points="20,2 220,2 238,28 220,54 20,54 2,28" />
      </svg>
    );
  }
  if (kind === 'Call') {
    // Predefined Process (Rectangle with double vertical sidebars)
    return (
      <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
        <rect className="fl-shape-geom" x="2" y="2" width="236" height="52" rx="2" />
        <line className="fl-shape-inner" x1="16" y1="2" x2="16" y2="54" />
        <line className="fl-shape-inner" x1="224" y1="2" x2="224" y2="54" />
      </svg>
    );
  }
  if (kind === 'Open' || kind === 'Read' || kind === 'Write' || kind === 'Close') {
    // File I/O (Dokumen bersudut terlipat)
    return (
      <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
        <polygon className="fl-shape-geom" points="2,2 218,2 238,20 238,54 2,54" />
        <polyline className="fl-shape-inner" fill="none" points="218,2 218,20 238,20" />
      </svg>
    );
  }
  if (kind === 'Breakpoint') {
    // Segi delapan (Octagon Stop Sign)
    return (
      <svg className="fl-shape-svg" viewBox="0 0 56 56" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <polygon className="fl-shape-geom" points="18,3 38,3 53,18 53,38 38,53 18,53 3,38 3,18" />
      </svg>
    );
  }
  if (kind === 'Forward') {
    // Panah chevron ke kanan
    return (
      <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
        <polygon className="fl-shape-geom" points="2,2 220,2 238,28 220,54 2,54 18,28" />
      </svg>
    );
  }
  if (kind === 'Turn') {
    // Panah dua arah (kiri-kanan)
    return (
      <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
        <polygon className="fl-shape-geom" points="2,28 28,2 28,12 212,12 212,2 238,28 212,54 212,44 28,44 28,54" />
      </svg>
    );
  }
  if (kind === 'Home') {
    // Bentuk rumah (atap lancip di atas)
    return (
      <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
        <polygon className="fl-shape-geom" points="120,2 238,16 238,54 2,54 2,16" />
      </svg>
    );
  }
  if (kind === 'Clear' || kind === 'Pen') {
    // Persegi panjang dengan ujung lancip di kanan & garis pemisah
    return (
      <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
        <polygon className="fl-shape-geom" points="2,2 218,2 238,28 218,54 2,54" />
        <line className="fl-shape-inner" x1="208" y1="2" x2="208" y2="54" />
      </svg>
    );
  }
  if (kind === 'OnPageConnector') {
    return (
      <svg className="fl-shape-svg" viewBox="0 0 56 56" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <circle className="fl-shape-geom" cx="28" cy="28" r="25" />
      </svg>
    );
  }
  if (kind === 'OffPageConnector') {
    return (
      <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
        <polygon className="fl-shape-geom" points="2,2 238,2 238,36 120,54 2,36" />
      </svg>
    );
  }
  if (kind === 'Preparation') {
    return (
      <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
        <polygon className="fl-shape-geom" points="22,2 218,2 238,28 218,54 22,54 2,28" />
      </svg>
    );
  }
  if (kind === 'ManualOperation') {
    return (
      <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
        <polygon className="fl-shape-geom" points="2,2 238,2 214,54 26,54" />
      </svg>
    );
  }
  if (kind === 'LoopLimit') {
    return (
      <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
        <polygon className="fl-shape-geom" points="20,2 220,2 238,20 238,54 2,54 2,20" />
      </svg>
    );
  }
  if (kind === 'Delay') {
    return (
      <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
        <path className="fl-shape-geom" d="M2,2 L190,2 A48,26 0 0,1 190,54 L2,54 Z" />
      </svg>
    );
  }
  if (kind === 'Merge') {
    return (
      <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
        <polygon className="fl-shape-geom" points="18,2 222,2 120,54" />
      </svg>
    );
  }
  if (kind === 'Extract') {
    return (
      <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
        <polygon className="fl-shape-geom" points="120,2 222,54 18,54" />
      </svg>
    );
  }
  if (kind === 'Sort') {
    return (
      <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
        <polygon className="fl-shape-geom" points="120,2 234,28 120,54 6,28" />
        <line className="fl-shape-inner" x1="6" y1="28" x2="234" y2="28" />
      </svg>
    );
  }
  if (kind === 'Collate') {
    return (
      <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
        <polygon className="fl-shape-geom" points="28,2 212,2 120,28 212,54 28,54 120,28" />
      </svg>
    );
  }
  if (kind === 'SummingJunction') {
    return (
      <svg className="fl-shape-svg" viewBox="0 0 56 56" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <circle className="fl-shape-geom" cx="28" cy="28" r="25" />
        <line className="fl-shape-inner" x1="11" y1="11" x2="45" y2="45" />
        <line className="fl-shape-inner" x1="45" y1="11" x2="11" y2="45" />
      </svg>
    );
  }
  if (kind === 'Or') {
    return (
      <svg className="fl-shape-svg" viewBox="0 0 56 56" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <circle className="fl-shape-geom" cx="28" cy="28" r="25" />
        <line className="fl-shape-inner" x1="28" y1="3" x2="28" y2="53" />
        <line className="fl-shape-inner" x1="3" y1="28" x2="53" y2="28" />
      </svg>
    );
  }
  if (kind === 'ManualInput') {
    return (
      <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
        <polygon className="fl-shape-geom" points="2,16 238,2 238,54 2,54" />
      </svg>
    );
  }
  if (kind === 'Display') {
    return (
      <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
        <path className="fl-shape-geom" d="M32,2 L208,2 A30,26 0 0,1 208,54 L32,54 L2,28 Z" />
      </svg>
    );
  }
  if (kind === 'Document') {
    return (
      <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
        <path className="fl-shape-geom" d="M2,2 L238,2 L238,44 Q180,58 120,46 Q60,34 2,48 Z" />
      </svg>
    );
  }
  if (kind === 'MultiDocument') {
    return (
      <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
        <path className="fl-shape-geom" d="M14,2 L238,2 L238,38 Q186,48 134,38" opacity="0.6" />
        <path className="fl-shape-geom" d="M8,6 L232,6 L232,42 Q180,52 128,42" opacity="0.8" />
        <path className="fl-shape-geom" d="M2,10 L226,10 L226,46 Q170,58 114,48 Q58,38 2,50 Z" />
      </svg>
    );
  }
  if (kind === 'PunchedCard') {
    return (
      <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
        <polygon className="fl-shape-geom" points="26,2 238,2 238,54 2,54 2,20" />
      </svg>
    );
  }
  if (kind === 'PunchedTape') {
    return (
      <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
        <path className="fl-shape-geom" d="M2,8 Q60,-2 120,8 Q180,18 238,8 L238,46 Q180,56 120,46 Q60,36 2,46 Z" />
      </svg>
    );
  }
  if (kind === 'StoredData') {
    return (
      <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
        <path className="fl-shape-geom" d="M24,2 L236,2 Q212,28 236,54 L24,54 Q2,28 24,2 Z" />
      </svg>
    );
  }
  if (kind === 'InternalStorage') {
    return (
      <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
        <rect className="fl-shape-geom" x="2" y="2" width="236" height="52" rx="2" />
        <line className="fl-shape-inner" x1="2" y1="12" x2="238" y2="12" />
        <line className="fl-shape-inner" x1="20" y1="2" x2="20" y2="54" />
      </svg>
    );
  }
  if (kind === 'DirectAccessStorage') {
    return (
      <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
        <path className="fl-shape-geom" d="M24,2 L212,2 A22,26 0 0,1 212,54 L24,54 A22,26 0 0,1 24,2 Z" />
        <ellipse className="fl-shape-inner" cx="212" cy="28" rx="14" ry="26" fill="none" />
      </svg>
    );
  }
  if (kind === 'SequentialAccessStorage') {
    return (
      <svg className="fl-shape-svg" viewBox="0 0 64 56" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <circle className="fl-shape-geom" cx="28" cy="28" r="24" />
        <line className="fl-shape-inner" x1="28" y1="52" x2="60" y2="52" strokeWidth="3" />
      </svg>
    );
  }
  if (kind === 'Database') {
    return (
      <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
        <path className="fl-shape-geom" d="M18,12 L18,44 A102,10 0 0,0 222,44 L222,12 Z" />
        <ellipse className="fl-shape-geom" cx="120" cy="12" rx="102" ry="10" />
      </svg>
    );
  }
  // Process (Assign, Comment)
  return (
    <svg className="fl-shape-svg" viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true">
      <rect className="fl-shape-geom" x="2" y="2" width="236" height="52" rx="2" />
    </svg>
  );
}

type Extent = { left: number; right: number };

const EMPTY_EXTENT: Extent = { left: 44, right: 44 };

const IF_ARM_MIN = 172;
const IF_INNER_GAP = 16;

function ifOffsets(n: FlowNode) {
  const no = measureList(n.noBranch ?? []);
  const yes = measureList(n.yesBranch ?? []);
  const noOffset = Math.max(IF_ARM_MIN, no.right + IF_INNER_GAP);
  const yesOffset = Math.max(IF_ARM_MIN, yes.left + IF_INNER_GAP);
  return { no, yes, noOffset, yesOffset };
}

function measureNode(n: FlowNode): Extent {
  if (n.kind === 'Breakpoint' || n.kind === 'OnPageConnector' || n.kind === 'SummingJunction' || n.kind === 'Or') {
    return { left: 31, right: 31 };
  }
  if (n.kind === 'SequentialAccessStorage') {
    return { left: 34, right: 34 };
  }
  if (n.kind === 'If') {
    const { no, yes, noOffset, yesOffset } = ifOffsets(n);
    return {
      left: noOffset + no.left,
      right: yesOffset + yes.right,
    };
  }
  if (n.kind === 'While' || n.kind === 'For' || n.kind === 'Do') {
    const body = measureList(n.body ?? []);
    return {
      left: 120,
      right: 120 + body.left + body.right,
    };
  }
  return { left: 120, right: 120 };
}

function measureList(list: FlowNode[]): Extent {
  if (list.length === 0) return EMPTY_EXTENT;
  let left = EMPTY_EXTENT.left;
  let right = EMPTY_EXTENT.right;
  for (const n of list) {
    const e = measureNode(n);
    if (e.left > left) left = e.left;
    if (e.right > right) right = e.right;
  }
  return { left, right };
}

export function FlowCanvas({
  nodes,
  activeNodeId,
  selectedIds,
  styleMode,
  functionTitle = 'Main',
  endTitle = 'End',
  draggingIds = [],
  justDroppedIds = [],
  dropTarget = null,
  onSelect,
  onDoubleClick,
  onContextMenu,
  onEdgeContextMenu,
  onNodeDragStart,
  onNodeDragEnd,
  onEdgeDragOver,
  onEdgeDrop,
  onOpenAdd,
}: FlowCanvasProps) {
  const rootExtent = measureList(nodes);
  const rootLeft = Math.max(rootExtent.left, 60);

  const renderAddBtn = (
    parentId: string | null,
    branch: 'body' | 'yes' | 'no',
    idx: number,
    spineLeft: number
  ) => {
    const isDrop =
      dropTarget !== null &&
      dropTarget.parentId === parentId &&
      dropTarget.branch === branch &&
      dropTarget.index === idx;
    return (
      <div
        className={`fl-edge ${isDrop ? 'is-drop-target' : ''}`.trim()}
        style={{ marginLeft: spineLeft, transform: 'translateX(-50%)' }}
        onDragOver={(e) => {
          if (!onEdgeDragOver) return;
          e.preventDefault();
          e.stopPropagation();
          onEdgeDragOver(parentId, branch, idx, e);
        }}
        onDrop={(e) => {
          if (!onEdgeDrop) return;
          e.preventDefault();
          e.stopPropagation();
          onEdgeDrop(parentId, branch, idx, e);
        }}
        onContextMenu={(e) => {
          if (!onEdgeContextMenu) return;
          e.preventDefault();
          e.stopPropagation();
          onEdgeContextMenu(parentId, branch, idx, e);
        }}
      >
        <div className="fl-line" />
        {isDrop ? (
          <div className="fl-drop-placeholder" aria-hidden="true" />
        ) : (
          <button
            type="button"
            className="fl-add-btn"
            title="Tambah simbol di sini"
            onClick={() => onOpenAdd(parentId, branch, idx)}
          >
            <Plus size={12} />
          </button>
        )}
        <div className="fl-line fl-arrow" />
      </div>
    );
  };

  const renderList = (
    list: FlowNode[],
    parentId: string | null,
    branch: 'body' | 'yes' | 'no',
    extent: Extent = measureList(list)
  ) => (
    <div className="fl-branch" style={{ width: extent.left + extent.right }}>
      {renderAddBtn(parentId, branch, 0, extent.left)}
      {list.map((node, idx) => {
        const isActive = activeNodeId === node.id;
        const isSel = selectedIds.includes(node.id);
        const isDrag = draggingIds.includes(node.id);
        const isDropped = justDroppedIds.includes(node.id);
        const isDiamond = node.kind === 'If';
        const isCircle =
          node.kind === 'Breakpoint' ||
          node.kind === 'OnPageConnector' ||
          node.kind === 'SummingJunction' ||
          node.kind === 'Or';
        const isSeq = node.kind === 'SequentialAccessStorage';
        const shapeCls =
          node.kind === 'Merge'
            ? 'is-merge'
            : node.kind === 'Extract'
            ? 'is-extract'
            : node.kind === 'Collate'
            ? 'is-collate'
            : node.kind === 'Sort'
            ? 'is-sort'
            : node.kind === 'OffPageConnector'
            ? 'is-offpage'
            : node.kind === 'Database'
            ? 'is-db'
            : node.kind === 'InternalStorage'
            ? 'is-internal'
            : node.kind === 'Document' || node.kind === 'MultiDocument' || node.kind === 'PunchedTape'
            ? 'is-doc'
            : node.kind === 'Display'
            ? 'is-display'
            : node.kind === 'ManualOperation'
            ? 'is-manualop'
            : isSeq
            ? 'is-seq'
            : '';
        const cls = `fl-node ${kindColorClass(node.kind)} ${isDiamond ? 'is-diamond' : ''} ${isCircle ? 'is-circle' : ''} ${shapeCls} ${isActive ? 'is-running' : ''} ${isSel ? 'is-selected' : ''} ${isDrag ? 'is-dragging' : ''} ${isDropped ? 'is-dropped' : ''}`.trim();
        const nodeExt = measureNode(node);
        const offsetLeft = extent.left - nodeExt.left;

        const nodeEl = (
          <div
            className={cls}
            data-node-id={node.id}
            draggable={Boolean(onNodeDragStart)}
            onDragStart={(e) => {
              e.stopPropagation();
              onNodeDragStart?.(node, e);
            }}
            onDragEnd={() => onNodeDragEnd?.()}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(node, e);
            }}
            onDoubleClick={(e) => {
              e.stopPropagation();
              onDoubleClick?.(node);
            }}
            onContextMenu={(e) => {
              if (!onContextMenu) return;
              e.preventDefault();
              e.stopPropagation();
              onContextMenu(node, e);
            }}
          >
            <ShapeBg kind={node.kind} styleMode={styleMode} />
            <div className="fl-node-content">
              {!isCircle && !isSeq && <span className="fl-node-kind">{node.kind}</span>}
              <span className="fl-node-label">{nodeSummary(node)}</span>
            </div>
          </div>
        );

        const ifInfo = node.kind === 'If' ? ifOffsets(node) : null;
        const bodyExt =
          node.kind === 'While' || node.kind === 'For' || node.kind === 'Do'
            ? measureList(node.body ?? [])
            : EMPTY_EXTENT;

        return (
          <div key={node.id} className="fl-step">
            <div style={{ marginLeft: offsetLeft }}>
              {node.kind === 'If' && ifInfo ? (
                (() => {
                  const { no, yes, noOffset, yesOffset } = ifInfo;
                  const centerX = noOffset + no.left;
                  const totalW = centerX + yesOffset + yes.right;
                  const noSpineX = centerX - noOffset;
                  const yesSpineX = centerX + yesOffset;
                  const bodiesGap = (yesSpineX - yes.left) - (no.left + no.right);
                  return (
                    <div className="fl-if-wrap" style={{ width: totalW }}>
                      <div className="fl-if-head">
                        <div
                          className="fl-if-arm-h left"
                          style={{ left: noSpineX, width: centerX - 125 - noSpineX }}
                        >
                          <span className="fl-if-lbl false">False</span>
                        </div>
                        <div className="fl-if-arm-v" style={{ left: noSpineX }} />
                        <div className="fl-if-center" style={{ left: centerX - 128 }}>
                          {nodeEl}
                        </div>
                        <div
                          className="fl-if-arm-h right"
                          style={{ left: centerX + 125, width: yesSpineX - (centerX + 125) }}
                        >
                          <span className="fl-if-lbl true">True</span>
                        </div>
                        <div className="fl-if-arm-v" style={{ left: yesSpineX }} />
                      </div>

                      <div className="fl-if-bodies">
                        <div className="fl-if-branch" style={{ width: no.left + no.right }}>
                          {renderList(node.noBranch ?? [], node.id, 'no', no)}
                          <div className="fl-if-stem" style={{ marginLeft: no.left }} />
                        </div>
                        <div
                          className="fl-if-branch"
                          style={{ width: yes.left + yes.right, marginLeft: bodiesGap }}
                        >
                          {renderList(node.yesBranch ?? [], node.id, 'yes', yes)}
                          <div className="fl-if-stem" style={{ marginLeft: yes.left }} />
                        </div>
                      </div>

                      <div className="fl-if-foot">
                        <div className="fl-if-foot-v" style={{ left: noSpineX }} />
                        <div
                          className="fl-if-foot-h"
                          style={{ left: noSpineX, width: centerX - noSpineX }}
                        />
                        <div className="fl-if-foot-v" style={{ left: yesSpineX }} />
                        <div
                          className="fl-if-foot-h"
                          style={{ left: centerX, width: yesSpineX - centerX }}
                        />
                        <div className="fl-if-foot-down" style={{ left: centerX }} />
                        <span className="fl-if-junction" style={{ left: centerX }} />
                      </div>
                    </div>
                  );
                })()
              ) : node.kind === 'While' || node.kind === 'For' ? (
                <div
                  className="fl-loop-grid"
                  style={{
                    gridTemplateColumns: `240px ${bodyExt.left + bodyExt.right}px`,
                    ['--body-spine' as string]: `${bodyExt.left}px`,
                  }}
                >
                  <div className="fl-loop-hex">{nodeEl}</div>
                  <div className="fl-loop-top-arm">
                    <span className="fl-loop-lbl enter">{node.kind === 'For' ? 'Next' : 'True'}</span>
                  </div>

                  <div className="fl-loop-spine">
                    <span className="fl-loop-lbl exit">{node.kind === 'For' ? 'Done' : 'False'}</span>
                    <div className="fl-loop-return-up" />
                  </div>
                  <div className="fl-loop-body-cell">
                    {renderList(node.body ?? [], node.id, 'body', bodyExt)}
                    <div className="fl-loop-return-corner" />
                  </div>
                </div>
              ) : node.kind === 'Do' ? (
                <div
                  className="fl-loop-grid is-do"
                  style={{
                    gridTemplateColumns: `240px ${bodyExt.left + bodyExt.right}px`,
                    ['--body-spine' as string]: `${bodyExt.left}px`,
                  }}
                >
                  <div className="fl-do-top">
                    <span className="fl-if-junction" />
                  </div>
                  <div className="fl-loop-top-arm" />

                  <div className="fl-do-spine">
                    <span className="fl-loop-lbl do-true">True</span>
                  </div>
                  <div className="fl-loop-body-cell">
                    {renderList(node.body ?? [], node.id, 'body', bodyExt)}
                  </div>

                  <div className="fl-do-hex-cell">
                    {nodeEl}
                    <span className="fl-loop-lbl do-false">False</span>
                  </div>
                  <div className="fl-do-bottom-arm" />
                </div>
              ) : (
                nodeEl
              )}
            </div>

            {renderAddBtn(parentId, branch, idx + 1, extent.left)}
          </div>
        );
      })}
    </div>
  );

  return (
    <div className={`fl-canvas fl-style-${styleMode} ${draggingIds.length > 0 ? 'is-dragging-any' : ''}`.trim()}>
      <div className="fl-branch" style={{ width: rootLeft + Math.max(rootExtent.right, 60) }}>
        <div className="fl-terminal-node" style={{ marginLeft: rootLeft }}>
          {functionTitle}
        </div>
        {renderList(nodes, null, 'body', {
          left: rootLeft,
          right: Math.max(rootExtent.right, 60),
        })}
        <div className="fl-terminal-node end" style={{ marginLeft: rootLeft }}>
          {endTitle}
        </div>
      </div>
    </div>
  );
}
