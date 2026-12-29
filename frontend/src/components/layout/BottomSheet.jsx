import React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { useReturnFocus } from '@/components/ui/dialog';

/** A dialog that comes up from the bottom of a phone. Radix holds the keyboard in it. */
export default function BottomSheet({ open, onClose, title, children }) {
  const returnFocus = useReturnFocus();
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/75 duration-200 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />
        <DialogPrimitive.Content
          aria-describedby={undefined} {...returnFocus}
          className="fixed bottom-0 inset-x-0 z-50 max-h-[85dvh] flex flex-col rounded-t-2xl border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] outline-none duration-300 ease-out-expo data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom data-[state=closed]:duration-200"
        >
          <div className="flex items-center justify-between px-5 py-3 border-b border-border shrink-0">
            <DialogPrimitive.Title className="font-display text-2xl">{title}</DialogPrimitive.Title>
            <DialogPrimitive.Close aria-label="Close" className="-mr-3 size-11 flex items-center justify-center rounded-full text-text-muted hover:text-text hover:bg-seat transition-colors">
              <X size={20} />
            </DialogPrimitive.Close>
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
