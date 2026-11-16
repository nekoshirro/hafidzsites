import Lenis from 'lenis';

const WAVE_EASE = 'cubic-bezier(0.333, 0, 0.667, 1)';
const EXIT_EASE_IN = 'cubic-bezier(0.3, 0, 0.8, 0.15)';
const EXIT_EASE_OUT = 'cubic-bezier(0.05, 0.7, 0.1, 1)';
const WAVE_STEP_MS = 267;

const FLASH_MESSAGES: Record<string, string> = {
  published: 'Post published',
  updated: 'Post updated',
  'draft-saved': 'Draft saved',
  deleted: 'Post deleted',
  'song-saved': 'Song saved',
  'song-deleted': 'Song removed',
  'device-saved': 'Device saved',
  'device-deleted': 'Device removed',
  'project-saved': 'Project saved',
  'project-deleted': 'Project removed',
  'profile-saved': 'Profile saved',
  'signed-in': 'Signed in',
  'signed-out': 'Signed out',
};

let snackbarTimer: number | undefined;

export function showSnackbar(message: string): void {
  const layer = document.querySelector<HTMLElement>('.snack-layer');
  if (!layer) return;

  if (snackbarTimer !== undefined) {
    window.clearTimeout(snackbarTimer);
  }

  const snack = document.createElement('div');
  snack.className = 'snackbar';

  const text = document.createElement('span');
  text.className = 'snack-text';
  text.textContent = message;

  const dismiss = document.createElement('button');
  dismiss.className = 'icon-btn sl ripple';
  dismiss.type = 'button';
  dismiss.setAttribute('aria-label', 'Dismiss');

  const icon = document.createElement('span');
  icon.className = 'ms';
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = 'close';
  dismiss.appendChild(icon);

  dismiss.addEventListener('click', () => snack.remove());
  snack.appendChild(text);
  snack.appendChild(dismiss);
  layer.replaceChildren(snack);

  snackbarTimer = window.setTimeout(() => {
    snack.remove();
  }, 4000);
}

export interface ConfirmDialogOptions {
  icon: string;
  title: string;
  body: string;
  confirm: string;
  cancel: string;
}

export function confirmDialog(options: ConfirmDialogOptions): Promise<boolean> {
  const dialog = document.querySelector<HTMLDialogElement>('#confirm-dialog');
  if (!dialog) {
    return Promise.resolve(window.confirm(options.title));
  }

  const setText = (selector: string, value: string): void => {
    const node = dialog.querySelector<HTMLElement>(selector);
    if (node) node.textContent = value;
  };

  setText('[data-dlg-icon]', options.icon);
  setText('[data-dlg-title]', options.title);
  setText('[data-dlg-body]', options.body);
  setText('[data-dlg-cancel]', options.cancel);
  setText('[data-dlg-confirm]', options.confirm);

  dialog.returnValue = '';

  return new Promise<boolean>((resolve) => {
    dialog.addEventListener(
      'close',
      () => resolve(dialog.returnValue === 'confirm'),
      { once: true },
    );
    dialog.showModal();
  });
}

export async function deletePostWithConfirm(slug: string, title: string): Promise<boolean> {
  const confirmed = await confirmDialog({
    icon: 'delete',
    title: 'Delete post?',
    body: `“${title || 'Untitled'}” will be removed. This can’t be undone.`,
    confirm: 'Delete',
    cancel: 'Cancel',
  });
  if (!confirmed) return false;

  const res = await fetch(`/api/posts/${encodeURIComponent(slug)}`, {
    method: 'DELETE',
  }).catch(() => null);

  if (!res?.ok) {
    showSnackbar('Couldn’t delete the post. Try again.');
    return false;
  }
  return true;
}

function initSmoothScroll(): void {
  if (
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    window.matchMedia('(pointer: coarse) and (hover: none)').matches
  ) {
    return;
  }
  new Lenis({
    lerp: 0.1,
    smoothWheel: true,
    anchors: true,
    autoToggle: true,
    autoRaf: true,
  });
}

function initReveals(): void {
  const root = document.documentElement;
  const items = document.querySelectorAll<HTMLElement>('.reveal');

  if (!root.classList.contains('js-reveal')) {
    root.classList.add('reveal-ready');
    return;
  }

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    items.forEach((el) => el.classList.add('is-inview'));
    root.classList.add('reveal-ready');
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      let batchIndex = 0;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target as HTMLElement;
        el.style.setProperty('--reveal-delay', `${Math.min(batchIndex++, 5) * 45}ms`);
        el.classList.add('is-inview');
        observer.unobserve(el);
      }
    },
    { rootMargin: '0px 0px 48px 0px' },
  );

  let sideBatch = 0;
  items.forEach((el) => {
    if (el.closest('.home-side')) {
      el.style.setProperty('--reveal-delay', `${Math.min(sideBatch++, 5) * 45}ms`);
      el.classList.add('is-inview');
      return;
    }
    observer.observe(el);
  });

  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      observer.disconnect();
      root.classList.replace('js-reveal', 'nav-still');
    }
  });

  root.classList.add('reveal-ready');
}

function slideKeyframes(fromX: number, toX: number): Keyframe[] {
  return [
    { translate: `${fromX}px 0`, easing: EXIT_EASE_IN },
    { translate: `${fromX + (toX - fromX) * 0.4}px 0`, offset: 0.167, easing: EXIT_EASE_OUT },
    { translate: `${toX}px 0` },
  ];
}

function initWaveIntro(onRevealPage: () => void): boolean {
  const root = document.documentElement;
  if (!root.classList.contains('wave-intro')) {
    return false;
  }

  const wave = document.querySelector<HTMLElement>('.wave');
  const waveMove = wave?.querySelector<HTMLElement>('.wave-move');
  const waveHand = wave?.querySelector<SVGElement>('.wave-hand');
  const wavePalm = wave?.querySelector<SVGPathElement>('.wave-palm');
  const waveArcs = wave?.querySelector<SVGPathElement>('.wave-arcs');
  const greet = document.querySelector<HTMLElement>('#greet');

  if (!wave || !waveMove || !waveHand || !wavePalm || !waveArcs || !greet) {
    root.classList.remove('wave-intro');
    return false;
  }

  greet.classList.remove('reveal');
  root.classList.add('wave-run', 'reveal-ready');

  let pageRevealed = false;
  let cancelled = false;
  const skipEvents = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;

  const revealPage = (): void => {
    if (pageRevealed) return;
    pageRevealed = true;
    root.classList.add('wave-page');
    onRevealPage();
  };

  const cleanup = (): void => {
    if (cancelled) return;
    cancelled = true;
    for (const evt of skipEvents) {
      window.removeEventListener(evt, skipIntro);
    }
    const animations = [
      ...wave.getAnimations({ subtree: true }),
      ...greet.getAnimations(),
    ];
    for (const anim of animations) {
      anim.cancel();
    }
    root.classList.remove('wave-intro', 'wave-run', 'wave-glide', 'wave-page', 'wave-greet');
  };

  const skipIntro = (): void => {
    if (cancelled) return;
    if (!pageRevealed) {
      greet.classList.add('reveal');
    }
    revealPage();
    cleanup();
  };

  for (const evt of skipEvents) {
    window.addEventListener(evt, skipIntro, { passive: true });
  }
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) skipIntro();
  });

  const waitMs = (ms: number): Promise<boolean> =>
    new Promise((resolve) => window.setTimeout(() => resolve(!cancelled), ms));

  const waitAnim = (anim: Animation): Promise<boolean> =>
    anim.finished.then(
      () => !cancelled,
      () => !cancelled,
    );

  const rotateFrames = (angles: number[]): Keyframe[] =>
    angles.map((deg) => ({ rotate: `${deg}deg`, easing: WAVE_EASE }));

  void (async () => {
    const angles = [-22, 20, -22, 20, -22, 20, -22, 20, 0];
    waveMove.animate([{ translate: '0 -31px' }, { translate: '0 0' }], {
      duration: 333,
      easing: 'cubic-bezier(0.167, 0, 0, 1)',
    });
    waveHand.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 667,
      fill: 'forwards',
    });
    wavePalm.animate(rotateFrames(angles), {
      duration: WAVE_STEP_MS * (angles.length - 1),
    });
    waveArcs.animate(
      rotateFrames(angles.map((deg) => (deg === 0 ? 0 : Math.sign(deg) * 14))),
      {
        duration: WAVE_STEP_MS * (angles.length - 1),
      },
    );

    if (!(await waitMs(WAVE_STEP_MS * (angles.length - 3)))) {
      return;
    }

    const range = document.createRange();
    range.selectNodeContents(greet);
    const rawRect = range.getBoundingClientRect();
    const greetRect = rawRect.width > 0 ? rawRect : greet.getBoundingClientRect();
    const moveRect = waveMove.getBoundingClientRect();
    const padLeft = (moveRect.width * 40) / 960;
    const dx = greetRect.left - (moveRect.left + padLeft);
    const dy = greetRect.top + greetRect.height / 2 - (moveRect.top + moveRect.height / 2);

    root.classList.add('wave-glide');
    waveMove.animate([{ translate: '0 0' }, { translate: `${dx}px ${dy}px` }], {
      duration: 900,
      easing: 'cubic-bezier(0.3, 0, 0, 1)',
      fill: 'forwards',
    });

    if (!(await waitMs(540))) return;
    revealPage();

    if (!(await waitMs(225))) return;
    root.classList.add('wave-greet');
    waveHand.animate(slideKeyframes(0, -138), { duration: 333, fill: 'forwards' });
    waveHand.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 100, fill: 'forwards' });
    greet.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 333 });

    if (await waitAnim(greet.animate(slideKeyframes(38, 0), { duration: 600 }))) {
      cleanup();
    }
  })();

  return true;
}

function initAppBarScroll(): void {
  const appbar = document.querySelector<HTMLElement>('.appbar');
  if (!appbar) return;

  const sync = (): void => {
    appbar.classList.toggle('is-scrolled', window.scrollY > 4);
  };
  window.addEventListener('scroll', sync, { passive: true });
  sync();
}

function initAvatarFade(): void {
  document.querySelectorAll<HTMLImageElement>('.av-img').forEach((img) => {
    const markLoaded = (): void => {
      img.closest('.av')?.classList.add('is-loaded');
    };
    if (img.complete && img.naturalWidth > 0) {
      markLoaded();
    } else {
      img.addEventListener('load', markLoaded, { once: true });
    }
  });
}

function initRipple(): void {
  document.addEventListener('pointerdown', (event) => {
    const target = (event.target as Element | null)?.closest<HTMLElement>('.ripple');
    if (!target) return;
    const rect = target.getBoundingClientRect();
    target.style.setProperty('--rx', `${event.clientX - rect.left}px`);
    target.style.setProperty('--ry', `${event.clientY - rect.top}px`);
    target.style.setProperty('--rs', `${Math.hypot(rect.width, rect.height) * 2}px`);
  });
}

function initFlashMessages(): void {
  const url = new URL(window.location.href);
  const key = url.searchParams.get('m');
  if (!key) return;
  url.searchParams.delete('m');
  window.history.replaceState(window.history.state, '', url);
  const msg = FLASH_MESSAGES[key];
  if (msg) {
    showSnackbar(msg);
  }
}

function initDeletePostHandlers(): void {
  document.addEventListener('click', async (event) => {
    const btn = (event.target as Element | null)?.closest<HTMLElement>('[data-delete-post]');
    if (!btn) return;
    const slug = btn.dataset.deletePost ?? '';
    const title = btn.dataset.title ?? '';
    if (!slug) return;
    const ok = await deletePostWithConfirm(slug, title);
    if (ok) {
      const nextHref = btn.dataset.redirect ?? '/blog?m=deleted';
      window.location.href = nextHref;
    }
  });
}

function initThemeToggle(): void {
  const btn = document.querySelector<HTMLButtonElement>('#theme-toggle');
  const root = document.documentElement;
  const mql = window.matchMedia('(prefers-color-scheme: light)');

  const getEffectiveTheme = (): 'light' | 'dark' => {
    const manual = root.dataset.theme;
    if (manual === 'light' || manual === 'dark') {
      return manual;
    }
    return mql.matches ? 'light' : 'dark';
  };

  const syncMetaAndLabel = (): void => {
    const current = getEffectiveTheme();
    const next = current === 'dark' ? 'light' : 'dark';
    if (btn) {
      btn.setAttribute('aria-label', `Switch to ${next} theme`);
      btn.setAttribute('title', `Switch to ${next} theme`);
    }
    const manual = root.dataset.theme;
    const themeMetas = document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]');
    themeMetas.forEach((meta) => {
      if (manual === 'light' || manual === 'dark') {
        meta.setAttribute('content', manual === 'light' ? '#f6f9ff' : '#0c131d');
      } else {
        const media = meta.getAttribute('media') ?? '';
        meta.setAttribute('content', media.includes('light') ? '#f6f9ff' : '#0c131d');
      }
    });
  };

  syncMetaAndLabel();
  mql.addEventListener('change', syncMetaAndLabel);

  btn?.addEventListener('click', () => {
    const current = getEffectiveTheme();
    const next: 'light' | 'dark' = current === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try {
      localStorage.setItem('theme-pref', next);
    } catch {
      // Storage unavailable
    }
    syncMetaAndLabel();
  });
}

function formatPreviewTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem < 10 ? '0' : ''}${rem}`;
}

function initSongPreviews(): void {
  let audio: HTMLAudioElement | null = null;
  let activeRow: HTMLElement | null = null;

  const setRowPlaying = (row: HTMLElement | null, playing: boolean, resetTime = false): void => {
    if (!row) return;
    row.classList.toggle('is-playing', playing);
    const btn = row.querySelector<HTMLButtonElement>('[data-song-toggle]');
    if (btn) {
      btn.setAttribute('aria-pressed', playing ? 'true' : 'false');
    }
    if (resetTime) {
      const lenEl = row.querySelector<HTMLElement>('[data-song-duration]');
      const timeEl = row.querySelector<HTMLElement>('[data-song-time]');
      if (lenEl && timeEl && lenEl.dataset.songDuration) {
        timeEl.textContent = lenEl.dataset.songDuration;
      }
    }
  };

  document.addEventListener('click', (event) => {
    const btn = (event.target as Element | null)?.closest<HTMLButtonElement>('[data-song-toggle]');
    if (!btn) return;
    const src = btn.dataset.songToggle;
    const row = btn.closest<HTMLElement>('[data-song-row]');
    if (!src || !row) return;

    if (activeRow === row && audio) {
      if (audio.paused) {
        void audio.play().catch(() => {
          setRowPlaying(row, false, true);
        });
      } else {
        audio.pause();
      }
      return;
    }

    if (audio) {
      audio.pause();
      setRowPlaying(activeRow, false, true);
    }

    activeRow = row;
    audio = new Audio(src);
    audio.preload = 'auto';

    audio.addEventListener('play', () => {
      if (activeRow === row) {
        setRowPlaying(row, true, false);
      }
    });

    audio.addEventListener('pause', () => {
      if (activeRow === row) {
        setRowPlaying(row, false, false);
      }
    });

    audio.addEventListener('timeupdate', () => {
      if (activeRow !== row || !audio) return;
      const timeEl = row.querySelector<HTMLElement>('[data-song-time]');
      if (timeEl) {
        timeEl.textContent = formatPreviewTime(audio.currentTime);
      }
    });

    audio.addEventListener('ended', () => {
      if (activeRow === row) {
        setRowPlaying(row, false, true);
      }
    });

    audio.addEventListener('error', () => {
      if (activeRow === row) {
        setRowPlaying(row, false, true);
        showSnackbar('Couldn’t load audio preview.');
      }
    });

    setRowPlaying(row, true, false);
    void audio.play().catch(() => {
      setRowPlaying(row, false, true);
    });
  });

  window.addEventListener('pagehide', () => {
    if (audio) {
      audio.pause();
      setRowPlaying(activeRow, false, true);
    }
  });
}

function initSkillBars(): void {
  const groups = document.querySelectorAll<HTMLElement>('[data-skill-group]');
  if (!groups.length) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }

  const animateGroup = (group: HTMLElement): void => {
    if (group.classList.contains('is-bar-active')) return;
    group.classList.remove('is-bar-pending');
    group.classList.add('is-bar-active');

    const pctNodes = group.querySelectorAll<HTMLElement>('[data-skill-target]');
    pctNodes.forEach((node, idx) => {
      const target = Number(node.dataset.skillTarget ?? '0');
      if (!Number.isFinite(target) || target <= 0) return;
      const delayMs = idx * 110;
      const durationMs = 900;
      const startAt = performance.now() + delayMs;
      node.textContent = '0%';

      const tick = (now: number): void => {
        if (now < startAt) {
          requestAnimationFrame(tick);
          return;
        }
        const elapsed = Math.min(1, (now - startAt) / durationMs);
        const eased = 1 - Math.pow(1 - elapsed, 3);
        const current = Math.round(target * eased);
        node.textContent = `${current}%`;
        if (elapsed < 1) {
          requestAnimationFrame(tick);
        } else {
          node.textContent = `${target}%`;
        }
      };
      requestAnimationFrame(tick);
    });
  };

  groups.forEach((group) => {
    group.classList.add('is-bar-pending');
  });

  if (!('IntersectionObserver' in window)) {
    groups.forEach(animateGroup);
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          const el = entry.target as HTMLElement;
          observer.unobserve(el);
          requestAnimationFrame(() => animateGroup(el));
        }
      }
    },
    { threshold: 0.15 },
  );

  groups.forEach((group) => observer.observe(group));
}

function initPasswordToggle(): void {
  const passInput = document.querySelector<HTMLInputElement>('#login-pass');
  const toggleBtn = document.querySelector<HTMLButtonElement>('#toggle-pass-btn');
  const iconEl = toggleBtn?.querySelector<HTMLElement>('[data-pass-ic]');
  if (!passInput || !toggleBtn || !iconEl) return;

  toggleBtn.addEventListener('click', () => {
    const nextVisible = passInput.type === 'password';
    passInput.type = nextVisible ? 'text' : 'password';
    toggleBtn.setAttribute('aria-pressed', String(nextVisible));
    toggleBtn.setAttribute('aria-label', nextVisible ? 'Hide password' : 'Show password');
    iconEl.textContent = nextVisible ? 'visibility_off' : 'visibility';
  });
}

export function initUI(): void {
  initThemeToggle();
  initPasswordToggle();
  initSongPreviews();
  initSkillBars();
  initSmoothScroll();
  if (!initWaveIntro(initReveals)) {
    initReveals();
  }
  initAppBarScroll();
  initAvatarFade();
  initRipple();
  initFlashMessages();
  initDeletePostHandlers();
}

initUI();
