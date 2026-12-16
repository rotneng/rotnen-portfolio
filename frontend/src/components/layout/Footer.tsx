import { ArrowUp, Github, Linkedin, Mail, Twitter } from 'lucide-react';
import type { SiteSettings } from '../../lib/settingsApi';
import './Footer.css';

interface FooterProps {
  settings: SiteSettings | null;
}

export function Footer({ settings }: FooterProps) {
  const displayName =
    settings?.is_configured && settings.full_name ? settings.full_name : 'Murotnen Goyit';
  const year = new Date().getFullYear();

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="site-footer">
      <div className="section-inner footer-inner">
        <div className="footer-brand">
          <p className="footer-name">{displayName}</p>
          <p className="footer-copy">&copy; {year} {displayName}. Built with FastAPI &amp; React.</p>
        </div>

        <div className="footer-actions">
          <div className="footer-socials" aria-label="Footer social links">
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

          <button type="button" className="btn btn-secondary back-to-top-btn" onClick={scrollToTop}>
            <ArrowUp size={15} />
            <span>Back to top</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
