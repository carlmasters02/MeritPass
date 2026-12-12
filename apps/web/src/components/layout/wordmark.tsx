import Image from 'next/image';
import { cn } from '@/lib/cn';

/**
 * The meritPass logo lockup (founder-supplied brand, 2026-12-13): the double-framed "mP" pass and the wordmark.
 * The offset double frame is the same idea as the UI's stamp (ink outline + hard offset shadow).
 * Brand colors live in the SVG asset itself; size it by height (h-*) and the width follows.
 */
export function Wordmark({ className }: Readonly<{ className?: string }>) {
  return (
    <Image
      src="/brand/meritpass-logo.svg"
      alt="meritPass"
      width={1163}
      height={396}
      priority
      unoptimized
      className={cn('h-9 w-auto', className)}
    />
  );
}
