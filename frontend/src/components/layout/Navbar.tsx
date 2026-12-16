import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Menu, X } from 'lucide-react';
import type { SiteSettings } from '../../lib/settingsApi';
import { BrandLogo } from '../common/BrandLogo';
import { ThemeToggle } from '../common/ThemeToggle';
import './Navbar.css';

interface NavItem {
  id: string;
  label: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home' },
  { id: 'about', label: 'About' },
  { id: 'projects', label: 'Projects' },
  { id: 'skills', label: 'Skills' },
  { id: 'experience', label: 'Experience' },
  { id: 'education', label: 'Education' },
  { id: 'contact', label: 'Contact' },
];

interface NavbarProps {
  settings: SiteSettings | null;
  cvUrl: string;
}

export function Navbar({ settings, cvUrl }: NavbarProps) {
  const [activeSection, setActiveSection] = useState<string>('home');
  const [mobileOpen, setMobileOpen] = useState(false);

  const displayName =
    settings?.is_configured && settings.full_name ? settings.full_name : 'Murotnen Goyit';

  useEffect(() => {
    const elements = NAV_ITEMS.map((item) => document.getElementById(item.id)).filter(
      (el): el is HTMLElement => el !== null,
    );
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
    <header className="site-navbar">
      <Link
        to="/admin/login"
        className="admin-portal-dot"
        aria-label="Admin login"
        title="Admin login"
      />

      <div className="section-inner site-navbar-inner">
        <a href="#home" className="navbar-brand" onClick={() => handleNavClick('home')}>
          <BrandLogo size={34} />
          <span className="navbar-brand-name">{displayName}</span>
        </a>

        <nav className="navbar-links" aria-label="Primary navigation">
          {NAV_ITEMS.map(({ id, label }) => (
            <a
              key={id}
              href={`#${id}`}
              className={`navbar-link ${activeSection === id ? 'is-active' : ''}`}
              aria-current={activeSection === id ? 'page' : undefined}
              onClick={() => handleNavClick(id)}
            >
              {label}
            </a>
          ))}
        </nav>

        <div className="navbar-actions">
          <a href={cvUrl} className="btn btn-primary navbar-cv-btn" download>
            <Download size={14} />
            <span>Download CV</span>
          </a>

          <ThemeToggle variant="icon" />

          <button
            type="button"
            className="navbar-mobile-btn"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="navbar-mobile-drawer">
          <div className="section-inner navbar-mobile-inner">
            <nav className="navbar-mobile-links" aria-label="Mobile navigation">
              {NAV_ITEMS.map(({ id, label }) => (
                <a
                  key={id}
                  href={`#${id}`}
                  className={`navbar-mobile-link ${activeSection === id ? 'is-active' : ''}`}
                  aria-current={activeSection === id ? 'page' : undefined}
                  onClick={() => handleNavClick(id)}
                >
                  {label}
                </a>
              ))}
            </nav>

            <div className="navbar-mobile-footer">
              <a
                href={cvUrl}
                className="btn btn-primary navbar-mobile-cv"
                download
                onClick={() => setMobileOpen(false)}
              >
                <Download size={15} />
                <span>Download CV</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
