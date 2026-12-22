import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Braces,
  Bug,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardPaste,
  Code2,
  Compass,
  Copy,
  Download,
  FileCode,
  FileImage,
  FileJson,
  Folder,
  FolderPlus,
  Grid3X3,
  FlaskConical,
  Hand,
  HelpCircle,
  History,
  Printer,
  Search,
  FileText,
  Workflow,
  Home,
  Info,
  LayoutGrid,
  Link2,
  List,
  Maximize2,
  Menu,
  MessageSquare,
  Minus,
  MonitorDown,
  MousePointer2,
  Pause,
  Pencil,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Send,
  Share2,
  SkipForward,
  Smartphone,
  Square,
  StickyNote,
  Trash2,
  Undo2,
  Upload,
  Volume2,
  VolumeX,
  X,
  Map as MapIcon,
} from 'lucide-react';
import { CustomSelect } from './CustomSelect';
import { BRAND } from './brand';
import { ContextMenu, ContextMenuEntry } from './ContextMenu';
import { Modal } from './Modal';
import { Tooltip } from './Tooltip';
import { CODE_LANG_ICONS, OS_ICONS } from './icons';
import { IS_APP, saveBlob, saveText } from './platform/native';
import { DrawLayer, DrawStroke, DrawTool, DrawToolbar } from './flogic/DrawOverlay';
import { FlowCanvas, ShapeBg, kindColorClass } from './flogic/FlowCanvas';
import { LayoutWindowsModal, WindowLayout } from './flogic/LayoutWindowsModal';
import { TemplateModal } from './flogic/TemplateModal';
import { generateCode } from './flogic/codegen';
import { NoteWindow, NoteWindowState, legacyNotesToText } from './flogic/NoteWindow';
import { LintBadge, LintPanel, NodeSearch, TestCasesModal, TimelinePanel, TraceEntry, snapshotVars, flattenProgram, FlatNode } from './flogic/FlogicTools';
import { LintIssue, lintProgram } from './flogic/linter';
import { programToMermaid, programToMermaidMarkdown, printProgramReport, buildReportHtml, sourceFileFor } from './flogic/exportExtra';
import { programToFlowSvg, svgToPngBlob } from './flogic/exportImage';
import { FLOGIC_PRESETS } from './flogic/presets';
import { StepYield, createRunner, initialTurtle } from './flogic/runtime';
import { playSfx } from './flogic/sfx';
import {
  CodeLang,
  ConsoleEntry,
  FlowFunction,
  FlowNode,
  FlowStyle,
  FlogicProgram,
  SymbolKind,
  TurtleState,
  VarEntry,
  VarType,
} from './flogic/types';
import { downloadText, programToXml, xmlToProgram } from './flogic/xml';

type InsertTarget = { parentId: string | null; branch: 'body' | 'yes' | 'no'; index: number };
type SideTab = 'console' | 'vars' | 'code' | 'turtle';
type GridType = 'dots' | 'lines' | 'none';

const SYMBOL_GROUPS: { group: string; items: { kind: SymbolKind; label: string }[] }[] = [
  {
    group: 'Variabel & I/O',
    items: [
      { kind: 'Declare', label: 'Declare' },
      { kind: 'Input', label: 'Input' },
      { kind: 'Assign', label: 'Assignment' },
      { kind: 'Output', label: 'Output' },
    ],
  },
  {
    group: 'Kontrol & Loop',
    items: [
      { kind: 'If', label: 'If / Else' },
      { kind: 'Call', label: 'Call' },
      { kind: 'While', label: 'While' },
      { kind: 'Do', label: 'Do While' },
      { kind: 'For', label: 'For' },
      { kind: 'Comment', label: 'Comment' },
      { kind: 'Breakpoint', label: 'Breakpoint' },
    ],
  },
  {
    group: 'Turtle Graphics',
    items: [
      { kind: 'Forward', label: 'Forward' },
      { kind: 'Turn', label: 'Turn' },
      { kind: 'Pen', label: 'Pen' },
      { kind: 'Home', label: 'Home' },
      { kind: 'Clear', label: 'Clear' },
    ],
  },
  {
    group: 'File',
    items: [
      { kind: 'Open', label: 'Open' },
      { kind: 'Read', label: 'Read' },
      { kind: 'Write', label: 'Write' },
      { kind: 'Close', label: 'Close' },
    ],
  },
];

const ADVANCED_SYMBOL_GROUPS: {
  group: string;
  items: { kind: SymbolKind; label: string; desc: string }[];
}[] = [
  {
    group: 'Konektor & Persiapan',
    items: [
      { kind: 'OnPageConnector', label: 'On-page Connector', desc: 'Penghubung alur di halaman sama' },
      { kind: 'OffPageConnector', label: 'Off-page Connector', desc: 'Penghubung ke halaman lain' },
      { kind: 'Preparation', label: 'Preparation', desc: 'Inisialisasi & persiapan awal' },
    ],
  },
  {
    group: 'Proses Lanjutan (9)',
    items: [
      { kind: 'ManualOperation', label: 'Manual Operation', desc: 'Langkah kerja manual operator' },
      { kind: 'LoopLimit', label: 'Loop Limit', desc: 'Batas awal/akhir perulangan' },
      { kind: 'Delay', label: 'Delay', desc: 'Jeda atau waktu tunggu proses' },
      { kind: 'Merge', label: 'Merge', desc: 'Menggabungkan dua/lebih alur' },
      { kind: 'Extract', label: 'Extract', desc: 'Memisahkan item dari himpunan' },
      { kind: 'Sort', label: 'Sort', desc: 'Mengurutkan data berdasarkan kunci' },
      { kind: 'Collate', label: 'Collate', desc: 'Menyusun & memadankan arsip' },
      { kind: 'SummingJunction', label: 'Summing Junction', desc: 'Titik temu penjumlahan cabang' },
      { kind: 'Or', label: 'Or', desc: 'Percabangan logika ATAU (OR)' },
    ],
  },
  {
    group: 'Data & Media (11)',
    items: [
      { kind: 'ManualInput', label: 'Manual Input', desc: 'Input manual via keyboard/operator' },
      { kind: 'Display', label: 'Display', desc: 'Tampilan informasi ke layar/monitor' },
      { kind: 'Document', label: 'Document', desc: 'Laporan atau dokumen tunggal' },
      { kind: 'MultiDocument', label: 'Multi-document', desc: 'Kumpulan dokumen / arsip rangkap' },
      { kind: 'PunchedCard', label: 'Punched Card', desc: 'Media kartu berlubang (batch)' },
      { kind: 'PunchedTape', label: 'Punched Tape', desc: 'Media pita kertas berlubang' },
      { kind: 'StoredData', label: 'Stored Data', desc: 'Data tersimpan di penyimpanan umum' },
      { kind: 'InternalStorage', label: 'Internal Storage', desc: 'Memori internal / buffer RAM' },
      { kind: 'DirectAccessStorage', label: 'Direct Access Storage', desc: 'Penyimpanan akses acak (SSD/HDD)' },
      { kind: 'SequentialAccessStorage', label: 'Sequential Access', desc: 'Penyimpanan berurutan (pita magnetik)' },
      { kind: 'Database', label: 'Magnetic Disk / DB', desc: 'Basis data atau disk magnetik' },
    ],
  },
];

const ADVANCED_KIND_SET = new Set<SymbolKind>(
  ADVANCED_SYMBOL_GROUPS.flatMap((g) => g.items.map((it) => it.kind))
);

function flattenForLabel(program: FlogicProgram, nodeId: string): string {
  return flattenProgram(program).find((f) => f.node.id === nodeId)?.text || nodeId;
}

function createDefaultNode(kind: SymbolKind): FlowNode {
  const id = `n_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  switch (kind) {
    case 'Declare':
      return { id, kind, varName: 'x', varType: 'Integer' };
    case 'Input':
      return { id, kind, target: 'x' };
    case 'Assign':
      return { id, kind, target: 'x', expr: 'x + 1' };
    case 'Output':
      return { id, kind, expr: '"Hasil: " & x' };
    case 'If':
      return { id, kind, condition: 'x > 0', yesBranch: [], noBranch: [] };
    case 'While':
    case 'Do':
      return { id, kind, condition: 'x > 0', body: [] };
    case 'For':
      return { id, kind, forVar: 'i', forStart: '0', forEnd: '4', forStep: '1', forDir: 'to', body: [] };
    case 'Call':
      return { id, kind, expr: 'tampilMenu()' };
    case 'Comment':
      return { id, kind, expr: 'Catatan' };
    case 'Breakpoint':
      return { id, kind, bpCondition: '' };
    case 'Forward':
      return { id, kind, distance: '80' };
    case 'Turn':
      return { id, kind, turnDir: 'right', angle: '90' };
    case 'Pen':
      return { id, kind, penDown: true, penColor: '#38bdf8' };
    case 'Open':
      return { id, kind, fileName: 'data.txt', fileMode: 'read' };
    case 'Read':
      return { id, kind, target: 'x' };
    case 'Write':
      return { id, kind, expr: 'x' };
    case 'OnPageConnector':
      return { id, kind, expr: 'A' };
    case 'OffPageConnector':
      return { id, kind, expr: 'Hal. 2' };
    case 'Preparation':
      return { id, kind, expr: 'Inisialisasi awal' };
    case 'ManualOperation':
      return { id, kind, expr: 'Proses manual' };
    case 'LoopLimit':
      return { id, kind, expr: 'Maks 10 kali' };
    case 'Delay':
      return { id, kind, expr: 'Tunggu 3 detik' };
    case 'Merge':
      return { id, kind, expr: 'Gabung alur' };
    case 'Extract':
      return { id, kind, expr: 'Ekstrak data' };
    case 'Sort':
      return { id, kind, expr: 'Urutkan A-Z' };
    case 'Collate':
      return { id, kind, expr: 'Susun arsip' };
    case 'SummingJunction':
      return { id, kind, expr: 'Jumlah' };
    case 'Or':
      return { id, kind, expr: 'Atau' };
    case 'ManualInput':
      return { id, kind, expr: 'Input operator' };
    case 'Display':
      return { id, kind, expr: 'Tampil di layar' };
    case 'Document':
      return { id, kind, expr: 'Laporan.pdf' };
    case 'MultiDocument':
      return { id, kind, expr: 'Arsip rangkap' };
    case 'PunchedCard':
      return { id, kind, expr: 'Kartu data' };
    case 'PunchedTape':
      return { id, kind, expr: 'Pita log' };
    case 'StoredData':
      return { id, kind, expr: 'Data tersimpan' };
    case 'InternalStorage':
      return { id, kind, expr: 'Buffer RAM' };
    case 'DirectAccessStorage':
      return { id, kind, expr: 'SSD Storage' };
    case 'SequentialAccessStorage':
      return { id, kind, expr: 'Tape Backup' };
    case 'Database':
      return { id, kind, expr: 'DB_Utama' };
    default:
      return { id, kind };
  }
}

function insertNodeInTree(nodes: FlowNode[], target: InsertTarget, item: FlowNode): FlowNode[] {
  if (target.parentId === null) {
    const copy = [...nodes];
    copy.splice(target.index, 0, item);
    return copy;
  }
  return nodes.map((n) => {
    if (n.id === target.parentId) {
      if (target.branch === 'yes') {
        const copy = [...(n.yesBranch ?? [])];
        copy.splice(target.index, 0, item);
        return { ...n, yesBranch: copy };
      }
      if (target.branch === 'no') {
        const copy = [...(n.noBranch ?? [])];
        copy.splice(target.index, 0, item);
        return { ...n, noBranch: copy };
      }
      const copy = [...(n.body ?? [])];
      copy.splice(target.index, 0, item);
      return { ...n, body: copy };
    }
    return {
      ...n,
      yesBranch: n.yesBranch ? insertNodeInTree(n.yesBranch, target, item) : undefined,
      noBranch: n.noBranch ? insertNodeInTree(n.noBranch, target, item) : undefined,
      body: n.body ? insertNodeInTree(n.body, target, item) : undefined,
    };
  });
}

function updateNodeInTree(nodes: FlowNode[], updated: FlowNode): FlowNode[] {
  return nodes.map((n) =>
    n.id === updated.id
      ? updated
      : {
          ...n,
          yesBranch: n.yesBranch ? updateNodeInTree(n.yesBranch, updated) : undefined,
          noBranch: n.noBranch ? updateNodeInTree(n.noBranch, updated) : undefined,
          body: n.body ? updateNodeInTree(n.body, updated) : undefined,
        }
  );
}

function deleteNodeInTree(nodes: FlowNode[], id: string, onlyKind?: SymbolKind): FlowNode[] {
  return nodes
    .filter((n) => !(onlyKind ? n.kind === onlyKind : n.id === id))
    .map((n) => ({
      ...n,
      yesBranch: n.yesBranch ? deleteNodeInTree(n.yesBranch, id, onlyKind) : undefined,
      noBranch: n.noBranch ? deleteNodeInTree(n.noBranch, id, onlyKind) : undefined,
      body: n.body ? deleteNodeInTree(n.body, id, onlyKind) : undefined,
    }));
}

function cloneNodeFresh(node: FlowNode): FlowNode {
  const freshId = `n_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  return {
    ...structuredClone(node),
    id: freshId,
    yesBranch: node.yesBranch ? node.yesBranch.map(cloneNodeFresh) : undefined,
    noBranch: node.noBranch ? node.noBranch.map(cloneNodeFresh) : undefined,
    body: node.body ? node.body.map(cloneNodeFresh) : undefined,
  };
}

function insertAfterIdInTree(nodes: FlowNode[], targetId: string, item: FlowNode): FlowNode[] {
  const out: FlowNode[] = [];
  for (const n of nodes) {
    out.push({
      ...n,
      yesBranch: n.yesBranch ? insertAfterIdInTree(n.yesBranch, targetId, item) : undefined,
      noBranch: n.noBranch ? insertAfterIdInTree(n.noBranch, targetId, item) : undefined,
      body: n.body ? insertAfterIdInTree(n.body, targetId, item) : undefined,
    });
    if (n.id === targetId) out.push(item);
  }
  return out;
}

function insertBeforeIdInTree(nodes: FlowNode[], targetId: string, item: FlowNode): FlowNode[] {
  const out: FlowNode[] = [];
  for (const n of nodes) {
    if (n.id === targetId) out.push(item);
    out.push({
      ...n,
      yesBranch: n.yesBranch ? insertBeforeIdInTree(n.yesBranch, targetId, item) : undefined,
      noBranch: n.noBranch ? insertBeforeIdInTree(n.noBranch, targetId, item) : undefined,
      body: n.body ? insertBeforeIdInTree(n.body, targetId, item) : undefined,
    });
  }
  return out;
}

function deleteNodesInTree(nodes: FlowNode[], ids: Set<string>): FlowNode[] {
  return nodes
    .filter((n) => !ids.has(n.id))
    .map((n) => ({
      ...n,
      yesBranch: n.yesBranch ? deleteNodesInTree(n.yesBranch, ids) : undefined,
      noBranch: n.noBranch ? deleteNodesInTree(n.noBranch, ids) : undefined,
      body: n.body ? deleteNodesInTree(n.body, ids) : undefined,
    }));
}

function collectNodesByIds(nodes: FlowNode[], ids: Set<string>): FlowNode[] {
  const out: FlowNode[] = [];
  const walk = (list: FlowNode[]) => {
    for (const n of list) {
      if (ids.has(n.id)) out.push(n);
      if (n.yesBranch) walk(n.yesBranch);
      if (n.noBranch) walk(n.noBranch);
      if (n.body) walk(n.body);
    }
  };
  walk(nodes);
  return out;
}

function collectAllNodeIds(nodes: FlowNode[]): string[] {
  const out: string[] = [];
  const walk = (list: FlowNode[]) => {
    for (const n of list) {
      out.push(n.id);
      if (n.yesBranch) walk(n.yesBranch);
      if (n.noBranch) walk(n.noBranch);
      if (n.body) walk(n.body);
    }
  };
  walk(nodes);
  return out;
}

function insertManyAfterIdInTree(nodes: FlowNode[], targetId: string, items: FlowNode[]): FlowNode[] {
  const out: FlowNode[] = [];
  for (const n of nodes) {
    out.push({
      ...n,
      yesBranch: n.yesBranch ? insertManyAfterIdInTree(n.yesBranch, targetId, items) : undefined,
      noBranch: n.noBranch ? insertManyAfterIdInTree(n.noBranch, targetId, items) : undefined,
      body: n.body ? insertManyAfterIdInTree(n.body, targetId, items) : undefined,
    });
    if (n.id === targetId) out.push(...items);
  }
  return out;
}

function insertManyAtTarget(nodes: FlowNode[], target: InsertTarget, items: FlowNode[]): FlowNode[] {
  if (target.parentId === null) {
    const copy = [...nodes];
    copy.splice(target.index, 0, ...items);
    return copy;
  }
  return nodes.map((n) => {
    if (n.id === target.parentId) {
      if (target.branch === 'yes') {
        const copy = [...(n.yesBranch ?? [])];
        copy.splice(target.index, 0, ...items);
        return { ...n, yesBranch: copy };
      }
      if (target.branch === 'no') {
        const copy = [...(n.noBranch ?? [])];
        copy.splice(target.index, 0, ...items);
        return { ...n, noBranch: copy };
      }
      const copy = [...(n.body ?? [])];
      copy.splice(target.index, 0, ...items);
      return { ...n, body: copy };
    }
    return {
      ...n,
      yesBranch: n.yesBranch ? insertManyAtTarget(n.yesBranch, target, items) : undefined,
      noBranch: n.noBranch ? insertManyAtTarget(n.noBranch, target, items) : undefined,
      body: n.body ? insertManyAtTarget(n.body, target, items) : undefined,
    };
  });
}

function isIdInsideNodes(nodes: FlowNode[], targetId: string | null): boolean {
  if (!targetId) return false;
  for (const n of nodes) {
    if (n.id === targetId) return true;
    if (n.yesBranch && isIdInsideNodes(n.yesBranch, targetId)) return true;
    if (n.noBranch && isIdInsideNodes(n.noBranch, targetId)) return true;
    if (n.body && isIdInsideNodes(n.body, targetId)) return true;
  }
  return false;
}

function getBranchList(nodes: FlowNode[], parentId: string | null, branch: 'body' | 'yes' | 'no'): FlowNode[] | null {
  if (parentId === null) return nodes;
  for (const n of nodes) {
    if (n.id === parentId) {
      return branch === 'yes' ? (n.yesBranch ?? []) : branch === 'no' ? (n.noBranch ?? []) : (n.body ?? []);
    }
    const found =
      (n.yesBranch && getBranchList(n.yesBranch, parentId, branch)) ||
      (n.noBranch && getBranchList(n.noBranch, parentId, branch)) ||
      (n.body && getBranchList(n.body, parentId, branch));
    if (found) return found;
  }
  return null;
}

function moveNodesToTarget(nodes: FlowNode[], dragIds: string[], target: InsertTarget): FlowNode[] | null {
  const idSet = new Set(dragIds);
  const picked = collectNodesByIds(nodes, idSet);
  if (picked.length === 0) return null;
  if (isIdInsideNodes(picked, target.parentId)) return null;

  const targetList = getBranchList(nodes, target.parentId, target.branch);
  let shift = 0;
  if (targetList) {
    for (let i = 0; i < Math.min(target.index, targetList.length); i++) {
      if (idSet.has(targetList[i].id)) shift++;
    }
  }
  const stripped = deleteNodesInTree(nodes, idSet);
  return insertManyAtTarget(stripped, { ...target, index: Math.max(0, target.index - shift) }, picked);
}

interface DeclaredVarInfo {
  name: string;
  varType: VarType;
  isArray: boolean;
}

function collectDeclaredVars(nodes: FlowNode[]): DeclaredVarInfo[] {
  const seen = new Map<string, DeclaredVarInfo>();
  const walk = (list: FlowNode[]) => {
    for (const n of list) {
      if (n.kind === 'Declare' && n.varName?.trim()) {
        const name = n.varName.trim();
        if (!seen.has(name)) {
          seen.set(name, { name, varType: n.varType ?? 'Integer', isArray: Boolean(n.isArray) });
        }
      } else if (n.kind === 'For' && n.forVar?.trim()) {
        const name = n.forVar.trim();
        if (!seen.has(name)) {
          seen.set(name, { name, varType: 'Integer', isArray: false });
        }
      }
      if (n.yesBranch) walk(n.yesBranch);
      if (n.noBranch) walk(n.noBranch);
      if (n.body) walk(n.body);
    }
  };
  walk(nodes);
  return Array.from(seen.values());
}

function appendExprToken(current: string, token: string, concatWithAmp = false): string {
  const trimmed = current.trimEnd();
  if (!trimmed) return token;
  if (concatWithAmp && !/[&+\-*/=(<>!]$/.test(trimmed)) {
    return `${trimmed} & ${token}`;
  }
  if (/[(]$/.test(trimmed)) return `${trimmed}${token}`;
  return `${trimmed} ${token}`;
}

function renderCodeHighlight(text: string) {
  const tokenRe = /(\/\/[^\n]*|#[^\n]*)|("(?:[^"\\]|\\.)*")|\b(int|integer|real|float|double|string|str|bool|boolean|var|let|const|if|else|elif|while|do|for|in|range|def|function|func|void|return|print|console\.log|input|prompt|cin|cout|Console\.WriteLine|System\.out\.println|Declare|Input|Output|Set|If|Then|Else|End\s+If|While|End\s+While|Do|For|To|End\s+For|Call|and|or|not|true|false)\b|\b(\d+(?:\.\d+)?)\b/gi;
  const parts: JSX.Element[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  let key = 0;

  while ((m = tokenRe.exec(text)) !== null) {
    if (m.index > last) parts.push(<Fragment key={key++}>{text.slice(last, m.index)}</Fragment>);
    const cls = m[1] ? 'tk-c' : m[2] ? 'tk-s' : m[3] ? 'tk-k' : 'tk-n';
    parts.push(
      <span key={key++} className={cls}>
        {m[0]}
      </span>
    );
    last = tokenRe.lastIndex;
  }
  if (last < text.length) parts.push(<Fragment key={key++}>{text.slice(last)}</Fragment>);
  return parts;
}

const PROJECTS_KEY = 'flogic_projects_v1';
const ACTIVE_PROJECT_KEY = 'flogic_active_project_v1';
const FOLDERS_KEY = 'flogic_folders_v1';

interface ProjectFolder {
  id: string;
  name: string;
}

type NoteCategory = 'Kasus' | 'Materi' | 'Tugas' | 'Catatan';

interface ProjectNote {
  id: string;
  title: string;
  category: NoteCategory;
  author?: string;
  content: string;
  pinned?: boolean;
  updatedAt: number;
}

interface FlogicProject {
  id: string;
  name: string;
  program: FlogicProgram;
  strokes?: DrawStroke[];
  folderId?: string;
  /** Catatan lama (banyak kartu). Hanya dibaca untuk migrasi ke `note`. */
  notes?: ProjectNote[];
  /** Satu catatan per project. */
  note?: NoteWindowState;
  updatedAt: number;
}

function loadInitialFolders(): ProjectFolder[] {
  try {
    const raw = localStorage.getItem(FOLDERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.filter((f) => f && typeof f.id === 'string' && typeof f.name === 'string');
    }
  } catch {
    // ignore corrupted storage
  }
  return [];
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function loadInitialProjects(): { projects: FlogicProject[]; activeId: string } {
  let list: FlogicProject[] = [];
  try {
    const raw = localStorage.getItem(PROJECTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) list = parsed;
    }
  } catch {
    // ignore corrupted storage
  }
  if (list.length === 0) {
    const p = structuredClone(FLOGIC_PRESETS[0].program);
    list = [{ id: 'proj_default', name: p.name || 'Project Pertama', program: p, strokes: [], updatedAt: Date.now() }];
  }

  // Check shared link (#flogic?p=base64)
  const hash = window.location.hash;
  const qIdx = hash.indexOf('?p=');
  if (qIdx !== -1) {
    try {
      const b64 = decodeURIComponent(hash.slice(qIdx + 3));
      const jsonStr = decodeURIComponent(escape(atob(b64)));
      const shared = JSON.parse(jsonStr) as FlogicProgram;
      if (shared && Array.isArray(shared.functions)) {
        const id = `proj_${Date.now()}`;
        const copy: FlogicProject = {
          id,
          name: `${shared.name || 'Shared Program'} (Salinan)`,
          program: { ...shared, name: `${shared.name || 'Shared Program'} (Salinan)` },
          strokes: [],
          updatedAt: Date.now(),
        };
        list = [copy, ...list];
        window.history.replaceState(null, '', '#flogic');
        return { projects: list, activeId: id };
      }
    } catch {
      // ignore invalid share link
    }
  }

  const savedId = localStorage.getItem(ACTIVE_PROJECT_KEY);
  const activeId = savedId && list.some((p) => p.id === savedId) ? savedId : list[0].id;
  return { projects: list, activeId };
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function FlogicPage() {
  const [initialState] = useState(loadInitialProjects);
  const [projects, setProjects] = useState<FlogicProject[]>(initialState.projects);
  const [folders, setFolders] = useState<ProjectFolder[]>(loadInitialFolders);
  const [activeFolderFilter, setActiveFolderFilter] = useState<string>('all');
  const [folderEdit, setFolderEdit] = useState<{ mode: 'create' | 'rename'; id?: string; name: string } | null>(null);
  const [activeId, setActiveId] = useState<string>(initialState.activeId);
  const [toasts, setToasts] = useState<{ id: string; text: string; tone: 'ok' | 'bad' | 'info'; closing?: boolean }[]>([]);

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, closing: true } : t)));
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 260);
  };

  const pushToast = (text: string, tone: 'ok' | 'bad' | 'info' = 'info') => {
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    window.setTimeout(() => dismissToast(id), 2800);
  };
  const activeProject = projects.find((p) => p.id === activeId) ?? projects[0];
  const program = activeProject.program;
  const strokes = activeProject.strokes ?? [];
  // Satu catatan per project (migrasi otomatis dari catatan lama berbentuk daftar kartu).
  const noteState = activeProject.note;
  const noteText = noteState ? noteState.text : legacyNotesToText(activeProject.notes);
  const noteOpen = noteState?.open ?? false;

  /** `touch` = ubah waktu pembaruan project (hanya untuk perubahan isi, bukan posisi jendela). */
  const updateNote = (patch: Partial<NoteWindowState>, touch = false) => {
    setProjects((prev) =>
      prev.map((p) => {
        if (p.id !== activeProject.id) return p;
        const base: NoteWindowState = p.note ?? { text: legacyNotesToText(p.notes), open: false, locked: false };
        return { ...p, note: { ...base, ...patch }, notes: undefined, updatedAt: touch ? Date.now() : p.updatedAt };
      })
    );
  };
  const toggleNoteRef = useRef<() => void>(() => {});
  toggleNoteRef.current = () => updateNote({ open: !noteOpen });

  const noteFileName = `${(activeProject.name || 'catatan-flogic').replace(/[^a-z0-9-_]+/gi, '_')}-notes.md`;

  const exportNoteMd = () => {
    if (!noteText.trim()) {
      pushToast('Catatan masih kosong.', 'info');
      return;
    }
    const md = `# Catatan: ${activeProject.name || 'Project Flogic'}\n\n${noteText.trim()}\n`;
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    void saveBlob(noteFileName, blob).then((ok) => {
      if (ok) pushToast('Catatan diekspor ke Markdown (.md).', 'ok');
    });
  };

  const copyNote = async () => {
    try {
      await navigator.clipboard.writeText(noteText);
      pushToast('Catatan disalin.', 'ok');
    } catch {
      pushToast('Gagal menyalin catatan.', 'bad');
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem(FOLDERS_KEY, JSON.stringify(folders));
    } catch {
      // ignore storage quota errors
    }
  }, [folders]);

  const saveFolderDraft = () => {
    if (!folderEdit) return;
    const trimmed = folderEdit.name.trim();
    if (!trimmed) return;
    if (folderEdit.mode === 'create') {
      const id = `fld_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setFolders((prev) => [...prev, { id, name: trimmed }]);
      setActiveFolderFilter(id);
      pushToast(`Grup "${trimmed}" dibuat.`, 'ok');
    } else if (folderEdit.id) {
      setFolders((prev) => prev.map((f) => (f.id === folderEdit.id ? { ...f, name: trimmed } : f)));
      pushToast(`Nama grup diubah menjadi "${trimmed}".`, 'ok');
    }
    setFolderEdit(null);
  };

  const deleteFolder = (folderId: string) => {
    const target = folders.find((f) => f.id === folderId);
    setFolders((prev) => prev.filter((f) => f.id !== folderId));
    setProjects((prev) => prev.map((p) => (p.folderId === folderId ? { ...p, folderId: undefined } : p)));
    if (activeFolderFilter === folderId) setActiveFolderFilter('all');
    if (target) pushToast(`Grup "${target.name}" dihapus.`, 'info');
  };

  const moveProjectToFolder = (projId: string, folderId?: string) => {
    setProjects((prev) => prev.map((p) => (p.id === projId ? { ...p, folderId: folderId || undefined } : p)));
    const fName = folderId ? folders.find((f) => f.id === folderId)?.name : 'Tanpa Grup';
    pushToast(`Project dipindahkan ke ${fName || 'Tanpa Grup'}.`, 'ok');
  };

  const [history, setHistory] = useState<FlogicProgram[]>([]);
  const [future, setFuture] = useState<FlogicProgram[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [tplOpen, setTplOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const [fnMenuOpen, setFnMenuOpen] = useState(false);
  const fnMenuRef = useRef<HTMLDivElement>(null);
  const [projectsOpen, setProjectsOpen] = useState(false);
  const projMenuRef = useRef<HTMLDivElement>(null);
  const [newProjOpen, setNewProjOpen] = useState(false);
  const [newProjName, setNewProjName] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState<{ name: string; size: number; ext: string; text: string } | null>(null);
  const [importErr, setImportErr] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportFeedback, setExportFeedback] = useState('');
  const [appModalOpen, setAppModalOpen] = useState(false);
  const [appFeedback, setAppFeedback] = useState('');
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const isMobileDevice = useMemo(() => /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent), []);

  const [drawOpen, setDrawOpen] = useState(false);
  const [drawTool, setDrawTool] = useState<DrawTool>('pen');
  const [drawColor, setDrawColor] = useState('#f87171');
  const [drawWidth, setDrawWidth] = useState(2.5);
  const [sfxEnabled, setSfxEnabled] = useState(() => {
    try {
      return localStorage.getItem('flogic-sfx-enabled') !== 'false';
    } catch {
      return true;
    }
  });

  // Autosave projects & activeId
  useEffect(() => {
    try {
      localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
      localStorage.setItem(ACTIVE_PROJECT_KEY, activeId);
    } catch {
      // ignore storage quota errors
    }
  }, [projects, activeId]);

  useEffect(() => {
    if (!fnMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (fnMenuRef.current && !fnMenuRef.current.contains(e.target as Node)) setFnMenuOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [fnMenuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [menuOpen]);

  useEffect(() => {
    if (!projectsOpen) return;
    const onDown = (e: MouseEvent) => {
      if (projMenuRef.current && !projMenuRef.current.contains(e.target as Node)) setProjectsOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [projectsOpen]);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  const setProgram = (next: FlogicProgram) => {
    setProjects((prev) =>
      prev.map((p) => (p.id === activeProject.id ? { ...p, name: next.name || p.name, program: next, updatedAt: Date.now() } : p))
    );
  };

  const setStrokes = (next: DrawStroke[]) => {
    setProjects((prev) =>
      prev.map((p) => (p.id === activeProject.id ? { ...p, strokes: next, updatedAt: Date.now() } : p))
    );
  };

  const createProject = (prog: FlogicProgram, title?: string) => {
    stopExecution();
    const id = `proj_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    const name = title || prog.name || 'Project Baru';
    const item: FlogicProject = { id, name, program: { ...prog, name }, strokes: [], updatedAt: Date.now() };
    setProjects((prev) => [item, ...prev]);
    setActiveId(id);
    setHistory([]);
    setFuture([]);
    pushToast(`Project "${name}" berhasil dibuat.`, 'ok');
  };

  const switchProject = (id: string) => {
    stopExecution();
    const found = projects.find((p) => p.id === id);
    setProjects((prev) => prev.map((p) => (p.id === id ? { ...p, updatedAt: Date.now() } : p)));
    setActiveId(id);
    setActiveFnIndex(0);
    setHistory([]);
    setFuture([]);
    setProjectsOpen(false);
    if (found) pushToast(`Membuka project "${found.name || 'Tanpa Nama'}".`, 'info');
  };

  const [flowStyle, setFlowStyle] = useState<FlowStyle>('classic');
  const [codeLang, setCodeLang] = useState<CodeLang>('Pseudocode');
  const [lintOpen, setLintOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [timelineOpen, setTimelineOpen] = useState(false);
  const [testsOpen, setTestsOpen] = useState(false);
  const [trace, setTrace] = useState<TraceEntry[]>([]);
  const [traceIndex, setTraceIndex] = useState<number | null>(null);
  const traceRef = useRef<TraceEntry[]>([]);
  const prevSnapRef = useRef<Record<string, string>>({});
  const extraDelayRef = useRef(0);
  const [codeTheme, setCodeTheme] = useState<'dark' | 'monokai' | 'dracula' | 'light'>('dark');
  const [sideTab, setSideTab] = useState<SideTab>('console');
  const [sideOpen, setSideOpen] = useState(false);
  const [splitConsole, setSplitConsole] = useState(false);
  const [layoutModalOpen, setLayoutModalOpen] = useState(false);
  const [minimapOpen, setMinimapOpen] = useState(true);
  const [minimapData, setMinimapData] = useState<{
    vbX: number;
    vbY: number;
    vbW: number;
    vbH: number;
    vpX: number;
    vpY: number;
    vpW: number;
    vpH: number;
    boxes: { x: number; y: number; w: number; h: number; fill: string; selected?: boolean; running?: boolean }[];
  } | null>(null);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [allProjectsOpen, setAllProjectsOpen] = useState(false);
  const [projectQuery, setProjectQuery] = useState('');
  const [projViewMode, setProjViewMode] = useState<'grid' | 'list'>('grid');
  const [confirmModal, setConfirmModal] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => void;
  } | null>(null);
  const lastConfirmRef = useRef(confirmModal);
  if (confirmModal) lastConfirmRef.current = confirmModal;
  const activeConfirm = confirmModal ?? lastConfirmRef.current;

  const requestDeleteProject = (proj: FlogicProject) => {
    setConfirmModal({
      title: 'Hapus Project',
      message: `Apakah Anda yakin ingin menghapus project "${proj.name || 'Tanpa Nama'}"? Tindakan ini tidak dapat dibatalkan.`,
      confirmLabel: 'Hapus Project',
      onConfirm: () => {
        const next = projects.filter((x) => x.id !== proj.id);
        setProjects(next);
        if (proj.id === activeProject.id && next[0]) setActiveId(next[0].id);
        setConfirmModal(null);
        pushToast(`Project "${proj.name || 'Tanpa Nama'}" berhasil dihapus.`, 'info');
      },
    });
  };

  const requestDeleteFunction = (idx: number, fnName: string) => {
    setConfirmModal({
      title: 'Hapus Fungsi',
      message: `Apakah Anda yakin ingin menghapus fungsi "${fnName}()" beserta seluruh simbol di dalamnya?`,
      confirmLabel: 'Hapus Fungsi',
      onConfirm: () => {
        commitProgram({
          ...program,
          functions: program.functions.filter((_, i) => i !== idx),
        });
        if (safeFnIndex >= idx) setActiveFnIndex(Math.max(0, safeFnIndex - 1));
        setConfirmModal(null);
        pushToast(`Fungsi "${fnName}()" berhasil dihapus.`, 'info');
      },
    });
  };
  const recentProjects = useMemo(() => [...projects].sort((a, b) => b.updatedAt - a.updatedAt), [projects]);
  const [activeFnIndex, setActiveFnIndex] = useState(0);
  const [fnModal, setFnModal] = useState<{ mode: 'create' | 'edit'; index: number; draft: FlowFunction; err: string } | null>(null);

  const currentLayout: WindowLayout =
    !sideOpen
      ? 'chart-only'
      : splitConsole && sideTab !== 'console'
      ? (`${sideTab}-console` as WindowLayout)
      : sideTab;

  const applyWindowLayout = (layout: WindowLayout) => {
    if (layout === 'chart-only') {
      setSideOpen(false);
      setSplitConsole(false);
      return;
    }
    setSideOpen(true);
    if (layout === 'vars-console') {
      setSideTab('vars');
      setSplitConsole(true);
    } else if (layout === 'turtle-console') {
      setSideTab('turtle');
      setSplitConsole(true);
    } else if (layout === 'code-console') {
      setSideTab('code');
      setSplitConsole(true);
    } else {
      setSideTab(layout);
      setSplitConsole(false);
    }
  };
  const [gridType, setGridType] = useState<GridType>('dots');
  const [zoom, setZoom] = useState(1);
  const [zoomDraft, setZoomDraft] = useState('100');
  const [panMode, setPanMode] = useState(false);
  const [spacePan, setSpacePan] = useState(false);
  const [panning, setPanning] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const centerCanvas = (z = zoom) => {
    const el = canvasWrapRef.current;
    const st = stageRef.current;
    if (!el || !st) return;
    el.scrollLeft = Math.max(0, (st.offsetWidth * z - el.clientWidth) / 2);
    // Layar sempit: turunkan sedikit agar simbol Main tidak tertutup tab fungsi.
    el.scrollTop = Math.max(0, (window.innerWidth <= 720 ? 400 : 440) * z);
  };

  useEffect(() => {
    const id = requestAnimationFrame(() => centerCanvas(1));
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [chatMode, setChatMode] = useState(true);
  const [speedMs, setSpeedMs] = useState(260);
  const [ignoreBp, setIgnoreBp] = useState(false);

  const [selectedNode, setSelectedNode] = useState<FlowNode | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [draggingIds, setDraggingIds] = useState<string[]>([]);
  const [justDroppedIds, setJustDroppedIds] = useState<string[]>([]);
  const [dropTarget, setDropTarget] = useState<InsertTarget | null>(null);
  const [insertAt, setInsertAt] = useState<InsertTarget | null>(null);
  const [pickerTab, setPickerTab] = useState<'basic' | 'advanced'>('basic');
  const [symbolQuery, setSymbolQuery] = useState('');
  const [copiedNodes, setCopiedNodes] = useState<FlowNode[]>([]);
  const [marquee, setMarquee] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; items: ContextMenuEntry[] } | null>(null);
  const safeFnIndex = Math.min(activeFnIndex, Math.max(0, program.functions.length - 1));
  const activeFn = program.functions[safeFnIndex] ?? program.functions[0];
  const declaredVars = useMemo(() => {
    const base = collectDeclaredVars(activeFn?.body ?? []);
    const seen = new Set(base.map((v) => v.name));
    const fromParams: DeclaredVarInfo[] = (activeFn?.params ?? [])
      .filter((p) => p.name.trim() && !seen.has(p.name.trim()))
      .map((p) => ({ name: p.name.trim(), varType: p.type, isArray: false }));
    return [...fromParams, ...base];
  }, [activeFn]);

  // Runtime state
  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [waitingInput, setWaitingInput] = useState<string | null>(null);
  const [inputDraft, setInputDraft] = useState('');
  const [activeNodeId, setActiveNodeId] = useState<string | null>(null);
  const [consoleEntries, setConsoleEntries] = useState<ConsoleEntry[]>([]);
  const [vars, setVars] = useState<Record<string, VarEntry>>({});
  const [turtle, setTurtle] = useState<TurtleState>(initialTurtle);

  const runnerRef = useRef<Generator<StepYield, void, string | undefined> | null>(null);
  const envRef = useRef<Record<string, VarEntry>>({});
  const turtleRef = useRef<TurtleState>(initialTurtle());
  const fileInputRef = useRef<HTMLInputElement>(null);
  const consoleBodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = consoleBodyRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [consoleEntries, waitingInput, running, paused]);

  const applyZoom = (next: number) => {
    const clamped = Math.max(0.25, Math.min(2, Number(next.toFixed(3))));
    setZoom(clamped);
    setZoomDraft(String(Math.round(clamped * 100)));
  };

  const startPan = (ev: React.PointerEvent<HTMLDivElement>) => {
    if ((ev.target as HTMLElement).closest('.fl-node, .fl-add-btn, .erd-controls, .fl-bottom-dock, .fl-sel-bar, .fl-fn-bar')) return;
    const el = canvasWrapRef.current;
    if (!el) return;

    if (!panMode && !spacePan && ev.button === 0 && !drawOpen) {
      ev.preventDefault();
      const sx = ev.clientX;
      const sy = ev.clientY;
      const keepPrev = ev.shiftKey || ev.ctrlKey || ev.metaKey;
      const prevIds = keepPrev ? selectedIds : [];
      let dragged = false;

      const onMove = (m: PointerEvent) => {
        if (!dragged && Math.hypot(m.clientX - sx, m.clientY - sy) < 4) return;
        dragged = true;
        const box = { x1: sx, y1: sy, x2: m.clientX, y2: m.clientY };
        setMarquee(box);
        const left = Math.min(box.x1, box.x2);
        const right = Math.max(box.x1, box.x2);
        const top = Math.min(box.y1, box.y2);
        const bottom = Math.max(box.y1, box.y2);
        const hit: string[] = [...prevIds];
        stageRef.current?.querySelectorAll<HTMLElement>('[data-node-id]').forEach((nodeEl) => {
          const r = nodeEl.getBoundingClientRect();
          const nid = nodeEl.dataset.nodeId;
          if (nid && r.right >= left && r.left <= right && r.bottom >= top && r.top <= bottom) {
            if (!hit.includes(nid)) hit.push(nid);
          }
        });
        setSelectedIds(hit);
      };
      const onUp = () => {
        setMarquee(null);
        if (!dragged && !keepPrev) setSelectedIds([]);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      return;
    }

    if (!panMode && !spacePan && ev.button !== 1) return;
    ev.preventDefault();
    const sx = ev.clientX;
    const sy = ev.clientY;
    const sl = el.scrollLeft;
    const st = el.scrollTop;
    setPanning(true);
    const onMove = (e: PointerEvent) => {
      el.scrollLeft = sl - (e.clientX - sx);
      el.scrollTop = st - (e.clientY - sy);
    };
    const onUp = () => {
      setPanning(false);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const commitProgram = (next: FlogicProgram) => {
    setHistory((h) => [...h.slice(-24), program]);
    setFuture([]);
    setProgram(next);
  };

  const undo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setFuture((f) => [program, ...f]);
    setHistory((h) => h.slice(0, -1));
    setProgram(prev);
    pushToast('Perubahan dibatalkan (Undo).', 'info');
  };

  const redo = () => {
    if (future.length === 0) return;
    const next = future[0];
    setHistory((h) => [...h, program]);
    setFuture((f) => f.slice(1));
    setProgram(next);
    pushToast('Perubahan diulang (Redo).', 'info');
  };

  const pushConsole = (kind: ConsoleEntry['kind'], text: string) => {
    setConsoleEntries((prev) => [...prev, { id: `${Date.now()}_${Math.random()}`, kind, text }]);
  };

  const stopExecution = (withSfx = false) => {
    if (withSfx && runnerRef.current) playSfx('stop', sfxEnabled);
    runnerRef.current = null;
    setRunning(false);
    setPaused(false);
    setWaitingInput(null);
    setActiveNodeId(null);
  };

  const startExecution = (autoRun: boolean) => {
    envRef.current = {};
    traceRef.current = [];
    prevSnapRef.current = {};
    extraDelayRef.current = 0;
    setTrace([]);
    setTraceIndex(null);
    turtleRef.current = initialTurtle();
    setVars({});
    setTurtle(turtleRef.current);
    setConsoleEntries([{ id: 'start', kind: 'info', text: `Menjalankan "${program.name}"...` }]);
    runnerRef.current = createRunner(program, envRef.current, turtleRef.current, ignoreBp);
    setPaused(!autoRun);
    setRunning(true);
    setWaitingInput(null);
    playSfx('start', sfxEnabled);
    if (!autoRun) advanceOne();
  };

  const advanceOne = (inputVal?: string) => {
    const gen = runnerRef.current;
    if (!gen) return;
    try {
      const res = gen.next(inputVal);
      setVars(structuredClone(envRef.current));
      setTurtle(structuredClone(turtleRef.current));

      if (res.done) {
        pushConsole('info', 'Program selesai.');
        playSfx('done', sfxEnabled);
        pushToast('Program selesai dijalankan.', 'ok');
        stopExecution();
        return;
      }
      const ev = res.value;
      if (ev.type === 'step') {
        setActiveNodeId(ev.nodeId);
        playSfx('step', sfxEnabled);
        if (traceRef.current.length < 3000) {
          const snap = snapshotVars(envRef.current);
          const prev = prevSnapRef.current;
          const changed = Object.keys(snap).filter((k) => prev[k] !== snap[k]);
          const flat = flattenForLabel(program, ev.nodeId);
          traceRef.current = [...traceRef.current, { n: traceRef.current.length + 1, nodeId: ev.nodeId, label: flat, vars: snap, changed }];
          prevSnapRef.current = snap;
          setTrace(traceRef.current);
        }
      } else if (ev.type === 'delay') {
        setActiveNodeId(ev.nodeId);
        pushConsole('info', `Delay ${ev.ms} ms${ev.ms > 3000 ? ' (dipersingkat menjadi 3 detik saat simulasi)' : ''}`);
        extraDelayRef.current = Math.min(ev.ms, 3000);
      } else if (ev.type === 'output') {
        setActiveNodeId(ev.nodeId);
        pushConsole('output', ev.text);
        playSfx('output', sfxEnabled);
      } else if (ev.type === 'input') {
        setActiveNodeId(ev.nodeId);
        setWaitingInput(ev.target);
        setPaused(true);
        setSideTab('console');
        setSideOpen(true);
        playSfx('input', sfxEnabled);
      } else if (ev.type === 'breakpoint') {
        setActiveNodeId(ev.nodeId);
        setPaused(true);
        pushConsole('info', 'Dijeda pada Breakpoint.');
        playSfx('breakpoint', sfxEnabled);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      pushConsole('error', msg);
      playSfx('error', sfxEnabled);
      pushToast(msg, 'bad');
      stopExecution();
    }
  };

  useEffect(() => {
    if (!minimapOpen) return;
    const wrap = canvasWrapRef.current;
    const stage = stageRef.current;
    if (!wrap || !stage) return;

    const update = () => {
      const sRect = stage.getBoundingClientRect();
      const canvasEl = stage.querySelector('.fl-canvas') as HTMLElement | null;
      const items: { x: number; y: number; w: number; h: number; fill: string; selected?: boolean; running?: boolean }[] = [];
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;

      stage.querySelectorAll<HTMLElement>('.fl-node, .fl-terminal-node').forEach((el) => {
        const r = el.getBoundingClientRect();
        const x = (r.left - sRect.left) / zoom;
        const y = (r.top - sRect.top) / zoom;
        const w = Math.max(16, r.width / zoom);
        const h = Math.max(10, r.height / zoom);
        let fill = '#475569';
        if (el.classList.contains('fl-sym-input')) fill = '#2563eb';
        else if (el.classList.contains('fl-sym-output') || el.classList.contains('fl-sym-turtle-green')) fill = '#16a34a';
        else if (el.classList.contains('fl-sym-declare') || el.classList.contains('fl-sym-assign') || el.classList.contains('fl-sym-turtle-yellow')) fill = '#ca8a04';
        else if (el.classList.contains('fl-sym-if')) fill = '#e11d48';
        else if (el.classList.contains('fl-sym-loop')) fill = '#ea580c';
        else if (el.classList.contains('fl-sym-bp')) fill = '#dc2626';
        else if (el.classList.contains('fl-sym-call')) fill = '#7c3aed';
        else if (el.classList.contains('fl-sym-file')) fill = '#0f766e';
        else if (el.classList.contains('fl-sym-adv-conn')) fill = '#4338ca';
        else if (el.classList.contains('fl-sym-adv-proc')) fill = '#0369a1';
        else if (el.classList.contains('fl-sym-adv-data')) fill = '#0e7490';
        items.push({
          x,
          y,
          w,
          h,
          fill,
          selected: el.classList.contains('is-selected'),
          running: el.classList.contains('is-running'),
        });
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x + w > maxX) maxX = x + w;
        if (y + h > maxY) maxY = y + h;
      });

      const vpX = wrap.scrollLeft / zoom;
      const vpY = wrap.scrollTop / zoom;
      const vpW = wrap.clientWidth / zoom;
      const vpH = wrap.clientHeight / zoom;

      if (!Number.isFinite(minX) && canvasEl) {
        minX = 900;
        minY = 480;
        maxX = 1140;
        maxY = 720;
      }
      const pad = 120;
      const vbX = Math.min(minX - pad, vpX - 40);
      const vbY = Math.min(minY - pad, vpY - 40);
      const vbRight = Math.max(maxX + pad, vpX + vpW + 40);
      const vbBottom = Math.max(maxY + pad, vpY + vpH + 40);

      setMinimapData({
        vbX,
        vbY,
        vbW: Math.max(200, vbRight - vbX),
        vbH: Math.max(140, vbBottom - vbY),
        vpX,
        vpY,
        vpW,
        vpH,
        boxes: items,
      });
    };

    const raf = requestAnimationFrame(update);
    wrap.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      cancelAnimationFrame(raf);
      wrap.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [minimapOpen, program, zoom, safeFnIndex, sideOpen, selectedIds, activeNodeId]);

  useEffect(() => {
    const el = canvasWrapRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const clampedDy = Math.max(-36, Math.min(36, dy));
        const factor = Math.exp(-clampedDy * 0.0022);
        setZoom((z) => {
          const next = Math.max(0.25, Math.min(2, Number((z * factor).toFixed(3))));
          setZoomDraft(String(Math.round(next * 100)));
          return next;
        });
      } else if (e.shiftKey && Math.abs(dy) > 0) {
        e.preventDefault();
        el.scrollLeft += dy * 0.6;
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  useEffect(() => {
    const isTyping = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (searchOpen) setSearchOpen(false);
        else if (shortcutsOpen) setShortcutsOpen(false);
        else if (insertAt) setInsertAt(null);
        else if (selectedNode) setSelectedNode(null);
        else if (selectedIds.length > 0) setSelectedIds([]);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setSearchOpen((o) => !o);
        return;
      }
      if (isTyping(e.target)) return;

      const mod = e.ctrlKey || e.metaKey;
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIds.length > 0) {
        e.preventDefault();
        const idSet = new Set(selectedIds);
        const count = selectedIds.length;
        commitProgram({
          ...program,
          functions: program.functions.map((f, idx) =>
            idx === safeFnIndex ? { ...f, body: deleteNodesInTree(f.body, idSet) } : f
          ),
        });
        setSelectedIds([]);
        pushToast(`${count} simbol berhasil dihapus.`, 'info');
        return;
      }
      if (mod && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        const all = collectAllNodeIds(activeFn?.body ?? []);
        setSelectedIds(all);
        if (all.length > 0) pushToast(`${all.length} simbol dipilih.`, 'info');
        return;
      }
      if (mod && e.key.toLowerCase() === 'c' && selectedIds.length > 0) {
        e.preventDefault();
        const picked = collectNodesByIds(activeFn?.body ?? [], new Set(selectedIds));
        if (picked.length > 0) {
          setCopiedNodes(picked.map((n) => structuredClone(n)));
          pushToast(`${picked.length} simbol disalin.`, 'info');
        }
        return;
      }
      if (mod && e.key.toLowerCase() === 'v' && copiedNodes.length > 0) {
        e.preventDefault();
        const clones = copiedNodes.map((n) => cloneNodeFresh(n));
        const anchorId = selectedIds[selectedIds.length - 1];
        commitProgram({
          ...program,
          functions: program.functions.map((f, idx) =>
            idx === safeFnIndex
              ? {
                  ...f,
                  body: anchorId ? insertManyAfterIdInTree(f.body, anchorId, clones) : [...f.body, ...clones],
                }
              : f
          ),
        });
        setSelectedIds(clones.map((c) => c.id));
        pushToast(`${clones.length} simbol berhasil ditempel.`, 'ok');
        return;
      }
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        setSpacePan(true);
        return;
      }
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
        return;
      }
      if (mod && e.key === 'Enter') {
        e.preventDefault();
        if (!running) startExecution(true);
        else if (paused) setPaused(false);
        else setPaused(true);
        return;
      }
      if (e.key === 'F5') {
        e.preventDefault();
        if (e.shiftKey) stopExecution(true);
        else if (!running) startExecution(true);
        else setPaused((p) => !p);
        return;
      }
      if (e.key === 'F10') {
        e.preventDefault();
        if (!running) startExecution(false);
        else if (paused && !waitingInput) advanceOne();
        return;
      }
      if (mod) {
        if (e.key === '=' || e.key === '+') { e.preventDefault(); applyZoom(zoom + 0.1); }
        else if (e.key === '-') { e.preventDefault(); applyZoom(zoom - 0.1); }
        else if (e.key === '0') { e.preventDefault(); applyZoom(1); }
        return;
      }
      const k = e.key.toLowerCase();
      if (k === 'v') {
        setPanMode(false);
        setDrawOpen(false);
      } else if (k === 'h') {
        setPanMode((p) => !p);
        setDrawOpen(false);
      } else if (k === 'g') setGridType((g) => (g === 'dots' ? 'lines' : g === 'lines' ? 'none' : 'dots'));
      else if (k === 'b') setSideOpen((o) => !o);
      else if (k === '1' || k === '2' || k === '3' || k === '4') {
        const tabMap: Record<string, SideTab> = { '1': 'console', '2': 'vars', '3': 'code', '4': 'turtle' };
        const targetTab = tabMap[k];
        if (sideOpen && sideTab === targetTab && !splitConsole) setSideOpen(false);
        else {
          setSideTab(targetTab);
          setSplitConsole(false);
          setSideOpen(true);
        }
      } else if (k === '5') toggleNoteRef.current();
      else if (k === 'l') setLayoutModalOpen((o) => !o);
      else if (k === 'd') setDrawOpen((d) => !d);
      else if (k === 'm') setMinimapOpen((m) => !m);
      else if (e.key === '=' || e.key === '+') applyZoom(zoom + 0.1);
      else if (e.key === '-') applyZoom(zoom - 0.1);
      else if (e.key === '0') applyZoom(1);
      else if (e.key === '?') setShortcutsOpen((o) => !o);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePan(false);
    };
    const onBlur = () => setSpacePan(false);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  });

  useEffect(() => {
    if (!running || paused || waitingInput) return;
    const wait = speedMs + extraDelayRef.current;
    extraDelayRef.current = 0;
    const t = window.setTimeout(() => advanceOne(), wait);
    return () => window.clearTimeout(t);
  });

  const submitInput = (e: React.FormEvent) => {
    e.preventDefault();
    if (!waitingInput) return;
    const val = inputDraft;
    setInputDraft('');
    setWaitingInput(null);
    pushConsole('input', val);
    setPaused(false);
    advanceOne(val);
  };

  const codeLines = useMemo(() => generateCode(program, codeLang), [program, codeLang]);

  const lintIssues = useMemo(() => lintProgram(program), [program]);

  const jumpToNode = (fnIndex: number, nodeId: string | undefined) => {
    setActiveFnIndex(fnIndex);
    if (!nodeId) return;
    setSelectedIds([nodeId]);
    window.setTimeout(() => {
      const el = document.querySelector<HTMLElement>(`[data-node-id="${nodeId}"]`);
      if (!el) return;
      el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' });
      el.classList.remove('fl-flash');
      void el.offsetWidth;
      el.classList.add('fl-flash');
      window.setTimeout(() => el.classList.remove('fl-flash'), 1600);
    }, 60);
  };
  const jumpToIssue = (i: LintIssue) => jumpToNode(i.fnIndex, i.nodeId);
  const jumpToFlat = (f: FlatNode) => {
    setSearchOpen(false);
    jumpToNode(f.fnIndex, f.node.id);
  };

  const selectTrace = (i: number | null) => {
    setTraceIndex(i);
    const idx = i === null ? traceRef.current.length - 1 : i;
    const t = traceRef.current[idx];
    if (!t) return;
    if (i !== null && running) setPaused(true);
    setActiveNodeId(t.nodeId);
  };

  const handleFilePick = (file: File) => {
    setImportErr('');
    if (file.size > 10 * 1024 * 1024) {
      setImportErr('Ukuran file melebihi batas 10MB.');
      return;
    }
    const ext = file.name.split('.').pop()?.toUpperCase() || 'FILE';
    file.text().then((text) => setImportFile({ name: file.name, size: file.size, ext, text }));
  };

  const confirmImport = () => {
    if (!importFile) return;
    let parsed: FlogicProgram | null = null;
    try {
      if (importFile.ext === 'JSON') {
        const obj = JSON.parse(importFile.text);
        if (obj && Array.isArray(obj.functions)) parsed = obj as FlogicProgram;
      } else {
        parsed = xmlToProgram(importFile.text);
      }
    } catch {
      parsed = null;
    }
    if (!parsed) {
      setImportErr('Format file tidak valid. Pastikan file JSON, FPRG, atau XML Flogic.');
      return;
    }
    const baseName = parsed.name || importFile.name.replace(/\.(json|fprg|xml)$/i, '');
    createProject(parsed, baseName);
    setImportFile(null);
    setImportErr('');
    setImportOpen(false);
  };

  const showExportToast = (msg: string) => {
    setExportFeedback(msg);
    window.setTimeout(() => setExportFeedback(''), 2500);
  };

  const fileSlug = activeProject.name.toLowerCase().replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'flogic_program';

  const shareViaLink = async () => {
    const json = JSON.stringify(program);
    const b64 = btoa(unescape(encodeURIComponent(json)));
    const url = `${window.location.origin}${window.location.pathname}#flogic?p=${encodeURIComponent(b64)}`;
    await navigator.clipboard.writeText(url);
    showExportToast('Link program disalin ke clipboard!');
  };

  const copyFlowImage = async () => {
    try {
      const { svg, width, height } = programToFlowSvg(program);
      const blob = await svgToPngBlob(svg, width, height);
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      showExportToast('Gambar flowchart disalin ke clipboard!');
    } catch {
      showExportToast('Browser tidak mendukung salin gambar otomatis. Gunakan Download PNG.');
    }
  };

  const downloadFlowPng = async () => {
    const { svg, width, height } = programToFlowSvg(program);
    const blob = await svgToPngBlob(svg, width, height);
    if (await saveBlob(`${fileSlug}.png`, blob)) showExportToast('PNG berhasil diunduh.');
  };

  const copyMermaid = async () => {
    try {
      await navigator.clipboard.writeText(programToMermaidMarkdown(program));
      showExportToast('Kode Mermaid disalin (siap tempel ke README/Markdown).');
    } catch {
      showExportToast('Gagal menyalin. Gunakan Unduh .mmd.');
    }
  };

  const downloadMermaid = () => {
    downloadText(`${fileSlug}.mmd`, programToMermaid(program) + '\n', 'text/plain');
    showExportToast('File Mermaid (.mmd) berhasil diunduh.');
  };

  const downloadSource = () => {
    const f = sourceFileFor(program, codeLang, fileSlug);
    downloadText(f.filename, f.content, 'text/plain');
    showExportToast(`${f.filename} berhasil diunduh.`);
  };

  const printReport = () => {
    try {
      // WebKit (macOS/Linux) pada aplikasi desktop tidak selalu membuka dialog cetak dari iframe:
      // simpan laporan sebagai HTML (buka di browser → Cetak → Simpan sebagai PDF).
      if (IS_APP && !/windows/i.test(navigator.userAgent)) {
        void saveText(`${fileSlug}-laporan.html`, buildReportHtml(program, codeLang), 'text/html').then((ok) => {
          if (ok) showExportToast('Laporan HTML disimpan — buka lalu Cetak → Simpan sebagai PDF.');
        });
        return;
      }
      printProgramReport(program, codeLang);
      showExportToast('Dialog cetak dibuka — pilih "Simpan sebagai PDF".');
    } catch {
      showExportToast('Gagal membuka dialog cetak.');
    }
  };

  const downloadFlowSvg = () => {
    const { svg } = programToFlowSvg(program);
    downloadText(`${fileSlug}.svg`, svg, 'image/svg+xml');
    showExportToast('SVG berhasil diunduh.');
  };

  const downloadAppArtifact = async (filename: string, label: string, tryPwa = false) => {
    if (tryPwa && installPrompt) {
      await installPrompt.prompt();
      setInstallPrompt(null);
      setAppFeedback(`Instalasi PWA untuk ${label} dimulai.`);
      return;
    }
    const url = window.location.href;
    if (filename.endsWith('.bat')) {
      downloadText(filename, `@echo off\r\nstart "" "${url}"\r\n`, 'text/plain');
    } else if (filename.endsWith('.command')) {
      downloadText(filename, `#!/bin/bash\nopen "${url}"\n`, 'text/plain');
    } else if (filename.endsWith('.desktop')) {
      downloadText(
        filename,
        `[Desktop Entry]\nType=Application\nName=Flogic\nExec=xdg-open "${url}"\nTerminal=false\nCategories=Development;Education;\n`,
        'text/plain'
      );
    } else {
      const html = `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${url}"><title>Flogic — ${label}</title></head><body>Membuka Flogic (${label})...</body></html>`;
      downloadText(filename, html, 'text/html');
    }
    setAppFeedback(`${label} (${filename}) berhasil diunduh.`);
  };

  return (
    <div className="wb fl-page">
      <header className="wb-header">
        <div className="wb-header-inner">
          <div className="wb-header-left">
            {IS_APP ? (
              <span className="fl-brand-mark" title="Flogic">
                <img src={BRAND.flogic.icon} alt="Flogic" width={28} height={28} />
              </span>
            ) : (
              <a className="fl-brand-mark" href="#" title="Flogic">
                <img src={BRAND.flogic.icon} alt="Flogic" width={28} height={28} />
              </a>
            )}
            <div ref={menuRef} className="fl-menu-wrap">
              <Tooltip label="Menu Flogic" side="bottom" disabled={menuOpen}>
                <button
                  type="button"
                  className={`fl-hamb-btn ${menuOpen ? 'is-open' : ''}`}
                  aria-label="Menu Flogic"
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((o) => !o)}
                >
                  <Menu size={16} />
                </button>
              </Tooltip>
              {menuOpen && (
                <div className="fl-hamb-menu" role="menu">
                  {!IS_APP && (
                    <>
                      <a className="fl-hamb-item" href="#" onClick={() => setMenuOpen(false)}>
                        <Home size={14} />
                        <span>Beranda</span>
                      </a>
                      <div className="fl-proj-menu-sep" />
                    </>
                  )}
                  <button
                    type="button"
                    className="fl-hamb-item"
                    onClick={() => {
                      setMenuOpen(false);
                      setImportFile(null);
                      setImportErr('');
                      setImportOpen(true);
                    }}
                  >
                    <Upload size={14} />
                    <span>Import</span>
                  </button>
                  <button
                    type="button"
                    className="fl-hamb-item"
                    onClick={() => {
                      setMenuOpen(false);
                      setExportFeedback('');
                      setExportOpen(true);
                    }}
                  >
                    <Download size={14} />
                    <span>Export</span>
                  </button>
                  <div className="fl-proj-menu-sep" />
                  <button type="button" className="fl-hamb-item" onClick={() => setTplOpen((t) => !t)}>
                    <LayoutGrid size={14} />
                    <span>Contoh (Template)</span>
                    <ChevronRight size={13} className={`fl-hamb-arrow ${tplOpen ? 'is-open' : ''}`} />
                  </button>
                  {tplOpen && (
                    <div className="fl-hamb-sub">
                      {FLOGIC_PRESETS.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          className="fl-hamb-sub-item"
                          onClick={() => {
                            createProject(structuredClone(p.program), p.label);
                            setMenuOpen(false);
                          }}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="fl-proj-menu-sep" />
                  <button
                    type="button"
                    className="fl-hamb-item"
                    onClick={() => {
                      const next = !ignoreBp;
                      setIgnoreBp(next);
                      pushToast(next ? 'Breakpoint dinonaktifkan.' : 'Breakpoint diaktifkan.', 'info');
                    }}
                  >
                    <Bug size={14} />
                    <span>{ignoreBp ? 'Breakpoint: Off' : 'Breakpoint: On'}</span>
                  </button>
                  <button
                    type="button"
                    className="fl-hamb-item"
                    onClick={() => {
                      commitProgram({
                        ...program,
                        functions: program.functions.map((f, idx) =>
                          idx === safeFnIndex ? { ...f, body: deleteNodeInTree(f.body, '', 'Breakpoint') } : f
                        ),
                      });
                      setMenuOpen(false);
                      pushToast('Semua breakpoint berhasil dihapus.', 'info');
                    }}
                  >
                    <Trash2 size={14} />
                    <span>Clear BP</span>
                  </button>
                  <div className="fl-proj-menu-sep" />
                  <button
                    type="button"
                    className="fl-hamb-item"
                    onClick={() => {
                      setMenuOpen(false);
                      setLayoutModalOpen(true);
                    }}
                  >
                    <LayoutGrid size={14} />
                    <span>Layout Windows</span>
                  </button>
                  {!IS_APP && (
                  <button
                    type="button"
                    className="fl-hamb-item"
                    onClick={() => {
                      setMenuOpen(false);
                      setAppFeedback('');
                      setAppModalOpen(true);
                    }}
                  >
                    {isMobileDevice ? <Smartphone size={14} /> : <MonitorDown size={14} />}
                    <span>Download App</span>
                  </button>
                  )}
                </div>
              )}
            </div>
            <div className="fl-exec-bar" aria-label="Kontrol eksekusi program">
              {!running || paused ? (
                <Tooltip label={running && paused ? 'Lanjutkan' : 'Jalankan'} shortcut="F5" side="bottom">
                  <button
                    type="button"
                    className="btn-run"
                    onClick={() => {
                      if (running && paused && !waitingInput) setPaused(false);
                      else startExecution(true);
                    }}
                  >
                    <Play size={14} />Run
                  </button>
                </Tooltip>
              ) : (
                <Tooltip label="Jeda eksekusi" shortcut="F5" side="bottom">
                  <button type="button" className="btn-solution" onClick={() => setPaused(true)}>
                    <Pause size={14} />Pause
                  </button>
                </Tooltip>
              )}
              <Tooltip label="Step satu simbol" shortcut="F10" side="bottom">
                <button
                  type="button"
                  onClick={() => {
                    if (!running) startExecution(false);
                    else if (!waitingInput) advanceOne();
                  }}
                >
                  <SkipForward size={14} />Step
                </button>
              </Tooltip>
              <Tooltip label="Hentikan" shortcut="Shift+F5" side="bottom">
                <button type="button" className="btn-stop" disabled={!running} onClick={() => stopExecution(true)}>
                  <Square size={14} />Stop
                </button>
              </Tooltip>
              <CustomSelect
                size="sm"
                ariaLabel="Kecepatan"
                value={String(speedMs)}
                onChange={(v) => setSpeedMs(Number(v))}
                options={[
                  { value: '600', label: 'Lambat' },
                  { value: '260', label: 'Normal' },
                  { value: '60', label: 'Cepat' },
                ]}
              />
            </div>
          </div>

          <div ref={projMenuRef} className="fl-proj-wrap fl-proj-center">
            <Tooltip label="Daftar Project (Autosave)" side="bottom" disabled={projectsOpen}>
              <button
                type="button"
                className={`fl-proj-btn ${projectsOpen ? 'is-open' : ''}`}
                aria-expanded={projectsOpen}
                onClick={() => setProjectsOpen((o) => !o)}
              >
              <span className="fl-proj-name">{activeProject.name}</span>
              <svg viewBox="0 0 24 24" width={14} height={14} fill="none" aria-hidden="true">
                <path
                  d="M5.70711 16.1359C5.31659 16.5264 5.31659 17.1596 5.70711 17.5501L10.5993 22.4375C11.3805 23.2179 12.6463 23.2176 13.4271 22.4369L18.3174 17.5465C18.708 17.156 18.708 16.5228 18.3174 16.1323C17.9269 15.7418 17.2937 15.7418 16.9032 16.1323L12.7176 20.3179C12.3271 20.7085 11.6939 20.7085 11.3034 20.3179L7.12132 16.1359C6.7308 15.7454 6.09763 15.7454 5.70711 16.1359Z"
                  fill="currentColor"
                />
                <path
                  d="M18.3174 7.88675C18.708 7.49623 18.708 6.86307 18.3174 6.47254L13.4252 1.58509C12.644 0.804698 11.3783 0.805008 10.5975 1.58579L5.70711 6.47615C5.31658 6.86667 5.31658 7.49984 5.70711 7.89036C6.09763 8.28089 6.7308 8.28089 7.12132 7.89036L11.307 3.70472C11.6975 3.31419 12.3307 3.31419 12.7212 3.70472L16.9032 7.88675C17.2937 8.27728 17.9269 8.27728 18.3174 7.88675Z"
                  fill="currentColor"
                />
              </svg>
              </button>
            </Tooltip>
            {projectsOpen && (
              <div className="fl-proj-menu" role="menu">
                <button
                  type="button"
                  className="fl-proj-new-opt"
                  onClick={() => {
                    setProjectsOpen(false);
                    setNewProjName('');
                    setNewProjOpen(true);
                  }}
                >
                  <Plus size={14} />
                  <span>New Project</span>
                </button>
                <button
                  type="button"
                  className="fl-proj-new-opt"
                  onClick={() => {
                    setProjectsOpen(false);
                    setTemplateModalOpen(true);
                  }}
                >
                  <LayoutGrid size={14} />
                  <span>Pilih Template</span>
                </button>
                <div className="fl-proj-menu-sep" />
                <div style={{ padding: '2px 8px', fontSize: 10.5, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '.05em' }}>
                  Terakhir Dibuka
                </div>
                <div className="fl-proj-menu-list">
                  {recentProjects.slice(0, 3).map((p) => (
                    <div key={p.id} className={`fl-proj-menu-row ${p.id === activeProject.id ? 'is-active' : ''}`}>
                      <button type="button" className="fl-proj-menu-item" onClick={() => switchProject(p.id)}>
                        <FileCode size={14} />
                        <div>
                          <b>{p.name || 'Tanpa Nama'}</b>
                          <span>{new Date(p.updatedAt).toLocaleString('id-ID')}</span>
                        </div>
                        {p.id === activeProject.id && <Check size={13} className="fl-proj-chk" />}
                      </button>
                      {projects.length > 1 && (
                        <Tooltip label="Hapus project" side="top">
                          <button
                            type="button"
                            className="fl-proj-del"
                            onClick={(e) => {
                              e.stopPropagation();
                              requestDeleteProject(p);
                            }}
                          >
                            <Trash2 size={13} />
                          </button>
                        </Tooltip>
                      )}
                    </div>
                  ))}
                </div>
                <div className="fl-proj-menu-sep" />
                <button
                  type="button"
                  className="fl-proj-new-opt"
                  onClick={() => {
                    setProjectsOpen(false);
                    setProjectQuery('');
                    setAllProjectsOpen(true);
                  }}
                >
                  <FileCode size={14} />
                  <span>Lihat Semua Project ({projects.length})</span>
                </button>
              </div>
            )}
          </div>

          <div className="wb-header-right fl-toolbar">
            <LintBadge issues={lintIssues} open={lintOpen} onToggle={() => setLintOpen((o) => !o)} />
            <Tooltip label="Cari simbol" shortcut="Ctrl+F" side="bottom">
              <button type="button" aria-label="Cari simbol" onClick={() => setSearchOpen(true)}>
                <Search size={14} />
              </button>
            </Tooltip>
            <Tooltip label="Execution timeline" side="bottom">
              <button type="button" className={timelineOpen ? 'on' : ''} aria-label="Execution timeline" onClick={() => setTimelineOpen((o) => !o)}>
                <History size={14} />
              </button>
            </Tooltip>
            <Tooltip label="Test case" side="bottom">
              <button type="button" aria-label="Test case" onClick={() => setTestsOpen(true)}>
                <FlaskConical size={14} />
              </button>
            </Tooltip>
            <Tooltip label={noteOpen ? 'Tutup Catatan' : 'Catatan project'} shortcut="5" side="bottom">
              <button
                type="button"
                className={noteOpen ? 'on' : ''}
                aria-label="Catatan project"
                aria-pressed={noteOpen}
                onClick={() => updateNote({ open: !noteOpen })}
              >
                <StickyNote size={14} />
                <span>Catatan</span>
              </button>
            </Tooltip>
            <CustomSelect
              size="sm"
              ariaLabel="Gaya flowchart"
              value={flowStyle}
              onChange={(v) => setFlowStyle(v as FlowStyle)}
              options={[
                { value: 'classic', label: 'Classic' },
                { value: 'ibm', label: 'IBM' },
                { value: 'sdl', label: 'SDL' },
              ]}
            />
            <Tooltip label={sfxEnabled ? 'Matikan SFX' : 'Nyalakan SFX'} side="bottom">
              <button
                type="button"
                className={sfxEnabled ? 'on' : ''}
                aria-label={sfxEnabled ? 'Matikan SFX' : 'Nyalakan SFX'}
                onClick={() => {
                  const next = !sfxEnabled;
                  setSfxEnabled(next);
                  try {
                    localStorage.setItem('flogic-sfx-enabled', String(next));
                  } catch {
                    // ignore storage error
                  }
                  if (next) playSfx('start', true);
                }}
              >
                {sfxEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
              </button>
            </Tooltip>
            <Tooltip label="Pintasan" shortcut="?" side="bottom">
              <button
                type="button"
                className={shortcutsOpen ? 'on' : ''}
                aria-label="Pintasan keyboard, mouse &amp; trackpad"
                onClick={() => setShortcutsOpen((o) => !o)}
              >
                <HelpCircle size={15} />
              </button>
            </Tooltip>
          </div>
        </div>
      </header>

      <main className={`fl-workspace ${sideOpen ? '' : 'side-closed'}`.trim()}>
        <div className="fl-editor-shell">
          <div ref={fnMenuRef} className="fl-fn-bar" aria-label="Fungsi program">
            <div className="fl-fn-drop">
              <button
                type="button"
                className="fl-fn-btn on"
                aria-expanded={fnMenuOpen}
                onClick={() => setFnMenuOpen((o) => !o)}
              >
                <span style={{ maxWidth: 165, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {activeFn.name}({activeFn.params.map((p) => p.name).join(', ')})
                </span>
                {program.functions.length > 1 && <span className="fl-fn-count">{program.functions.length}</span>}
                <ChevronDown size={13} />
              </button>
              {fnMenuOpen && (
                <div className="fl-fn-menu" role="menu">
                  <div className="fl-fn-menu-list">
                    {program.functions.map((fn, idx) => (
                      <div key={`${fn.name}_${idx}`} className={`fl-fn-menu-row ${idx === safeFnIndex ? 'is-active' : ''}`}>
                        <button
                          type="button"
                          className="fl-fn-menu-item"
                          onClick={() => {
                            setActiveFnIndex(idx);
                            setSelectedNode(null);
                            setSelectedIds([]);
                            setInsertAt(null);
                            setFnMenuOpen(false);
                          }}
                        >
                          <span>{fn.name}({fn.params.map((p) => p.name).join(', ')})</span>
                          {idx === safeFnIndex && <Check size={13} className="fl-proj-chk" />}
                        </button>
                        {idx > 0 && (
                          <>
                            <Tooltip label="Edit fungsi" side="top">
                              <button
                                type="button"
                                className="fl-fn-del"
                                onClick={() => {
                                  setFnMenuOpen(false);
                                  setFnModal({ mode: 'edit', index: idx, draft: structuredClone(fn), err: '' });
                                }}
                              >
                                <Pencil size={11} />
                              </button>
                            </Tooltip>
                            <Tooltip label="Hapus fungsi" side="top">
                              <button
                                type="button"
                                className="fl-fn-del"
                                onClick={() => {
                                  setFnMenuOpen(false);
                                  requestDeleteFunction(idx, fn.name);
                                }}
                              >
                                <X size={11} />
                              </button>
                            </Tooltip>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            {safeFnIndex > 0 && (
              <Tooltip label="Edit fungsi aktif" side="bottom">
                <button
                  type="button"
                  className="fl-fn-del"
                  onClick={() => setFnModal({ mode: 'edit', index: safeFnIndex, draft: structuredClone(activeFn), err: '' })}
                >
                  <Pencil size={12} />
                </button>
              </Tooltip>
            )}
            <Tooltip label="Tambah fungsi buatan baru" side="bottom">
              <button
                type="button"
                className="fl-fn-btn"
                onClick={() => {
                  setFnMenuOpen(false);
                  setFnModal({
                    mode: 'create',
                    index: program.functions.length,
                    draft: { name: `fungsi${program.functions.length}`, params: [], body: [] },
                    err: '',
                  });
                }}
              >
                <Plus size={12} /> Fungsi
              </button>
            </Tooltip>
          </div>
          <div
            ref={canvasWrapRef}
            className={`fl-editor-pane grid-${gridType} ${panMode || spacePan ? 'is-pan-mode' : ''} ${panning ? 'is-panning' : ''}`.trim()}
            onPointerDown={startPan}
            onContextMenu={(e) => {
              e.preventDefault();
              let dropIdx = activeFn?.body.length ?? 0;
              const steps = stageRef.current?.querySelectorAll('.fl-canvas > .fl-branch > .fl-list > .fl-step');
              if (steps && steps.length > 0) {
                dropIdx = steps.length;
                for (let si = 0; si < steps.length; si++) {
                  const r = steps[si].getBoundingClientRect();
                  if (e.clientY < r.top + r.height / 2) {
                    dropIdx = si;
                    break;
                  }
                }
              }
              setCtxMenu({
                x: e.clientX,
                y: e.clientY,
                items: [
                  {
                    id: 'ctx-cursor',
                    label: 'Kursor / Pilih',
                    icon: <MousePointer2 size={14} />,
                    shortcut: 'V',
                    onSelect: () => { setPanMode(false); setDrawOpen(false); },
                  },
                  {
                    id: 'ctx-pan',
                    label: 'Pan / Geser Kanvas',
                    icon: <Hand size={14} />,
                    shortcut: 'H',
                    onSelect: () => { setPanMode(true); setDrawOpen(false); },
                  },
                  { type: 'separator', id: 'ctx-sep-1' },
                  {
                    id: 'ctx-add-here',
                    label: 'Tambah Simbol di Sini',
                    icon: <Plus size={14} />,
                    onSelect: () => setInsertAt({ parentId: null, branch: 'body', index: dropIdx }),
                  },
                  {
                    id: 'ctx-paste-here',
                    label: copiedNodes.length > 1 ? `Tempel ${copiedNodes.length} Simbol di Sini` : 'Tempel Simbol di Sini',
                    icon: <ClipboardPaste size={14} />,
                    disabled: copiedNodes.length === 0,
                    onSelect: () => {
                      if (copiedNodes.length === 0) return;
                      const clones = copiedNodes.map((n) => cloneNodeFresh(n));
                      commitProgram({
                        ...program,
                        functions: program.functions.map((f, idx) =>
                          idx === safeFnIndex
                            ? { ...f, body: insertManyAtTarget(f.body, { parentId: null, branch: 'body', index: dropIdx }, clones) }
                            : f
                        ),
                      });
                      setSelectedIds(clones.map((c) => c.id));
                    },
                  },
                  { type: 'separator', id: 'ctx-sep-2' },
                  {
                    id: 'ctx-zoom-in',
                    label: 'Zoom In',
                    icon: <Plus size={14} />,
                    shortcut: '+',
                    onSelect: () => applyZoom(zoom + 0.1),
                  },
                  {
                    id: 'ctx-zoom-out',
                    label: 'Zoom Out',
                    icon: <Minus size={14} />,
                    shortcut: '-',
                    onSelect: () => applyZoom(zoom - 0.1),
                  },
                  {
                    id: 'ctx-reset-zoom',
                    label: 'Reset Zoom 100%',
                    icon: <Maximize2 size={14} />,
                    shortcut: '0',
                    onSelect: () => {
                      applyZoom(1);
                      requestAnimationFrame(() => centerCanvas(1));
                    },
                  },
                  {
                    id: 'ctx-grid',
                    label: 'Ganti Latar Kanvas',
                    icon: <Grid3X3 size={14} />,
                    shortcut: 'G',
                    onSelect: () => setGridType((g) => (g === 'dots' ? 'lines' : g === 'lines' ? 'none' : 'dots')),
                  },
                  {
                    id: 'ctx-layout',
                    label: 'Layout Windows',
                    icon: <LayoutGrid size={14} />,
                    shortcut: 'L',
                    onSelect: () => setLayoutModalOpen(true),
                  },
                ],
              });
            }}
          >
            <div
              ref={stageRef}
              className="fl-canvas-stage"
              style={{ transform: `scale(${zoom})`, transformOrigin: '0 0' }}
            >
              <FlowCanvas
                nodes={activeFn?.body ?? []}
                activeNodeId={activeNodeId}
                selectedIds={selectedIds}
                styleMode={flowStyle}
                draggingIds={draggingIds}
                justDroppedIds={justDroppedIds}
                dropTarget={dropTarget}
                functionTitle={
                  safeFnIndex === 0
                    ? 'Main'
                    : `${activeFn.name}(${activeFn.params.map((p) => p.name).join(', ')})`
                }
                endTitle={activeFn?.returnType && activeFn?.returnExpr ? `Return ${activeFn.returnExpr}` : 'End'}
                onNodeDragStart={(node, e) => {
                  const ids = selectedIds.includes(node.id) && selectedIds.length > 1 ? selectedIds : [node.id];
                  setDraggingIds(ids);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', ids.join(','));
                }}
                onNodeDragEnd={() => {
                  setDraggingIds([]);
                  setDropTarget(null);
                }}
                onEdgeDragOver={(parentId, branch, index, e) => {
                  if (draggingIds.length === 0) return;
                  e.dataTransfer.dropEffect = 'move';
                  setDropTarget((prev) =>
                    prev && prev.parentId === parentId && prev.branch === branch && prev.index === index
                      ? prev
                      : { parentId, branch, index }
                  );
                }}
                onEdgeDrop={(parentId, branch, index) => {
                  if (draggingIds.length === 0) return;
                  const nextBody = moveNodesToTarget(activeFn?.body ?? [], draggingIds, { parentId, branch, index });
                  if (nextBody) {
                    commitProgram({
                      ...program,
                      functions: program.functions.map((f, idx) =>
                        idx === safeFnIndex ? { ...f, body: nextBody } : f
                      ),
                    });
                    setSelectedIds(draggingIds);
                    setJustDroppedIds(draggingIds);
                    window.setTimeout(() => setJustDroppedIds([]), 380);
                    pushToast(
                      draggingIds.length > 1 ? `${draggingIds.length} simbol berhasil dipindahkan.` : 'Simbol berhasil dipindahkan.',
                      'ok'
                    );
                  }
                  setDraggingIds([]);
                  setDropTarget(null);
                }}
                onSelect={(node, e) => {
                  if (e.shiftKey || e.ctrlKey || e.metaKey) {
                    setSelectedIds((prev) =>
                      prev.includes(node.id) ? prev.filter((id) => id !== node.id) : [...prev, node.id]
                    );
                  } else {
                    setSelectedIds([node.id]);
                  }
                }}
                onDoubleClick={(node) => setSelectedNode(node)}
                onContextMenu={(node, e) => {
                  const isMulti = selectedIds.length > 1 && selectedIds.includes(node.id);
                  const targetIds = isMulti ? selectedIds : [node.id];
                  if (!selectedIds.includes(node.id)) setSelectedIds([node.id]);
                  setCtxMenu({
                    x: e.clientX,
                    y: e.clientY,
                    items: [
                      ...(isMulti
                        ? []
                        : [
                            {
                              id: 'node-edit',
                              label: `Edit ${node.kind}`,
                              icon: <Pencil size={14} />,
                              onSelect: () => setSelectedNode(node),
                            } as ContextMenuEntry,
                          ]),
                      {
                        id: 'node-dup',
                        label: isMulti ? `Duplikat ${targetIds.length} Simbol` : 'Duplikat Simbol',
                        icon: <Copy size={14} />,
                        onSelect: () => {
                          const picked = collectNodesByIds(activeFn?.body ?? [], new Set(targetIds));
                          const clones = picked.map((n) => cloneNodeFresh(n));
                          const anchor = targetIds[targetIds.length - 1];
                          commitProgram({
                            ...program,
                            functions: program.functions.map((f, idx) =>
                              idx === safeFnIndex ? { ...f, body: insertManyAfterIdInTree(f.body, anchor, clones) } : f
                            ),
                          });
                          setSelectedIds(clones.map((c) => c.id));
                          pushToast(`${clones.length} simbol berhasil diduplikat.`, 'ok');
                        },
                      },
                      {
                        id: 'node-copy',
                        label: isMulti ? `Salin ${targetIds.length} Simbol` : 'Salin Simbol',
                        icon: <Copy size={14} />,
                        shortcut: 'Ctrl+C',
                        onSelect: () => {
                          const picked = collectNodesByIds(activeFn?.body ?? [], new Set(targetIds));
                          setCopiedNodes(picked.map((n) => structuredClone(n)));
                          pushToast(`${picked.length} simbol disalin.`, 'info');
                        },
                      },
                      {
                        id: 'node-paste-above',
                        label: 'Tempel di Atas',
                        icon: <ClipboardPaste size={14} />,
                        disabled: copiedNodes.length === 0,
                        onSelect: () => {
                          if (copiedNodes.length === 0) return;
                          const clones = copiedNodes.map((n) => cloneNodeFresh(n));
                          commitProgram({
                            ...program,
                            functions: program.functions.map((f, idx) =>
                              idx === safeFnIndex
                                ? { ...f, body: clones.reduceRight((acc, cl) => insertBeforeIdInTree(acc, node.id, cl), f.body) }
                                : f
                            ),
                          });
                          setSelectedIds(clones.map((c) => c.id));
                        },
                      },
                      {
                        id: 'node-paste',
                        label: 'Tempel di Bawah',
                        icon: <ClipboardPaste size={14} />,
                        shortcut: 'Ctrl+V',
                        disabled: copiedNodes.length === 0,
                        onSelect: () => {
                          if (copiedNodes.length === 0) return;
                          const clones = copiedNodes.map((n) => cloneNodeFresh(n));
                          commitProgram({
                            ...program,
                            functions: program.functions.map((f, idx) =>
                              idx === safeFnIndex ? { ...f, body: insertManyAfterIdInTree(f.body, node.id, clones) } : f
                            ),
                          });
                          setSelectedIds(clones.map((c) => c.id));
                        },
                      },
                      { type: 'separator', id: 'node-sep' },
                      {
                        id: 'node-del',
                        label: isMulti ? `Hapus ${targetIds.length} Simbol` : 'Hapus Simbol',
                        icon: <Trash2 size={14} />,
                        shortcut: 'Del',
                        danger: true,
                        onSelect: () => {
                          const idSet = new Set(targetIds);
                          commitProgram({
                            ...program,
                            functions: program.functions.map((f, idx) =>
                              idx === safeFnIndex ? { ...f, body: deleteNodesInTree(f.body, idSet) } : f
                            ),
                          });
                          setSelectedIds([]);
                          if (selectedNode && idSet.has(selectedNode.id)) setSelectedNode(null);
                          pushToast(`${targetIds.length} simbol berhasil dihapus.`, 'info');
                        },
                      },
                    ],
                  });
                }}
                onOpenAdd={(parentId, branch, index) => setInsertAt({ parentId, branch, index })}
                onEdgeContextMenu={(parentId, branch, index, e) => {
                  setCtxMenu({
                    x: e.clientX,
                    y: e.clientY,
                    items: [
                      {
                        id: 'edge-add',
                        label: 'Tambah Simbol di Sini',
                        icon: <Plus size={14} />,
                        onSelect: () => setInsertAt({ parentId, branch, index }),
                      },
                      {
                        id: 'edge-paste',
                        label: copiedNodes.length > 1 ? `Tempel ${copiedNodes.length} Simbol di Sini` : 'Tempel Simbol di Sini',
                        icon: <ClipboardPaste size={14} />,
                        disabled: copiedNodes.length === 0,
                        onSelect: () => {
                          if (copiedNodes.length === 0) return;
                          const clones = copiedNodes.map((n) => cloneNodeFresh(n));
                          commitProgram({
                            ...program,
                            functions: program.functions.map((f, idx) =>
                              idx === safeFnIndex
                                ? { ...f, body: insertManyAtTarget(f.body, { parentId, branch, index }, clones) }
                                : f
                            ),
                          });
                          setSelectedIds(clones.map((c) => c.id));
                        },
                      },
                    ],
                  });
                }}
              />
              <DrawLayer
                active={drawOpen}
                tool={drawTool}
                color={drawColor}
                strokeWidth={drawWidth}
                strokes={strokes}
                onChange={setStrokes}
              />
            </div>
          </div>

          {minimapOpen && minimapData && (
            <div className="erd-minimap" aria-label="Minimap kanvas flowchart">
              <svg
                viewBox={`${minimapData.vbX} ${minimapData.vbY} ${minimapData.vbW} ${minimapData.vbH}`}
                preserveAspectRatio="xMidYMid meet"
                onPointerDown={(e) => {
                  const svgEl = e.currentTarget;
                  const wrap = canvasWrapRef.current;
                  if (!wrap) return;
                  const panTo = (ev: { clientX: number; clientY: number }) => {
                    const rect = svgEl.getBoundingClientRect();
                    const scale = Math.min(rect.width / minimapData.vbW, rect.height / minimapData.vbH);
                    const ox = rect.left + (rect.width - minimapData.vbW * scale) / 2;
                    const oy = rect.top + (rect.height - minimapData.vbH * scale) / 2;
                    const wx = minimapData.vbX + (ev.clientX - ox) / scale;
                    const wy = minimapData.vbY + (ev.clientY - oy) / scale;
                    wrap.scrollLeft = wx * zoom - wrap.clientWidth / 2;
                    wrap.scrollTop = wy * zoom - wrap.clientHeight / 2;
                  };
                  panTo(e);
                  const onMove = (m: PointerEvent) => panTo(m);
                  const onUp = () => {
                    window.removeEventListener('pointermove', onMove);
                    window.removeEventListener('pointerup', onUp);
                  };
                  window.addEventListener('pointermove', onMove);
                  window.addEventListener('pointerup', onUp);
                }}
              >
                {minimapData.boxes.map((b, i) => (
                  <rect
                    key={i}
                    x={b.x}
                    y={b.y}
                    width={b.w}
                    height={b.h}
                    rx={4}
                    fill={b.fill}
                    opacity={b.running || b.selected ? 1 : 0.85}
                    stroke={b.running ? '#facc15' : b.selected ? '#60a5fa' : undefined}
                    strokeWidth={b.running || b.selected ? Math.max(4, minimapData.vbW * 0.009) : undefined}
                  />
                ))}
                <rect
                  x={minimapData.vpX}
                  y={minimapData.vpY}
                  width={minimapData.vpW}
                  height={minimapData.vpH}
                  rx={6}
                  fill="rgba(59,130,246,0.12)"
                  stroke="#60a5fa"
                  strokeWidth={Math.max(4, minimapData.vbW * 0.008)}
                />
              </svg>
            </div>
          )}

          {marquee && (
            <div
              className="fl-marquee"
              style={{
                left: Math.min(marquee.x1, marquee.x2),
                top: Math.min(marquee.y1, marquee.y2),
                width: Math.abs(marquee.x2 - marquee.x1),
                height: Math.abs(marquee.y2 - marquee.y1),
              }}
            />
          )}

          {selectedIds.length > 0 && !drawOpen && (
            <div className="fl-sel-bar" role="toolbar" aria-label="Aksi simbol terpilih">
              <span className="fl-sel-count">{selectedIds.length} dipilih</span>
              {selectedIds.length === 1 && (
                <button
                  type="button"
                  onClick={() => {
                    const found = collectNodesByIds(activeFn?.body ?? [], new Set(selectedIds))[0];
                    if (found) setSelectedNode(found);
                  }}
                >
                  <Pencil size={13} /> Edit
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const picked = collectNodesByIds(activeFn?.body ?? [], new Set(selectedIds));
                  setCopiedNodes(picked.map((n) => structuredClone(n)));
                  pushToast(`${picked.length} simbol disalin.`, 'info');
                }}
              >
                <Copy size={13} /> Salin
              </button>
              <button
                type="button"
                onClick={() => {
                  const picked = collectNodesByIds(activeFn?.body ?? [], new Set(selectedIds));
                  const clones = picked.map((n) => cloneNodeFresh(n));
                  const anchor = selectedIds[selectedIds.length - 1];
                  commitProgram({
                    ...program,
                    functions: program.functions.map((f, idx) =>
                      idx === safeFnIndex ? { ...f, body: insertManyAfterIdInTree(f.body, anchor, clones) } : f
                    ),
                  });
                  setSelectedIds(clones.map((c) => c.id));
                  pushToast(`${clones.length} simbol berhasil diduplikat.`, 'ok');
                }}
              >
                <Plus size={13} /> Duplikat
              </button>
              <button
                type="button"
                className="danger"
                onClick={() => {
                  const count = selectedIds.length;
                  commitProgram({
                    ...program,
                    functions: program.functions.map((f, idx) =>
                      idx === safeFnIndex ? { ...f, body: deleteNodesInTree(f.body, new Set(selectedIds)) } : f
                    ),
                  });
                  setSelectedIds([]);
                  pushToast(`${count} simbol berhasil dihapus.`, 'info');
                }}
              >
                <Trash2 size={13} /> Hapus
              </button>
              <button type="button" onClick={() => setSelectedIds([])} aria-label="Batal pilih">
                <X size={13} />
              </button>
            </div>
          )}

          {drawOpen && (
            <DrawToolbar
              tool={drawTool}
              color={drawColor}
              strokeWidth={drawWidth}
              canUndo={strokes.length > 0}
              onTool={setDrawTool}
              onColor={setDrawColor}
              onWidth={setDrawWidth}
              onUndo={() => setStrokes(strokes.slice(0, -1))}
              onClear={() => setStrokes([])}
              onClose={() => setDrawOpen(false)}
            />
          )}

          <div className="erd-controls" aria-label="Kontrol kanvas flowchart">
            <Tooltip label="Zoom out" shortcut="-">
              <button type="button" onClick={() => applyZoom(zoom - 0.1)}>
                <Minus size={14} />
              </button>
            </Tooltip>
            <Tooltip label="Level zoom (%)">
              <div className="erd-zoom-wrap">
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Zoom level"
                  className="erd-zoom-input"
                  value={zoomDraft}
                  onChange={(e) => setZoomDraft(e.target.value.replace(/[^\d]/g, ''))}
                  onBlur={() => {
                    const n = Number(zoomDraft);
                    if (n > 0) applyZoom(n / 100);
                    else setZoomDraft(String(Math.round(zoom * 100)));
                  }}
                  onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                />
                <span>%</span>
              </div>
            </Tooltip>
            <Tooltip label="Zoom in" shortcut="+">
              <button type="button" onClick={() => applyZoom(zoom + 0.1)}>
                <Plus size={14} />
              </button>
            </Tooltip>
            <span className="erd-ctrl-sep" aria-hidden="true" />
            <Tooltip label="Reset zoom & pusatkan" shortcut="0">
              <button
                type="button"
                onClick={() => {
                  applyZoom(1);
                  requestAnimationFrame(() => centerCanvas(1));
                }}
              >
                <Maximize2 size={14} />
              </button>
            </Tooltip>
            <span className="erd-ctrl-sep" aria-hidden="true" />
            <Tooltip label="Undo" shortcut="Ctrl+Z">
              <button type="button" disabled={history.length === 0} onClick={undo}>
                <Undo2 size={14} />
              </button>
            </Tooltip>
            <Tooltip label="Redo" shortcut="Ctrl+Y">
              <button type="button" disabled={future.length === 0} onClick={redo}>
                <Redo2 size={14} />
              </button>
            </Tooltip>
          </div>

          <div className="fl-bottom-dock" role="toolbar" aria-label="Panel alat Flogic">
            <Tooltip label="Kursor / Pilih" shortcut="V">
              <button
                type="button"
                className={!panMode && !drawOpen ? 'on' : ''}
                onClick={() => {
                  setPanMode(false);
                  setDrawOpen(false);
                }}
              >
                <MousePointer2 size={14} />
              </button>
            </Tooltip>
            <Tooltip label="Pan / Geser Kanvas" shortcut="H">
              <button
                type="button"
                className={panMode && !drawOpen ? 'on' : ''}
                onClick={() => {
                  setPanMode(true);
                  setDrawOpen(false);
                }}
              >
                <Hand size={14} />
              </button>
            </Tooltip>
            <span className="erd-ctrl-sep" aria-hidden="true" />
            {(
              [
                { id: 'console', label: 'Konsol', icon: <MessageSquare size={14} />, badge: waitingInput ? '!' : null, shortcut: '1' },
                { id: 'vars', label: 'Variabel', icon: <Braces size={14} />, badge: Object.keys(vars).length || null, shortcut: '2' },
                { id: 'code', label: 'Source Code', icon: <Code2 size={14} />, badge: null, shortcut: '3' },
                { id: 'turtle', label: 'Turtle', icon: <Compass size={14} />, badge: null, shortcut: '4' },
              ] as const
            ).map((t) => {
              const isAct = sideOpen && (sideTab === t.id || (splitConsole && t.id === 'console'));
              return (
                <Tooltip key={t.id} label={isAct ? `Tutup ${t.label}` : `Buka ${t.label}`} shortcut={t.shortcut}>
                  <button
                    type="button"
                    className={isAct ? 'on' : ''}
                    onClick={() => {
                      if (isAct && !splitConsole) setSideOpen(false);
                      else {
                        setSideTab(t.id);
                        setSplitConsole(false);
                        setSideOpen(true);
                      }
                    }}
                  >
                    {t.icon}
                    <span>{t.label}</span>
                    {t.badge !== null && <span className={`fl-dock-badge ${waitingInput && t.id === 'console' ? 'warn' : ''}`}>{t.badge}</span>}
                  </button>
                </Tooltip>
              );
            })}
            <Tooltip label="Layout Windows" shortcut="L">
              <button
                type="button"
                className={layoutModalOpen || splitConsole ? 'on' : ''}
                onClick={() => setLayoutModalOpen(true)}
              >
                <LayoutGrid size={14} />
              </button>
            </Tooltip>
            <span className="erd-ctrl-sep" aria-hidden="true" />
            <Tooltip
              label={`Latar: ${gridType === 'dots' ? 'Titik' : gridType === 'lines' ? 'Garis' : 'Polos'}`}
              shortcut="G"
            >
              <button
                type="button"
                className={gridType !== 'none' ? 'on' : ''}
                onClick={() => setGridType((g) => (g === 'dots' ? 'lines' : g === 'lines' ? 'none' : 'dots'))}
              >
                <Grid3X3 size={14} />
              </button>
            </Tooltip>
            <Tooltip label={minimapOpen ? 'Sembunyikan Minimap' : 'Tampilkan Minimap'} shortcut="M">
              <button
                type="button"
                className={minimapOpen ? 'on' : ''}
                onClick={() => setMinimapOpen((m) => !m)}
              >
                <MapIcon size={14} />
              </button>
            </Tooltip>
            <Tooltip label="Mode Gambar / Anotasi" shortcut="D">
              <button
                type="button"
                className={drawOpen ? 'on' : ''}
                onClick={() => setDrawOpen((d) => !d)}
              >
                <Pencil size={14} />
                <span>Draw</span>
              </button>
            </Tooltip>
          </div>
        </div>

        {sideOpen && <aside className="fl-side-panels">
          {/* Konsol Bergaya Chat */}
          {(sideTab === 'console' || splitConsole) && <section className="fl-panel fl-panel-fill" style={splitConsole ? { order: 2 } : undefined}>
            <div className="bar">
              <b>Konsol</b>
              <i />
              <button type="button" onClick={() => setChatMode((c) => !c)}>
                <MessageSquare size={13} />{chatMode ? 'Chat' : 'Teks'}
              </button>
              <Tooltip label="Bersihkan konsol">
                <button type="button" onClick={() => setConsoleEntries([])}>
                  <RotateCcw size={13} />
                </button>
              </Tooltip>
            </div>
            <div ref={consoleBodyRef} className={`fl-console-body ${chatMode ? 'chat' : 'plain'}`}>
              {consoleEntries.length === 0 && <span className="iv-muted">Klik Run untuk menjalankan flowchart.</span>}
              {consoleEntries.map((c) => (
                <div key={c.id} className={`fl-msg ${c.kind}`}>
                  {c.text}
                </div>
              ))}
              {running && !paused && chatMode && (
                <div className="fl-typing-bubble" aria-label="Program sedang berjalan">
                  <span />
                  <span />
                  <span />
                </div>
              )}
            </div>
            {waitingInput && (
              <form className="fl-input-bar" onSubmit={submitInput}>
                <input
                  autoFocus
                  placeholder={`Masukkan nilai untuk ${waitingInput}...`}
                  value={inputDraft}
                  onChange={(e) => setInputDraft(e.target.value)}
                />
                <button type="submit" className="btn-run">
                  <Send size={13} />Kirim
                </button>
              </form>
            )}
          </section>}

          {/* Pemantau Variabel */}
          {sideTab === 'vars' && (
            <section className="fl-panel fl-panel-fill">
              <div className="bar">
                <b>Variable Watch</b>
                <i />
                <span className="tag">{Object.keys(vars).length} var</span>
              </div>
              <div className="fl-vars-body">
                {Object.keys(vars).length === 0 && <span className="iv-muted">Belum ada variabel aktif.</span>}
                {Object.entries(vars).map(([name, v]) => (
                  <div key={name} className={`fl-var-row type-${v.type.toLowerCase()}`}>
                    <span className="fl-var-name">{name}</span>
                    <span className="fl-var-type">{v.type}{v.isArray ? '[]' : ''}</span>
                    <code className="fl-var-val">
                      {v.isArray ? `[${(v.elements ?? []).join(', ')}]` : v.type === 'String' ? `"${String(v.value)}"` : String(v.value)}
                    </code>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Source Code Viewer */}
          {sideTab === 'code' && (
            <section className="fl-panel fl-panel-fill">
              <div className="bar">
                <b>Source Code</b>
                <i />
                <CustomSelect
                  size="sm"
                  ariaLabel="Tema kode"
                  value={codeTheme}
                  onChange={(v) => setCodeTheme(v as 'dark' | 'monokai' | 'dracula' | 'light')}
                  options={[
                    { value: 'dark', label: 'VS Dark' },
                    { value: 'monokai', label: 'Monokai' },
                    { value: 'dracula', label: 'Dracula' },
                    { value: 'light', label: 'Light' },
                  ]}
                />
                <CustomSelect
                  fixedMenu
                  size="sm"
                  ariaLabel="Bahasa terjemahan"
                  value={codeLang}
                  onChange={(v) => setCodeLang(v as CodeLang)}
                  options={(
                    [
                      { group: 'Pseudocode', langs: ['Pseudocode', 'Gaddis', 'IBO'] },
                      { group: 'Bahasa Populer', langs: ['Python', 'JavaScript', 'TypeScript', 'Java', 'C++', 'C#', 'Go', 'Rust', 'PHP', 'Ruby', 'Swift', 'Kotlin'] },
                      { group: 'Skrip & Lainnya', langs: ['Bash', 'PowerShell', 'Lua', 'Perl', 'Pascal', 'Visual Basic .NET', 'Scala', 'MATLAB', 'Groovy', 'Nim'] },
                    ] as const
                  ).flatMap((sec) =>
                    sec.langs.map((l) => ({
                      value: l,
                      label: l,
                      group: sec.group,
                      icon: CODE_LANG_ICONS[l] ? (
                        <img src={CODE_LANG_ICONS[l]} alt="" className="wb-devicon" width={14} height={14} />
                      ) : (
                        <Code2 size={14} />
                      ),
                    }))
                  )}
                />
              </div>
              <div className="fl-code-body" data-theme-ed={codeTheme}>
                {codeLines.map((ln, idx) => (
                  <div
                    key={idx}
                    className={`fl-code-line ${kindColorClass(ln.kind)} ${activeNodeId === ln.nodeId ? 'is-running' : ''}`}
                  >
                    <span className="fl-code-num">{idx + 1}</span>
                    <code>{renderCodeHighlight(ln.text)}</code>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Turtle Graphics Window */}
          {sideTab === 'turtle' && (
            <section className="fl-panel fl-panel-fill">
              <div className="bar">
                <b>Turtle Window</b>
                <i />
                <span className="tag">({Math.round(turtle.x)}, {Math.round(-turtle.y)}) · {Math.round(turtle.angle)}°</span>
              </div>
              <div className="fl-turtle-body">
                <svg viewBox="-210 -140 420 280" className="fl-turtle-svg">
                  <line x1="-210" y1="0" x2="210" y2="0" className="fl-axis" />
                  <line x1="0" y1="-140" x2="0" y2="140" className="fl-axis" />
                  {turtle.segments.map((s, idx) => {
                    const len = Math.max(1, Math.hypot(s.x2 - s.x1, s.y2 - s.y1));
                    return (
                      <line
                        key={idx}
                        className="fl-turtle-seg"
                        x1={s.x1}
                        y1={s.y1}
                        x2={s.x2}
                        y2={s.y2}
                        stroke={s.color}
                        strokeWidth={2}
                        strokeLinecap="round"
                        style={{ '--seg-len': len } as React.CSSProperties}
                      />
                    );
                  })}
                  <g
                    className={`fl-turtle-cursor ${running && !paused ? 'is-active' : ''}`}
                    style={{ transform: `translate(${turtle.x}px, ${turtle.y}px) rotate(${90 - turtle.angle}deg)` }}
                  >
                    <circle className="fl-turtle-ring" cx={0} cy={0} r={8} />
                    <polygon points="0,-10 7,7 0,4 -7,7" fill={turtle.penDown ? turtle.color : '#8b9099'} />
                  </g>
                </svg>
              </div>
            </section>
          )}
        </aside>}
      </main>

      {/* Modal Tambah Simbol */}
      <Modal
        open={Boolean(insertAt)}
        onClose={() => {
          setInsertAt(null);
          setSymbolQuery('');
        }}
        maxWidth={pickerTab === 'advanced' ? 680 : undefined}
      >
            <div className="wb-modal-head">
              <b>Tambah Simbol Flowchart</b>
              <button
                type="button"
                className="wb-toast-close"
                onClick={() => {
                  setInsertAt(null);
                  setSymbolQuery('');
                }}
              >
                <X size={16} />
              </button>
            </div>
            <div className="wb-modal-body">
              {(() => {
                const q = symbolQuery.trim().toLowerCase();
                const filteredBasic = SYMBOL_GROUPS.map((g) => ({
                  ...g,
                  items: q
                    ? g.items.filter((it) => it.label.toLowerCase().includes(q) || it.kind.toLowerCase().includes(q))
                    : g.items,
                })).filter((g) => g.items.length > 0);
                const filteredAdv = ADVANCED_SYMBOL_GROUPS.map((g) => ({
                  ...g,
                  items: q
                    ? g.items.filter(
                        (it) =>
                          it.label.toLowerCase().includes(q) ||
                          it.kind.toLowerCase().includes(q) ||
                          it.desc.toLowerCase().includes(q)
                      )
                    : g.items,
                })).filter((g) => g.items.length > 0);
                const basicCount = filteredBasic.reduce((a, g) => a + g.items.length, 0);
                const advCount = filteredAdv.reduce((a, g) => a + g.items.length, 0);
                return (
                  <>
                    <div className="fl-picker-search">
                      <input
                        value={symbolQuery}
                        placeholder="Cari simbol (misal: If, Database, Sort, Loop)..."
                        onChange={(e) => setSymbolQuery(e.target.value)}
                      />
                      {symbolQuery && (
                        <button type="button" onClick={() => setSymbolQuery('')}>
                          Reset
                        </button>
                      )}
                    </div>
                    <div className="fl-picker-tabs" role="tablist" aria-label="Kategori Simbol">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={pickerTab === 'basic'}
                        className={`fl-picker-tab ${pickerTab === 'basic' ? 'is-active' : ''}`}
                        onClick={() => setPickerTab('basic')}
                      >
                        <span>Dasar (Flowgorithm)</span>
                        {q && <span className="fl-picker-tab-badge">{basicCount}</span>}
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={pickerTab === 'advanced'}
                        className={`fl-picker-tab ${pickerTab === 'advanced' ? 'is-active' : ''}`}
                        onClick={() => setPickerTab('advanced')}
                      >
                        <span>Advanced (ISO 5807)</span>
                        <span className="fl-picker-tab-badge">{q ? advCount : 23}</span>
                      </button>
                    </div>
                    {pickerTab === 'basic' ? (
                      filteredBasic.length > 0 ? (
                        filteredBasic.map((g) => (
                          <div key={g.group} className="fl-picker-group">
                            <h5>{g.group}</h5>
                            <div className="fl-picker-grid">
                              {g.items.map((it) => {
                                const isDiamond = it.kind === 'If';
                                const isBp = it.kind === 'Breakpoint';
                                return (
                                  <button
                                    key={it.kind}
                                    type="button"
                                    className={`fl-picker-btn ${kindColorClass(it.kind)} ${isDiamond ? 'is-diamond' : ''} ${isBp ? 'is-bp' : ''}`}
                                    onClick={() => {
                                      if (!insertAt) return;
                                      const node = createDefaultNode(it.kind);
                                      commitProgram({
                                        ...program,
                                        functions: program.functions.map((f, idx) =>
                                          idx === safeFnIndex ? { ...f, body: insertNodeInTree(f.body, insertAt, node) } : f
                                        ),
                                      });
                                      setInsertAt(null);
                                      setSymbolQuery('');
                                      setSelectedNode(node);
                                      pushToast(`Simbol ${it.kind} berhasil ditambahkan.`, 'ok');
                                    }}
                                  >
                                    {isBp ? (
                                      <>
                                        <span className="fl-picker-bp-icon">
                                          <ShapeBg kind={it.kind} styleMode={flowStyle} />
                                        </span>
                                        <span className="fl-picker-label">{it.label}</span>
                                      </>
                                    ) : (
                                      <>
                                        <ShapeBg kind={it.kind} styleMode={flowStyle} />
                                        <span className="fl-picker-label">{it.label}</span>
                                      </>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))
                      ) : (
                        <span className="fl-edit-help" style={{ display: 'block', textAlign: 'center', padding: '16px 0' }}>
                          Tidak ada simbol Dasar yang cocok dengan "{symbolQuery}".
                        </span>
                      )
                    ) : (
                      <>
                        <div className="fl-picker-adv-banner">
                          <span>
                            <strong>Simbol Advanced ISO 5807</strong> — Konektor, proses lanjutan, dokumen &amp; media penyimpanan sistem.
                          </span>
                        </div>
                        {filteredAdv.length > 0 ? (
                          filteredAdv.map((g) => (
                            <div key={g.group} className="fl-picker-group">
                              <h5>{g.group}</h5>
                              <div className="fl-picker-adv-grid">
                                {g.items.map((it) => {
                                  const isCircle =
                                    it.kind === 'OnPageConnector' ||
                                    it.kind === 'SummingJunction' ||
                                    it.kind === 'Or' ||
                                    it.kind === 'SequentialAccessStorage';
                                  return (
                                    <button
                                      key={it.kind}
                                      type="button"
                                      className={`fl-picker-adv-card ${kindColorClass(it.kind)}`}
                                      onClick={() => {
                                        if (!insertAt) return;
                                        const node = createDefaultNode(it.kind);
                                        commitProgram({
                                          ...program,
                                          functions: program.functions.map((f, idx) =>
                                            idx === safeFnIndex ? { ...f, body: insertNodeInTree(f.body, insertAt, node) } : f
                                          ),
                                        });
                                        setInsertAt(null);
                                        setSymbolQuery('');
                                        setSelectedNode(node);
                                        pushToast(`Simbol ${it.label} berhasil ditambahkan.`, 'ok');
                                      }}
                                    >
                                      <div className={`fl-picker-adv-shape ${isCircle ? 'is-circle' : ''}`}>
                                        <ShapeBg kind={it.kind} styleMode={flowStyle} />
                                      </div>
                                      <span className="fl-picker-adv-title">{it.label}</span>
                                      <span className="fl-picker-adv-sub">{it.desc}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          ))
                        ) : (
                          <span className="fl-edit-help" style={{ display: 'block', textAlign: 'center', padding: '16px 0' }}>
                            Tidak ada simbol Advanced yang cocok dengan "{symbolQuery}".
                          </span>
                        )}
                      </>
                    )}
                  </>
                );
              })()}
            </div>
      </Modal>

      {/* Modal Edit Simbol */}
      <Modal open={Boolean(selectedNode)} onClose={() => setSelectedNode(null)}>
        {selectedNode && (
          <>
            <div className="wb-modal-head">
              <b>Edit Simbol: {selectedNode.kind}</b>
              <button type="button" className="wb-toast-close" onClick={() => setSelectedNode(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="wb-modal-body fl-edit-form">
              {selectedNode.kind === 'Declare' && (
                <>
                  <label>Nama Variabel</label>
                  <input
                    value={selectedNode.varName ?? ''}
                    placeholder="misal: nilai"
                    onChange={(e) => setSelectedNode({ ...selectedNode, varName: e.target.value })}
                  />
                  <div className="fl-assist-box">
                    <div className="fl-assist-head"><span>Nama Cepat</span></div>
                    <div className="fl-assist-chips">
                      {['x', 'y', 'i', 'total', 'nilai', 'nama', 'hasil'].map((vn) => (
                        <button
                          key={vn}
                          type="button"
                          className="fl-assist-chip"
                          onClick={() => setSelectedNode({ ...selectedNode, varName: vn })}
                        >
                          {vn}
                        </button>
                      ))}
                    </div>
                  </div>
                  <span className="fl-edit-help">Gunakan huruf/angka tanpa spasi (misal: x, total, nama).</span>
                  <label>Tipe Data</label>
                  <div className="fl-radio-group" role="radiogroup" aria-label="Tipe data">
                    {(['Integer', 'Real', 'String', 'Boolean'] as VarType[]).map((t) => (
                      <label key={t} className={`fl-radio-opt ${selectedNode.varType === t ? 'is-active' : ''}`}>
                        <input
                          type="radio"
                          name="declare-vartype"
                          value={t}
                          checked={(selectedNode.varType ?? 'Integer') === t}
                          onChange={() => setSelectedNode({ ...selectedNode, varType: t })}
                        />
                        <span>{t}</span>
                      </label>
                    ))}
                  </div>
                  <span className="fl-edit-help">Integer (bulat), Real (desimal), String (teks), Boolean (true/false).</span>
                  <label className="fl-chk">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedNode.isArray)}
                      onChange={(e) => setSelectedNode({ ...selectedNode, isArray: e.target.checked })}
                    />
                    Array?
                  </label>
                  {selectedNode.isArray && (
                    <>
                      <label>Ukuran Array</label>
                      <input
                        value={selectedNode.arraySize ?? '5'}
                        placeholder="misal: 5"
                        onChange={(e) => setSelectedNode({ ...selectedNode, arraySize: e.target.value })}
                      />
                      <div className="fl-assist-box">
                        <div className="fl-assist-head"><span>Ukuran Cepat</span></div>
                        <div className="fl-assist-chips">
                          {['3', '5', '10', '20'].map((sz) => (
                            <button
                              key={sz}
                              type="button"
                              className="fl-assist-chip op"
                              onClick={() => setSelectedNode({ ...selectedNode, arraySize: sz })}
                            >
                              {sz}
                            </button>
                          ))}
                        </div>
                      </div>
                      <span className="fl-edit-help">Indeks array dimulai dari 0 sampai ukuran - 1 (misal: nilai[0]..nilai[4]).</span>
                    </>
                  )}
                </>
              )}
              {selectedNode.kind === 'Input' && (
                <>
                  <label>Variabel Target</label>
                  <input
                    value={selectedNode.target ?? ''}
                    placeholder="misal: nilai"
                    onChange={(e) => setSelectedNode({ ...selectedNode, target: e.target.value })}
                  />
                  {declaredVars.length > 0 ? (
                    <div className="fl-assist-box">
                      <div className="fl-assist-head">
                        <span>Variabel Tersedia (klik untuk pilih)</span>
                      </div>
                      <div className="fl-assist-chips">
                        {declaredVars.map((v) => {
                          const ref = v.isArray ? `${v.name}[0]` : v.name;
                          return (
                            <button
                              key={v.name}
                              type="button"
                              className={`fl-assist-chip t-${v.varType}`}
                              onClick={() => setSelectedNode({ ...selectedNode, target: ref })}
                            >
                              <span>{ref}</span>
                              <small>{v.varType}{v.isArray ? '[]' : ''}</small>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="fl-assist-box">
                      <span className="fl-edit-help">Belum ada variabel — tambahkan simbol Declare terlebih dahulu agar muncul di sini.</span>
                    </div>
                  )}
                  <span className="fl-edit-help">Masukkan nama variabel/elemen array yang sudah dideklarasikan (misal: x atau nilai[0]).</span>
                </>
              )}
              {selectedNode.kind === 'Assign' && (
                <div className="fl-assign-grid">
                  <div className="fl-assign-col">
                    <label>Variabel</label>
                    <input
                      value={selectedNode.target ?? ''}
                      placeholder="misal: x"
                      onChange={(e) => setSelectedNode({ ...selectedNode, target: e.target.value })}
                    />
                    {declaredVars.length > 0 ? (
                      <div className="fl-assist-box">
                        <div className="fl-assist-head"><span>Pilih Variabel</span></div>
                        <div className="fl-assist-chips">
                          {declaredVars.map((v) => {
                            const ref = v.isArray ? `${v.name}[0]` : v.name;
                            return (
                              <button
                                key={v.name}
                                type="button"
                                className={`fl-assist-chip t-${v.varType}`}
                                onClick={() => setSelectedNode({ ...selectedNode, target: ref })}
                              >
                                <span>{ref}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <div className="fl-assist-box">
                        <span className="fl-edit-help">Belum ada variabel yang dideklarasikan.</span>
                      </div>
                    )}
                    <span className="fl-edit-help">Variabel tujuan yang sudah dideklarasikan (misal: x, total, nilai[0]).</span>
                  </div>
                  <div className="fl-assign-col">
                    <label>Ekspresi</label>
                    <input
                      value={selectedNode.expr ?? ''}
                      placeholder="misal: x + 1"
                      onChange={(e) => setSelectedNode({ ...selectedNode, expr: e.target.value })}
                    />
                    <div className="fl-assist-box">
                      <div className="fl-assist-head"><span>Sisipkan Variabel &amp; Operator</span></div>
                      <div className="fl-assist-chips">
                        {declaredVars.map((v) => {
                          const ref = v.isArray ? `${v.name}[0]` : v.name;
                          return (
                            <button
                              key={v.name}
                              type="button"
                              className={`fl-assist-chip t-${v.varType}`}
                              onClick={() => setSelectedNode({ ...selectedNode, expr: appendExprToken(selectedNode.expr ?? '', ref) })}
                            >
                              <span>{ref}</span>
                            </button>
                          );
                        })}
                        {['+', '-', '*', '/', 'mod', '&', '(', ')'].map((op) => (
                          <button
                            key={op}
                            type="button"
                            className="fl-assist-chip op"
                            onClick={() => setSelectedNode({ ...selectedNode, expr: appendExprToken(selectedNode.expr ?? '', op) })}
                          >
                            {op}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="fl-assist-box">
                      <div className="fl-assist-head"><span>Fungsi &amp; Konstanta</span></div>
                      <div className="fl-assist-chips">
                        {['Sqrt()', 'Abs()', 'Int()', 'Random()', 'Len()', 'Size()', 'ToInteger()', 'ToReal()', 'ToString()', 'ToFixed()', 'pi'].map((fn) => (
                          <button
                            key={fn}
                            type="button"
                            className="fl-assist-chip op"
                            onClick={() => setSelectedNode({ ...selectedNode, expr: appendExprToken(selectedNode.expr ?? '', fn) })}
                          >
                            {fn}
                          </button>
                        ))}
                      </div>
                    </div>
                    <span className="fl-edit-help">Nilai atau rumus: + - * / mod, &amp; gabung teks, Sqrt(), Len(), Random().</span>
                  </div>
                </div>
              )}
              {(selectedNode.kind === 'Output' || selectedNode.kind === 'Comment' || selectedNode.kind === 'Call') && (
                <>
                  <label>{selectedNode.kind === 'Comment' ? 'Catatan' : selectedNode.kind === 'Call' ? 'Pemanggilan Fungsi' : 'Ekspresi'}</label>
                  <input
                    value={selectedNode.expr ?? ''}
                    placeholder={selectedNode.kind === 'Comment' ? 'misal: Hitung rata-rata' : selectedNode.kind === 'Call' ? 'misal: tampilMenu()' : 'misal: "Hasil: " & x'}
                    onChange={(e) => setSelectedNode({ ...selectedNode, expr: e.target.value })}
                  />
                  {selectedNode.kind === 'Output' && (
                    <div className="fl-assist-box">
                      <div className="fl-assist-head">
                        <span>Sisipkan Variabel / Teks (klik untuk menambahkan)</span>
                      </div>
                      <div className="fl-assist-chips">
                        {declaredVars.map((v) => {
                          const ref = v.isArray ? `${v.name}[0]` : v.name;
                          return (
                            <button
                              key={v.name}
                              type="button"
                              className={`fl-assist-chip t-${v.varType}`}
                              onClick={() => setSelectedNode({ ...selectedNode, expr: appendExprToken(selectedNode.expr ?? '', ref, true) })}
                            >
                              <span>{ref}</span>
                              <small>{v.varType}</small>
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          className="fl-assist-chip op"
                          onClick={() => setSelectedNode({ ...selectedNode, expr: appendExprToken(selectedNode.expr ?? '', '"Hasil: "', true) })}
                        >
                          "Teks"
                        </button>
                        <button
                          type="button"
                          className="fl-assist-chip op"
                          onClick={() => setSelectedNode({ ...selectedNode, expr: appendExprToken(selectedNode.expr ?? '', '&') })}
                        >
                          &amp;
                        </button>
                      </div>
                    </div>
                  )}
                  {selectedNode.kind === 'Call' && (
                    <div className="fl-assist-box">
                      <div className="fl-assist-head"><span>Fungsi Tersedia</span></div>
                      {program.functions.length > 1 ? (
                        <div className="fl-assist-chips">
                          {program.functions.slice(1).map((fn) => {
                            const sig = `${fn.name}(${fn.params.map((p) => p.name).join(', ')})`;
                            return (
                              <button
                                key={fn.name}
                                type="button"
                                className="fl-assist-chip op"
                                onClick={() => setSelectedNode({ ...selectedNode, expr: sig })}
                              >
                                {sig}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <span className="fl-edit-help">Belum ada fungsi buatan selain Main. Klik "+ Fungsi" di atas kanvas untuk membuatnya.</span>
                      )}
                    </div>
                  )}
                  <span className="fl-edit-help">
                    {selectedNode.kind === 'Comment'
                      ? 'Catatan dokumentasi di flowchart; dilewati saat program dijalankan.'
                      : selectedNode.kind === 'Call'
                      ? 'Tulis nama fungsi beserta tanda kurung dan argumennya, misal: tampilMenu().'
                      : 'Gunakan tanda kutip untuk teks dan & untuk menggabung teks dengan variabel, misal: "Hasil: " & x.'}
                  </span>
                </>
              )}
              {ADVANCED_KIND_SET.has(selectedNode.kind) && (
                <>
                  <label>Label / Keterangan Simbol</label>
                  <input
                    value={selectedNode.expr ?? ''}
                    placeholder="misal: keterangan proses atau nama data"
                    onChange={(e) => setSelectedNode({ ...selectedNode, expr: e.target.value })}
                  />
                  <span className="fl-edit-help">
                    Simbol standar ISO 5807 untuk dokumentasi alur sistem, proses lanjutan, dan media data.
                  </span>
                </>
              )}
              {selectedNode.kind === 'ManualInput' && (
                <>
                  <label>Variabel Target (opsional)</label>
                  <input
                    value={selectedNode.target ?? ''}
                    placeholder="misal: pin atau data[0]"
                    onChange={(e) => setSelectedNode({ ...selectedNode, target: e.target.value })}
                  />
                  {declaredVars.length > 0 ? (
                    <div className="fl-assist-box">
                      <div className="fl-assist-head">
                        <span>Variabel Tersedia (klik untuk pilih, klik lagi untuk mengosongkan)</span>
                      </div>
                      <div className="fl-assist-chips">
                        {declaredVars.map((v) => {
                          const ref = v.isArray ? `${v.name}[0]` : v.name;
                          return (
                            <button
                              key={v.name}
                              type="button"
                              className={`fl-assist-chip t-${v.varType} ${selectedNode.target === ref ? 'is-active' : ''}`}
                              onClick={() => setSelectedNode({ ...selectedNode, target: selectedNode.target === ref ? '' : ref })}
                            >
                              <span>{ref}</span>
                              <small>{v.varType}{v.isArray ? '[]' : ''}</small>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="fl-assist-box">
                      <span className="fl-edit-help">Belum ada variabel — tambahkan simbol Declare terlebih dahulu agar muncul di sini.</span>
                    </div>
                  )}
                  <span className="fl-edit-help">
                    Saat dijalankan, program berhenti menunggu ketikan di Console dan menyimpannya ke variabel ini. Bila dikosongkan, Flogic memakai variabel skalar yang namanya tertulis di label; jika tidak ada, nilai hanya ditunggu lalu dibuang.
                  </span>
                </>
              )}
              {selectedNode.kind === 'Delay' && (
                <span className="fl-edit-help">Tulis durasi di label, mis. "3 detik", "500 ms", atau "1 menit". Simulasi membatasi jeda maksimal 3 detik.</span>
              )}
              {selectedNode.kind === 'Sort' && (
                <span className="fl-edit-help">Sebut nama array di label (mis. "nilai" atau "nilai desc") agar array benar-benar diurutkan saat simulasi.</span>
              )}
              {(selectedNode.kind === 'If' || selectedNode.kind === 'While' || selectedNode.kind === 'Do') && (
                <>
                  <label>Kondisi (Ekspresi Boolean)</label>
                  <input
                    value={selectedNode.condition ?? ''}
                    placeholder="misal: x > 0"
                    onChange={(e) => setSelectedNode({ ...selectedNode, condition: e.target.value })}
                  />
                  <div className="fl-assist-box">
                    <div className="fl-assist-head"><span>Sisipkan Variabel &amp; Operator Kondisi</span></div>
                    <div className="fl-assist-chips">
                      {declaredVars.map((v) => {
                        const ref = v.isArray ? `${v.name}[0]` : v.name;
                        return (
                          <button
                            key={v.name}
                            type="button"
                            className={`fl-assist-chip t-${v.varType}`}
                            onClick={() => setSelectedNode({ ...selectedNode, condition: appendExprToken(selectedNode.condition ?? '', ref) })}
                          >
                            <span>{ref}</span>
                          </button>
                        );
                      })}
                      {['==', '!=', '<', '<=', '>', '>=', 'mod', 'and', 'or', 'not', 'true', 'false'].map((op) => (
                        <button
                          key={op}
                          type="button"
                          className="fl-assist-chip op"
                          onClick={() => setSelectedNode({ ...selectedNode, condition: appendExprToken(selectedNode.condition ?? '', op) })}
                        >
                          {op}
                        </button>
                      ))}
                    </div>
                  </div>
                  <span className="fl-edit-help">Gunakan operator perbandingan (==, !=, &lt;, &lt;=, &gt;, &gt;=) dan logika (and, or, not).</span>
                </>
              )}
              {selectedNode.kind === 'For' && (
                <>
                  <label>Variabel Penghitung</label>
                  <input value={selectedNode.forVar ?? 'i'} onChange={(e) => setSelectedNode({ ...selectedNode, forVar: e.target.value })} />
                  <div className="fl-assist-box">
                    <div className="fl-assist-head"><span>Variabel Penghitung Cepat</span></div>
                    <div className="fl-assist-chips">
                      {Array.from(new Set([...declaredVars.filter((v) => v.varType === 'Integer').map((v) => v.name), 'i', 'j', 'k'])).map((vn) => (
                        <button
                          key={vn}
                          type="button"
                          className="fl-assist-chip t-Integer"
                          onClick={() => setSelectedNode({ ...selectedNode, forVar: vn })}
                        >
                          <span>{vn}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <label>Nilai Awal</label>
                  <input value={selectedNode.forStart ?? '0'} onChange={(e) => setSelectedNode({ ...selectedNode, forStart: e.target.value })} />
                  <div className="fl-assist-box">
                    <div className="fl-assist-head"><span>Nilai Awal Cepat</span></div>
                    <div className="fl-assist-chips">
                      {['0', '1'].map((sv) => (
                        <button
                          key={sv}
                          type="button"
                          className="fl-assist-chip op"
                          onClick={() => setSelectedNode({ ...selectedNode, forStart: sv })}
                        >
                          {sv}
                        </button>
                      ))}
                      {declaredVars
                        .filter((v) => v.varType === 'Integer')
                        .map((v) => (
                          <button
                            key={v.name}
                            type="button"
                            className="fl-assist-chip t-Integer"
                            onClick={() => setSelectedNode({ ...selectedNode, forStart: v.name })}
                          >
                            <span>{v.name}</span>
                          </button>
                        ))}
                    </div>
                  </div>
                  <label>Nilai Akhir</label>
                  <input value={selectedNode.forEnd ?? '4'} onChange={(e) => setSelectedNode({ ...selectedNode, forEnd: e.target.value })} />
                  <div className="fl-assist-box">
                    <div className="fl-assist-head"><span>Nilai Akhir Cepat</span></div>
                    <div className="fl-assist-chips">
                      {['4', '5', '9', '10'].map((ev) => (
                        <button
                          key={ev}
                          type="button"
                          className="fl-assist-chip op"
                          onClick={() => setSelectedNode({ ...selectedNode, forEnd: ev })}
                        >
                          {ev}
                        </button>
                      ))}
                      {declaredVars
                        .filter((v) => v.varType === 'Integer')
                        .map((v) => (
                          <button
                            key={v.name}
                            type="button"
                            className="fl-assist-chip t-Integer"
                            onClick={() => setSelectedNode({ ...selectedNode, forEnd: v.name })}
                          >
                            <span>{v.name}</span>
                          </button>
                        ))}
                    </div>
                  </div>
                  <span className="fl-edit-help">Loop berjalan dari Nilai Awal hingga Nilai Akhir inklusif (misal: 0 ke 4 = 5 kali).</span>
                </>
              )}
              {selectedNode.kind === 'Breakpoint' && (
                <>
                  <label>Kondisi Breakpoint (kosongkan = selalu jeda)</label>
                  <input
                    value={selectedNode.bpCondition ?? ''}
                    placeholder="misal: i == 3"
                    onChange={(e) => setSelectedNode({ ...selectedNode, bpCondition: e.target.value })}
                  />
                  <div className="fl-assist-box">
                    <div className="fl-assist-head"><span>Sisipkan Variabel &amp; Pembanding</span></div>
                    <div className="fl-assist-chips">
                      {declaredVars.map((v) => (
                        <button
                          key={v.name}
                          type="button"
                          className={`fl-assist-chip t-${v.varType}`}
                          onClick={() => setSelectedNode({ ...selectedNode, bpCondition: appendExprToken(selectedNode.bpCondition ?? '', v.name) })}
                        >
                          <span>{v.name}</span>
                        </button>
                      ))}
                      {['==', '!=', '>', '>=', '<', '<=', 'and', 'or'].map((op) => (
                        <button
                          key={op}
                          type="button"
                          className="fl-assist-chip op"
                          onClick={() => setSelectedNode({ ...selectedNode, bpCondition: appendExprToken(selectedNode.bpCondition ?? '', op) })}
                        >
                          {op}
                        </button>
                      ))}
                    </div>
                  </div>
                  <span className="fl-edit-help">Program akan berhenti sementara di titik ini saat Debugging aktif, atau hanya jika kondisi bernilai true.</span>
                </>
              )}
              {selectedNode.kind === 'Forward' && (
                <>
                  <label>Jarak (px)</label>
                  <input value={selectedNode.distance ?? '80'} onChange={(e) => setSelectedNode({ ...selectedNode, distance: e.target.value })} />
                  <div className="fl-assist-box">
                    <div className="fl-assist-head"><span>Nilai Cepat / Variabel</span></div>
                    <div className="fl-assist-chips">
                      {['40', '80', '120', '160'].map((d) => (
                        <button
                          key={d}
                          type="button"
                          className="fl-assist-chip op"
                          onClick={() => setSelectedNode({ ...selectedNode, distance: d })}
                        >
                          {d}
                        </button>
                      ))}
                      {declaredVars
                        .filter((v) => v.varType === 'Integer' || v.varType === 'Real')
                        .map((v) => (
                          <button
                            key={v.name}
                            type="button"
                            className={`fl-assist-chip t-${v.varType}`}
                            onClick={() => setSelectedNode({ ...selectedNode, distance: v.name })}
                          >
                            <span>{v.name}</span>
                          </button>
                        ))}
                    </div>
                  </div>
                  <span className="fl-edit-help">Menggerakkan kura-kura maju sesuai arah saat ini (bisa angka atau ekspresi variabel, misal panjang).</span>
                </>
              )}
              {selectedNode.kind === 'Turn' && (
                <>
                  <label>Arah</label>
                  <CustomSelect
                    fixedMenu
                    ariaLabel="Arah belok"
                    value={selectedNode.turnDir ?? 'right'}
                    onChange={(v) => setSelectedNode({ ...selectedNode, turnDir: v as 'left' | 'right' })}
                    options={[
                      { value: 'right', label: 'Kanan (Right)' },
                      { value: 'left', label: 'Kiri (Left)' },
                    ]}
                  />
                  <label>Sudut (derajat)</label>
                  <input value={selectedNode.angle ?? '90'} onChange={(e) => setSelectedNode({ ...selectedNode, angle: e.target.value })} />
                  <div className="fl-assist-box">
                    <div className="fl-assist-head"><span>Sudut Umum / Variabel</span></div>
                    <div className="fl-assist-chips">
                      {['45', '60', '90', '120', '180'].map((deg) => (
                        <button
                          key={deg}
                          type="button"
                          className="fl-assist-chip op"
                          onClick={() => setSelectedNode({ ...selectedNode, angle: deg })}
                        >
                          {deg}°
                        </button>
                      ))}
                      {declaredVars
                        .filter((v) => v.varType === 'Integer' || v.varType === 'Real')
                        .map((v) => (
                          <button
                            key={v.name}
                            type="button"
                            className={`fl-assist-chip t-${v.varType}`}
                            onClick={() => setSelectedNode({ ...selectedNode, angle: v.name })}
                          >
                            <span>{v.name}</span>
                          </button>
                        ))}
                    </div>
                  </div>
                  <span className="fl-edit-help">Contoh: 90 untuk sudut siku-siku persegi, 120 untuk segitiga sama sisi.</span>
                </>
              )}
              {selectedNode.kind === 'Pen' && (
                <>
                  <label className="fl-chk">
                    <input type="checkbox" checked={selectedNode.penDown ?? true} onChange={(e) => setSelectedNode({ ...selectedNode, penDown: e.target.checked })} />
                    Pen Down (menggambar garis)
                  </label>
                  <label>Warna Pena</label>
                  <input value={selectedNode.penColor ?? '#38bdf8'} onChange={(e) => setSelectedNode({ ...selectedNode, penColor: e.target.value })} />
                  <div className="fl-pen-swatches">
                    {['#38bdf8', '#4ade80', '#f87171', '#facc15', '#c084fc', '#ffffff'].map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        className={`fl-pen-swatch ${(selectedNode.penColor ?? '#38bdf8').toLowerCase() === hex ? 'on' : ''}`}
                        onClick={() => setSelectedNode({ ...selectedNode, penColor: hex })}
                      >
                        <span style={{ background: hex }} />
                      </button>
                    ))}
                  </div>
                  <span className="fl-edit-help">Matikan Pen Down untuk memindahkan kura-kura tanpa menggambar. Warna mendukung kode hex (misal #38bdf8).</span>
                </>
              )}
              {(selectedNode.kind === 'Home' || selectedNode.kind === 'Clear' || selectedNode.kind === 'Close') && (
                <span className="fl-edit-help">
                  {selectedNode.kind === 'Home'
                    ? 'Mengembalikan posisi kura-kura ke titik pusat (0, 0) dengan arah 90 derajat.'
                    : selectedNode.kind === 'Clear'
                    ? 'Membersihkan seluruh garis gambar pada Turtle Window.'
                    : 'Menutup file yang sedang terbuka dan menyimpan hasil penulisan.'}
                </span>
              )}
              {selectedNode.kind === 'Open' && (
                <>
                  <label>Nama File</label>
                  <input
                    value={selectedNode.fileName ?? 'data.txt'}
                    placeholder="misal: data.txt"
                    onChange={(e) => setSelectedNode({ ...selectedNode, fileName: e.target.value })}
                  />
                  <div className="fl-assist-box">
                    <div className="fl-assist-head"><span>Nama File Cepat</span></div>
                    <div className="fl-assist-chips">
                      {['data.txt', 'input.txt', 'output.txt', 'nilai.txt'].map((fn) => (
                        <button
                          key={fn}
                          type="button"
                          className="fl-assist-chip"
                          onClick={() => setSelectedNode({ ...selectedNode, fileName: fn })}
                        >
                          {fn}
                        </button>
                      ))}
                    </div>
                  </div>
                  <label>Mode File</label>
                  <div className="fl-radio-group" role="radiogroup" aria-label="Mode file" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
                    {([
                      { id: 'read', label: 'Read (Baca)' },
                      { id: 'write', label: 'Write (Tulis)' },
                    ] as const).map((m) => (
                      <label key={m.id} className={`fl-radio-opt ${(selectedNode.fileMode ?? 'read') === m.id ? 'is-active' : ''}`}>
                        <input
                          type="radio"
                          name="file-mode"
                          value={m.id}
                          checked={(selectedNode.fileMode ?? 'read') === m.id}
                          onChange={() => setSelectedNode({ ...selectedNode, fileMode: m.id })}
                        />
                        <span>{m.label}</span>
                      </label>
                    ))}
                  </div>
                  <span className="fl-edit-help">Buka file teks sebelum menggunakan Read atau Write, lalu akhiri dengan Close.</span>
                </>
              )}
              {selectedNode.kind === 'Read' && (
                <>
                  <label>Variabel Tujuan</label>
                  <input
                    value={selectedNode.target ?? ''}
                    placeholder="misal: baris"
                    onChange={(e) => setSelectedNode({ ...selectedNode, target: e.target.value })}
                  />
                  {declaredVars.length > 0 ? (
                    <div className="fl-assist-box">
                      <div className="fl-assist-head"><span>Variabel Tersedia (klik untuk pilih)</span></div>
                      <div className="fl-assist-chips">
                        {declaredVars.map((v) => {
                          const ref = v.isArray ? `${v.name}[0]` : v.name;
                          return (
                            <button
                              key={v.name}
                              type="button"
                              className={`fl-assist-chip t-${v.varType}`}
                              onClick={() => setSelectedNode({ ...selectedNode, target: ref })}
                            >
                              <span>{ref}</span>
                              <small>{v.varType}</small>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="fl-assist-box">
                      <span className="fl-edit-help">Belum ada variabel — tambahkan simbol Declare terlebih dahulu.</span>
                    </div>
                  )}
                  <span className="fl-edit-help">Membaca satu baris dari file yang dibuka dalam mode Read ke variabel tujuan.</span>
                </>
              )}
              {selectedNode.kind === 'Write' && (
                <>
                  <label>Ekspresi yang Ditulis</label>
                  <input
                    value={selectedNode.expr ?? ''}
                    placeholder='misal: "Nama: " & nama'
                    onChange={(e) => setSelectedNode({ ...selectedNode, expr: e.target.value })}
                  />
                  <div className="fl-assist-box">
                    <div className="fl-assist-head"><span>Sisipkan Variabel / Teks</span></div>
                    <div className="fl-assist-chips">
                      {declaredVars.map((v) => {
                        const ref = v.isArray ? `${v.name}[0]` : v.name;
                        return (
                          <button
                            key={v.name}
                            type="button"
                            className={`fl-assist-chip t-${v.varType}`}
                            onClick={() => setSelectedNode({ ...selectedNode, expr: appendExprToken(selectedNode.expr ?? '', ref, true) })}
                          >
                            <span>{ref}</span>
                            <small>{v.varType}</small>
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        className="fl-assist-chip op"
                        onClick={() => setSelectedNode({ ...selectedNode, expr: appendExprToken(selectedNode.expr ?? '', '"Teks"', true) })}
                      >
                        "Teks"
                      </button>
                      <button
                        type="button"
                        className="fl-assist-chip op"
                        onClick={() => setSelectedNode({ ...selectedNode, expr: appendExprToken(selectedNode.expr ?? '', '&') })}
                      >
                        &amp;
                      </button>
                    </div>
                  </div>
                  <span className="fl-edit-help">Menulis satu baris ke file yang dibuka dalam mode Write.</span>
                </>
              )}
              <div className="fl-edit-actions">
                <button
                  type="button"
                  className="btn-run"
                  onClick={() => {
                    commitProgram({
                      ...program,
                      functions: program.functions.map((f, idx) =>
                        idx === safeFnIndex ? { ...f, body: updateNodeInTree(f.body, selectedNode) } : f
                      ),
                    });
                    setSelectedNode(null);
                    pushToast(`Simbol ${selectedNode.kind} berhasil diperbarui.`, 'ok');
                  }}
                >
                  Simpan
                </button>
              </div>
            </div>
          </>
        )}
      </Modal>
      {/* Modal Pintasan Keyboard & Kontrol */}
      {noteOpen && (
        <NoteWindow
          key={activeProject.id}
          projectName={activeProject.name}
          text={noteText}
          locked={noteState?.locked ?? false}
          x={noteState?.x}
          y={noteState?.y}
          w={noteState?.w}
          h={noteState?.h}
          onText={(t) => updateNote({ text: t }, true)}
          onGeometry={(g) => updateNote(g)}
          onLock={(locked) => updateNote({ locked })}
          onClose={() => updateNote({ open: false })}
          onDownload={exportNoteMd}
          onCopy={copyNote}
        />
      )}
      {lintOpen && <LintPanel issues={lintIssues} onJump={jumpToIssue} onClose={() => setLintOpen(false)} />}
      {searchOpen && <NodeSearch program={program} onJump={jumpToFlat} onClose={() => setSearchOpen(false)} />}
      {timelineOpen && (
        <TimelinePanel trace={trace} index={traceIndex} live={running} onSelect={selectTrace} onClose={() => setTimelineOpen(false)} />
      )}
      <TestCasesModal open={testsOpen} program={program} onClose={() => setTestsOpen(false)} />

      <Modal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)}>
            <div className="wb-modal-head">
              <b>Pintasan Keyboard, Mouse &amp; Trackpad</b>
              <button type="button" className="wb-toast-close" onClick={() => setShortcutsOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="wb-modal-body fl-shortcut-list">
              <div className="fl-shortcut-sec">
                <h5>Mouse &amp; Trackpad</h5>
                <div className="fl-shortcut-row"><span>Pinch Trackpad / <kbd>Ctrl</kbd> + Scroll</span><span>Zoom masuk / keluar</span></div>
                <div className="fl-shortcut-row"><span><kbd>Space</kbd> + Geser / Klik Tengah</span><span>Geser kanvas (Pan)</span></div>
                <div className="fl-shortcut-row"><span><kbd>Shift</kbd> + Scroll</span><span>Geser horizontal</span></div>
                <div className="fl-shortcut-row"><span>Scroll dua jari</span><span>Geser bebas di kanvas</span></div>
              </div>
              <div className="fl-shortcut-sec">
                <h5>Keyboard</h5>
                <div className="fl-shortcut-row"><span><kbd>Ctrl</kbd> + <kbd>Z</kbd> / <kbd>Ctrl</kbd> + <kbd>Y</kbd></span><span>Undo / Redo</span></div>
                <div className="fl-shortcut-row"><span><kbd>F5</kbd> / <kbd>Ctrl</kbd> + <kbd>Enter</kbd></span><span>Run / Pause</span></div>
                <div className="fl-shortcut-row"><span><kbd>F10</kbd></span><span>Step (1 simbol)</span></div>
                <div className="fl-shortcut-row"><span><kbd>Shift</kbd> + <kbd>F5</kbd></span><span>Stop program</span></div>
                <div className="fl-shortcut-row"><span><kbd>V</kbd></span><span>Mode Kursor / Pilih</span></div>
                <div className="fl-shortcut-row"><span><kbd>H</kbd></span><span>Toggle Pan Mode</span></div>
                <div className="fl-shortcut-row"><span><kbd>G</kbd></span><span>Ganti latar (Titik / Garis / Polos)</span></div>
                <div className="fl-shortcut-row"><span><kbd>1</kbd> / <kbd>2</kbd> / <kbd>3</kbd> / <kbd>4</kbd></span><span>Konsol / Variabel / Source Code / Turtle</span></div>
                <div className="fl-shortcut-row"><span><kbd>L</kbd> / <kbd>D</kbd> / <kbd>M</kbd></span><span>Layout Windows / Mode Draw / Minimap</span></div>
                <div className="fl-shortcut-row"><span><kbd>B</kbd></span><span>Buka / tutup panel kanan</span></div>
                <div className="fl-shortcut-row"><span><kbd>+</kbd> / <kbd>-</kbd> / <kbd>0</kbd></span><span>Zoom in / out / reset 100%</span></div>
                <div className="fl-shortcut-row"><span><kbd>?</kbd> / <kbd>Esc</kbd></span><span>Buka bantuan / tutup modal</span></div>
              </div>
            </div>
      </Modal>

      {/* Modal Buat Project Baru */}
      <Modal open={newProjOpen} onClose={() => setNewProjOpen(false)}>
            <div className="wb-modal-head">
              <b>Buat Project Baru</b>
              <button type="button" className="wb-toast-close" onClick={() => setNewProjOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <form
              className="wb-modal-body fl-edit-form"
              onSubmit={(e) => {
                e.preventDefault();
                const name = newProjName.trim() || 'Project Baru';
                createProject({ name, functions: [{ name: 'Main', params: [], body: [] }] }, name);
                setNewProjOpen(false);
              }}
            >
              <label>Nama Project</label>
              <input
                autoFocus
                placeholder="misal: Hitung Luas Segitiga"
                value={newProjName}
                onChange={(e) => setNewProjName(e.target.value)}
              />
              <span className="fl-edit-help">Project otomatis tersimpan (Autosave) dan dapat dipilih kapan saja dari daftar project di header.</span>
              <div className="fl-edit-actions">
                <button type="submit" className="btn-run">
                  <Plus size={14} />Buat Project
                </button>
              </div>
            </form>
      </Modal>

      {/* Modal Import Project */}
      <Modal open={importOpen} onClose={() => setImportOpen(false)}>
            <div className="wb-modal-head">
              <b>Import Project</b>
              <button type="button" className="wb-toast-close" onClick={() => setImportOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="wb-modal-body">
              <div
                className={`fl-dropzone ${dragOver ? 'is-drag' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) handleFilePick(f);
                }}
              >
                <div className="fl-drop-icon">
                  <Upload size={18} />
                </div>
                <p>
                  Drag and Drop file here or{' '}
                  <button type="button" className="fl-choose-link" onClick={() => fileInputRef.current?.click()}>
                    Choose file
                  </button>
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,.fprg,.xml"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFilePick(f);
                    e.target.value = '';
                  }}
                />
              </div>

              <div className="fl-drop-meta">
                <span>Supported formats: JSON, FPRG, XML</span>
                <span>Maximum size: 10MB</span>
              </div>

              {importFile && (
                <div className="fl-file-card">
                  <span className="fl-file-badge">{importFile.ext}</span>
                  <div className="fl-file-info">
                    <b>{importFile.name}</b>
                    <span>{formatBytes(importFile.size)}</span>
                  </div>
                  <button type="button" className="fl-file-rm" onClick={() => setImportFile(null)} title="Hapus file">
                    <X size={15} />
                  </button>
                </div>
              )}

              {importErr && <p className="fl-import-err">{importErr}</p>}

              <div className="fl-edit-actions">
                <button type="button" className="btn-run" disabled={!importFile} onClick={confirmImport}>
                  Import
                </button>
              </div>
            </div>
      </Modal>

      {/* Modal Export Project */}
      <Modal open={exportOpen} onClose={() => setExportOpen(false)}>
            <div className="wb-modal-head">
              <b>Export Project</b>
              <button type="button" className="wb-toast-close" onClick={() => setExportOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="wb-modal-body fl-export-list">
              {exportFeedback && (
                <div className="fl-export-toast">
                  <Check size={14} />
                  <span>{exportFeedback}</span>
                </div>
              )}

              {!IS_APP && (
              <button type="button" className="fl-export-item is-featured" onClick={shareViaLink}>
                <span className="fl-export-ico"><Link2 size={16} /></span>
                <div>
                  <b>Share via link</b>
                  <span>Send a link; it opens a copy of this program</span>
                </div>
                <span className="fl-export-pill">Copy link</span>
              </button>
              )}

              <div className="fl-export-sec">Program File</div>
              <div className="fl-export-grid two">
                <button
                  type="button"
                  className="fl-export-tile"
                  onClick={() => {
                    downloadText(`${fileSlug}.json`, JSON.stringify(program, null, 2), 'application/json');
                    showExportToast('File .json berhasil diunduh.');
                  }}
                >
                  <span className="fl-export-ico"><FileJson size={16} /></span>
                  <div>
                    <b>Flogic (.json)</b>
                    <span>Opens again with Import</span>
                  </div>
                </button>

                <button
                  type="button"
                  className="fl-export-tile"
                  onClick={() => {
                    downloadText(`${fileSlug}.fprg`, programToXml(program), 'application/xml');
                    showExportToast('File .fprg berhasil diunduh.');
                  }}
                >
                  <span className="fl-export-ico"><FileCode size={16} /></span>
                  <div>
                    <b>Flowgorithm (.fprg)</b>
                    <span>Opens in Flowgorithm</span>
                  </div>
                </button>
              </div>

              <div className="fl-export-sec">Image</div>
              <div className="fl-export-grid three">
                <button type="button" className="fl-export-tile" onClick={copyFlowImage}>
                  <span className="fl-export-ico"><Copy size={16} /></span>
                  <div>
                    <b>Copy image</b>
                    <span>Word, slides or chat</span>
                  </div>
                </button>

                <button type="button" className="fl-export-tile" onClick={downloadFlowPng}>
                  <span className="fl-export-ico"><FileImage size={16} /></span>
                  <div>
                    <b>Image (.png)</b>
                    <span>Reports and slides</span>
                  </div>
                </button>

                <button type="button" className="fl-export-tile" onClick={downloadFlowSvg}>
                  <span className="fl-export-ico"><Share2 size={16} /></span>
                  <div>
                    <b>Image (.svg)</b>
                    <span>Sharp at any size</span>
                  </div>
                </button>
              </div>

              <div className="fl-export-sec">Dokumen & kode</div>
              <div className="fl-export-grid three">
                <button type="button" className="fl-export-tile" onClick={printReport}>
                  <span className="fl-export-ico"><Printer size={16} /></span>
                  <div>
                    <b>PDF / Cetak</b>
                    <span>Diagram + kode, A4</span>
                  </div>
                </button>
                <button type="button" className="fl-export-tile" onClick={copyMermaid}>
                  <span className="fl-export-ico"><Workflow size={16} /></span>
                  <div>
                    <b>Salin Mermaid</b>
                    <span>Tempel ke README</span>
                  </div>
                </button>
                <button type="button" className="fl-export-tile" onClick={downloadMermaid}>
                  <span className="fl-export-ico"><FileText size={16} /></span>
                  <div>
                    <b>Mermaid (.mmd)</b>
                    <span>Berkas diagram teks</span>
                  </div>
                </button>
                <button type="button" className="fl-export-tile" onClick={downloadSource}>
                  <span className="fl-export-ico"><FileCode size={16} /></span>
                  <div>
                    <b>Kode ({codeLang})</b>
                    <span>Sesuai bahasa terpilih</span>
                  </div>
                </button>
              </div>

              <button
                type="button"
                className="fl-export-json-btn"
                onClick={async () => {
                  await navigator.clipboard.writeText(JSON.stringify(program, null, 2));
                  showExportToast('Teks JSON program disalin ke clipboard!');
                }}
              >
                <Copy size={13} />
                <span>Or copy the program as JSON text</span>
              </button>
            </div>
      </Modal>

      {/* Modal Download App */}
      <Modal open={appModalOpen} onClose={() => setAppModalOpen(false)}>
            <div className="wb-modal-head">
              <div>
                <b>Download Flogic</b>
                <p className="fl-app-subtitle">Get the desktop app for Mac, Windows, or Linux, from the latest stable release or an earlier stable version.</p>
              </div>
              <button type="button" className="wb-toast-close" onClick={() => setAppModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="wb-modal-body fl-app-modal">
              {appFeedback && (
                <div className="fl-export-toast">
                  <Check size={14} />
                  <span>{appFeedback}</span>
                </div>
              )}

              <div className="fl-app-sec-title">Desktop</div>
              <div className="fl-app-cards three">
                <div className="fl-app-os-card">
                  <div className="fl-app-os-head">
                    <img src={OS_ICONS.macos} alt="" className="wb-devicon wb-devicon-inv" width={18} height={18} />
                    <b>Mac</b>
                  </div>
                  <button type="button" className="fl-dl-row primary" onClick={() => downloadAppArtifact('Flogic-Mac-AppleSilicon.command', 'Mac Apple silicon (.dmg)', true)}>
                    <span>Apple silicon</span><span>.dmg ↓</span>
                  </button>
                  <button type="button" className="fl-dl-row primary" onClick={() => downloadAppArtifact('Flogic-Mac-Intel.command', 'Intel Mac (.dmg)')}>
                    <span>Intel Mac</span><span>.dmg ↓</span>
                  </button>
                  <button type="button" className="fl-dl-row" onClick={() => downloadAppArtifact('Flogic-Mac-AppleSilicon-Portable.html', 'Apple silicon (.zip)')}>
                    <span>Apple silicon</span><span>.zip ↓</span>
                  </button>
                  <button type="button" className="fl-dl-row" onClick={() => downloadAppArtifact('Flogic-Mac-Intel-Portable.html', 'Intel Mac (.zip)')}>
                    <span>Intel Mac</span><span>.zip ↓</span>
                  </button>
                </div>

                <div className="fl-app-os-card">
                  <div className="fl-app-os-head">
                    <img src={OS_ICONS.windows} alt="" className="wb-devicon" width={18} height={18} />
                    <b>Windows</b>
                  </div>
                  <button type="button" className="fl-dl-row primary" onClick={() => downloadAppArtifact('Flogic-Windows-x64.bat', 'Windows Installer (64-bit)', true)}>
                    <span>Installer (64-bit)</span><span>.exe ↓</span>
                  </button>
                  <button type="button" className="fl-dl-row" onClick={() => downloadAppArtifact('Flogic-Windows-Portable.html', 'Windows No install (64-bit)')}>
                    <span>No install (64-bit)</span><span>.zip ↓</span>
                  </button>
                </div>

                <div className="fl-app-os-card">
                  <div className="fl-app-os-head">
                    <img src={OS_ICONS.linux} alt="" className="wb-devicon" width={18} height={18} />
                    <b>Linux (experimental)</b>
                  </div>
                  <button type="button" className="fl-dl-row primary" onClick={() => downloadAppArtifact('Flogic.desktop', 'Linux AppImage (64-bit)', true)}>
                    <span>AppImage (64-bit)</span><span>↓</span>
                  </button>
                  <button type="button" className="fl-dl-row" onClick={() => downloadAppArtifact('Flogic-Linux-Portable.html', 'Linux Portable (.tar.gz)')}>
                    <span>Portable (64-bit)</span><span>.tar.gz ↓</span>
                  </button>
                </div>
              </div>

              <div className="fl-app-sec-title">Mobile</div>
              <div className="fl-app-cards two">
                <div className="fl-app-os-card">
                  <div className="fl-app-os-head">
                    <img src={OS_ICONS.android} alt="" className="wb-devicon" width={18} height={18} />
                    <b>Android</b>
                  </div>
                  <button type="button" className="fl-dl-row primary" onClick={() => downloadAppArtifact('Flogic-Android.html', 'Android App (APK / PWA)', true)}>
                    <span>Android App</span><span>.apk ↓</span>
                  </button>
                  <button type="button" className="fl-dl-row" onClick={() => downloadAppArtifact('Flogic-Android-Shortcut.html', 'Android Web Shortcut')}>
                    <span>Web Shortcut</span><span>.html ↓</span>
                  </button>
                </div>

                <div className="fl-app-os-card">
                  <div className="fl-app-os-head">
                    <img src={OS_ICONS.ios} alt="" className="wb-devicon wb-devicon-inv" width={18} height={18} />
                    <b>iOS / iPadOS</b>
                  </div>
                  <button type="button" className="fl-dl-row primary" onClick={() => downloadAppArtifact('Flogic-iOS.html', 'iOS / iPadOS Web App')}>
                    <span>Safari Web App</span><span>.ipa ↓</span>
                  </button>
                  <button type="button" className="fl-dl-row" onClick={() => downloadAppArtifact('Flogic-iOS-Shortcut.html', 'iOS Home Shortcut')}>
                    <span>Home Shortcut</span><span>.html ↓</span>
                  </button>
                </div>
              </div>
            </div>
      </Modal>
      <LayoutWindowsModal
        open={layoutModalOpen}
        current={currentLayout}
        onSelect={applyWindowLayout}
        onClose={() => setLayoutModalOpen(false)}
      />
      <TemplateModal
        open={templateModalOpen}
        onSelect={(prog, label) => createProject(prog, label)}
        onClose={() => setTemplateModalOpen(false)}
      />
      <Modal open={allProjectsOpen} onClose={() => setAllProjectsOpen(false)} maxWidth={640}>
            <div className="wb-modal-head">
              <b>Semua Project ({projects.length})</b>
              <button type="button" className="wb-toast-close" onClick={() => setAllProjectsOpen(false)}>
                <X size={15} />
              </button>
            </div>
            <div className="wb-modal-body fl-edit-form">
              <div className="fl-proj-all-bar">
                <input
                  autoFocus
                  value={projectQuery}
                  placeholder="Cari project..."
                  onChange={(e) => setProjectQuery(e.target.value)}
                />
                <div className="fl-view-toggle" role="group" aria-label="Tampilan project">
                  <Tooltip label="Tampilan Grid" side="bottom">
                    <button
                      type="button"
                      className={projViewMode === 'grid' ? 'on' : ''}
                      onClick={() => setProjViewMode('grid')}
                    >
                      <LayoutGrid size={14} />
                    </button>
                  </Tooltip>
                  <Tooltip label="Tampilan List" side="bottom">
                    <button
                      type="button"
                      className={projViewMode === 'list' ? 'on' : ''}
                      onClick={() => setProjViewMode('list')}
                    >
                      <List size={14} />
                    </button>
                  </Tooltip>
                </div>
              </div>
              <div className="fl-proj-folders-bar">
                <div className={`fl-proj-folder-chip ${activeFolderFilter === 'all' ? 'is-active' : ''}`}>
                  <button type="button" className="fl-proj-folder-btn" onClick={() => setActiveFolderFilter('all')}>
                    <span>Semua ({projects.length})</span>
                  </button>
                </div>
                <div className={`fl-proj-folder-chip ${activeFolderFilter === 'none' ? 'is-active' : ''}`}>
                  <button type="button" className="fl-proj-folder-btn" onClick={() => setActiveFolderFilter('none')}>
                    <span>Tanpa Grup ({projects.filter((p) => !p.folderId || !folders.some((f) => f.id === p.folderId)).length})</span>
                  </button>
                </div>
                {folders.map((fld) => {
                  const count = projects.filter((p) => p.folderId === fld.id).length;
                  return (
                    <div key={fld.id} className={`fl-proj-folder-chip ${activeFolderFilter === fld.id ? 'is-active' : ''}`}>
                      <button type="button" className="fl-proj-folder-btn" onClick={() => setActiveFolderFilter(fld.id)}>
                        <Folder size={12} />
                        <span>{fld.name} ({count})</span>
                      </button>
                      <Tooltip label="Ubah nama grup" side="top">
                        <button
                          type="button"
                          className="fl-proj-folder-act"
                          onClick={() => setFolderEdit({ mode: 'rename', id: fld.id, name: fld.name })}
                        >
                          <Pencil size={10} />
                        </button>
                      </Tooltip>
                      <Tooltip label="Hapus grup" side="top">
                        <button
                          type="button"
                          className="fl-proj-folder-act is-del"
                          onClick={() => deleteFolder(fld.id)}
                        >
                          <X size={11} />
                        </button>
                      </Tooltip>
                    </div>
                  );
                })}
                <button
                  type="button"
                  className="fl-proj-folder-add"
                  onClick={() => setFolderEdit({ mode: 'create', name: '' })}
                >
                  <FolderPlus size={12} />
                  <span>Grup Baru</span>
                </button>
              </div>
              {folderEdit && (
                <div className="fl-proj-folder-create">
                  <Folder size={14} style={{ color: 'var(--muted)', flexShrink: 0 }} />
                  <input
                    autoFocus
                    value={folderEdit.name}
                    placeholder={folderEdit.mode === 'create' ? 'Nama grup/folder baru...' : 'Nama grup baru...'}
                    onChange={(e) => setFolderEdit({ ...folderEdit, name: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') saveFolderDraft();
                      if (e.key === 'Escape') setFolderEdit(null);
                    }}
                  />
                  <button type="button" className="btn-run" onClick={saveFolderDraft}>
                    Simpan
                  </button>
                  <button type="button" onClick={() => setFolderEdit(null)}>
                    Batal
                  </button>
                </div>
              )}
              {(() => {
                const filteredProjects = recentProjects.filter((p) => {
                  const matchesQuery = (p.name || 'Tanpa Nama').toLowerCase().includes(projectQuery.trim().toLowerCase());
                  if (!matchesQuery) return false;
                  if (activeFolderFilter === 'all') return true;
                  if (activeFolderFilter === 'none') return !p.folderId || !folders.some((f) => f.id === p.folderId);
                  return p.folderId === activeFolderFilter;
                });
                return (
                  <>
                    {projViewMode === 'grid' ? (
                <div className="fl-proj-all-grid">
                  {filteredProjects.map((p) => (
                    <div key={p.id} className={`fl-proj-all-card ${p.id === activeProject.id ? 'is-active' : ''}`}>
                      <button
                        type="button"
                        className="fl-proj-all-open"
                        onClick={() => {
                          switchProject(p.id);
                          setAllProjectsOpen(false);
                        }}
                      >
                        <div className="fl-proj-all-top">
                          <span className="fl-proj-all-icon">
                            <FileCode size={15} />
                          </span>
                          {activeFolderFilter === 'all' &&
                            p.folderId &&
                            folders.some((f) => f.id === p.folderId) && (
                              <span className="fl-proj-folder-badge">
                                <Folder size={10} />
                                {folders.find((f) => f.id === p.folderId)?.name}
                              </span>
                            )}
                        </div>
                        <b>{p.name || 'Tanpa Nama'}</b>
                        <span>
                          {p.program.functions.length} fungsi · {new Date(p.updatedAt).toLocaleString('id-ID')}
                        </span>
                      </button>
                      {folders.length > 0 && (
                        <div className="fl-proj-folder-row" onClick={(e) => e.stopPropagation()}>
                          <span className="fl-proj-folder-row-lbl">
                            <Folder size={11} /> Grup
                          </span>
                          <CustomSelect
                            size="sm"
                            fixedMenu
                            className="fl-proj-folder-csel"
                            ariaLabel={`Pilih grup untuk ${p.name || 'project'}`}
                            value={p.folderId && folders.some((f) => f.id === p.folderId) ? p.folderId : ''}
                            onChange={(val) => moveProjectToFolder(p.id, val || undefined)}
                            options={[
                              { value: '', label: 'Tanpa Grup' },
                              ...folders.map((fld) => ({ value: fld.id, label: fld.name })),
                            ]}
                          />
                        </div>
                      )}
                      <div className="fl-proj-all-actions">
                        {p.id === activeProject.id && <Check size={14} className="fl-proj-chk" />}
                        {projects.length > 1 && (
                          <Tooltip label="Hapus project" side="top">
                            <button
                              type="button"
                              className="fl-proj-del"
                              onClick={(e) => {
                                e.stopPropagation();
                                requestDeleteProject(p);
                              }}
                            >
                              <Trash2 size={13} />
                            </button>
                          </Tooltip>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="fl-proj-menu-list" style={{ maxHeight: 360 }}>
                  {filteredProjects.map((p) => (
                    <div key={p.id} className={`fl-proj-menu-row ${p.id === activeProject.id ? 'is-active' : ''}`}>
                      <button
                        type="button"
                        className="fl-proj-menu-item"
                        onClick={() => {
                          switchProject(p.id);
                          setAllProjectsOpen(false);
                        }}
                      >
                        <FileCode size={15} />
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <b>{p.name || 'Tanpa Nama'}</b>
                            {activeFolderFilter === 'all' &&
                              p.folderId &&
                              folders.some((f) => f.id === p.folderId) && (
                                <span className="fl-proj-folder-badge">
                                  <Folder size={10} />
                                  {folders.find((f) => f.id === p.folderId)?.name}
                                </span>
                              )}
                          </div>
                          <span>
                            {new Date(p.updatedAt).toLocaleString('id-ID')} · {p.program.functions.length} fungsi
                          </span>
                        </div>
                        {p.id === activeProject.id && <Check size={14} className="fl-proj-chk" />}
                      </button>
                      {folders.length > 0 && (
                        <CustomSelect
                          size="sm"
                          fixedMenu
                          className="fl-proj-folder-csel"
                          ariaLabel={`Pilih grup untuk ${p.name || 'project'}`}
                          value={p.folderId && folders.some((f) => f.id === p.folderId) ? p.folderId : ''}
                          onChange={(val) => moveProjectToFolder(p.id, val || undefined)}
                          options={[
                            { value: '', label: 'Tanpa Grup' },
                            ...folders.map((fld) => ({ value: fld.id, label: fld.name })),
                          ]}
                        />
                      )}
                      {projects.length > 1 && (
                        <Tooltip label="Hapus project" side="top">
                          <button
                            type="button"
                            className="fl-proj-del"
                            onClick={(e) => {
                              e.stopPropagation();
                              requestDeleteProject(p);
                            }}
                          >
                            <Trash2 size={13} />
                          </button>
                        </Tooltip>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {filteredProjects.length === 0 && (
                <span className="fl-edit-help" style={{ textAlign: 'center', padding: '16px 0' }}>
                  Tidak ada project yang cocok dengan "{projectQuery}".
                </span>
              )}
                  </>
                );
              })()}
              <div className="fl-edit-actions" style={{ justifyContent: 'space-between' }}>
                <button
                  type="button"
                  onClick={() => {
                    setAllProjectsOpen(false);
                    setTemplateModalOpen(true);
                  }}
                >
                  <LayoutGrid size={14} /> Pilih Template
                </button>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn-run"
                    onClick={() => {
                      setAllProjectsOpen(false);
                      setNewProjName('');
                      setNewProjOpen(true);
                    }}
                  >
                    <Plus size={14} /> New Project
                  </button>
                  <button type="button" onClick={() => setAllProjectsOpen(false)}>
                    Tutup
                  </button>
                </div>
              </div>
            </div>
      </Modal>
      <Modal open={Boolean(fnModal)} onClose={() => setFnModal(null)} maxWidth={480}>
        {fnModal && (
          <>
            <div className="wb-modal-head">
              <b>{fnModal.mode === 'create' ? 'Buat Fungsi Baru' : `Edit Fungsi: ${fnModal.draft.name}`}</b>
              <button type="button" className="wb-toast-close" onClick={() => setFnModal(null)}>
                <X size={15} />
              </button>
            </div>
            <div className="wb-modal-body fl-edit-form">
              <label>Nama Fungsi</label>
              <input
                autoFocus
                value={fnModal.draft.name}
                placeholder="misal: tampilMenu"
                onChange={(e) =>
                  setFnModal({ ...fnModal, err: '', draft: { ...fnModal.draft, name: e.target.value } })
                }
              />
              <div className="fl-assist-box">
                <div className="fl-assist-head">
                  <span>Parameter ({fnModal.draft.params.length})</span>
                  <button
                    type="button"
                    className="fl-assist-chip op"
                    onClick={() =>
                      setFnModal({
                        ...fnModal,
                        draft: {
                          ...fnModal.draft,
                          params: [...fnModal.draft.params, { name: `p${fnModal.draft.params.length + 1}`, type: 'Integer' }],
                        },
                      })
                    }
                  >
                    + Parameter
                  </button>
                </div>
                {fnModal.draft.params.length === 0 && (
                  <span className="fl-edit-help">Tidak ada parameter. Klik + Parameter jika fungsi menerima input.</span>
                )}
                {fnModal.draft.params.map((p, idx) => (
                  <div key={idx} className="fl-fn-param-row">
                    <input
                      value={p.name}
                      placeholder="Nama parameter"
                      onChange={(e) => {
                        const next = [...fnModal.draft.params];
                        next[idx] = { ...p, name: e.target.value };
                        setFnModal({ ...fnModal, draft: { ...fnModal.draft, params: next } });
                      }}
                    />
                    <CustomSelect
                      fixedMenu
                      size="sm"
                      ariaLabel="Tipe parameter"
                      value={p.type}
                      onChange={(v) => {
                        const next = [...fnModal.draft.params];
                        next[idx] = { ...p, type: v as VarType };
                        setFnModal({ ...fnModal, draft: { ...fnModal.draft, params: next } });
                      }}
                      options={[
                        { value: 'Integer', label: 'Integer' },
                        { value: 'Real', label: 'Real' },
                        { value: 'String', label: 'String' },
                        { value: 'Boolean', label: 'Boolean' },
                      ]}
                    />
                    <button
                      type="button"
                      className="fl-fn-del"
                      onClick={() =>
                        setFnModal({
                          ...fnModal,
                          draft: {
                            ...fnModal.draft,
                            params: fnModal.draft.params.filter((_, i) => i !== idx),
                          },
                        })
                      }
                    >
                      <X size={13} />
                    </button>
                  </div>
                ))}
              </div>
              <label>Nilai Kembalian (Return Type)</label>
              <div
                className="fl-radio-group"
                role="radiogroup"
                aria-label="Tipe kembalian"
                style={{ gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' }}
              >
                {(['Void', 'Integer', 'Real', 'String', 'Boolean'] as const).map((t) => {
                  const active = (fnModal.draft.returnType ?? 'Void') === t;
                  return (
                    <label key={t} className={`fl-radio-opt ${active ? 'is-active' : ''}`}>
                      <input
                        type="radio"
                        name="fn-rettype"
                        value={t}
                        checked={active}
                        onChange={() =>
                          setFnModal({
                            ...fnModal,
                            draft: { ...fnModal.draft, returnType: t === 'Void' ? undefined : t },
                          })
                        }
                      />
                      <span>{t}</span>
                    </label>
                  );
                })}
              </div>
              {fnModal.draft.returnType && (
                <>
                  <label>Ekspresi Return</label>
                  <input
                    value={fnModal.draft.returnExpr ?? ''}
                    placeholder="misal: hasil"
                    onChange={(e) =>
                      setFnModal({ ...fnModal, draft: { ...fnModal.draft, returnExpr: e.target.value } })
                    }
                  />
                </>
              )}
              {fnModal.err && <span className="fl-import-err">{fnModal.err}</span>}
              <div className="fl-edit-actions">
                <button
                  type="button"
                  className="btn-run"
                  onClick={() => {
                    const cleanName = fnModal.draft.name.trim();
                    if (!/^[A-Za-z_]\w*$/.test(cleanName)) {
                      setFnModal({ ...fnModal, err: 'Nama fungsi harus huruf/angka tanpa spasi.' });
                      return;
                    }
                    const dup = program.functions.some(
                      (f, i) => i !== fnModal.index && f.name.toLowerCase() === cleanName.toLowerCase()
                    );
                    if (dup) {
                      setFnModal({ ...fnModal, err: `Fungsi "${cleanName}" sudah ada.` });
                      return;
                    }
                    const cleanFn: FlowFunction = {
                      ...fnModal.draft,
                      name: cleanName,
                      params: fnModal.draft.params.filter((p) => p.name.trim()),
                    };
                    if (fnModal.mode === 'create') {
                      commitProgram({ ...program, functions: [...program.functions, cleanFn] });
                      setActiveFnIndex(program.functions.length);
                      pushToast(`Fungsi "${cleanName}()" berhasil dibuat.`, 'ok');
                    } else {
                      commitProgram({
                        ...program,
                        functions: program.functions.map((f, i) => (i === fnModal.index ? cleanFn : f)),
                      });
                      pushToast(`Fungsi "${cleanName}()" berhasil diperbarui.`, 'ok');
                    }
                    setFnModal(null);
                  }}
                >
                  Simpan Fungsi
                </button>
              </div>
            </div>
          </>
        )}
      </Modal>
      <Modal open={Boolean(confirmModal)} onClose={() => setConfirmModal(null)} maxWidth={420}>
        {activeConfirm && (
          <>
            <div className="wb-modal-head">
              <b>{activeConfirm.title}</b>
              <button type="button" className="wb-toast-close" onClick={() => setConfirmModal(null)}>
                <X size={15} />
              </button>
            </div>
            <div className="wb-modal-body fl-edit-form">
              <p style={{ margin: 0, color: 'var(--text)', lineHeight: 1.5 }}>{activeConfirm.message}</p>
              <div className="fl-edit-actions" style={{ gap: 8 }}>
                <button type="button" onClick={() => setConfirmModal(null)}>
                  Batal
                </button>
                <button
                  type="button"
                  style={{ background: '#dc2626', borderColor: '#ef4444', color: '#fff', fontWeight: 700 }}
                  onClick={activeConfirm.onConfirm}
                >
                  <Trash2 size={14} /> {activeConfirm.confirmLabel}
                </button>
              </div>
            </div>
          </>
        )}
      </Modal>
      {ctxMenu && (
        <ContextMenu
          x={ctxMenu.x}
          y={ctxMenu.y}
          items={ctxMenu.items}
          onClose={() => setCtxMenu(null)}
        />
      )}
      {toasts.length > 0 && (
        <div
          className="fl-toast-stack"
          aria-live="polite"
          style={{ '--toast-count': toasts.length } as React.CSSProperties}
        >
          {toasts.map((t, idx) => {
            const depth = toasts.length - 1 - idx;
            return (
            <div
              key={t.id}
              data-depth={depth}
              className={`wb-toast ${t.tone} ${t.closing ? 'is-closing' : ''}`.trim()}
              role="status"
              style={{ '--toast-depth': depth } as React.CSSProperties}
            >
              {t.tone === 'ok' ? (
                <CheckCircle2 size={15} />
              ) : t.tone === 'bad' ? (
                <AlertCircle size={15} />
              ) : (
                <Info size={15} />
              )}
              <span>{t.text}</span>
              <button
                type="button"
                className="wb-toast-close"
                aria-label="Tutup notifikasi"
                onClick={() => dismissToast(t.id)}
              >
                <X size={13} />
              </button>
            </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
