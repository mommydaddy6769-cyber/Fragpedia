/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';

interface BottleImageProps {
  src: string;
  alt: string;
  className?: string;
  paddingClassName?: string;
  onError?: () => void;
}

const backdropModeCache = new Map<string, 'white' | 'rich'>();

const inspectImageBackdrop = async (rawUrl: string): Promise<'white' | 'rich'> => {
  const cached = backdropModeCache.get(rawUrl);
  if (cached) return cached;

  const proxyUrl = `/api/image-proxy?url=${encodeURIComponent(rawUrl)}`;
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Image inspection failed'));
    el.src = proxyUrl;
  });

  const naturalW = img.naturalWidth || img.width;
  const naturalH = img.naturalHeight || img.height;
  if (!naturalW || !naturalH) {
    return 'white';
  }

  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return 'white';

  ctx.drawImage(img, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);

  let opaqueCount = 0;
  let nearWhiteCount = 0;
  let transparentCount = 0;

  const sample = (x: number, y: number) => {
    const idx = (y * size + x) * 4;
    const a = data[idx + 3];
    if (a < 40) {
      transparentCount += 1;
      return;
    }
    opaqueCount += 1;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const minC = Math.min(r, g, b);
    const maxC = Math.max(r, g, b);
    if (minC >= 225 && maxC - minC <= 24) {
      nearWhiteCount += 1;
    }
  };

  for (let x = 0; x < size; x += 2) {
    sample(x, 1);
    sample(x, size - 2);
  }
  for (let y = 0; y < size; y += 2) {
    sample(1, y);
    sample(size - 2, y);
  }

  // Transparent cutouts and plain white studio packshots sit cleanly on a soft museum ivory plate;
  // rich dark/editorial studio photography fills the container seamlessly.
  const mode: 'white' | 'rich' =
    transparentCount > opaqueCount || opaqueCount === 0 || nearWhiteCount / opaqueCount >= 0.55
      ? 'white'
      : 'rich';

  backdropModeCache.set(rawUrl, mode);
  return mode;
};

const shouldPreProxy = (url: string): boolean => {
  const lower = url.toLowerCase();
  return lower.includes('fimgs.net/');
};

const toInitialDisplayUrl = (url: string): string =>
  shouldPreProxy(url) ? `/api/image-proxy?url=${encodeURIComponent(url)}` : url;

export const BottleImage: React.FC<BottleImageProps> = ({
  src,
  alt,
  className = '',
  paddingClassName = 'p-4',
  onError,
}) => {
  const blocked = !src;
  const [resolvedSrc, setResolvedSrc] = useState<string>(() =>
    blocked ? '' : toInitialDisplayUrl(src)
  );
  const [triedProxy, setTriedProxy] = useState(() => Boolean(src && shouldPreProxy(src)));
  const [backdropMode, setBackdropMode] = useState<'white' | 'rich'>(() =>
    src ? backdropModeCache.get(src) || 'white' : 'white'
  );

  useEffect(() => {
    if (!src) {
      setResolvedSrc('');
      onError?.();
      return;
    }

    let cancelled = false;
    setResolvedSrc(toInitialDisplayUrl(src));
    setTriedProxy(shouldPreProxy(src));
    setBackdropMode(backdropModeCache.get(src) || 'white');

    if (!backdropModeCache.has(src)) {
      inspectImageBackdrop(src)
        .then((mode) => {
          if (!cancelled) setBackdropMode(mode);
        })
        .catch(() => {
          // Keep default presentation if inspection fails
        });
    }

    return () => {
      cancelled = true;
    };
  }, [src]);

  if (!resolvedSrc) return null;

  if (backdropMode === 'rich') {
    return (
      <img
        src={resolvedSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => {
          if (!triedProxy && src && !src.startsWith('/api/image-proxy')) {
            setTriedProxy(true);
            setResolvedSrc(`/api/image-proxy?url=${encodeURIComponent(src)}`);
          } else {
            onError?.();
          }
        }}
        className={`w-full h-full object-cover object-center ${className}`.trim()}
      />
    );
  }

  return (
    <div className="w-full h-full bg-ivory-100 flex items-center justify-center overflow-hidden">
      <img
        src={resolvedSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => {
          if (!triedProxy && src && !src.startsWith('/api/image-proxy')) {
            setTriedProxy(true);
            setResolvedSrc(`/api/image-proxy?url=${encodeURIComponent(src)}`);
          } else {
            onError?.();
          }
        }}
        className={`w-full h-full object-contain ${paddingClassName} mix-blend-multiply ${className}`.trim()}
      />
    </div>
  );
};
