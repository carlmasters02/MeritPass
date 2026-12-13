'use client';
import { Link, usePathname } from '@/i18n/navigation';
import { cn } from '@/lib/cn';

/** Dark-sidebar item (designer prototype): icon + label in a row; current item = violet fill with white text. */
export function NavLink({ href, icon, label, exact, also = [], exclude = [] }: { href: string; icon: React.ReactNode; label: string; exact?: boolean; also?: string[]; exclude?: string[] }) {
  const path = usePathname();
  const under = (p: string) => path === p || path.startsWith(`${p}/`);
  const on = !exclude.some(under) && (path === href || (!exact && href !== '/' && path.startsWith(`${href}/`)) || also.some(under));
  return (
    <Link href={href} aria-current={on ? 'page' : undefined}
      className={cn('flex shrink-0 items-center gap-3 rounded-control px-3.5 py-2.5 text-sm transition lg:py-3',
        on ? 'bg-sidebar-active font-semibold text-on-primary shadow-primary' : 'text-sidebar-text hover:bg-sidebar-raise hover:text-on-primary')}>
      {icon}<span>{label}</span>
    </Link>
  );
}
