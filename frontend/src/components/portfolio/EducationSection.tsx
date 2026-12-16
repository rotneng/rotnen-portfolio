import { Calendar, GraduationCap } from 'lucide-react';
import type { Education } from '../../lib/educationApi';
import './EducationSection.css';

interface EducationSectionProps {
  items: Education[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

function formatYear(isoDate: string | null): string | null {
  if (!isoDate) return null;
  const date = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

export function EducationSection({ items, loading, error, onRetry }: EducationSectionProps) {
  return (
    <section id="education" className="portfolio-section">
      <div className="section-inner">
        <div className="section-header">
          <div>
            <span className="section-eyebrow">
              <GraduationCap size={13} />
              <span>Education</span>
            </span>
            <h2 className="section-title">Academic Background</h2>
            <p className="section-subtitle">
              Degrees, qualifications, and formal training supporting my engineering practice.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="education-grid" aria-busy="true" aria-label="Loading education">
            {[0, 1].map((item) => (
              <div key={item} className="education-card">
                <div className="skeleton" style={{ height: '18px', width: '58%' }} />
                <div className="skeleton" style={{ height: '14px', width: '44%' }} />
                <div className="skeleton" style={{ height: '14px', width: '88%' }} />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="state-box" role="alert">
            <h3 className="state-box-title">Could not load education</h3>
            <p className="state-box-text">{error}</p>
            <button type="button" className="btn btn-secondary" onClick={onRetry}>
              Retry
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="state-box">
            <h3 className="state-box-title">No education records yet</h3>
            <p className="state-box-text">
              Academic qualifications added in the backend will appear here.
            </p>
          </div>
        ) : (
          <div className="education-grid">
            {items.map((edu) => {
              const start = formatYear(edu.start_date);
              const end = formatYear(edu.end_date);
              const range =
                start && end ? `${start} — ${end}` : start ? `${start} — Present` : end || null;

              return (
                <article key={edu.id} className="education-card">
                  <div className="education-card-top">
                    <h3 className="education-qualification">
                      {edu.qualification} in {edu.field_of_study}
                    </h3>
                    <p className="education-institution">{edu.institution}</p>
                  </div>

                  {range && (
                    <div className="education-date">
                      <Calendar size={13} />
                      <span>{range}</span>
                    </div>
                  )}

                  {edu.description && <p className="education-desc">{edu.description}</p>}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
