---
title: 'Hello from your new portfolio'
description: 'A quick tour of your multi-page Material Design 3 portfolio and how to customize it.'
pubDate: 2026-11-15
---

This is your personal corner of the internet. Everything on this site is built to be fast, calm, and effortless to customize.

Here is what is already wired up:

- **Home (`/`):** Your intro greeting, bio, info chips, social links, featured music, devices grid, GitHub contribution graph, and latest writing.
- **Writing (`/blog`):** A chronological archive of Markdown articles with automatic reading-time estimates.
- **Music (`/music`):** Your numbered playlist linking out to your favorite tracks.

## Customizing your profile

Open `src/data/site.ts` to change your wordmark, avatar, bio, chips, social links, devices, songs, and `githubUsername`.

> Tip: Leave `githubUsername` blank to preview the contribution heatmap locally, or enter your GitHub handle to pull live contributions at build time.

## Adding new posts

Create a new `.md` file inside `src/content/blog/` with `title`, `description`, and `pubDate` frontmatter fields, and it will appear automatically on both `/` and `/blog`.
