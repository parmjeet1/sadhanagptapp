import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

const BottomNavigation = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const isActive = (path) => {
    return location.pathname === path || (path === '/' && location.pathname === '/counsellor/dashboard');
  };

  const navItems = [
    { name: 'My Sadhana', path: '/counsellor/dashboard', icon: 'self_improvement' },
    { name: 'Analytics', path: '/counsellor/analytics', icon: 'analytics' },
    { name: 'Inspiration', path: '/counsellor/add-content', icon: 'auto_stories' },
    { name: 'Profile', path: '/counsellor/profile', icon: 'person' },
  ];

  return (
    <nav className="app-fixed fixed bottom-0 left-0 w-full z-50 flex justify-around items-center px-4 pt-2 pb-[max(env(safe-area-inset-bottom),0.5rem)] bg-surface/90 backdrop-blur-md border-t border-hairline shadow-[0px_-10px_30px_rgba(42,30,22,0.05)] rounded-t-2xl">
      {navItems.map((item) => {
        const active = isActive(item.path);
        return (
          <button
            key={item.name}
            onClick={() => navigate(item.path)}
            className={`flex flex-col items-center justify-center transition-all duration-300 active:scale-90 ${
              active
                ? 'bg-primary-container text-on-primary-container rounded-full px-5 py-1.5 scale-95'
                : 'text-on-surface-variant hover:text-primary px-4 py-2'
            }`}
          >
            <span
              className="material-symbols-outlined"
              style={active ? { fontVariationSettings: "'FILL' 1" } : undefined}
            >
              {item.icon}
            </span>
            <span className="font-label-sm text-label-sm">{item.name}</span>
          </button>
        );
      })}
    </nav>
  );
};

export default BottomNavigation;
