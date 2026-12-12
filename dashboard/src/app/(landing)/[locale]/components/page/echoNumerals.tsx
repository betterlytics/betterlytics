'use client';

import { useEffect, useRef } from 'react';
import { cn } from '@/landing/lib/cn';
import { vars } from '@/landing/lib/cssVars';
import styles from './notFoundView.module.css';

export function EchoNumerals() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const digits = ref.current;
    if (!digits || !window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches)
      return;

    const follow = (e: PointerEvent) => {
      const x = (e.clientX / window.innerWidth - 0.5) * 6;
      const y = (e.clientY / window.innerHeight - 0.5) * 5;
      digits.style.translate = `${x}px ${y}px`;
    };
    const reset = () => {
      digits.style.translate = '';
    };
    window.addEventListener('pointermove', follow);
    document.documentElement.addEventListener('pointerleave', reset);
    return () => {
      window.removeEventListener('pointermove', follow);
      document.documentElement.removeEventListener('pointerleave', reset);
    };
  }, []);

  return (
    <div ref={ref} className={cn(styles.echo, 'mb-10 pl-5 max-sm:mb-12 max-sm:pl-3')} aria-hidden>
      {[7, 6, 5, 4, 3, 2, 1].map((depth) => (
        <span key={depth} style={vars({ '--depth': depth })}>
          404
        </span>
      ))}
      <span>404</span>
    </div>
  );
}
