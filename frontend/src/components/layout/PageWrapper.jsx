import React from 'react';
import { cn } from '@/lib/utils';

export default function PageWrapper({ children, className }) {
  return <main className={cn('flex-1 max-w-7xl mx-auto w-full px-5 lg:px-16 pt-6 lg:pt-10 pb-16', className)}>{children}</main>;
}
