import React, { useContext } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AuthContext } from '@/context/AuthContext';
import { cn } from '@/lib/utils';
import { menu } from './BottomTabBar';

export default function TopBar() {
  const { isLoggedIn, user } = useContext(AuthContext);
  const { pathname } = useLocation();
  if (pathname.startsWith('/game/')) return null; // the table has its own bar

  return (
    <header className="relative z-10 w-full max-w-[90rem] mx-auto h-14 lg:h-19 shrink-0 flex items-center justify-between px-5 lg:px-16">
      <Link to="/" className="font-display text-2xl lg:text-3xl inline-flex items-center min-h-11">Betrix</Link>
      {isLoggedIn && (
        <>
          <nav aria-label="Main" className="hidden lg:flex items-center gap-8">
            {menu(user).map(({ to, label }) => (
              <NavLink key={to} to={to} className={({ isActive }) => cn('inline-flex items-center min-h-11 text-[0.9375rem] font-medium',
                isActive ? 'text-text' : 'text-text-muted hover:text-text')}>{label}</NavLink>
            ))}
          </nav>
          <span className="lg:hidden text-text-muted text-sm truncate max-w-40">{user?.name}</span>
        </>
      )}
    </header>
  );
}
