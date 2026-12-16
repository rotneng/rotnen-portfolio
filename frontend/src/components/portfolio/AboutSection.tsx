import { Download, Layers, Server, ShieldCheck, User } from 'lucide-react';
import type { SiteSettings } from '../../lib/settingsApi';
import './AboutSection.css';

interface AboutSectionProps {
  settings: SiteSettings | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  cvUrl: string;
}

const FOCUS_PILLARS = [
  {
    icon: Server,
    title: 'Backend Engineering',
    description:
      'Designing clean REST APIs, async Python services, and well-indexed PostgreSQL schemas built for reliability.',
  },
  {
    icon: ShieldCheck,
    title: 'Cybersecurity',
    description:
      'Applying defensive security principles, intrusion detection research, malware analysis, and hardened authentication flows.',
  },
  {
    icon: Layers,
    title: 'Scalable Systems',
    description:
      'Structuring modular, testable full-stack applications with strong observability, caching, and deployment discipline.',
  },
];

const FALLBACK_BIO =
  'I am a backend-focused software engineer and cybersecurity enthusiast passionate about building secure APIs, reliable data architectures, and practical security tools. My work spans multi-tenant SaaS platforms, fintech systems, and machine-learning-assisted threat detection.';

export function AboutSection({ settings, loading, error, onRetry, cvUrl }: AboutSectionProps) {
  const bio = settings?.is_configured && settings.bio ? settings.bio : FALLBACK_BIO;

  return (
    <section id="about" className="portfolio-section">
      <div className="section-inner">
        <div className="section-header">
          <div>
            <span className="section-eyebrow">
              <User size={13} />
              <span>About</span>
            </span>
            <h2 className="section-title">Engineering with security at the core</h2>
          </div>

          <a href={cvUrl} className="btn btn-secondary" download>
            <Download size={15} />
            <span>Download CV</span>
          </a>
        </div>

        <div className="about-layout">
          <div className="about-bio-card">
            {loading ? (
              <div className="about-skeleton" aria-busy="true" aria-label="Loading biography">
                <div className="skeleton" style={{ height: '16px', width: '92%' }} />
                <div className="skeleton" style={{ height: '16px', width: '100%' }} />
                <div className="skeleton" style={{ height: '16px', width: '85%' }} />
                <div className="skeleton" style={{ height: '16px', width: '70%' }} />
              </div>
            ) : error ? (
              <div className="about-error">
                <p className="about-bio-text">{FALLBACK_BIO}</p>
                <div className="about-error-note">
                  <span>Live profile bio unavailable ({error}).</span>
                  <button type="button" className="about-retry-link" onClick={onRetry}>
                    Retry
                  </button>
                </div>
              </div>
            ) : (
              <div className="about-bio-paragraphs">
                {bio.split(/\n+/).map((paragraph, index) => (
                  <p key={index} className="about-bio-text">
                    {paragraph}
                  </p>
                ))}
              </div>
            )}

            {settings?.location && (
              <div className="about-meta-row">
                <span className="about-meta-label">Location</span>
                <span className="about-meta-value">{settings.location}</span>
              </div>
            )}
          </div>

          <div className="about-pillars">
            {FOCUS_PILLARS.map(({ icon: Icon, title, description }) => (
              <article key={title} className="about-pillar-card">
                <div className="about-pillar-icon">
                  <Icon size={18} strokeWidth={1.75} />
                </div>
                <h3 className="about-pillar-title">{title}</h3>
                <p className="about-pillar-desc">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
