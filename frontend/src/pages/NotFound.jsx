import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import PageWrapper from '@/components/layout/PageWrapper';

export default function NotFound() {
  const navigate = useNavigate();
  return (
    <PageWrapper className="flex flex-col items-center justify-center text-center gap-5">
      <h1 className="font-display text-4xl">Nothing here</h1>
      <p className="text-text-muted max-w-xs">This page does not exist, or it has moved.</p>
      <Button size="lg" onClick={() => navigate('/')}>Go home</Button>
    </PageWrapper>
  );
}
