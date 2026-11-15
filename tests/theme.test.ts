import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT_DIR = process.cwd();

function readProjectFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8');
}

describe('adaptive Material Design 3 light/dark theme', () => {
  const tokensCss = readProjectFile('src/styles/tokens.css');
  const globalCss = readProjectFile('src/styles/global.css');
  const baseLayout = readProjectFile('src/layouts/BaseLayout.astro');

  it('declares color-scheme: light dark and complete M3 dark + light palettes in tokens.css', () => {
    expect(tokensCss).toMatch(/color-scheme:\s*light dark\s*;/);
    expect(tokensCss).toMatch(/@media\s*\(\s*prefers-color-scheme:\s*light\s*\)/);

    const lightBlockMatch = tokensCss.match(
      /@media\s*\(\s*prefers-color-scheme:\s*light\s*\)\s*\{\s*:root\s*\{([\s\S]*?)\}\s*\}/,
    );
    expect(lightBlockMatch).not.toBeNull();
    const lightBlock = lightBlockMatch?.[1] ?? '';

    const darkSection = tokensCss.slice(0, tokensCss.indexOf('@media (prefers-color-scheme: light)'));
    const darkColorVars = Array.from(darkSection.matchAll(/(--md-sys-color-[a-z-]+)\s*:/g)).map(
      (m) => m[1],
    );
    const lightColorVars = Array.from(lightBlock.matchAll(/(--md-sys-color-[a-z-]+)\s*:/g)).map(
      (m) => m[1],
    );

    expect(darkColorVars.length).toBeGreaterThanOrEqual(20);
    expect(new Set(lightColorVars)).toEqual(new Set(darkColorVars));

    expect(darkSection).toContain('--md-sys-color-surface: #0c131d;');
    expect(darkSection).toContain('--md-sys-color-primary: #82b1ff;');
    expect(lightBlock).toContain('--md-sys-color-surface: #f6f9ff;');
    expect(lightBlock).toContain('--md-sys-color-primary: #0058be;');
    expect(lightBlock).toContain('--md-sys-color-on-surface: #141b26;');
  });

  it('configures media-scoped light and dark theme-color meta tags in BaseLayout.astro', () => {
    expect(baseLayout).toMatch(
      /<meta\s+name="theme-color"\s+media="\(prefers-color-scheme:\s*light\)"\s+content="#f6f9ff"\s*\/>/,
    );
    expect(baseLayout).toMatch(
      /<meta\s+name="theme-color"\s+media="\(prefers-color-scheme:\s*dark\)"\s+content="#0c131d"\s*\/>/,
    );
    expect(baseLayout).not.toMatch(/<meta\s+name="theme-color"\s+content="#0c131d"\s*\/>/);
  });

  it('avoids hardcoded color literals and dark-only color-scheme in global.css', () => {
    expect(globalCss).not.toMatch(/color-scheme:\s*dark\s*;/);
    expect(globalCss).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(globalCss).not.toMatch(/\brgba?\(/i);
  });

  it('adapts Shiki code blocks, select options, avatar brightness, and favicon for light/dark themes', () => {
    const astroConfig = readProjectFile('astro.config.mjs');
    const faviconSvg = readProjectFile('public/favicon.svg');

    expect(astroConfig).toMatch(/shikiConfig[\s\S]*light:\s*['"]github-light['"]/);
    expect(astroConfig).toMatch(/shikiConfig[\s\S]*dark:\s*['"]github-dark['"]/);
    expect(globalCss).toContain('--shiki-light');
    expect(globalCss).toContain('--shiki-dark');
    expect(globalCss).toContain('select.tf-in option');
    expect(globalCss).toMatch(/@media\s*\(\s*prefers-color-scheme:\s*dark\s*\)\s*\{\s*\.av-img\s*\{/);
    expect(faviconSvg).toMatch(/@media\s*\(\s*prefers-color-scheme:\s*light\s*\)/);
  });
});
