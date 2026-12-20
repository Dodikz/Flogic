import { saveText } from '../platform/native';
import { FlogicProgram } from './types';

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function programToXml(program: FlogicProgram): string {
  const payload = escapeXml(JSON.stringify(program));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<flogic version="1.0" name="${escapeXml(program.name)}">\n  <program>${payload}</program>\n</flogic>\n`;
}

export function xmlToProgram(xmlText: string): FlogicProgram | null {
  const match = xmlText.match(/<program>([\s\S]*?)<\/program>/i);
  if (!match) return null;
  const raw = match[1]
    .replace(/&quot;/g, '"')
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<')
    .replace(/&amp;/g, '&');
  try {
    const parsed = JSON.parse(raw) as FlogicProgram;
    if (parsed && Array.isArray(parsed.functions)) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function downloadText(filename: string, content: string, mime = 'text/plain') {
  void saveText(filename, content, mime);
}
