import { NavLink } from 'react-router-dom';
import { useAuth } from '../../features/auth/hooks/useAuth';
import { getIcon, mobileNavigation } from './navigation';

export function MobileTabBar() {
  const { user } = useAuth();

  if (!user) return null;

  const items = mobileNavigation.filter((item) => item.roles.includes(user.role));
  if (items.length === 0) return null;

  return (
    <nav
      aria-label="Quick navigation"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-surface-100 bg-white shadow-[0_-1px_3px_rgba(0,0,0,0.06)] md:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <ul className="flex items-stretch">
        {items.map((item) => (
          <li key={item.path} className="flex-1">
            <NavLink
              to={item.path}
              end={item.path === '/'}
              aria-label={item.name}
              className={({ isActive }) =>
                `flex h-16 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors ${
                  isActive
                    ? 'text-primary-600'
                    : 'text-surface-400 hover:text-surface-600 active:text-surface-600'
                }`
              }
            >
              {getIcon(item.icon)}
              <span className="leading-none">{item.name}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
