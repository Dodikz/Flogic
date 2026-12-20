export type VarType = 'Integer' | 'Real' | 'String' | 'Boolean';

export type SymbolKind =
  | 'Declare'
  | 'Input'
  | 'Assign'
  | 'Output'
  | 'If'
  | 'While'
  | 'Do'
  | 'For'
  | 'Call'
  | 'Comment'
  | 'Breakpoint'
  | 'Forward'
  | 'Turn'
  | 'Pen'
  | 'Home'
  | 'Clear'
  | 'Open'
  | 'Read'
  | 'Write'
  | 'Close'
  // Basic Connector & Preparation
  | 'OnPageConnector'
  | 'OffPageConnector'
  | 'Preparation'
  // Advanced: Proses Lanjutan
  | 'ManualOperation'
  | 'LoopLimit'
  | 'Delay'
  | 'Merge'
  | 'Extract'
  | 'Sort'
  | 'Collate'
  | 'SummingJunction'
  | 'Or'
  // Advanced: Data & Media
  | 'ManualInput'
  | 'Display'
  | 'Document'
  | 'MultiDocument'
  | 'PunchedCard'
  | 'PunchedTape'
  | 'StoredData'
  | 'InternalStorage'
  | 'DirectAccessStorage'
  | 'SequentialAccessStorage'
  | 'Database';

export interface FlowNode {
  id: string;
  kind: SymbolKind;
  // Declare
  varName?: string;
  varType?: VarType;
  isArray?: boolean;
  arraySize?: string;
  // Input / Assign / Output / Call / Comment / Breakpoint
  target?: string;
  expr?: string;
  // If / While / Do
  condition?: string;
  yesBranch?: FlowNode[];
  noBranch?: FlowNode[];
  body?: FlowNode[];
  // For
  forVar?: string;
  forStart?: string;
  forEnd?: string;
  forStep?: string;
  forDir?: 'to' | 'downto';
  // Turtle
  distance?: string;
  angle?: string;
  turnDir?: 'left' | 'right';
  penDown?: boolean;
  penColor?: string;
  // Breakpoint
  bpCondition?: string;
  // File
  fileName?: string;
  fileMode?: 'read' | 'write';
}

export interface FlowFunction {
  name: string;
  params: { name: string; type: VarType }[];
  returnType?: VarType;
  returnExpr?: string;
  body: FlowNode[];
}

export interface FlogicProgram {
  name: string;
  functions: FlowFunction[];
}

export interface VarEntry {
  type: VarType;
  isArray: boolean;
  value: unknown;
  elements?: unknown[];
}

export interface ConsoleEntry {
  id: string;
  kind: 'input' | 'output' | 'error' | 'info';
  text: string;
}

export interface TurtleSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
}

export interface TurtleState {
  x: number;
  y: number;
  angle: number; // degrees, 90 = up (North) like Flowgorithm/LOGO
  penDown: boolean;
  color: string;
  segments: TurtleSegment[];
}

export type FlowStyle = 'classic' | 'ibm' | 'sdl';
export type ColorScheme = 'classic' | 'midnight' | 'ocean';
export type CodeLang =
  | 'Pseudocode'
  | 'Gaddis'
  | 'IBO'
  | 'Python'
  | 'JavaScript'
  | 'TypeScript'
  | 'Java'
  | 'C++'
  | 'C#'
  | 'Go'
  | 'Rust'
  | 'PHP'
  | 'Ruby'
  | 'Swift'
  | 'Kotlin'
  | 'Bash'
  | 'PowerShell'
  | 'Lua'
  | 'Perl'
  | 'Pascal'
  | 'Visual Basic .NET'
  | 'Scala'
  | 'MATLAB'
  | 'Groovy'
  | 'Nim';
