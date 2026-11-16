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
});
