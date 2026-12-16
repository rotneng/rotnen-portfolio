import { ArrowRight, Mail, Terminal } from 'lucide-react';
import type { SiteSettings } from '../../lib/settingsApi';
import type { Skill } from '../../lib/skillsApi';
import './HeroSection.css';

interface HeroSectionProps {
  settings: SiteSettings | null;
  projectCount: number;
  skillCount: number;
  experienceCount: number;
  topSkills: Skill[];
}

function splitName(fullName: string): { first: string; rest: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) {
    return { first: parts[0] || 'Murotnen', rest: '' };
  }
  return { first: parts[0], rest: parts.slice(1).join(' ') };
}

export function HeroSection({
  settings,
  projectCount,
  skillCount,
  experienceCount,
  topSkills,
}: HeroSectionProps) {
  const fullName =
    settings?.is_configured && settings.full_name ? settings.full_name : 'Murotnen Goyit';
  const { first, rest } = splitName(fullName);
  const title =
    settings?.is_configured && settings.professional_title
      ? settings.professional_title
      : 'Backend Developer & Cybersecurity Enthusiast';
  const availabilityText =
    settings?.availability_text?.trim() || 'Available for work';
  const heroIntro =
    settings?.hero_intro?.trim() ||
    'I engineer secure, scalable backend architectures and resilient security tooling with Python, FastAPI, PostgreSQL, and modern cloud infrastructure.';

  const highlightTech =
    topSkills.length > 0
      ? topSkills.slice(0, 5).map((s) => s.name)
      : ['Python', 'FastAPI', 'PostgreSQL', 'Cybersecurity', 'Cloud'];

  return (
    <section id="home" className="hero-section">
      <div className="hero-dot-grid" aria-hidden="true" />

      <div className="section-inner hero-grid">
        <div className="hero-content">
          <div className="availability-pill">
            <span className="availability-dot" aria-hidden="true" />
            <span>{availabilityText}</span>
          </div>

          <p className="hero-greeting">Hello, I&apos;m</p>
          <h1 className="hero-heading">
            <span className="hero-name-primary">{first}</span>
            {rest && <span className="hero-name-secondary"> {rest}</span>}
            <span className="hero-name-secondary">.</span>
          </h1>

          <p className="hero-role">{title}</p>

          <p className="hero-intro">{heroIntro}</p>

          <div className="hero-cta-row">
            <a href="#projects" className="btn btn-primary">
              <span>View My Work</span>
              <ArrowRight size={16} />
            </a>
            <a href="#contact" className="btn btn-secondary">
              <Mail size={16} />
              <span>Contact Me</span>
            </a>
          </div>

          <div className="hero-metrics" aria-label="Portfolio highlights">
            <div className="hero-metric">
              <span className="hero-metric-value">
                {projectCount > 0 ? `${projectCount}+` : '4+'}
              </span>
              <span className="hero-metric-label">Projects</span>
            </div>
            <div className="hero-metric">
              <span className="hero-metric-value">
                {experienceCount > 0 ? `${experienceCount}+` : '2+'}
              </span>
              <span className="hero-metric-label">Roles &amp; Exp</span>
            </div>
            <div className="hero-metric">
              <span className="hero-metric-value">
                {skillCount > 0 ? `${skillCount}+` : '10+'}
              </span>
              <span className="hero-metric-label">Technologies</span>
            </div>
            <div className="hero-metric">
              <span className="hero-metric-value">100%</span>
              <span className="hero-metric-label">Security Focus</span>
            </div>
          </div>

          <div className="hero-tech-strip" aria-label="Core technologies">
            {highlightTech.map((tech) => (
              <span key={tech} className="hero-tech-pill">
                {tech}
              </span>
            ))}
          </div>
        </div>

        <div className="hero-visual">
          <div className="hero-portrait-frame">
            {settings?.profile_image ? (
              <img
                src={settings.profile_image}
                alt={`${fullName} portrait`}
                className="hero-portrait-img"
                loading="eager"
              />
            ) : (
              <div className="hero-portrait-placeholder" aria-label={`${fullName} monogram`}>
                <span className="hero-monogram-large">
                  {first[0]?.toUpperCase()}
                  {rest ? rest[0]?.toUpperCase() : first[1]?.toUpperCase() || ''}
                </span>
                <span className="hero-monogram-caption">{title}</span>
              </div>
            )}
          </div>

          <div className="hero-terminal-card" aria-label="Engineering focus">
            <div className="hero-terminal-icon">
              <Terminal size={15} />
            </div>
            <div className="hero-terminal-lines">
              <p>
                Building secure <strong>systems</strong>
              </p>
              <p>
                Solving real-world <strong>problems</strong>
              </p>
              <p>
                Turning ideas into <strong>impact</strong>
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
