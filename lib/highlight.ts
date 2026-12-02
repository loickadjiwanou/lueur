import Prism from 'prismjs';
// Grammaires additionnelles (le cœur inclut déjà markup, css, clike et javascript).
// L'ordre compte : certaines grammaires en étendent d'autres.
import 'prismjs/components/prism-typescript';
import 'prismjs/components/prism-jsx';
import 'prismjs/components/prism-tsx';
import 'prismjs/components/prism-bash';
import 'prismjs/components/prism-json';
import 'prismjs/components/prism-python';
import 'prismjs/components/prism-java';
import 'prismjs/components/prism-kotlin';
import 'prismjs/components/prism-swift';
import 'prismjs/components/prism-c';
import 'prismjs/components/prism-cpp';
import 'prismjs/components/prism-go';
import 'prismjs/components/prism-rust';
import 'prismjs/components/prism-ruby';
import 'prismjs/components/prism-sql';
import 'prismjs/components/prism-yaml';
import 'prismjs/components/prism-diff';

import type { SyntaxPalette } from './theme';

export interface CodeToken {
  content: string;
  types: string[];
}

const ALIASES: Record<string, string> = {
  js: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  ts: 'typescript',
  sh: 'bash',
  shell: 'bash',
  zsh: 'bash',
  console: 'bash',
  py: 'python',
  rb: 'ruby',
  yml: 'yaml',
  html: 'markup',
  xml: 'markup',
  svg: 'markup',
  'c++': 'cpp',
  kt: 'kotlin',
  rs: 'rust',
  golang: 'go',
  jsonc: 'json',
};

export function normalizeLanguage(language: string | undefined): string {
  const lang = (language ?? '').trim().split(/\s+/)[0]?.toLowerCase() ?? '';
  return ALIASES[lang] ?? lang;
}

/** Découpe le code en segments typés (aplatis) pour un rendu en <Text>. */
export function highlight(code: string, language: string | undefined): CodeToken[] {
  const lang = normalizeLanguage(language);
  const grammar = lang ? Prism.languages[lang] : undefined;
  if (!grammar) return [{ content: code, types: [] }];

  const out: CodeToken[] = [];
  const walk = (stream: Prism.TokenStream, types: string[]) => {
    if (typeof stream === 'string') {
      out.push({ content: stream, types });
    } else if (Array.isArray(stream)) {
      for (const part of stream) walk(part, types);
    } else {
      const alias = stream.alias ? ([] as string[]).concat(stream.alias) : [];
      walk(stream.content, [...types, stream.type, ...alias]);
    }
  };
  walk(Prism.tokenize(code, grammar), []);
  return out;
}

const TYPE_TO_COLOR: Record<string, keyof SyntaxPalette> = {
  comment: 'comment',
  prolog: 'comment',
  doctype: 'comment',
  cdata: 'comment',
  keyword: 'keyword',
  important: 'keyword',
  atrule: 'keyword',
  rule: 'keyword',
  string: 'string',
  char: 'string',
  'template-string': 'string',
  'attr-value': 'string',
  url: 'string',
  inserted: 'string',
  number: 'number',
  boolean: 'number',
  constant: 'number',
  deleted: 'regex',
  function: 'function',
  'function-variable': 'function',
  method: 'function',
  'class-name': 'className',
  'maybe-class-name': 'className',
  namespace: 'className',
  builtin: 'builtin',
  symbol: 'builtin',
  property: 'property',
  key: 'property',
  selector: 'property',
  operator: 'operator',
  entity: 'operator',
  punctuation: 'punctuation',
  tag: 'tag',
  'attr-name': 'attr',
  regex: 'regex',
};

/** Couleur d'un segment : le type le plus spécifique (le dernier) l'emporte. */
export function colorForTypes(types: string[], syntax: SyntaxPalette): string {
  for (let i = types.length - 1; i >= 0; i--) {
    const key = TYPE_TO_COLOR[types[i] ?? ''];
    if (key) return syntax[key];
  }
  return syntax.plain;
}
