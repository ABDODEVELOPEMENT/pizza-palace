import type { CSSProperties } from 'react';
import { MEDIA, mediaSrc, mediaSrcSet, type MediaKey } from '@/data/media';

interface PhotoProps {
  name: MediaKey;
  /** Rendered width hint for the browser's srcset choice, e.g. "(max-width: 760px) 100vw, 50vw". */
  sizes?: string;
  /** Above-the-fold images load eagerly with high fetch priority; everything else is lazy. */
  priority?: boolean;
  className?: string;
  /** Override the art-directed focal point. */
  focus?: string;
  alt?: string;
  style?: CSSProperties;
}

/**
 * Responsive photo: WebP srcset (800/1600), intrinsic dimensions to prevent layout shift,
 * lazy-loaded unless `priority`, and an art-directed object-position.
 */
export function Photo({ name, sizes = '100vw', priority, className, focus, alt, style }: PhotoProps) {
  const m = MEDIA[name];
  return (
    <img
      className={className}
      src={mediaSrc(name)}
      srcSet={mediaSrcSet(name)}
      sizes={sizes}
      width={m.width}
      height={m.height}
      alt={alt ?? m.alt}
      loading={priority ? 'eager' : 'lazy'}
      decoding={priority ? 'sync' : 'async'}
      {...(priority ? { fetchpriority: 'high' } : {})}
      style={{ objectPosition: focus ?? m.focus, ...style }}
    />
  );
}

/** Product image: new photography when available, legacy asset otherwise. */
export function ProductImage({
  product,
  sizes,
  priority,
  alt = '',
}: {
  product: { image: string; photo?: MediaKey; name: string };
  sizes?: string;
  priority?: boolean;
  alt?: string;
}) {
  if (product.photo) return <Photo name={product.photo} sizes={sizes} priority={priority} alt={alt} />;
  return <img src={product.image} alt={alt} loading={priority ? 'eager' : 'lazy'} width={420} height={525} />;
}

/** Object-position for a product's thumbnail (cart lines etc.). */
export const productFocus = (photo?: MediaKey) => (photo ? MEDIA[photo].focus : '50% 50%');
