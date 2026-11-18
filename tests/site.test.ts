import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { seedBlogPosts, siteConfig } from '../src/data/site';
import { getImageVariants } from '../src/lib/images';

describe('siteConfig', () => {
  it('provides non-empty core identity and valid navigation collections', () => {
    expect(siteConfig.wordmark.trim().length).toBeGreaterThan(0);
    expect(siteConfig.greeting.trim().length).toBeGreaterThan(0);
    expect(siteConfig.bio.trim().length).toBeGreaterThan(0);
    expect(Array.isArray(siteConfig.songs)).toBe(true);
    expect(siteConfig.devices.length).toBe(4);
    expect(siteConfig.projects.length).toBe(5);
    expect(siteConfig.homeProjectsCount).toBeGreaterThan(0);
    expect(siteConfig.footerLinks.length).toBeGreaterThan(0);
    expect(seedBlogPosts.length).toBe(4);
  });

  it('ships optimized AVIF and WebP variants for all local raster site images', () => {
    const publicDir = path.resolve(process.cwd(), 'public');
    const localRasterPaths = [
      siteConfig.avatar,
      ...siteConfig.devices.map((d) => d.image),
      ...siteConfig.songs.map((s) => s.cover),
    ].filter((src): src is string => Boolean(src && /\.(png|jpg|jpeg)$/i.test(src)));

    expect(localRasterPaths.length).toBeGreaterThan(10);
    for (const src of localRasterPaths) {
      const variants = getImageVariants(src);
      expect(variants, `Missing image variant mapping for ${src}`).not.toBeNull();
      if (variants) {
        expect(fs.existsSync(path.join(publicDir, variants.avif.slice(1)))).toBe(true);
        expect(fs.existsSync(path.join(publicDir, variants.webp.slice(1)))).toBe(true);
      }
    }
  });

  it('configures spoken languages without Japanese while preserving Japanese playlist tracks', () => {
    const langChip = siteConfig.chips.find((c) => c.srLabel === 'Languages');
    expect(langChip).toBeDefined();
    expect(langChip?.text).toBe('English, Indonesian');
    expect(langChip?.text).not.toContain('Japanese');

    const songTitles = siteConfig.songs.map((s) => s.title);
    expect(songTitles).toContain('Ao To Natsu');
    expect(songTitles).toContain('Lilac');
    expect(songTitles).toContain('TATTOO');
    expect(songTitles).toContain('海風');
    expect(songTitles).toContain('Kiseki -Miraie-');
  });

  it('renders footer copyright attribution with "Designed with Google Material 3 Expressive" and subtle total views counter', () => {
    const baseLayout = fs.readFileSync(path.resolve(process.cwd(), 'src/layouts/BaseLayout.astro'), 'utf8');
    const globalCss = fs.readFileSync(path.resolve(process.cwd(), 'src/styles/global.css'), 'utf8');
    expect(baseLayout).toContain('Designed with Google Material 3 Expressive');
    expect(baseLayout).not.toContain('Designed by Google Material 3 Expressive');
    expect(baseLayout).toContain('class="foot-views"');
    expect(baseLayout).toContain("'visibility'");
    expect(globalCss).toMatch(/\.foot-views-num\s*\{[\s\S]*?font-variant-numeric:\s*tabular-nums/);
    expect(globalCss).not.toMatch(/transition:\s*all\b/);
  });
});
