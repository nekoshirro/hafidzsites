import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT_DIR = process.cwd();

function readProjectFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8');
}

describe('cross-platform & multi-device smoothness (Android, iOS, macOS, Desktop)', () => {
  const baseLayout = readProjectFile('src/layouts/BaseLayout.astro');
  const globalCss = readProjectFile('src/styles/global.css');
  const uiTs = readProjectFile('src/scripts/ui.ts');

  it('configures viewport-fit=cover, mobile web app meta tags, and immediate head theme-color sync in BaseLayout.astro', () => {
    expect(baseLayout).toMatch(
      /<meta\s+name="viewport"\s+content="width=device-width,\s*initial-scale=1,\s*viewport-fit=cover"\s*\/>/,
    );
    expect(baseLayout).toContain('<meta name="mobile-web-app-capable" content="yes" />');
    expect(baseLayout).toMatch(
      /savedTheme\s*===\s*'light'\s*\|\|\s*savedTheme\s*===\s*'dark'[\s\S]*?meta\[name="theme-color"\]/,
    );
  });

  it('pads fixed/sticky bars (including editor bars and FAB/editor snackbars) and main columns with safe-area-inset-*', () => {
    expect(globalCss).toContain('env(safe-area-inset-top, 0px)');
    expect(globalCss).toContain('env(safe-area-inset-left, 0px)');
    expect(globalCss).toContain('env(safe-area-inset-right, 0px)');
    expect(globalCss).toContain('env(safe-area-inset-bottom, 0px)');
    expect(globalCss).toMatch(/\.ed-bar\s*\{[\s\S]*?padding-top:\s*env\(safe-area-inset-top,\s*0px\)/);
    expect(globalCss).toMatch(
      /\.ed-bar-in\s*\{[\s\S]*?env\(safe-area-inset-right,\s*0px\)[\s\S]*?env\(safe-area-inset-left,\s*0px\)/,
    );
    expect(globalCss).toMatch(
      /\.ed-actions-in\s*\{[\s\S]*?env\(safe-area-inset-right,\s*0px\)[\s\S]*?env\(safe-area-inset-bottom,\s*0px\)[\s\S]*?env\(safe-area-inset-left,\s*0px\)/,
    );
    expect(globalCss).toMatch(
      /\.app\.has-fab\s+\.snack-layer\s*\{\s*bottom:\s*calc\(96px\s*\+\s*env\(safe-area-inset-bottom,\s*0px\)\)/,
    );
    expect(globalCss).toMatch(
      /\.app\.is-editor\s+\.snack-layer\s*\{\s*bottom:\s*calc\(88px\s*\+\s*env\(safe-area-inset-bottom,\s*0px\)\)/,
    );
  });

  it('prevents authenticated AppBar and social tooltips from overflowing or crushing wordmark at 320px', () => {
    expect(globalCss).toMatch(/\.appbar-in\s*\{[\s\S]*?flex-wrap:\s*wrap/);
    expect(globalCss).toMatch(/\.nav\s*\{[\s\S]*?flex-wrap:\s*wrap/);
    expect(globalCss).toMatch(/\.soc-item:first-child\s+\.tip\s*\{[\s\S]*?left:\s*0/);
    expect(globalCss).toMatch(
      /\.soc-item:last-child\s+\.tip,\s*\.soc-item:nth-last-child\(2\)\s+\.tip\s*\{[\s\S]*?right:\s*0/,
    );
  });

  it('collapses .device-list to a single column on mobile viewports (width <= 600px)', () => {
    expect(globalCss).toMatch(
      /@media\s*\(\s*width\s*<=\s*600px\s*\)[\s\S]*?\.device-list\s*\{\s*grid-template-columns:\s*minmax\(0,\s*1fr\);/,
    );
  });

  it('places @media (pointer: coarse) after base component rules so >=44px touch targets are not overridden', () => {
    expect(globalCss).toMatch(/touch-action:\s*manipulation/);
    const lastBaseRuleIndex = Math.max(
      globalCss.indexOf('.theme-btn {'),
      globalCss.indexOf('.song-ext {'),
      globalCss.indexOf('.back {'),
      globalCss.indexOf('.seg {'),
      globalCss.indexOf('.studio-tab {'),
      globalCss.indexOf('.check-row {'),
    );
    const coarseMediaIndex = globalCss.lastIndexOf('@media (pointer: coarse)');
    expect(coarseMediaIndex).toBeGreaterThan(lastBaseRuleIndex);
    expect(globalCss.slice(coarseMediaIndex)).toMatch(/\.theme-btn[\s\S]*?min-width:\s*44px/);
    expect(globalCss.slice(coarseMediaIndex)).toMatch(/\.check-row[\s\S]*?min-height:\s*44px/);
    expect(globalCss).toMatch(
      /@media\s*\(\s*hover:\s*none\s*\),\s*\(\s*pointer:\s*coarse\s*\)[\s\S]*?\.song-cover-badge\s*\{\s*opacity:\s*1;/,
    );
  });

  it('uses dynamic viewport units (dvh) instead of legacy vh, contains horizontal overscroll, and themes root scrollbar', () => {
    expect(globalCss).not.toMatch(/\b(?:56|64|100)vh\b/);
    expect(globalCss).toContain('56dvh');
    expect(globalCss).toContain('64dvh');
    expect(globalCss).toContain('100dvh');
    expect(globalCss).toMatch(/\.cc-scroll\s*\{[\s\S]*?overscroll-behavior-x:\s*contain/);
    expect(globalCss).toMatch(
      /html\s*\{[\s\S]*?scrollbar-color:\s*var\(--md-sys-color-outline-variant\)\s+var\(--md-sys-color-surface\)/,
    );
  });

  it('preserves native touch scrolling on Android/iOS and syncs theme-color meta tags in ui.ts', () => {
    expect(uiTs).toContain('(pointer: coarse) and (hover: none)');
    expect(uiTs).toContain('meta[name="theme-color"]');
  });
});
