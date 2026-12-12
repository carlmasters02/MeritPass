/** Lower-case heavy wordmark in primary, like the reference's logotype; the "pass" carries a stamp underline. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={`inline-flex flex-col items-start text-[1.375rem] font-extrabold leading-none tracking-[-0.03em] text-primary ${className ?? ''}`}>
      <span>merit<span className="text-ink">pass</span></span>
      <span aria-hidden className="mt-1 h-[3px] w-full rounded-full bg-primary" />
    </span>
  );
}
