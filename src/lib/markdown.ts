import { Marked, Renderer } from 'marked';
import { isSafeLinkUrl, isSafeHttpOrRelativeUrl } from './validation';

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  colon: ':',
  tab: '\t',
  newline: '\n',
  nbsp: '\u00a0',
};

function decodeHtmlEntities(text: string): string {
  return text.replace(
    /&(#x[0-9a-fA-F]{1,7};?|#\d{1,7};?|[a-zA-Z]+;)/gi,
    (full, entity: string) => {
      const normalized = entity.endsWith(';') ? entity.slice(0, -1) : entity;
      const lower = normalized.toLowerCase();
      if (lower in NAMED_ENTITIES && entity.endsWith(';')) {
        return NAMED_ENTITIES[lower];
      }
      if (lower.startsWith('#x')) {
        const cp = Number.parseInt(lower.slice(2), 16);
        if (cp > 0 && cp <= 0x10ffff && !(cp >= 0xd800 && cp <= 0xdfff)) {
          return String.fromCodePoint(cp);
        }
        return full;
      }
      if (lower.startsWith('#')) {
        const cp = Number.parseInt(lower.slice(1), 10);
        if (cp > 0 && cp <= 0x10ffff && !(cp >= 0xd800 && cp <= 0xdfff)) {
          return String.fromCodePoint(cp);
        }
        return full;
      }
      return full;
    },
  );
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const ALLOWED_TAGS = new Set([
  'a',
  'blockquote',
  'br',
  'code',
  'del',
  'div',
  'em',
  'figcaption',
  'figure',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'hr',
  'img',
  'li',
  'ol',
  'p',
  'pre',
  'span',
  'strong',
  'table',
  'tbody',
  'td',
  'th',
  'thead',
  'tr',
  'ul',
]);

const VOID_TAGS = new Set(['br', 'hr', 'img']);

const SAFE_CLASS_RE = /^[a-zA-Z0-9 _-]+$/;
const SAFE_REL_TOKENS = new Set(['noopener', 'noreferrer', 'nofollow', 'me', 'external']);
const DANGEROUS_BLOCK_RE =
  /<(script|style|iframe|object|embed|svg|math|noscript|template|textarea|title|xmp|noembed|noframes|plaintext)(?:[\s/>][^>]*)?>[\s\S]*?<\/\1(?:\s[^>]*)?>/gi;
const DANGEROUS_VOID_RE =
  /<\/?(script|style|iframe|object|embed|svg|math|noscript|template|textarea|title|xmp|noembed|noframes|plaintext)(?:[\s/>][^>]*)?>/gi;

function sanitizeAttributes(tag: string, rawAttrs: string): string {
  const attrs: string[] = [];
  const attrRe = /([a-zA-Z0-9:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match: RegExpExecArray | null;
  let hasBlankTarget = false;
  const relTokens = new Set<string>();

  while ((match = attrRe.exec(rawAttrs)) !== null) {
    const name = match[1].toLowerCase();
    const rawValue = match[2] ?? match[3] ?? match[4] ?? '';
    const value = decodeHtmlEntities(rawValue);

    if (name.startsWith('on') || name === 'style') {
      continue;
    }

    if (name === 'class' && SAFE_CLASS_RE.test(value)) {
      attrs.push(`class="${escapeHtml(value)}"`);
      continue;
    }

    if (tag === 'a') {
      if (name === 'href' && isSafeLinkUrl(value)) {
        attrs.push(`href="${escapeHtml(value)}"`);
      } else if (name === 'target' && value === '_blank') {
        hasBlankTarget = true;
        attrs.push('target="_blank"');
      } else if (name === 'rel') {
        for (const token of value.toLowerCase().split(/\s+/)) {
          if (SAFE_REL_TOKENS.has(token)) {
            relTokens.add(token);
          }
        }
      } else if (name === 'title') {
        attrs.push(`title="${escapeHtml(value)}"`);
      }
    } else if (tag === 'img') {
      if (name === 'src' && isSafeHttpOrRelativeUrl(value)) {
        attrs.push(`src="${escapeHtml(value)}"`);
      } else if (name === 'alt' || name === 'title') {
        attrs.push(`${name}="${escapeHtml(value)}"`);
      } else if ((name === 'width' || name === 'height') && /^\d+$/.test(value)) {
        attrs.push(`${name}="${value}"`);
      } else if (name === 'loading' && (value === 'lazy' || value === 'eager')) {
        attrs.push(`loading="${value}"`);
      } else if (name === 'decoding' && value === 'async') {
        attrs.push('decoding="async"');
      }
    }
  }

  if (tag === 'a') {
    if (hasBlankTarget) {
      relTokens.add('noopener');
      relTokens.add('noreferrer');
    }
    if (relTokens.size > 0) {
      attrs.push(`rel="${Array.from(relTokens).join(' ')}"`);
    }
  }

  return attrs.length > 0 ? ` ${attrs.join(' ')}` : '';
}

function stripCommentsAndDangerousBlocks(html: string): string {
  let cleaned = html;
  for (let i = 0; i < 10; i++) {
    const next = cleaned
      .replace(/<!--[\s\S]*?(?:--!?>|$)/g, '')
      .replace(DANGEROUS_BLOCK_RE, '');
    if (next === cleaned) break;
    cleaned = next;
  }
  return cleaned.replace(DANGEROUS_VOID_RE, '');
}

function findTagEnd(html: string, startAfterTag: number): number {
  let quote: string | null = null;
  for (let i = startAfterTag; i < html.length; i++) {
    const ch = html[i];
    if (quote) {
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '>') {
      return i;
    } else if (ch === '<') {
      return -1;
    }
  }
  return -1;
}

function sanitizeTagsPass(
  html: string,
  escapeUnclosed: boolean,
): { output: string; strippedDisallowed: boolean } {
  let output = '';
  let strippedDisallowed = false;
  let i = 0;

  while (i < html.length) {
    const lt = html.indexOf('<', i);
    if (lt === -1) {
      output += html.slice(i);
      break;
    }
    output += html.slice(i, lt);

    const rest = html.slice(lt);
    const tagMatch = /^<\/?([a-zA-Z][a-zA-Z0-9-]*)(?=[\s/>]|$)/.exec(rest);
    if (!tagMatch) {
      if (escapeUnclosed && /^<\/?[a-zA-Z]/.test(rest)) {
        output += '&lt;';
      } else {
        output += '<';
      }
      i = lt + 1;
      continue;
    }

    const isClosing = rest.startsWith('</');
    const rawTag = tagMatch[1];
    const afterName = lt + tagMatch[0].length;
    const gt = findTagEnd(html, afterName);

    if (gt === -1) {
      output += escapeUnclosed ? '&lt;' : '<';
      i = lt + 1;
      continue;
    }

    const tag = rawTag.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) {
      strippedDisallowed = true;
      i = gt + 1;
      continue;
    }

    if (isClosing) {
      output += VOID_TAGS.has(tag) ? '' : `</${tag}>`;
      i = gt + 1;
      continue;
    }

    let rawAttrs = html.slice(afterName, gt);
    if (rawAttrs.endsWith('/')) {
      rawAttrs = rawAttrs.slice(0, -1);
    }
    const safeAttrs = sanitizeAttributes(tag, rawAttrs);
    output += `<${tag}${safeAttrs}>`;
    i = gt + 1;
  }

  return { output, strippedDisallowed };
}

/**
 * Strips disallowed HTML tags, event handlers, and unsafe URL schemes from rendered HTML.
 */
export function sanitizeHtml(html: string): string {
  // Strip NUL bytes first so parser quirks cannot split tag/scheme detection.
  let cleaned = html.replace(/\0/g, '');
  for (let pass = 0; pass < 10; pass++) {
    const noDangerous = stripCommentsAndDangerousBlocks(cleaned);
    const { output, strippedDisallowed } = sanitizeTagsPass(noDangerous, false);
    if (output === cleaned || !strippedDisallowed) {
      cleaned = output;
      break;
    }
    cleaned = output;
  }
  const finalDangerous = stripCommentsAndDangerousBlocks(cleaned);
  return sanitizeTagsPass(finalDangerous, true).output;
}

function createMarkdownParser(): Marked {
  const renderer = new Renderer();

  renderer.code = ({ text, lang }) => {
    const cleanLang = (lang ?? '').trim().replace(/[^a-zA-Z0-9_+-]/g, '');
    const langBadge = cleanLang ? `<span class="code-lang">${escapeHtml(cleanLang)}</span>` : '';
    return `<div class="code-wrap">${langBadge}<pre class="code"><code>${escapeHtml(text)}</code></pre></div>\n`;
  };

  renderer.codespan = ({ text }) => {
    return `<code class="ic">${escapeHtml(text)}</code>`;
  };

  renderer.link = function ({ href, title, tokens }) {
    const inner = this.parser.parseInline(tokens);
    if (!href || !isSafeLinkUrl(href)) {
      return inner;
    }
    const isExternal = /^https?:\/\//i.test(href);
    const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
    const targetAttr = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<a href="${escapeHtml(href)}"${titleAttr}${targetAttr}>${inner}</a>`;
  };

  renderer.image = ({ href, title, text }) => {
    if (!href || !isSafeHttpOrRelativeUrl(href)) {
      return '';
    }
    const alt = escapeHtml(text ?? '');
    const caption = title ? `<figcaption>${escapeHtml(title)}</figcaption>` : '';
    return `<figure class="fig"><img src="${escapeHtml(href)}" alt="${alt}" loading="lazy" decoding="async">${caption}</figure>`;
  };

  // Escape raw HTML blocks/inline tags authored inside Markdown to prevent raw injection.
  renderer.html = ({ text }) => escapeHtml(text);

  return new Marked({
    gfm: true,
    breaks: false,
    renderer,
  });
}

const markdownParser = createMarkdownParser();

/**
 * Parses Markdown into sanitized Material Design 3 prose HTML.
 */
export function renderMarkdown(markdown: string): string {
  const rawHtml = markdownParser.parse(markdown, { async: false });
  return sanitizeHtml(rawHtml);
}
