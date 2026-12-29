import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it } from 'vitest';
import NotFound from '../NotFound';

it('says the page is missing and leads home', () => {
  const { container } = render(<MemoryRouter><NotFound /></MemoryRouter>);
  expect(screen.getByRole('heading', { name: 'Nothing here' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Go home' })).toHaveAttribute('href', '/');
  expect(container.querySelector('img[alt=""]')).toBeInTheDocument();
});
