import React, { useContext } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { House, User, Shield, Users } from 'lucide-react';
import { AuthContext } from '@/context/AuthContext';
import { cn } from '@/lib/utils';

const isAdminUser = (user) => user?.roles?.some((r) => r === 'ADMIN' || r === 'ROLE_ADMIN');

/** The menu, the same on every screen size. */
export const menu = (user) => [
  { to: '/', label: 'Home', Icon: House },
  { to: '/clubs', label: 'Clubs', Icon: Users },
  { to: '/profile', label: 'Profile', Icon: User },
  ...(isAdminUser(user) ? [{ to: '/admin', label: 'Admin', Icon: Shield }] : []),
];

/** A club's own page belongs to Clubs. */
export const isHere = (to, pathname) => pathname === to || (to === '/clubs' && pathname.startsWith('/club/'));

export default function BottomTabBar() {
  const { isLoggedIn, user } = useContext(AuthContext);
  const { pathname } = useLocation();
  if (!isLoggedIn || /^\/(game|t)\//.test(pathname)) return null;

  return (
    <nav aria-label="Main" className="lg:hidden sticky bottom-0 z-40 border-t border-border bg-background pb-[env(safe-area-inset-bottom)]">
      <ul className="flex">
        {menu(user).map(({ to, label, Icon }) => (
          <li key={to} className="flex-1">
            <Link to={to} aria-current={isHere(to, pathname) ? 'page' : undefined} className={cn(
              'flex flex-col items-center justify-center gap-1 h-16 short:h-12 text-xs border-t-2 -mt-px',
              isHere(to, pathname) ? 'text-text border-ember' : 'text-text-muted border-transparent hover:text-text')}>
              <Icon size={22} aria-hidden="true" className="short:hidden" />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
