import { useEffect, useState } from 'react';
import {
  Briefcase,
  Cpu,
  Download,
  FolderGit2,
  Github,
  GraduationCap,
  Home,
  Linkedin,
  Mail,
  Menu,
  Twitter,
  User,
  X,
} from 'lucide-react';
import type { SiteSettings } from '../../lib/settingsApi';
import './SidebarNav.css';

interface NavItem {
  id: string;
  label: string;
  icon: typeof Home;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'about', label: 'About', icon: User },
  { id: 'projects', label: 'Projects', icon: FolderGit2 },
  { id: 'skills', label: 'Skills', icon: Cpu },
  { id: 'experience', label: 'Experience', icon: Briefcase },
  { id: 'education', label: 'Education', icon: GraduationCap },
  { id: 'contact', label: 'Contact', icon: Mail },
];

interface SidebarNavProps {
  settings: SiteSettings | null;
  cvUrl: string;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MG';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function SidebarNav({ settings, cvUrl }: SidebarNavProps) {
  const [activeSection, setActiveSection] = useState<string>('home');
  const [mobileOpen, setMobileOpen] = useState(false);

  const displayName =
    settings?.is_configured && settings.full_name ? settings.full_name : 'Murotnen Goyit';
  const initials = getInitials(displayName);
  const currentYear = new Date().getFullYear();

  useEffect(() => {
    const sectionIds = NAV_ITEMS.map((item) => item.id);
    const elements = sectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveSection(visible[0].target.id);
        }
      },
      { rootMargin: '-20% 0px -60% 0px', threshold: [0.1, 0.3, 0.6] },
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const handleNavClick = (id: string) => {
    setActiveSection(id);
    setMobileOpen(false);
  };

  return (
    <>
      {/* Mobile top bar */}
      <header className="mobile-topbar">
        <a href="#home" className="brand-mark" onClick={() => handleNavClick('home')}>
          <span className="brand-monogram">{initials}</span>
          <span className="brand-name">{displayName}</span>
        </a>
        <div className="mobile-topbar-actions">
          <a href={cvUrl} className="mobile-cv-link" download>
            <Download size={15} />
            <span>CV</span>
          </a>
          <button
            type="button"
            className="mobile-menu-btn"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </header>

      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="sidebar-backdrop"
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Desktop fixed sidebar / Mobile slide-over drawer */}
      <aside
        className={`sidebar-nav ${mobileOpen ? 'is-open' : ''}`}
        aria-label="Primary navigation"
      >
        <div className="sidebar-top">
          <a href="#home" className="brand-mark" onClick={() => handleNavClick('home')}>
            <span className="brand-monogram">{initials}</span>
            <span className="brand-name">{displayName}</span>
          </a>

          <nav className="sidebar-links">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
              <a
                key={id}
                href={`#${id}`}
                className={`sidebar-link ${activeSection === id ? 'is-active' : ''}`}
                aria-current={activeSection === id ? 'page' : undefined}
                onClick={() => handleNavClick(id)}
              >
                <Icon size={16} strokeWidth={1.8} />
                <span>{label}</span>
              </a>
            ))}
          </nav>
        </div>

        <div className="sidebar-bottom">
          <div className="sidebar-socials" aria-label="Social links">
            {settings?.github_url && (
              <a
                href={settings.github_url}
                target="_blank"
                rel="noopener noreferrer"
                className="social-icon-btn"
                aria-label="GitHub"
              >
                <Github size={16} />
              </a>
            )}
            {settings?.linkedin_url && (
              <a
                href={settings.linkedin_url}
                target="_blank"
                rel="noopener noreferrer"
                className="social-icon-btn"
                aria-label="LinkedIn"
              >
                <Linkedin size={16} />
              </a>
            )}
            {settings?.twitter_url && (
              <a
                href={settings.twitter_url}
                target="_blank"
                rel="noopener noreferrer"
                className="social-icon-btn"
                aria-label="Twitter"
              >
                <Twitter size={16} />
              </a>
            )}
            {settings?.email && (
              <a
                href={`mailto:${settings.email}`}
                className="social-icon-btn"
                aria-label="Email"
              >
                <Mail size={16} />
              </a>
            )}
          </div>

          <a href={cvUrl} className="btn btn-secondary sidebar-cv-btn" download>
            <Download size={15} />
            <span>Download CV</span>
          </a>

          <p className="sidebar-copyright">
            &copy; {currentYear} {displayName}. All rights reserved.
          </p>
        </div>
      </aside>
    </>
  );
}
