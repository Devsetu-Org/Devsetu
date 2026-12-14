import React from 'react';
import { Link } from 'react-router-dom';
import CodeCopyButton from './CodeCopyButton';
import ReadOnlyCodePane from './ReadOnlyCodePane';
import type { ReadingFigureAnimation } from '../constants/k8sReadings';
import { ReadingFigureAnimationView } from './GitReadingAnims';
import { lsmAnimForImageSrc } from './LsmReadingAnims';
import { READING_ANIM_BY_ID } from './readingAnimRegistry';

/** Lab briefs may embed `![caption](anim:http-offset-drift)` to reuse reading figures. */
function animForImageSrc(src: string): ReadingFigureAnimation | null {
  if (src.startsWith('anim:')) {
    const id = src.slice('anim:'.length).trim();
    if (id && READING_ANIM_BY_ID[id]) return id as ReadingFigureAnimation;
    return null;
  }
  return lsmAnimForImageSrc(src);
}

function inlineMarkdown(text: string): React.ReactNode[] {
  // Bold (**) before italic (*) so **foo** is not treated as nested singles.
  const parts = text.split(
    /(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g,
  );
  return parts.map((part, i) => {
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) {
      const [, label, href] = link;
      const internal = href.startsWith('/');
      const safe =
        internal || href.startsWith('https://') || href.startsWith('http://');
      if (!safe) return label;
      // Blog readings open beside the lab so an in-progress session is not left.
      if (internal && href.includes('/read/')) {
        return (
          <a key={i} href={href} target="_blank" rel="noopener">
            {label}
          </a>
        );
      }
      if (internal) {
        return (
          <Link key={i} to={href}>
            {label}
          </Link>
        );
      }
      return (
        <a key={i} href={href} target="_blank" rel="noopener noreferrer">
          {label}
        </a>
      );
    }
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    if (
      part.length >= 2
      && part.startsWith('*')
      && part.endsWith('*')
      && !part.startsWith('**')
    ) {
      return <em key={i}>{part.slice(1, -1)}</em>;
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return <code key={i}>{part.slice(1, -1)}</code>;
    }
    return part;
  });
}

function isTableSeparator(line: string): boolean {
  return /^\|?[\s:|-]+\|[\s:|-]*\|?$/.test(line.trim()) && line.includes('-');
}

function isTableRow(line: string): boolean {
  const t = line.trim();
  return t.startsWith('|') && t.includes('|', 1);
}

function splitCells(line: string): string[] {
  let t = line.trim();
  if (t.startsWith('|')) t = t.slice(1);
  if (t.endsWith('|')) t = t.slice(0, -1);
  return t.split('|').map((c) => c.trim());
}

function parseTable(
  lines: string[],
  start: number,
): { element: React.ReactNode; nextIndex: number } | null {
  if (!isTableRow(lines[start])) return null;
  const header = splitCells(lines[start]);
  if (header.length < 2) return null;
  if (start + 1 >= lines.length || !isTableSeparator(lines[start + 1])) return null;

  const rows: string[][] = [];
  let i = start + 2;
  while (i < lines.length && isTableRow(lines[i]) && !isTableSeparator(lines[i])) {
    const cells = splitCells(lines[i]);
    while (cells.length < header.length) cells.push('');
    rows.push(cells.slice(0, header.length));
    i++;
  }

  const element = (
    <div key={`table-${start}`} className="markdown-table-wrap">
      <table className="markdown-table">
        <thead>
          <tr>
            {header.map((cell, ci) => (
              <th key={ci}>{inlineMarkdown(cell || '\u00a0')}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, ri) => (
            <tr key={ri}>
              {row.map((cell, ci) => (
                <td key={ci}>{inlineMarkdown(cell || '\u00a0')}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return { element, nextIndex: i - 1 };
}

function yamlScalar(value: string, key: string): React.ReactNode {
  const trimmed = value.trim();
  if (!trimmed) return value;
  const lead = value.slice(0, value.indexOf(trimmed));
  const tail = value.slice(lead.length + trimmed.length);
  let cls = '';
  if (/^(["']).*\1$/.test(trimmed)) cls = 'yaml-str';
  else if (/^-?\d+(\.\d+)?$/.test(trimmed)) cls = 'yaml-num';
  else if (/^(true|false|null|~)$/i.test(trimmed)) cls = 'yaml-bool';
  else if (/^[|>][+-]?$/.test(trimmed) || /^[[\]{}]$/.test(trimmed)) cls = 'yaml-punct';
  else cls = 'yaml-val';
  return (
    <React.Fragment key={key}>
      {lead}
      <span className={cls}>{trimmed}</span>
      {tail}
    </React.Fragment>
  );
}

/** Lightweight YAML token colouring for read-only snippets (no Monaco per block). */
function highlightYaml(content: string): React.ReactNode[] {
  return content.split('\n').map((line, li) => {
    const nodes: React.ReactNode[] = [];
    let body = line;
    let comment = '';
    const hash = body.search(/(^|\s)#/);
    if (hash >= 0 && !/^\s*["'][^"']*#/.test(body)) {
      const at = body[hash] === '#' ? hash : hash + 1;
      comment = body.slice(at);
      body = body.slice(0, at);
    }
    if (/^---\s*$/.test(body)) {
      nodes.push(<span key="doc" className="yaml-punct">{body}</span>);
    } else {
      const m = body.match(/^(\s*)(-\s+)?(?:([^\s:#][^:#]*?)(:)(?=\s|$))?(.*)$/);
      if (m) {
        const [, indent, dash, keyName, colon, rest] = m;
        nodes.push(indent);
        if (dash) nodes.push(<span key="dash" className="yaml-punct">{dash}</span>);
        if (keyName) {
          nodes.push(<span key="k" className="yaml-key">{keyName}</span>);
          nodes.push(<span key="c" className="yaml-punct">{colon}</span>);
        }
        if (rest) nodes.push(yamlScalar(rest, 'v'));
      } else {
        nodes.push(body);
      }
    }
    if (comment) nodes.push(<span key="cm" className="yaml-comment">{comment}</span>);
    return (
      <React.Fragment key={li}>
        {nodes}
        {'\n'}
      </React.Fragment>
    );
  });
}

/** Normalize fence language tags to Monaco ids. */
function normalizeFenceLang(raw: string): string {
  const lang = (raw || '').trim().toLowerCase().split(/\s+/)[0] || '';
  if (!lang) return 'plaintext';
  if (lang === 'py' || lang === 'python3') return 'python';
  if (lang === 'js') return 'javascript';
  if (lang === 'ts') return 'typescript';
  if (lang === 'sh' || lang === 'bash' || lang === 'shell') return 'shell';
  if (lang === 'yml') return 'yaml';
  if (lang === 'conf' || lang === 'cfg' || lang === 'properties') return 'ini';
  if (lang === 'text' || lang === 'plain' || lang === 'txt') return 'plaintext';
  return lang;
}

function pathForFenceLang(lang: string): string {
  switch (lang) {
    case 'python':
      return 'snippet.py';
    case 'sql':
      return 'snippet.sql';
    case 'javascript':
      return 'snippet.js';
    case 'typescript':
      return 'snippet.ts';
    case 'json':
      return 'snippet.json';
    case 'yaml':
      return 'snippet.yaml';
    case 'shell':
      return 'snippet.sh';
    case 'markdown':
      return 'snippet.md';
    default:
      return 'snippet.txt';
  }
}

/** Trim / dedent fence bodies so Theory snippets render cleanly. */
function formatFenceContent(raw: string, lang: string): string {
  let text = raw.replace(/\r\n/g, '\n').replace(/\t/g, '    ');
  const lines = text.split('\n').map((l) => l.replace(/[ \t]+$/g, ''));

  // Drop leading / trailing blank lines
  while (lines.length && lines[0].trim() === '') lines.shift();
  while (lines.length && lines[lines.length - 1].trim() === '') lines.pop();

  const nonEmpty = lines.filter((l) => l.trim() !== '');
  if (nonEmpty.length) {
    const indent = Math.min(
      ...nonEmpty.map((l) => {
        const m = l.match(/^[ ]*/);
        return m ? m[0].length : 0;
      }),
    );
    if (indent > 0) {
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].startsWith(' '.repeat(indent))) {
          lines[i] = lines[i].slice(indent);
        }
      }
    }
  }

  // Collapse runs of blank lines
  const collapsed: string[] = [];
  for (const line of lines) {
    if (line.trim() === '' && collapsed.length && collapsed[collapsed.length - 1] === '') {
      continue;
    }
    collapsed.push(line);
  }

  let out = collapsed.join('\n');
  if (lang === 'sql') {
    out = formatSqlLight(out);
  } else if (lang === 'python') {
    out = formatPythonLight(out);
  }
  // No trailing newline — Monaco would render an empty last line.
  return out.replace(/\n+$/g, '');
}

/** Light SQL pretty-print for short Theory examples (keeps string literals intact). */
function formatSqlLight(sql: string): string {
  const trimmed = sql.trim();
  // Multi-line already authored — only normalize spaces inside single-line snippets.
  if (trimmed.includes('\n')) {
    return trimmed
      .split('\n')
      .map((l) => l.replace(/[ \t]+$/g, ''))
      .join('\n');
  }
  return trimmed
    .replace(/\s+/g, ' ')
    .replace(/\s*,\s*/g, ', ')
    .replace(/\s*=\s*/g, ' = ')
    .trim();
}

/** Light Python cleanup — preserve structure, fix trailing whitespace / blank runs. */
function formatPythonLight(code: string): string {
  return code
    .split('\n')
    .map((l) => l.replace(/[ \t]+$/g, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trimEnd();
}

function fenceLabel(lang: string): string {
  if (lang === 'plaintext') return 'code';
  if (lang === 'ini' || lang === 'conf') return 'conf';
  return lang;
}

/** Parse a ``` fence starting at `at`. Returns the node and index of the closing line. */
function parseFenceAt(
  lines: string[],
  at: number,
  key: number,
  plainCode: boolean,
): { node: React.ReactNode; end: number } | null {
  const fenceOpen = lines[at]?.trim().match(/^```([\w+-]*)\s*$/);
  if (!fenceOpen) return null;
  const lang = normalizeFenceLang(fenceOpen[1] || '');
  const body: string[] = [];
  let i = at + 1;
  while (i < lines.length && !/^\s*```/.test(lines[i])) {
    body.push(lines[i]);
    i += 1;
  }
  const content = formatFenceContent(body.join('\n'), lang);
  const node = (plainCode || lang === 'plaintext')
    ? (
      <div key={key} className="markdown-code-block markdown-code-block--plain markdown-list-fence">
        <div className="markdown-code-toolbar">
          <span className="markdown-code-lang">
            {lang === 'plaintext' ? 'code' : fenceLabel(lang)}
          </span>
          <CodeCopyButton text={content} />
        </div>
        <pre className="markdown-pre">
          <code>{lang === 'yaml' ? highlightYaml(content) : content}</code>
        </pre>
      </div>
    )
    : (
      <div key={key} className="markdown-code-block markdown-list-fence">
        <div className="markdown-code-toolbar">
          <span className="markdown-code-lang">{fenceLabel(lang)}</span>
          <CodeCopyButton text={content} />
        </div>
        <ReadOnlyCodePane
          path={pathForFenceLang(lang)}
          content={content}
          language={lang === 'ini' || lang === 'conf' ? 'plaintext' : lang}
          className="markdown-code-pane"
        />
      </div>
    );
  return { node, end: i };
}

function renderMarkdown(
  text: string,
  opts?: { plainCode?: boolean },
): React.ReactNode[] | null {
  if (!text) return null;
  const plainCode = Boolean(opts?.plainCode);
  const lines = text.split('\n');
  const elements: React.ReactNode[] = [];
  let key = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fence = parseFenceAt(lines, i, key, plainCode);
    if (fence) {
      elements.push(fence.node);
      key += 1;
      i = fence.end;
      continue;
    }

    if (/^#{1,4}\s/.test(line)) {
      const level = (line.match(/^(#+)/) as RegExpMatchArray)[1].length;
      const content = line.replace(/^#+\s*/, '');
      const Tag = `h${Math.min(level + 2, 6)}` as keyof JSX.IntrinsicElements;
      elements.push(
        React.createElement(
          Tag,
          { key: key++, className: 'markdown-heading' },
          inlineMarkdown(content),
        ),
      );
    } else if (isTableRow(line)) {
      const table = parseTable(lines, i);
      if (table) {
        elements.push(React.cloneElement(table.element as React.ReactElement, { key: key++ }));
        i = table.nextIndex;
      } else {
        elements.push(<p key={key++}>{inlineMarkdown(line)}</p>);
      }
    } else if (/^\s*>/.test(line)) {
      const raw: string[] = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) {
        raw.push(lines[i].replace(/^\s*>\s?/, ''));
        i += 1;
      }
      i -= 1;

      let calloutKind = 'quote';
      let calloutTitle = '';
      if (raw.length > 0) {
        const alert = raw[0].match(
          /^\[!(tip|idea|warn|check|scope|takeaway|note)\]\s*(.*)$/i,
        );
        if (alert) {
          calloutKind = alert[1].toLowerCase();
          calloutTitle = (alert[2] || '').trim();
          raw.shift();
        }
      }

      const paras = raw
        .join('\n')
        .split(/\n\s*\n/)
        .map((p) => p.trim())
        .filter(Boolean);
      const defaultTitles: Record<string, string> = {
        tip: 'Tip',
        idea: 'Idea',
        warn: 'Watch out',
        check: 'Own this',
        scope: 'Scope',
        takeaway: 'Takeaway',
        note: 'Note',
      };
      const label =
        calloutTitle
        || (calloutKind !== 'quote' ? defaultTitles[calloutKind] : '');

      elements.push(
        <aside
          key={key++}
          className={`markdown-callout markdown-callout--${calloutKind}`}
        >
          {label ? <p className="markdown-callout-label">{label}</p> : null}
          {paras.map((para, pi) => (
            <p key={pi}>{inlineMarkdown(para.replace(/\n/g, ' '))}</p>
          ))}
        </aside>,
      );
    } else if (/^[-*]\s/.test(line)) {
      const items: React.ReactNode[] = [];
      while (i < lines.length && /^[-*]\s/.test(lines[i])) {
        items.push(<li key={key++}>{inlineMarkdown(lines[i].replace(/^[-*]\s*/, ''))}</li>);
        i++;
      }
      i--;
      elements.push(<ul key={key++} className="markdown-list">{items}</ul>);
    } else if (/^\d+\.\s/.test(line)) {
      // Keep one <ol> across blank lines, indented continuations, and fenced
      // snippets under a step. Without this, a new <ol> restarts at 1.
      const start = Number(line.match(/^(\d+)\./)?.[1] || 1);
      const items: React.ReactNode[] = [];
      const isListContinuation = (at: number): boolean => {
        if (at >= lines.length) return false;
        if (/^\d+\.\s/.test(lines[at])) return true;
        if (/^\s{2,}\S/.test(lines[at])) return true;
        if (/^\s*```/.test(lines[at])) return true;
        return false;
      };
      while (i < lines.length) {
        while (i < lines.length && lines[i].trim() === '') {
          let j = i + 1;
          while (j < lines.length && lines[j].trim() === '') j += 1;
          if (isListContinuation(j)) {
            i += 1;
            continue;
          }
          break;
        }
        if (i >= lines.length) break;
        const itemMatch = lines[i].match(/^(\d+)\.\s+(.*)$/);
        if (!itemMatch) break;
        const itemNo = Number(itemMatch[1]);
        const chunks: React.ReactNode[] = [];
        if (itemMatch[2].trim()) {
          chunks.push(
            <span key={`t-${key}`}>{inlineMarkdown(itemMatch[2])}</span>,
          );
        }
        i += 1;
        const flushIndented = (indented: string[]): void => {
          if (!indented.length) return;
          const nonBlank = indented.filter((l) => l.trim() !== '');
          const allBullets = nonBlank.length > 0 && nonBlank.every((l) => /^[-*]\s/.test(l));
          if (allBullets) {
            chunks.push(
              <ul key={`c-${key}-${chunks.length}`} className="markdown-list markdown-list--nested">
                {nonBlank.map((l, idx) => (
                  <li key={idx}>{inlineMarkdown(l.replace(/^[-*]\s+/, ''))}</li>
                ))}
              </ul>,
            );
            return;
          }
          chunks.push(
            <pre key={`c-${key}-${chunks.length}`} className="markdown-pre markdown-list-pre">
              <code>{indented.join('\n')}</code>
            </pre>,
          );
        };
        let indented: string[] = [];
        while (i < lines.length) {
          if (lines[i].trim() === '') {
            let j = i + 1;
            while (j < lines.length && lines[j].trim() === '') j += 1;
            if (j < lines.length && (/^\s{2,}\S/.test(lines[j]) || /^\s*```/.test(lines[j]))) {
              if (indented.length) indented.push('');
              i += 1;
              continue;
            }
            break;
          }
          const nestedFence = parseFenceAt(lines, i, key + chunks.length + 1, plainCode);
          if (nestedFence) {
            flushIndented(indented);
            indented = [];
            chunks.push(nestedFence.node);
            i = nestedFence.end + 1;
            continue;
          }
          if (/^\s{2,}\S/.test(lines[i])) {
            indented.push(lines[i].replace(/^\s+/, ''));
            i += 1;
            continue;
          }
          break;
        }
        flushIndented(indented);
        items.push(
          <li key={key++} value={itemNo}>
            {chunks}
          </li>,
        );
      }
      i -= 1;
      elements.push(
        <ol
          key={key++}
          className="markdown-list markdown-list--ordered"
          start={start}
        >
          {items}
        </ol>,
      );
    } else if (/^!\[[^\]]*\]\([^)]+\)\s*$/.test(line.trim())) {
      // Consecutive static images (blank lines allowed) → one compact row.
      type StaticImg = { alt: string; src: string };
      const staticImgs: StaticImg[] = [];
      let animOnly: React.ReactNode | null = null;
      while (i < lines.length) {
        while (i < lines.length && lines[i].trim() === '') i += 1;
        if (i >= lines.length) break;
        const m = lines[i].trim().match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
        if (!m) break;
        const [, alt, src] = m;
        const animId = animForImageSrc(src);
        if (animId) {
          if (staticImgs.length === 0) {
            animOnly = (
              <figure key={key++} className="markdown-figure markdown-figure--anim">
                <div className="spark-primer-figure-anim" role="img" aria-label={alt || animId}>
                  <ReadingFigureAnimationView id={animId} />
                </div>
                {alt ? <figcaption className="markdown-figcaption">{alt}</figcaption> : null}
              </figure>
            );
            i += 1;
          }
          break;
        }
        const safe =
          src.startsWith('/')
          || src.startsWith('https://')
          || src.startsWith('http://');
        if (!safe) break;
        staticImgs.push({ alt, src });
        i += 1;
      }
      i -= 1;
      if (animOnly) {
        elements.push(animOnly);
      } else if (staticImgs.length >= 2) {
        elements.push(
          <div key={key++} className="markdown-figure-row">
            {staticImgs.map((im, ii) => (
              <figure key={ii} className="markdown-figure markdown-figure--compact">
                <img src={im.src} alt={im.alt} className="markdown-image" loading="lazy" />
                {im.alt ? (
                  <figcaption className="markdown-figcaption">{im.alt}</figcaption>
                ) : null}
              </figure>
            ))}
          </div>,
        );
      } else if (staticImgs.length === 1) {
        const im = staticImgs[0];
        elements.push(
          <figure key={key++} className="markdown-figure">
            <img src={im.src} alt={im.alt} className="markdown-image" loading="lazy" />
            {im.alt ? <figcaption className="markdown-figcaption">{im.alt}</figcaption> : null}
          </figure>,
        );
      } else {
        elements.push(<p key={key++}>{line}</p>);
      }
    } else if (line.trim() === '') {
      elements.push(<div key={key++} className="markdown-spacer" />);
    } else {
      elements.push(<p key={key++}>{inlineMarkdown(line)}</p>);
    }
  }
  return elements;
}

interface MarkdownProseProps {
  text: string | undefined | null;
  className?: string;
  /** Prefer lightweight &lt;pre&gt; fences (no Monaco) — use for Solution / Description. */
  plainCode?: boolean;
}

/** Renders challenge-style markdown (headings, lists, tables, fences, links, bold, italic, inline code). */
export default function MarkdownProse({
  text,
  className = 'markdown-prose',
  plainCode = false,
}: MarkdownProseProps): JSX.Element | null {
  if (!text?.trim()) return null;
  return <div className={className}>{renderMarkdown(text, { plainCode })}</div>;
}
