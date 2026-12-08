import { NavLink } from 'react-router';
import { House, Search, Library } from 'lucide-react';

const items = [
  { to: '/', label: 'Home', icon: House, end: true },
  { to: '/search', label: 'Search', icon: Search, end: false },
  { to: '/library', label: 'Library', icon: Library, end: false },
];

export function MobileNav() {
  return (
    <nav aria-label="Main" className="grid shrink-0 grid-cols-3 border-t border-smoke bg-night md:hidden">
      {items.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) => `flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium ${isActive ? 'text-mist' : 'text-dusk'}`}
        >
          <Icon className="size-5" aria-hidden />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}
