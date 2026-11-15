---
title: 'Fewer things, finished'
description: 'Notes on Material Design 3 surfaces, motion timing, and keeping personal software focused.'
pubDate: 2026-11-10
---

Most of the polish in an interface comes from small details nobody consciously points out: consistent spacing, state layers that react immediately under your pointer, and transitions that respect system hierarchy.

## Motion with direction

When navigating deeper from `/` to `/blog` and into an individual article, pages slide smoothly forward. Going back up to an ancestor reverses the slide direction, just like an activity stack on Android.

## Surface hierarchy

Instead of decorating everything with heavy borders or gradients, this layout relies on Material Design 3 tonal surfaces:

1. `#141218` as the base canvas (`--md-sys-color-surface`).
2. `#211f26` for the scrolled sticky app bar (`--md-sys-color-surface-container`).
3. `#d0bcff` reserved strictly for links, active indicators, and high-emphasis accents.

```css
:root {
  --md-sys-color-surface: #141218;
  --md-sys-color-primary: #d0bcff;
}
```

Edit `src/styles/tokens.css` anytime if you want to shift the Material palette to another seed hue.
