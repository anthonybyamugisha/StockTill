import { NavLink } from 'react-router-dom';
import { useAuth } from '../../features/auth/hooks/useAuth';
import logo from '../../logo_image.png';
import { getIcon, mobilePaths, navigation } from './navigation';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const { user } = useAuth();

  if (!user) return null;

  return (
    <>
      {isOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={onClose}
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
        />
      )}
      <aside
        className={`fixed left-0 top-0 z-40 flex h-screen w-64 max-w-[85vw] flex-col border-r border-surface-100 bg-white shadow-nav transition-transform duration-200 ease-out md:w-60 md:max-w-none md:translate-x-0 lg:w-60 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        id="main-navigation"
        aria-label="Main navigation"
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-surface-100 px-4 sm:px-6 md:justify-center md:px-2 lg:justify-between lg:px-6">
          <div className="flex items-center gap-2">
            <img src={logo} alt="StockTill logo" className="h-8 w-8 object-contain" />
            <span className="text-lg font-semibold text-surface-600">
              StockTill
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="rounded p-1.5 text-surface-400 hover:bg-surface-100 hover:text-surface-600 md:hidden"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <nav className="mt-4 flex-1 space-y-1 overflow-y-auto px-3 pb-6 lg:px-3">
          {navigation
            .filter((item) => item.roles.includes(user.role))
            .map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={onClose}
                title={item.name}
                aria-label={item.name}
                className={({ isActive }) =>
                  `nav-item lg:justify-start lg:px-4 ${isActive ? 'nav-item-active' : ''} ${
                    mobilePaths.has(item.path) ? 'hidden md:flex' : ''
                  }`
                }
                end={item.path === '/'}
              >
                {getIcon(item.icon)}
                <span>{item.name}</span>
              </NavLink>
            ))}
        </nav>
      </aside>
    </>
  );
}
