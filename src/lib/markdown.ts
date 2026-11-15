import { Marked, Renderer } from 'marked';
import { isSafeLinkUrl, isSafeHttpOrRelativeUrl } from './validation';

function decodeHtmlEntities(text: string): string {
  return text.replace(
    /&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g,
    (full, entity: string) => {
      switch (entity) {
        case 'amp':
          return '&';
        case 'lt':
          return '<';
        case 'gt':
          return '>';
        case 'quot':
          return '"';
        case 'apos':
          return "'";
        default: {
          if (entity.startsWith('#x')) {
            const cp = Number.parseInt(entity.slice(2), 16);
            if (cp > 0 && cp <= 0x10ffff && !(cp >= 0xd800 && cp <= 0xdfff)) {
              return String.fromCodePoint(cp);
            }
            return full;
          }
          if (entity.startsWith('#')) {
            const cp = Number.parseInt(entity.slice(1), 10);
            if (cp > 0 && cp <= 0x10ffff && !(cp >= 0xd800 && cp <= 0xdfff)) {
              return String.fromCodePoint(cp);
            }
            return full;
          }
          return full;
        }
      }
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

function sanitizeAttributes(tag: string, rawAttrs: string): string {
  const attrs: string[] = [];
  const attrRe = /([a-zA-Z0-9:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match: RegExpExecArray | null;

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
        attrs.push('target="_blank"');
      } else if (name === 'rel') {
        attrs.push(`rel="${escapeHtml(value)}"`);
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

  if (tag === 'a' && attrs.some((a) => a.startsWith('target="_blank"')) && !attrs.some((a) => a.startsWith('rel='))) {
    attrs.push('rel="noopener noreferrer"');
  }

  return attrs.length > 0 ? ` ${attrs.join(' ')}` : '';
}

/**
 * Strips disallowed HTML tags, event handlers, and unsafe URL schemes from rendered HTML.
 */
export function sanitizeHtml(html: string): string {
  // Remove dangerous block tags together with their contents first.
  const withoutDangerousBlocks = html
    .replace(/<(script|style|iframe|object|embed|svg|math)[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|style|iframe|object|embed|svg|math)[^>]*\/?>/gi, '');

  return withoutDangerousBlocks.replace(
    /<!--[\s\S]*?-->|<\/?([a-zA-Z0-9-]+)([^>]*)>/g,
    (full, rawTag?: string, rawAttrs?: string) => {
      if (!rawTag) {
        return '';
      }
      const tag = rawTag.toLowerCase();
      if (!ALLOWED_TAGS.has(tag)) {
        return '';
      }
      if (full.startsWith('</')) {
        return VOID_TAGS.has(tag) ? '' : `</${tag}>`;
      }
      const safeAttrs = sanitizeAttributes(tag, rawAttrs ?? '');
      return `<${tag}${safeAttrs}>`;
    },
  );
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
