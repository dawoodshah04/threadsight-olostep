'use client';

import React, { useState } from 'react';
import { findSource, hostnameOf } from '@/lib/sources';

interface Props {
  /** A post URL, a source id or a bare domain. */
  source: string;
  size?: number;
  className?: string;
}

/**
 * Shows the site's real icon, falling back to a brand-colored monogram when
 * the icon can't be loaded. Scoped sources (GitHub Issues, Discussions) get
 * a colored corner marker so they can be told apart from each other.
 */
export function SourceLogo({ source, size = 16, className = '' }: Props) {
  const def = findSource(source);
  const domain = def?.domain ?? (/^https?:\/\//i.test(source) ? hostnameOf(source) : source);
  const [failed, setFailed] = useState(false);
  const box = { width: size, height: size };

  const icon = failed ? (
    <span
      style={{ ...box, backgroundColor: def?.color ?? '#4D5563', fontSize: size * 0.45 }}
      className="inline-flex items-center justify-center rounded-[4px] font-semibold leading-none text-white"
    >
      {def?.monogram ?? domain.charAt(0).toUpperCase()}
    </span>
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`}
      alt=""
      style={box}
      className="rounded-[4px]"
      onError={() => setFailed(true)}
    />
  );

  return (
    <span aria-hidden className={`relative inline-flex shrink-0 ${className}`} style={box}>
      {icon}
      {def?.marker && (
        <span
          className="absolute -bottom-0.5 -right-0.5 rounded-full ring-2 ring-white"
          style={{
            width: Math.max(6, size * 0.42),
            height: Math.max(6, size * 0.42),
            backgroundColor: def.marker.color,
          }}
        />
      )}
    </span>
  );
}
