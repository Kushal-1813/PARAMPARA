import React, { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatRoleLabel, getInitials } from '../utils/formatters';
import { Logo } from '../components/common/Logo';
import { OnboardingModal } from '../components/common/OnboardingModal';
import {
  IconActivity,
  IconCheckSquare,
  IconDashboard,
  IconFolder,
  IconHistory,
  IconLogout,
  IconMenu,
  IconSettings,
  IconUser,
  IconWallet,
} from '../components/common/Icons';

const NAV_SECTIONS = [
  {
    label: 'Workspace',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: IconDashboard },
      { to: '/projects', label: 'Projects', icon: IconFolder },
      { to: '/weekly-tasks', label: 'Weekly Tasks', icon: IconCheckSquare },
    ],
  },
  {
    label: 'Records',
    items: [
      { to: '/expenses', label: 'Expenses', icon: IconWallet },
      { to: '/versions', label: 'Version History', icon: IconHistory },
      { to: '/activities', label: 'Activity Log', icon: IconActivity },
    ],
  },
  {
    label: 'Account',
    items: [
      { to: '/profile', label: 'Profile', icon: IconUser },
      { to: '/settings', label: 'Settings', icon: IconSettings },
    ],
  },
];

const ROUTE_TITLES = {
  '/dashboard': 'Dashboard',
  '/projects': 'Project Repository',
  '/weekly-tasks': 'Weekly Tasks',
  '/expenses': 'Expenses',
  '/versions': 'Version History',
  '/activities': 'Activity Log',
  '/profile': 'User Profile',
  '/settings': 'Settings',
};

export function AppLayout() {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const pageTitle = ROUTE_TITLES[location.pathname] || 'PARAMPARA';

  const handleLogout = async () => {
    await logout();
    showToast('You have been signed out.', 'info');
    navigate('/login');
  };

  return (
    <div className="app-shell">
      <div
        className={`sidebar-overlay ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <Logo light size={25} subtitle />
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          {NAV_SECTIONS.map((section) => (
            <div key={section.label}>
              <div className="nav-section-label">{section.label}</div>
              <div className="nav-group">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                      onClick={() => setSidebarOpen(false)}
                    >
                      <Icon />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user-card">
            <div className="avatar">{getInitials(user?.name)}</div>
            <div className="sidebar-user-meta">
              <div className="sidebar-user-name">{user?.name}</div>
              <div className="sidebar-user-role">{formatRoleLabel(user?.role)}</div>
            </div>
            <button
              type="button"
              className="btn-ghost"
              onClick={handleLogout}
              title="Sign out"
              aria-label="Sign out"
              style={{ color: '#94a3b8', padding: 6, borderRadius: 6, border: 'none', cursor: 'pointer' }}
            >
              <IconLogout />
            </button>
          </div>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setSidebarOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
            >
              <IconMenu />
            </button>
            <span className="topbar-title">{pageTitle}</span>
          </div>

          <div className="topbar-right">
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
              <IconLogout />
              Sign Out
            </button>
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>

      <OnboardingModal />
    </div>
  );
}
