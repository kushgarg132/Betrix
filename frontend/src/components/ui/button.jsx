import * as React from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition-colors duration-150 active:brightness-85 disabled:pointer-events-none disabled:opacity-40 select-none cursor-pointer',
  {
    variants: {
      variant: {
        default: 'bg-ember text-ember-ink hover:bg-[#ff8340]',
        outline: 'text-text ring-1 ring-inset ring-text hover:bg-seat',
        surface: 'bg-surface-elevated text-text ring-1 ring-inset ring-border-strong hover:bg-seat',
        ghost:   'text-text font-medium hover:bg-seat',
        danger:  'bg-oxblood text-text hover:bg-[#a92a17]',
        link:    'text-text font-medium underline underline-offset-4 decoration-border-strong hover:decoration-text px-0',
      },
      size: {
        default: 'min-h-11 px-5 text-sm',
        lg:  'min-h-13 px-7 text-base',
        icon: 'size-11 p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

const Button = React.forwardRef(({ className, variant, size, ...props }, ref) => (
  <button
    ref={ref}
    className={cn(buttonVariants({ variant, size }), className)}
    {...props}
  />
));

Button.displayName = 'Button';

export { Button, buttonVariants };
