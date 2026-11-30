import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';

import { cn } from '../utils';

const buttonVariants = cva(
  'inline-flex min-h-9 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 max-[760px]:min-h-11 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default:
          'border border-transparent bg-primary text-primary-foreground hover:bg-primary/90 dark:bg-[image:var(--aurora-action)] dark:shadow-[0_4px_20px_#8b5cf633] dark:hover:brightness-110',
        outline: 'border border-border bg-background text-foreground shadow-xs hover:bg-secondary',
        secondary:
          'border border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80',
        destructive:
          'border border-transparent bg-destructive text-bad-foreground hover:bg-destructive/90',
        ghost: 'border border-transparent hover:bg-secondary hover:text-foreground',
        cert: 'border border-transparent bg-[color-mix(in_srgb,var(--accent)_80%,black)] text-white hover:brightness-110 dark:bg-accent dark:bg-[image:var(--aurora-action)] dark:text-primary-foreground',
      },
      size: {
        default: 'px-4 py-2',
        sm: 'min-h-8 px-3 text-xs',
        lg: 'min-h-10 px-6',
        icon: 'size-9',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

function Button({
  className,
  variant,
  size,
  type = 'button',
  ...props
}: ComponentProps<'button'> & VariantProps<typeof buttonVariants>) {
  return (
    <button
      data-slot="button"
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { Button, buttonVariants };
