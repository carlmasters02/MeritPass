'use client';
import { Link, usePathname } from '@/i18n/navigation';
import { cn } from '@/lib/cn';

/** Sidebar item: icon over label; current item = tint fill + ink outline (reference "Roles" item). */
export function NavLink({ href, icon, label, exact, also = [], exclude = [] }: { href: string; icon: React.ReactNode; label: string; exact?: boolean; also?: string[]; exclude?: string[] }) {
  const path = usePathname();
  const under = (p: string) => path === p || path.startsWith(`${p}/`);
  const on = !exclude.some(under) && (path === href || (!exact && href !== '/' && path.startsWith(`${href}/`)) || also.some(under));
  return (
    <Link href={href} aria-current={on ? 'page' : undefined}
      className={cn('flex shrink-0 items-center gap-2 rounded-control px-3 py-2 text-sm font-semibold text-ink md:flex-col md:gap-1.5 md:px-2 md:py-3',
        on ? 'outline-ink bg-primary-tint' : 'hover:bg-primary-wash')}>
      {icon}<span className="md:text-center md:leading-tight">{label}</span>
    </Link>
  );
}
