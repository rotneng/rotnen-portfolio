import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Briefcase,
  Cpu,
  ExternalLink,
  FolderGit2,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Settings,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { BrandLogo } from '../common/BrandLogo';
import { ThemeToggle } from '../common/ThemeToggle';
import './AdminLayout.css';

interface AdminNavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
}

const PRIMARY_NAV: AdminNavItem[] = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/projects', label: 'Projects', icon: FolderGit2 },
  { to: '/admin/skills', label: 'Skills', icon: Cpu },
  { to: '/admin/experience', label: 'Experience', icon: Briefcase },
  { to: '/admin/education', label: 'Education', icon: GraduationCap },
  { to: '/admin/messages', label: 'Messages', icon: Mail },
  { to: '/admin/settings', label: 'Site Settings', icon: Settings },
];

const ROUTE_TITLES: Record<string, string> = {
  '/admin/dashboard': 'Dashboard',
  '/admin/projects': 'Projects',
  '/admin/skills': 'Skills',
  '/admin/experience': 'Experience',
  '/admin/education': 'Education',
  '/admin/messages': 'Messages',
  '/admin/settings': 'Site Settings',
  '/admin/profile': 'Profile',
};

export function AdminLayout() {
  const { admin, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const pageTitle = ROUTE_TITLES[location.pathname] || 'Admin';

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const handleLogout = () => {
    logout();
    navigate('/admin/login', { replace: true });
  };

  return (
    <div className="admin-layout-shell">
      {mobileOpen && (
        <div
          className="admin-sidebar-backdrop"
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`admin-sidebar ${mobileOpen ? 'is-open' : ''}`}
        aria-label="Admin navigation"
      >
        <div className="admin-sidebar-top">
          <div className="admin-sidebar-brand-row">
            <Link to="/admin/dashboard" className="admin-sidebar-brand">
              <BrandLogo size={32} />
              <span className="admin-sidebar-brand-text">Portfolio Admin</span>
            </Link>
            <button
              type="button"
              className="admin-sidebar-close-btn"
              aria-label="Close navigation"
              onClick={() => setMobileOpen(false)}
            >
              <X size={18} />
            </button>
          </div>

          <nav className="admin-sidebar-nav">
            {PRIMARY_NAV.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `admin-sidebar-link ${isActive ? 'is-active' : ''}`
                }
              >
                <Icon size={16} strokeWidth={1.8} />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="admin-sidebar-bottom">
          <span className="admin-sidebar-section-label">Account</span>
          <NavLink
            to="/admin/profile"
            className={({ isActive }) =>
              `admin-sidebar-link ${isActive ? 'is-active' : ''}`
            }
          >
            <User size={16} strokeWidth={1.8} />
            <span>Profile</span>
          </NavLink>

          <button
            type="button"
            className="admin-sidebar-link admin-sidebar-logout"
            onClick={handleLogout}
          >
            <LogOut size={16} strokeWidth={1.8} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <div className="admin-layout-main">
        <header className="admin-topbar">
          <div className="admin-topbar-left">
            <button
              type="button"
              className="admin-mobile-menu-btn"
              aria-label="Open navigation menu"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={19} />
            </button>
            <h1 className="admin-topbar-title">{pageTitle}</h1>
          </div>

          <div className="admin-topbar-right">
            <ThemeToggle variant="icon" />

            <Link to="/" className="admin-topbar-site-link" target="_blank" rel="noopener noreferrer">
              <ExternalLink size={14} />
              <span>View Site</span>
            </Link>

            {admin?.email && (
              <div className="admin-profile-pill" title={admin.email}>
                <span className="admin-profile-dot" aria-hidden="true" />
                <span className="admin-profile-email">{admin.email}</span>
              </div>
            )}

            <button
              type="button"
              className="btn btn-secondary admin-topbar-logout"
              onClick={handleLogout}
            >
              <LogOut size={14} />
              <span>Logout</span>
            </button>
          </div>
        </header>

        <main className="admin-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
