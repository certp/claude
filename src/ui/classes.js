// Shared Tailwind utility variants, not CSS selector aliases.
const buttonBase = 'btn inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-[9px] text-sm font-semibold whitespace-nowrap transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-45 max-[560px]:px-[13px] max-[760px]:min-h-11'
const buttonVariants = {
  default: 'border-line bg-surface text-ink hover:border-primary hover:text-primary disabled:hover:border-line disabled:hover:text-ink',
  primary: 'primary border-primary bg-primary text-primary-ink enabled:hover:brightness-110',
  danger: 'danger border-bad bg-bad text-white enabled:hover:brightness-110',
  accent: 'primary border-accent bg-accent text-white enabled:hover:brightness-110',
}
export function buttonClass(variant='default', extra='') {
  return [buttonBase, buttonVariants[variant], extra].filter(Boolean).join(' ')
}
export function segmentClass(active=false, extra='') {
  return [
    'inline-flex cursor-pointer items-center justify-center rounded-[10px] px-[18px] py-[7px] text-sm font-bold no-underline max-[760px]:min-h-11 max-[760px]:px-[11px] max-[760px]:py-[5px]',
    active ? 'on bg-surface text-accent shadow-[0_1px_4px_rgba(20,23,43,.12)]' : 'bg-transparent text-muted',
    extra,
  ].filter(Boolean).join(' ')
}
