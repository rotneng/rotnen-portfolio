import { Briefcase, Calendar, MapPin } from 'lucide-react';
import { EMPLOYMENT_TYPE_LABELS, type Experience } from '../../lib/experienceApi';
import './ExperienceSection.css';

interface ExperienceSectionProps {
  items: Experience[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

function formatMonthYear(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

export function ExperienceSection({ items, loading, error, onRetry }: ExperienceSectionProps) {
  return (
    <section id="experience" className="portfolio-section">
      <div className="section-inner">
        <div className="section-header">
          <div>
            <span className="section-eyebrow">
              <Briefcase size={13} />
              <span>Experience</span>
            </span>
            <h2 className="section-title">Career Timeline</h2>
            <p className="section-subtitle">
              Roles and engineering engagements where I have designed and shipped production systems.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="experience-timeline" aria-busy="true" aria-label="Loading experience">
            {[0, 1].map((item) => (
              <div key={item} className="timeline-item">
                <div className="timeline-marker" aria-hidden="true" />
                <div className="timeline-card">
                  <div className="skeleton" style={{ height: '18px', width: '42%' }} />
                  <div className="skeleton" style={{ height: '14px', width: '28%' }} />
                  <div className="skeleton" style={{ height: '14px', width: '94%' }} />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="state-box" role="alert">
            <h3 className="state-box-title">Could not load experience</h3>
            <p className="state-box-text">{error}</p>
            <button type="button" className="btn btn-secondary" onClick={onRetry}>
              Retry
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="state-box">
            <h3 className="state-box-title">No experience records yet</h3>
            <p className="state-box-text">
              Work history entries published in the backend will appear here.
            </p>
          </div>
        ) : (
          <div className="experience-timeline">
            {items.map((exp) => {
              const dateRange = `${formatMonthYear(exp.start_date)} — ${
                exp.is_current || !exp.end_date ? 'Present' : formatMonthYear(exp.end_date)
              }`;
              return (
                <article key={exp.id} className="timeline-item">
                  <div
                    className={`timeline-marker ${exp.is_current ? 'is-current' : ''}`}
                    aria-hidden="true"
                  />
                  <div className="timeline-card">
                    <div className="timeline-top-row">
                      <div>
                        <h3 className="timeline-role">{exp.position}</h3>
                        <p className="timeline-company">{exp.company}</p>
                      </div>
                      <div className="timeline-badges">
                        <span className="timeline-badge">
                          {EMPLOYMENT_TYPE_LABELS[exp.employment_type] || exp.employment_type}
                        </span>
                        {exp.is_current && (
                          <span className="timeline-badge timeline-badge-current">Current</span>
                        )}
                      </div>
                    </div>

                    <div className="timeline-meta">
                      <span className="timeline-meta-item">
                        <Calendar size={13} />
                        <span>{dateRange}</span>
                      </span>
                      {exp.location && (
                        <span className="timeline-meta-item">
                          <MapPin size={13} />
                          <span>{exp.location}</span>
                        </span>
                      )}
                    </div>

                    <div className="timeline-description">
                      {exp.description.split(/\n+/).map((line, idx) => (
                        <p key={idx}>{line}</p>
                      ))}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
