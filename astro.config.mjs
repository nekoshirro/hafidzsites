import { defineConfig, passthroughImageService } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import vercel from '@astrojs/vercel';

const isVercel = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);

export default defineConfig({
  output: 'server',
  security: {
    checkOrigin: false,
  },
  session: {
    driver: 'memory',
  },
  image: {
    service: passthroughImageService(),
  },
  adapter: isVercel
    ? vercel()
    : cloudflare({
        platformProxy: {
          enabled: true,
        },
        imageService: 'passthrough',
      }),
  trailingSlash: 'never',
  markdown: {
    shikiConfig: {
      themes: {
        light: 'github-light',
        dark: 'github-dark',
      },
      defaultColor: false,
    },
  },
  build: {
    format: 'directory',
  },
});
