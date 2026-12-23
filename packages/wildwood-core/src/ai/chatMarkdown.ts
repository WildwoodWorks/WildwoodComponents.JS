/**
 * Chat markdown: the lightweight markdown an AI chat message is displayed with, plus pipe tables.
 *
 * Port of .NET `ChatMarkdownFormatter`; the table rules are the same in every stack. A table is a
 * header row containing a pipe, immediately followed by a delimiter row whose cells are only hyphens
 * and optional colons (`---`, `:--`, `--:`, `:-:`) with the same column count, then body rows until a
 * blank or pipe-less line. Lines inside a ``` fenced code block are never a table.
 */

export type ChatTableAlignment = 'left' | 'center' | 'right' | null;

export interface ChatTextBlock {
  type: 'text';
  text: string;
}

export interface ChatTableBlock {
  type: 'table';
  header: string[];
  /** One entry per column; `null` when the delimiter row names no alignment. */
  alignments: ChatTableAlignment[];
  /** Body rows, each padded or cut to the header's column count. */
  rows: string[][];
}

export type ChatMarkdownBlock = ChatTextBlock | ChatTableBlock;

/** Splits a message into runs of text and tables, in order. Empty input gives no blocks. */
export function parseChatMarkdown(content: string | null | undefined): ChatMarkdownBlock[] {
  if (!content) return [];

  const lines = content.replace(/\r\n?/g, '\n').split('\n');
  const blocks: ChatMarkdownBlock[] = [];
  let pending: string[] = [];
  let inFence = false;

  const flush = (beforeTable: boolean) => {
    // Blank lines right before a table are only separation; the table is a block.
    while (beforeTable && pending.length > 0 && isBlank(pending[pending.length - 1])) pending.pop();
    if (pending.length > 0) blocks.push({ type: 'text', text: pending.join('\n') });
    pending = [];
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (isFence(line)) {
      inFence = !inFence;
    } else if (!inFence && i + 1 < lines.length) {
      const head = readTableHead(line, lines[i + 1]);
      if (head) {
        flush(true);
        const rows: string[][] = [];
        i += 2;
        while (i < lines.length && isBodyRow(lines[i])) {
          const cells = splitCells(lines[i]);
          rows.push(head.header.map((_, column) => cells[column] ?? ''));
          i++;
        }
        blocks.push({ type: 'table', ...head, rows });
        if (i < lines.length && isBlank(lines[i])) i++;
        continue;
      }
    }
    pending.push(line);
    i++;
  }

  flush(false);
  return blocks;
}

/**
 * Renders a message as display HTML. Everything is escaped before any markup is added, so model
 * output can never inject tags.
 */
export function chatMarkdownToHtml(content: string | null | undefined): string {
  return parseChatMarkdown(content)
    .map((block) => (block.type === 'text' ? formatInline(block.text) : formatTable(block)))
    .join('');
}

function formatInline(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\n/g, '<br/>');
}

function formatTable({ header, alignments, rows }: ChatTableBlock): string {
  const row = (tag: 'th' | 'td', cells: string[]) => {
    const html = cells.map((cell, column) => {
      const align = alignments[column];
      return `<${tag}${align ? ` style="text-align:${align}"` : ''}>${formatInline(cell)}</${tag}>`;
    });
    return `<tr>${html.join('')}</tr>`;
  };
  return (
    '<div class="ww-aichat-table-wrap"><table class="ww-aichat-table">' +
    `<thead>${row('th', header)}</thead><tbody>${rows.map((cells) => row('td', cells)).join('')}</tbody>` +
    '</table></div>'
  );
}

function readTableHead(
  headerLine: string,
  delimiterLine: string,
): Pick<ChatTableBlock, 'header' | 'alignments'> | null {
  if (!hasPipe(headerLine) || !hasPipe(delimiterLine)) return null;

  const alignments: ChatTableAlignment[] = [];
  for (const cell of splitCells(delimiterLine)) {
    if (!/^:?-+:?$/.test(cell)) return null;
    const left = cell.startsWith(':');
    const right = cell.endsWith(':');
    alignments.push(left && right ? 'center' : right ? 'right' : left ? 'left' : null);
  }

  const header = splitCells(headerLine);
  return header.length === alignments.length ? { header, alignments } : null;
}

/** Trimmed cells. The outer pipes are optional and `\|` is a literal pipe inside a cell. */
function splitCells(line: string): string[] {
  let text = line.trim();
  if (text.startsWith('|')) text = text.slice(1);
  if (text.endsWith('|') && !text.endsWith('\\|')) text = text.slice(0, -1);

  const cells: string[] = [];
  let current = '';
  for (let k = 0; k < text.length; k++) {
    if (text[k] === '\\' && text[k + 1] === '|') {
      current += '|';
      k++;
    } else if (text[k] === '|') {
      cells.push(current.trim());
      current = '';
    } else {
      current += text[k];
    }
  }
  cells.push(current.trim());
  return cells;
}

/** True when the line has a pipe that is not escaped. */
function hasPipe(line: string): boolean {
  for (let k = 0; k < line.length; k++) {
    if (line[k] === '|' && line[k - 1] !== '\\') return true;
  }
  return false;
}

function isBodyRow(line: string): boolean {
  return !isBlank(line) && !isFence(line) && hasPipe(line);
}

function isFence(line: string): boolean {
  return line.trimStart().startsWith('```');
}

function isBlank(line: string): boolean {
  return line.trim() === '';
}
