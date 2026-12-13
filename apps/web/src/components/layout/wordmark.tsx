import Image from 'next/image';
import { cn } from '@/lib/cn';

/**
 * Logo lockup from the UI designer's prototype (MeritPass_updated.zip): the double-framed "mP" mark
 * beside the name set in DM Sans. `light` = white mark and name for the dark sidebar; `dark` = black mark, ink name.
 * The whole lockup is one image to assistive technology, named "meritPass" (brand spelling, D-20261213-4).
 */
export function Wordmark({ tone = 'dark', className }: Readonly<{ tone?: 'light' | 'dark'; className?: string }>) {
  return (
    <span role="img" aria-label="meritPass" className={cn('inline-flex items-center gap-3', className)}>
      <Image src={tone === 'light' ? '/brand/mp-mark-white.png' : '/brand/mp-mark-black.png'} alt="" width={426} height={552}
        priority unoptimized className="h-10 w-auto shrink-0" />
      <span aria-hidden className={cn('text-lg font-bold tracking-[-0.03em]', tone === 'light' ? 'text-on-primary' : 'text-ink')}>meritPass</span>
    </span>
  );
}
