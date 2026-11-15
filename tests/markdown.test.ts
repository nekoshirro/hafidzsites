import { describe, expect, it } from 'vitest';
import { renderMarkdown, sanitizeHtml } from '../src/lib/markdown';

describe('renderMarkdown & sanitizeHtml', () => {
  it('renders M3 prose markup including code blocks, inline code, links, and figures', () => {
    const md = [
      '## Heading Two',
      '',
      'Read [docs](https://example.com) and run `npm test`.',
      '',
      '```ts',
      'const x = 1 < 2;',
      '```',
      '',
      '![Diagram](/images/avatar.svg "Architecture")',
    ].join('\n');

    const html = renderMarkdown(md);
    expect(html).toContain('<h2>Heading Two</h2>');
    expect(html).toContain('href="https://example.com" target="_blank" rel="noopener noreferrer"');
    expect(html).toContain('<code class="ic">npm test</code>');
    expect(html).toContain('<div class="code-wrap"><span class="code-lang">ts</span><pre class="code"><code>const x = 1 &lt; 2;</code></pre></div>');
    expect(html).toContain('<figure class="fig"><img src="/images/avatar.svg" alt="Diagram" loading="lazy" decoding="async"><figcaption>Architecture</figcaption></figure>');
  });

  it('strips XSS payloads from Markdown and raw HTML', () => {
    const mdXss = [
      '<script>alert(1)</script>',
      '[click](javascript:alert(1))',
      '![img](javascript:alert(1))',
      '<img src="/x.png" onerror="alert(1)">',
    ].join('\n\n');

    const rendered = renderMarkdown(mdXss);
    expect(rendered).not.toContain('<script');
    expect(rendered).not.toContain('javascript:');
    expect(rendered).not.toContain('<img');
    expect(rendered).toContain('&lt;script&gt;');

    const rawSanitized = sanitizeHtml(
      '<p onclick="evil()">Hi</p><img src="/x.png" onerror="alert(1)"><svg onload="alert(1)"><script>bad()</script></svg><a href="javascript:evil()">bad</a><a href="&#106;avascript:evil()">encoded</a><iframe src="https://evil.com"></iframe>',
    );
    expect(rawSanitized).toBe('<p>Hi</p><img src="/x.png"><a>bad</a><a>encoded</a>');
  });

  it('does not double-escape query parameters or quotes in links and images', () => {
    const md = 'Watch [clip](https://example.com/watch?v=1&t=30) and ![photo "1"](/img.png?w=400&h=300 "A & B")';
    const html = renderMarkdown(md);
    expect(html).toContain('href="https://example.com/watch?v=1&amp;t=30"');
    expect(html).not.toContain('&amp;amp;');
    expect(html).toContain('src="/img.png?w=400&amp;h=300"');
    expect(html).toContain('alt="photo &quot;1&quot;"');
    expect(html).toContain('<figcaption>A &amp; B</figcaption>');
  });
});
