import type { APIRoute } from 'astro';
import { getMediaBucket, jsonError, jsonResponse } from '../../lib/context';
import { guardMutation } from '../../lib/api-helpers';

const ALLOWED_TYPES: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
};

const MAX_BYTES = 2 * 1024 * 1024; // 2 MiB

function hasValidImageMagic(bytes: Uint8Array, mimeType: string): boolean {
  if (bytes.length < 12) return false;
  switch (mimeType) {
    case 'image/png':
      return (
        bytes[0] === 0x89 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x4e &&
        bytes[3] === 0x47 &&
        bytes[4] === 0x0d &&
        bytes[5] === 0x0a &&
        bytes[6] === 0x1a &&
        bytes[7] === 0x0a
      );
    case 'image/jpeg':
      return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    case 'image/gif': {
      const header = String.fromCharCode(...bytes.slice(0, 6));
      return header === 'GIF87a' || header === 'GIF89a';
    }
    case 'image/webp': {
      const riff = String.fromCharCode(...bytes.slice(0, 4));
      const webp = String.fromCharCode(...bytes.slice(8, 12));
      return riff === 'RIFF' && webp === 'WEBP';
    }
    case 'image/avif': {
      const ftyp = String.fromCharCode(...bytes.slice(4, 8));
      const brand = String.fromCharCode(...bytes.slice(8, 12));
      return ftyp === 'ftyp' && (brand === 'avif' || brand === 'avis' || brand === 'mif1');
    }
    default:
      return false;
  }
}

export const POST: APIRoute = async (context) => {
  const denied = guardMutation(context);
  if (denied) return denied;

  const bucket = getMediaBucket(context.locals);
  if (!bucket) {
    return jsonError('R2 media bucket (MEDIA) is not configured. Paste an image URL instead.', 501);
  }

  try {
    const form = await context.request.formData();
    const file = form.get('file');
    if (!(file instanceof File)) {
      return jsonError('Missing file field', 400);
    }

    const ext = ALLOWED_TYPES[file.type];
    if (!ext) {
      return jsonError('Unsupported image type. Use PNG, JPEG, WebP, GIF, or AVIF.', 400);
    }

    if (file.size <= 0 || file.size > MAX_BYTES) {
      return jsonError('File size must be between 1 byte and 2 MB.', 400);
    }

    const buffer = await file.arrayBuffer();
    if (!hasValidImageMagic(new Uint8Array(buffer), file.type)) {
      return jsonError('File contents do not match the declared image format.', 400);
    }

    const now = new Date();
    const yyyy = now.getUTCFullYear();
    const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
    const key = `${yyyy}/${mm}/${crypto.randomUUID()}.${ext}`;

    await bucket.put(key, buffer, {
      httpMetadata: {
        contentType: file.type,
        cacheControl: 'public, max-age=31536000, immutable',
      },
    });

    return jsonResponse({ ok: true, key, url: `/media/${key}` }, 201);
  } catch (err) {
    console.error('Media upload failed:', err);
    return jsonError('Media upload failed', 500);
  }
};
