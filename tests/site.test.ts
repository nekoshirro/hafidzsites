import { describe, expect, it } from 'vitest';
import { seedBlogPosts, siteConfig } from '../src/data/site';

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
});
