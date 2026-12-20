import { CodeLang, FlowNode, FlogicProgram, SymbolKind } from './types';

export interface CodeLine {
  nodeId: string;
  kind: SymbolKind;
  text: string;
}

const IND = (n: number) => '  '.repeat(n);

const BRACE_LANGS = new Set<CodeLang>(['JavaScript', 'TypeScript', 'Java', 'C++', 'C#', 'Go', 'Rust', 'PHP', 'Swift', 'Kotlin', 'Scala', 'Groovy', 'Perl']);
const HASH_COMMENT_LANGS = new Set<CodeLang>(['Python', 'Bash', 'PowerShell', 'Ruby', 'Perl', 'Nim']);

function commentPrefix(lang: CodeLang): string {
  if (HASH_COMMENT_LANGS.has(lang)) return '#';
  if (lang === 'Lua') return '--';
  if (lang === 'MATLAB') return '%';
  if (lang === 'Visual Basic .NET') return "'";
  return '//';
}

function mapType(t: string, lang: CodeLang): string {
  switch (lang) {
    case 'TypeScript':
      return t === 'Integer' || t === 'Real' ? 'number' : t === 'Boolean' ? 'boolean' : 'string';
    case 'Java':
    case 'C#':
      return t === 'Integer' ? 'int' : t === 'Real' ? 'double' : t === 'Boolean' ? 'boolean' : 'String';
    case 'C++':
      return t === 'Integer' ? 'int' : t === 'Real' ? 'double' : t === 'Boolean' ? 'bool' : 'string';
    case 'Go':
      return t === 'Integer' ? 'int' : t === 'Real' ? 'float64' : t === 'Boolean' ? 'bool' : 'string';
    case 'Rust':
      return t === 'Integer' ? 'i32' : t === 'Real' ? 'f64' : t === 'Boolean' ? 'bool' : 'String';
    case 'Kotlin':
    case 'Scala':
      return t === 'Integer' ? 'Int' : t === 'Real' ? 'Double' : t === 'Boolean' ? 'Boolean' : 'String';
    case 'Swift':
      return t === 'Integer' ? 'Int' : t === 'Real' ? 'Double' : t === 'Boolean' ? 'Bool' : 'String';
    case 'Pascal':
      return t === 'Integer' ? 'Integer' : t === 'Real' ? 'Real' : t === 'Boolean' ? 'Boolean' : 'String';
    case 'Nim':
      return t === 'Integer' ? 'int' : t === 'Real' ? 'float' : t === 'Boolean' ? 'bool' : 'string';
    default:
      return t;
  }
}

function translateExpr(expr: string, lang: CodeLang): string {
  if (lang === 'Pseudocode' || lang === 'Gaddis' || lang === 'IBO') return expr;
  let s = expr
    .replace(/\bmod\b/gi, '%')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/≠/g, '!=')
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=');

  if (lang === 'Python' || lang === 'Nim') {
    s = s
      .replace(/\s*&\s*/g, ' + ')
      .replace(/\btrue\b/gi, 'True')
      .replace(/\bfalse\b/gi, 'False');
    if (lang === 'Python') return s;
    return s.replace(/\btrue\b/gi, 'true').replace(/\bfalse\b/gi, 'false');
  }
  if (lang === 'Lua') {
    return s.replace(/\s*&\s*/g, ' .. ').replace(/!=/g, '~=');
  }
  if (lang === 'PHP' || lang === 'Perl') {
    return s.replace(/\s*&\s*/g, ' . ').replace(/\band\b/gi, '&&').replace(/\bor\b/gi, '||').replace(/\bnot\b/gi, '!');
  }
  if (lang === 'Visual Basic .NET') {
    return s.replace(/==/g, '=').replace(/!=/g, '<>').replace(/\band\b/gi, 'AndAlso').replace(/\bor\b/gi, 'OrElse').replace(/\bnot\b/gi, 'Not ');
  }
  return s.replace(/\s*&\s*/g, ' + ').replace(/\band\b/gi, '&&').replace(/\bor\b/gi, '||').replace(/\bnot\b/gi, '!');
}

function blockEnd(kind: 'if' | 'while' | 'for', lang: CodeLang): string | null {
  if (BRACE_LANGS.has(lang)) return '}';
  if (lang === 'Bash') return kind === 'if' ? 'fi' : 'done';
  if (lang === 'Lua' || lang === 'Ruby' || lang === 'MATLAB') return 'end';
  if (lang === 'Pascal') return 'end;';
  if (lang === 'Visual Basic .NET') return kind === 'if' ? 'End If' : kind === 'while' ? 'End While' : 'Next';
  if (lang === 'Pseudocode' || lang === 'Gaddis' || lang === 'IBO') {
    return kind === 'if' ? (lang === 'IBO' ? 'end if' : 'End If') : kind === 'while' ? (lang === 'IBO' ? 'end while' : 'End While') : (lang === 'IBO' ? 'end loop' : 'End For');
  }
  return null;
}

export function generateCode(program: FlogicProgram, lang: CodeLang): CodeLine[] {
  const lines: CodeLine[] = [];
  const main = program.functions[0];
  if (!main) return lines;
  const cmt = commentPrefix(lang);
  const semi = lang === 'Java' || lang === 'C++' || lang === 'C#' || lang === 'PHP' || lang === 'Rust' || lang === 'Perl' || lang === 'Pascal' ? ';' : '';

  function emitDeclare(n: FlowNode, p: string): string {
    const name = n.varName ?? 'x';
    const t = n.varType ?? 'Integer';
    const mt = mapType(t, lang);
    const sz = n.arraySize ?? '5';
    if (lang === 'Pseudocode' || lang === 'IBO') return `${p}Declare ${t} ${name}${n.isArray ? `[${sz}]` : ''}`;
    if (lang === 'Gaddis') return `${p}Declare ${t} ${name}${n.isArray ? `[${sz}]` : ''}`;
    if (lang === 'Python' || lang === 'Ruby' || lang === 'MATLAB') return `${p}${name} = ${n.isArray ? `[None] * ${sz}` : t === 'String' ? '""' : t === 'Boolean' ? (lang === 'Python' ? 'False' : 'false') : '0'}`;
    if (lang === 'JavaScript') return `${p}let ${name}${n.isArray ? ` = new Array(${sz})` : ''};`;
    if (lang === 'TypeScript') return `${p}let ${name}: ${mt}${n.isArray ? '[] = []' : ''};`;
    if (lang === 'Go') return `${p}var ${name} ${n.isArray ? `[${sz}]` : ''}${mt}`;
    if (lang === 'Rust') return `${p}let mut ${name}: ${n.isArray ? `Vec<${mt}> = Vec::new()` : mt};`;
    if (lang === 'Kotlin' || lang === 'Scala') return `${p}var ${name}: ${mt}${n.isArray ? ` = Array(${sz})` : ''}`;
    if (lang === 'Swift') return `${p}var ${name}: ${n.isArray ? `[${mt}] = []` : mt}`;
    if (lang === 'PHP') return `${p}$${name} = ${n.isArray ? '[]' : t === 'String' ? '""' : '0'};`;
    if (lang === 'Bash') return `${p}${n.isArray ? `declare -a ${name}` : `${name}=""`}`;
    if (lang === 'PowerShell') return `${p}$${name} = ${n.isArray ? '@()' : t === 'String' ? '""' : '0'}`;
    if (lang === 'Lua') return `${p}local ${name}${n.isArray ? ' = {}' : ''}`;
    if (lang === 'Perl') return `${p}my ${n.isArray ? `@${name}` : `$${name}`};`;
    if (lang === 'Pascal') return `${p}var ${name}: ${n.isArray ? `array[0..${Number(sz) - 1}] of ${mt}` : mt};`;
    if (lang === 'Visual Basic .NET') return `${p}Dim ${name}${n.isArray ? `(${sz})` : ''} As ${t}`;
    if (lang === 'Nim') return `${p}var ${name}: ${n.isArray ? `seq[${mt}]` : mt}`;
    if (lang === 'Groovy') return `${p}def ${name}${n.isArray ? ` = new ${t}[${sz}]` : ''}`;
    return `${p}${mt} ${name}${n.isArray ? `[${sz}]` : ''}${semi}`;
  }

  function emitOutput(ex: string, p: string): string {
    if (lang === 'Pseudocode' || lang === 'Gaddis' || lang === 'IBO') return `${p}${lang === 'Gaddis' ? 'Display' : 'output'} ${ex}`;
    if (lang === 'Python' || lang === 'Lua' || lang === 'Swift') return `${p}print(${ex})`;
    if (lang === 'JavaScript' || lang === 'TypeScript') return `${p}console.log(${ex});`;
    if (lang === 'Java') return `${p}System.out.println(${ex});`;
    if (lang === 'C++') return `${p}cout << ${ex} << endl;`;
    if (lang === 'C#' || lang === 'Visual Basic .NET') return `${p}Console.WriteLine(${ex})${semi}`;
    if (lang === 'Go') return `${p}fmt.Println(${ex})`;
    if (lang === 'Rust') return `${p}println!("{}", ${ex});`;
    if (lang === 'Kotlin' || lang === 'Scala' || lang === 'Groovy') return `${p}println(${ex})${semi}`;
    if (lang === 'PHP' || lang === 'Nim') return `${p}echo ${ex}${semi}`;
    if (lang === 'Ruby') return `${p}puts ${ex}`;
    if (lang === 'Bash') return `${p}echo ${ex}`;
    if (lang === 'PowerShell') return `${p}Write-Output ${ex}`;
    if (lang === 'Perl') return `${p}print ${ex}, "\\n";`;
    if (lang === 'Pascal') return `${p}WriteLn(${ex});`;
    if (lang === 'MATLAB') return `${p}disp(${ex});`;
    return `${p}print(${ex})`;
  }

  function emitInput(t: string, p: string): string {
    if (lang === 'Pseudocode' || lang === 'Gaddis' || lang === 'IBO') return `${p}input ${t}`;
    if (lang === 'Python') return `${p}${t} = input()`;
    if (lang === 'JavaScript' || lang === 'TypeScript') return `${p}${t} = prompt();`;
    if (lang === 'Java') return `${p}${t} = sc.nextLine();`;
    if (lang === 'C++') return `${p}cin >> ${t};`;
    if (lang === 'C#' || lang === 'Visual Basic .NET') return `${p}${t} = Console.ReadLine()${semi}`;
    if (lang === 'Go') return `${p}fmt.Scan(&${t})`;
    if (lang === 'Bash') return `${p}read ${t}`;
    if (lang === 'PowerShell') return `${p}$${t} = Read-Host`;
    if (lang === 'Ruby') return `${p}${t} = gets.chomp`;
    if (lang === 'Lua') return `${p}${t} = io.read()`;
    if (lang === 'Pascal') return `${p}ReadLn(${t});`;
    if (lang === 'MATLAB') return `${p}${t} = input('', 's');`;
    if (lang === 'Nim') return `${p}${t} = stdin.readLine()`;
    return `${p}input(${t})${semi}`;
  }

  function emit(nodes: FlowNode[], depth: number) {
    for (const n of nodes) {
      const p = IND(depth);
      switch (n.kind) {
        case 'Comment':
          lines.push({ nodeId: n.id, kind: n.kind, text: `${p}${cmt} ${n.expr ?? ''}` });
          break;
        case 'Declare':
          lines.push({ nodeId: n.id, kind: n.kind, text: emitDeclare(n, p) });
          break;
        case 'Input':
          lines.push({ nodeId: n.id, kind: n.kind, text: emitInput(n.target ?? 'x', p) });
          break;
        case 'Assign': {
          const ex = translateExpr(n.expr ?? '0', lang);
          const lhs = lang === 'PHP' || lang === 'PowerShell' ? `$${n.target ?? 'x'}` : (n.target ?? 'x');
          const op = lang === 'Pascal' ? ':=' : '=';
          lines.push({ nodeId: n.id, kind: n.kind, text: `${p}${lhs} ${op} ${ex}${semi}` });
          break;
        }
        case 'Output':
          lines.push({ nodeId: n.id, kind: n.kind, text: emitOutput(translateExpr(n.expr ?? '""', lang), p) });
          break;
        case 'If': {
          const c = translateExpr(n.condition ?? 'true', lang);
          const open =
            lang === 'Python' || lang === 'Nim'
              ? `${p}if ${c}:`
              : lang === 'Bash'
              ? `${p}if [ ${c} ]; then`
              : lang === 'Lua' || lang === 'Pascal' || lang === 'Visual Basic .NET'
              ? `${p}if ${c} then`
              : lang === 'Ruby' || lang === 'MATLAB'
              ? `${p}if ${c}`
              : BRACE_LANGS.has(lang)
              ? `${p}if (${c}) {`
              : `${p}if ${c} then`;
          lines.push({ nodeId: n.id, kind: n.kind, text: open });
          emit(n.yesBranch ?? [], depth + 1);
          if ((n.noBranch ?? []).length > 0) {
            const els =
              lang === 'Python' || lang === 'Nim'
                ? `${p}else:`
                : BRACE_LANGS.has(lang)
                ? `${p}} else {`
                : `${p}else`;
            lines.push({ nodeId: n.id, kind: n.kind, text: els });
            emit(n.noBranch ?? [], depth + 1);
          }
          const endIf = blockEnd('if', lang);
          if (endIf) lines.push({ nodeId: n.id, kind: n.kind, text: `${p}${endIf}` });
          break;
        }
        case 'While': {
          const c = translateExpr(n.condition ?? 'true', lang);
          const open =
            lang === 'Python' || lang === 'Nim'
              ? `${p}while ${c}:`
              : lang === 'Bash'
              ? `${p}while [ ${c} ]; do`
              : lang === 'Lua'
              ? `${p}while ${c} do`
              : lang === 'Pascal'
              ? `${p}while ${c} do begin`
              : lang === 'Ruby' || lang === 'MATLAB' || lang === 'Visual Basic .NET'
              ? `${p}while ${c}`
              : BRACE_LANGS.has(lang)
              ? `${p}while (${c}) {`
              : `${p}while ${c}`;
          lines.push({ nodeId: n.id, kind: n.kind, text: open });
          emit(n.body ?? [], depth + 1);
          const endW = blockEnd('while', lang);
          if (endW) lines.push({ nodeId: n.id, kind: n.kind, text: `${p}${endW}` });
          break;
        }
        case 'Do': {
          const c = translateExpr(n.condition ?? 'false', lang);
          lines.push({ nodeId: n.id, kind: n.kind, text: `${p}${BRACE_LANGS.has(lang) ? 'do {' : 'do'}` });
          emit(n.body ?? [], depth + 1);
          lines.push({
            nodeId: n.id,
            kind: n.kind,
            text: `${p}${BRACE_LANGS.has(lang) ? `} while (${c});` : `while ${c}`}`,
          });
          break;
        }
        case 'For': {
          const fv = n.forVar ?? 'i';
          const fs = n.forStart ?? '0';
          const fe = n.forEnd ?? '4';
          const open =
            lang === 'Python'
              ? `${p}for ${fv} in range(${fs}, ${fe} + 1):`
              : lang === 'Nim'
              ? `${p}for ${fv} in ${fs}..${fe}:`
              : lang === 'Rust'
              ? `${p}for ${fv} in ${fs}..=${fe} {`
              : lang === 'Kotlin' || lang === 'Swift'
              ? `${p}for (${fv} in ${fs}..${fe}) {`
              : lang === 'Ruby'
              ? `${p}for ${fv} in ${fs}..${fe}`
              : lang === 'Lua'
              ? `${p}for ${fv} = ${fs}, ${fe} do`
              : lang === 'Pascal'
              ? `${p}for ${fv} := ${fs} to ${fe} do begin`
              : lang === 'Visual Basic .NET'
              ? `${p}For ${fv} = ${fs} To ${fe}`
              : lang === 'Bash'
              ? `${p}for ${fv} in $(seq ${fs} ${fe}); do`
              : BRACE_LANGS.has(lang)
              ? `${p}for (int ${fv} = ${fs}; ${fv} <= ${fe}; ${fv}++) {`
              : `${p}for ${fv} = ${fs} ${n.forDir ?? 'to'} ${fe}`;
          lines.push({ nodeId: n.id, kind: n.kind, text: open });
          emit(n.body ?? [], depth + 1);
          const endF = blockEnd('for', lang);
          if (endF) lines.push({ nodeId: n.id, kind: n.kind, text: `${p}${endF}` });
          break;
        }
        case 'Forward':
          lines.push({ nodeId: n.id, kind: n.kind, text: `${p}Forward(${n.distance ?? 50})${semi}` });
          break;
        case 'Turn':
          lines.push({ nodeId: n.id, kind: n.kind, text: `${p}Turn(${n.turnDir ?? 'right'}, ${n.angle ?? 90})${semi}` });
          break;
        case 'Pen':
          lines.push({ nodeId: n.id, kind: n.kind, text: `${p}Pen(${n.penDown ? 'Down' : 'Up'}, "${n.penColor ?? '#3b82f6'}")${semi}` });
          break;
        case 'Home':
          lines.push({ nodeId: n.id, kind: n.kind, text: `${p}Home()${semi}` });
          break;
        case 'Clear':
          lines.push({ nodeId: n.id, kind: n.kind, text: `${p}Clear()${semi}` });
          break;
        case 'Breakpoint':
          lines.push({ nodeId: n.id, kind: n.kind, text: `${p}${cmt} Breakpoint(${n.bpCondition || 'always'})` });
          break;
        case 'Call':
          lines.push({ nodeId: n.id, kind: n.kind, text: `${p}${BRACE_LANGS.has(lang) || lang === 'Python' ? '' : 'Call '}${n.expr ?? ''}${semi}` });
          break;
        case 'Open':
          lines.push({
            nodeId: n.id,
            kind: n.kind,
            text: lang === 'Python' ? `${p}file = open("${n.fileName ?? 'data.txt'}", "${n.fileMode === 'write' ? 'w' : 'r'}")` : `${p}Open "${n.fileName ?? 'data.txt'}" (${n.fileMode === 'write' ? 'Write' : 'Read'})${semi}`,
          });
          break;
        case 'Read':
          lines.push({
            nodeId: n.id,
            kind: n.kind,
            text: lang === 'Python' ? `${p}${n.target ?? 'x'} = file.readline().rstrip()` : `${p}Read ${n.target ?? 'x'}${semi}`,
          });
          break;
        case 'Write':
          lines.push({
            nodeId: n.id,
            kind: n.kind,
            text: lang === 'Python' ? `${p}file.write(str(${n.expr ?? '""'}) + "\\n")` : `${p}Write ${n.expr ?? '""'}${semi}`,
          });
          break;
        case 'Close':
          lines.push({
            nodeId: n.id,
            kind: n.kind,
            text: lang === 'Python' ? `${p}file.close()` : `${p}Close()${semi}`,
          });
          break;
        default:
          lines.push({
            nodeId: n.id,
            kind: n.kind,
            text: `${p}${cmt} [${n.kind}] ${n.expr ?? ''}`.trimEnd(),
          });
          break;
      }
    }
  }

  emit(main.body, 0);
  for (const fn of program.functions.slice(1)) {
    const paramStr = fn.params
      .map((p) => (lang === 'Python' || lang === 'JavaScript' || lang === 'Ruby' || lang === 'PHP' || lang === 'Lua' ? p.name : `${p.name}: ${mapType(p.type, lang)}`))
      .join(', ');
    const header =
      lang === 'Python'
        ? `def ${fn.name}(${paramStr}):`
        : lang === 'Go'
        ? `func ${fn.name}(${paramStr}) {`
        : lang === 'Rust'
        ? `fn ${fn.name}(${paramStr}) {`
        : lang === 'Kotlin'
        ? `fun ${fn.name}(${paramStr}) {`
        : BRACE_LANGS.has(lang)
        ? `function ${fn.name}(${paramStr}) {`
        : `Function ${fn.name}(${paramStr})`;
    lines.push({ nodeId: `fn_${fn.name}`, kind: 'Call', text: '' });
    lines.push({ nodeId: `fn_${fn.name}_head`, kind: 'Call', text: header });
    emit(fn.body, 1);
    if (fn.returnType && fn.returnExpr) {
      lines.push({ nodeId: `fn_${fn.name}_ret`, kind: 'Call', text: `  return ${translateExpr(fn.returnExpr, lang)}${semi}` });
    }
    if (BRACE_LANGS.has(lang)) {
      lines.push({ nodeId: `fn_${fn.name}_end`, kind: 'Call', text: '}' });
    } else if (lang !== 'Python') {
      lines.push({ nodeId: `fn_${fn.name}_end`, kind: 'Call', text: lang === 'Lua' || lang === 'Ruby' ? 'end' : 'End Function' });
    }
  }
  return lines;
}
