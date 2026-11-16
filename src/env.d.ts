/// <reference types="astro/client" />

type PortfolioEnv = {
  DB?: import('@cloudflare/workers-types').D1Database;
  MEDIA?: import('@cloudflare/workers-types').R2Bucket;
  ASSETS: import('@cloudflare/workers-types').Fetcher;
  ADMIN_USERNAME?: string;
  ADMIN_PASSWORD?: string;
  SESSION_SECRET?: string;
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
