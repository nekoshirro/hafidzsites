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

  it('configures viewport-fit=cover and mobile web app meta tags in BaseLayout.astro', () => {
    expect(baseLayout).toMatch(
      /<meta\s+name="viewport"\s+content="width=device-width,\s*initial-scale=1,\s*viewport-fit=cover"\s*\/>/,
    );
    expect(baseLayout).toContain('<meta name="mobile-web-app-capable" content="yes" />');
  });

  it('pads fixed/sticky bars and main columns with safe-area-inset-* for notched iOS/Android screens', () => {
    expect(globalCss).toContain('env(safe-area-inset-top, 0px)');
    expect(globalCss).toContain('env(safe-area-inset-left, 0px)');
    expect(globalCss).toContain('env(safe-area-inset-right, 0px)');
    expect(globalCss).toContain('env(safe-area-inset-bottom, 0px)');
  });

  it('collapses .device-list to a single column on mobile viewports (width <= 600px)', () => {
    expect(globalCss).toMatch(
      /@media\s*\(\s*width\s*<=\s*600px\s*\)[\s\S]*?\.device-list\s*\{\s*grid-template-columns:\s*minmax\(0,\s*1fr\);/,
    );
  });

  it('enforces >=44px touch targets on coarse pointers and visible song play badges on touch devices', () => {
    expect(globalCss).toMatch(/touch-action:\s*manipulation/);
    expect(globalCss).toMatch(
      /@media\s*\(\s*pointer:\s*coarse\s*\)[\s\S]*?\.theme-btn[\s\S]*?min-width:\s*44px/,
    );
    expect(globalCss).toMatch(
      /@media\s*\(\s*hover:\s*none\s*\),\s*\(\s*pointer:\s*coarse\s*\)[\s\S]*?\.song-cover-badge\s*\{\s*opacity:\s*1;/,
    );
  });

  it('uses dynamic viewport units (dvh) instead of legacy vh and contains horizontal overscroll', () => {
    expect(globalCss).not.toMatch(/\b(?:56|64|100)vh\b/);
    expect(globalCss).toContain('56dvh');
    expect(globalCss).toContain('64dvh');
    expect(globalCss).toContain('100dvh');
    expect(globalCss).toMatch(/\.cc-scroll\s*\{[\s\S]*?overscroll-behavior-x:\s*contain/);
  });

  it('preserves native touch scrolling on Android/iOS and syncs theme-color meta tags in ui.ts', () => {
    expect(uiTs).toContain('(pointer: coarse) and (hover: none)');
    expect(uiTs).toContain('meta[name="theme-color"]');
  });
});
