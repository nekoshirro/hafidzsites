export interface ImageVariants {
  avif: string;
  webp: string;
}

const LOCAL_IMAGE_VARIANTS: Record<string, ImageVariants> = {
  '/images/avatar.jpg': { avif: '/images/avatar.avif', webp: '/images/avatar.webp' },
  '/images/devices/marble.png': {
    avif: '/images/devices/marble.avif',
    webp: '/images/devices/marble.webp',
  },
  '/images/devices/joyeuse.png': {
    avif: '/images/devices/joyeuse.avif',
    webp: '/images/devices/joyeuse.webp',
  },
  '/images/devices/ideapad-gaming-3.png': {
    avif: '/images/devices/ideapad-gaming-3.avif',
    webp: '/images/devices/ideapad-gaming-3.webp',
  },
  '/images/songs/ao-to-natsu.jpg': {
    avif: '/images/songs/ao-to-natsu.avif',
    webp: '/images/songs/ao-to-natsu.webp',
  },
  '/images/songs/grand-escape.jpg': {
    avif: '/images/songs/grand-escape.avif',
    webp: '/images/songs/grand-escape.webp',
  },
  '/images/songs/its-okay-you-can-rest-now.jpg': {
    avif: '/images/songs/its-okay-you-can-rest-now.avif',
    webp: '/images/songs/its-okay-you-can-rest-now.webp',
  },
  '/images/songs/kiseki-miraie.jpg': {
    avif: '/images/songs/kiseki-miraie.avif',
    webp: '/images/songs/kiseki-miraie.webp',
  },
  '/images/songs/lilac.jpg': {
    avif: '/images/songs/lilac.avif',
    webp: '/images/songs/lilac.webp',
  },
  '/images/songs/romeo.jpg': {
    avif: '/images/songs/romeo.avif',
    webp: '/images/songs/romeo.webp',
  },
  '/images/songs/seventeens-song.jpg': {
    avif: '/images/songs/seventeens-song.avif',
    webp: '/images/songs/seventeens-song.webp',
  },
  '/images/songs/tattoo.jpg': {
    avif: '/images/songs/tattoo.avif',
    webp: '/images/songs/tattoo.webp',
  },
  '/images/songs/umikaze.jpg': {
    avif: '/images/songs/umikaze.avif',
    webp: '/images/songs/umikaze.webp',
  },
};

export function getImageVariants(src: string): ImageVariants | null {
  return LOCAL_IMAGE_VARIANTS[src] ?? null;
}
