import { useState } from 'react';
import { Cpu } from 'lucide-react';
import type { SkillCategoryGroup } from '../../lib/skillsApi';
import './SkillsSection.css';

interface SkillsSectionProps {
  categories: SkillCategoryGroup[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

export function SkillsSection({ categories, loading, error, onRetry }: SkillsSectionProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  const visibleCategories =
    selectedCategory === 'all'
      ? categories
      : categories.filter((group) => group.category === selectedCategory);

  return (
    <section id="skills" className="portfolio-section">
      <div className="section-inner">
        <div className="section-header">
          <div>
            <span className="section-eyebrow">
              <Cpu size={13} />
              <span>Technical Skills</span>
            </span>
            <h2 className="section-title">Stack &amp; Capabilities</h2>
            <p className="section-subtitle">
              Tools, frameworks, databases, and security technologies I work with day to day.
            </p>
          </div>

          {categories.length > 1 && (
            <div className="skills-filter-row" role="tablist" aria-label="Filter skill categories">
              <button
                type="button"
                role="tab"
                aria-selected={selectedCategory === 'all'}
                className={`filter-pill ${selectedCategory === 'all' ? 'is-active' : ''}`}
                onClick={() => setSelectedCategory('all')}
              >
                All
              </button>
              {categories.map((group) => (
                <button
                  key={group.category}
                  type="button"
                  role="tab"
                  aria-selected={selectedCategory === group.category}
                  className={`filter-pill ${selectedCategory === group.category ? 'is-active' : ''}`}
                  onClick={() => setSelectedCategory(group.category)}
                >
                  {group.category}
                </button>
              ))}
            </div>
          )}
        </div>

        {loading ? (
          <div className="skills-grid" aria-busy="true" aria-label="Loading skills">
            {[0, 1, 2].map((item) => (
              <div key={item} className="skill-category-card">
                <div className="skeleton" style={{ height: '18px', width: '48%' }} />
                <div className="skills-pill-list">
                  <div className="skeleton" style={{ height: '30px', width: '82px' }} />
                  <div className="skeleton" style={{ height: '30px', width: '96px' }} />
                  <div className="skeleton" style={{ height: '30px', width: '74px' }} />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="state-box" role="alert">
            <h3 className="state-box-title">Could not load skills</h3>
            <p className="state-box-text">{error}</p>
            <button type="button" className="btn btn-secondary" onClick={onRetry}>
              Retry
            </button>
          </div>
        ) : visibleCategories.length === 0 ? (
          <div className="state-box">
            <h3 className="state-box-title">No skills added yet</h3>
            <p className="state-box-text">
              Skills organized by category will appear here once added in the backend.
            </p>
          </div>
        ) : (
          <div className="skills-grid">
            {visibleCategories.map((group) => (
              <article key={group.category} className="skill-category-card">
                <div className="skill-category-header">
                  <h3 className="skill-category-title">{group.category}</h3>
                  <span className="skill-category-count">{group.skills.length}</span>
                </div>
                <div className="skills-pill-list">
                  {group.skills.map((skill) => (
                    <span key={skill.id} className="skill-pill">
                      {skill.icon && skill.icon.startsWith('http') && (
                        <img
                          src={skill.icon}
                          alt=""
                          className="skill-pill-icon"
                          loading="lazy"
                        />
                      )}
                      <span>{skill.name}</span>
                    </span>
                  ))}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
