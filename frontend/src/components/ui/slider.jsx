import * as React from 'react';
import * as SliderPrimitive from '@radix-ui/react-slider';
import { cn } from '@/lib/utils';

const Slider = React.forwardRef(({ className, 'aria-label': label, ...props }, ref) => (
  <SliderPrimitive.Root
    ref={ref}
    className={cn('relative flex h-11 w-full touch-none select-none items-center', className)}
    {...props}
  >
    <SliderPrimitive.Track className="relative h-1 w-full grow overflow-hidden rounded-full bg-loss">
      <SliderPrimitive.Range className="absolute h-full bg-ember" />
    </SliderPrimitive.Track>
    <SliderPrimitive.Thumb
      className={cn(
        'block size-8 rounded-full bg-ember cursor-grab active:cursor-grabbing disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-text focus-visible:outline-offset-2'
      )}
      aria-label={label}
    />
  </SliderPrimitive.Root>
));
Slider.displayName = SliderPrimitive.Root.displayName;

export { Slider };
