import React from 'react';
import PageWrapper from '@/components/layout/PageWrapper';
import Empty from '@/components/ui/empty';

export default function NotFound() {
  return <PageWrapper><Empty drawing="page" title="Nothing here" text="This page does not exist, or it has moved." /></PageWrapper>;
}
