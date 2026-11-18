/// <reference types="astro/client" />

type PortfolioEnv = {
  DB?: import('@cloudflare/workers-types').D1Database;
  MEDIA?: import('@cloudflare/workers-types').R2Bucket;
  ASSETS: import('@cloudflare/workers-types').Fetcher;
  ADMIN_USERNAME?: string;
  ADMIN_PASSWORD?: string;
  SESSION_SECRET?: string;
  UPSTASH_REDIS_REST_URL?: string;
  UPSTASH_REDIS_REST_TOKEN?: string;
  KV_REST_API_URL?: string;
  KV_REST_API_TOKEN?: string;
  SITE_VIEWS_KEY?: string;
};

declare namespace App {
  interface Locals {
    runtime?: import('@astrojs/cloudflare').Runtime<PortfolioEnv>['runtime'];
    auth: {
      isAuthenticated: boolean;
      username: string | null;
    };
    cspNonce?: string;
  }
}
