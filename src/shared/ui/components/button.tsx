import { Button as ButtonPrimitive } from '@base-ui/react/button';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '../utils';

const buttonVariants = cva(
  'inline-flex min-h-9 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-100 max-md:min-h-11 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default:
          'border border-transparent bg-primary text-primary-foreground hover:bg-primary/90 disabled:bg-primary-soft disabled:text-primary',
        outline:
          'border border-border bg-card text-foreground hover:bg-secondary disabled:border-transparent disabled:bg-secondary disabled:text-gray-ink',
        secondary:
          'border border-transparent bg-secondary text-secondary-foreground hover:bg-primary-soft disabled:bg-secondary disabled:text-gray-ink',
        tinted:
          'border border-primary/40 bg-primary-soft text-primary hover:bg-primary/15 disabled:border-transparent disabled:bg-secondary disabled:text-gray-ink',
        destructive:
          'border border-transparent bg-destructive text-bad-foreground hover:bg-destructive/90 disabled:bg-bad-soft disabled:text-bad',
        ghost:
          'border border-transparent hover:bg-secondary hover:text-foreground disabled:bg-transparent disabled:text-gray-ink',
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
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      type={type}
      className={(state) =>
        cn(
          buttonVariants({ variant, size }),
          typeof className === 'function' ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

export { Button, buttonVariants };
