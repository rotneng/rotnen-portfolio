import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  ExternalLink,
  FolderGit2,
  Github,
  Star,
  X,
} from 'lucide-react';
import type { ProjectPublic } from '../../lib/projectsApi';
import './ProjectsSection.css';

interface ProjectsSectionProps {
  projects: ProjectPublic[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

export function ProjectsSection({ projects, loading, error, onRetry }: ProjectsSectionProps) {
  const [filter, setFilter] = useState<'featured' | 'all'>('all');
  const [selectedProject, setSelectedProject] = useState<ProjectPublic | null>(null);

  const sortedProjects = useMemo(() => {
    return [...projects].sort((a, b) => {
      if (a.is_featured !== b.is_featured) return a.is_featured ? -1 : 1;
      return a.display_order - b.display_order;
    });
  }, [projects]);

  const hasFeatured = useMemo(
    () => sortedProjects.some((project) => project.is_featured),
    [sortedProjects],
  );

  const visibleProjects = useMemo(() => {
    if (filter === 'featured' && hasFeatured) {
      return sortedProjects.filter((project) => project.is_featured);
    }
    return sortedProjects;
  }, [filter, hasFeatured, sortedProjects]);

  useEffect(() => {
    if (!selectedProject) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedProject(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedProject]);

  return (
    <section id="projects" className="portfolio-section">
      <div className="section-inner">
        <div className="section-header">
          <div>
            <span className="section-eyebrow">
              <FolderGit2 size={13} />
              <span>Featured Projects</span>
            </span>
            <h2 className="section-title">Things I&apos;ve Built</h2>
            <p className="section-subtitle">
              Selected backend platforms, SaaS architectures, and cybersecurity engineering systems.
            </p>
          </div>

          {hasFeatured && sortedProjects.length > 0 && (
            <div className="projects-filter-group" role="tablist" aria-label="Filter projects">
              <button
                type="button"
                role="tab"
                aria-selected={filter === 'all'}
                className={`filter-pill ${filter === 'all' ? 'is-active' : ''}`}
                onClick={() => setFilter('all')}
              >
                All ({sortedProjects.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={filter === 'featured'}
                className={`filter-pill ${filter === 'featured' ? 'is-active' : ''}`}
                onClick={() => setFilter('featured')}
              >
                Featured ({sortedProjects.filter((p) => p.is_featured).length})
              </button>
            </div>
          )}
        </div>

        {loading ? (
          <div className="projects-grid" aria-busy="true" aria-label="Loading projects">
            {[0, 1, 2, 3].map((item) => (
              <div key={item} className="project-card project-card-skeleton">
                <div className="skeleton" style={{ height: '190px', width: '100%' }} />
                <div className="project-card-body">
                  <div className="skeleton" style={{ height: '20px', width: '60%' }} />
                  <div className="skeleton" style={{ height: '14px', width: '100%' }} />
                  <div className="skeleton" style={{ height: '14px', width: '80%' }} />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="state-box" role="alert">
            <h3 className="state-box-title">Could not load projects</h3>
            <p className="state-box-text">{error}</p>
            <button type="button" className="btn btn-secondary" onClick={onRetry}>
              Retry
            </button>
          </div>
        ) : visibleProjects.length === 0 ? (
          <div className="state-box">
            <h3 className="state-box-title">No published projects yet</h3>
            <p className="state-box-text">
              Published projects from the portfolio backend will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="projects-grid">
            {visibleProjects.map((project) => (
              <article key={project.id} className="project-card">
                <button
                  type="button"
                  className="project-image-wrap"
                  onClick={() => setSelectedProject(project)}
                  aria-label={`View details for ${project.title}`}
                >
                  <img
                    src={project.featured_image}
                    alt={project.title}
                    className="project-image"
                    loading="lazy"
                  />
                  {project.is_featured && (
                    <span className="project-featured-badge">
                      <Star size={11} />
                      <span>Featured</span>
                    </span>
                  )}
                </button>

                <div className="project-card-body">
                  <div className="project-title-row">
                    <h3 className="project-title">
                      <button
                        type="button"
                        className="project-title-btn"
                        onClick={() => setSelectedProject(project)}
                      >
                        {project.title}
                      </button>
                    </h3>
                    <button
                      type="button"
                      className="project-expand-btn"
                      onClick={() => setSelectedProject(project)}
                      aria-label={`Read more about ${project.title}`}
                    >
                      <ArrowUpRight size={17} />
                    </button>
                  </div>

                  <p className="project-short-desc">{project.short_description}</p>

                  {project.skills.length > 0 && (
                    <div className="project-tags">
                      {project.skills.map((skill) => (
                        <span key={skill.id} className="project-tag">
                          {skill.name}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="project-links">
                    {project.github_url && (
                      <a
                        href={project.github_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="project-link"
                      >
                        <Github size={15} />
                        <span>GitHub</span>
                      </a>
                    )}
                    {project.live_url && (
                      <a
                        href={project.live_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="project-link project-link-primary"
                      >
                        <ExternalLink size={15} />
                        <span>Live Demo</span>
                      </a>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {selectedProject && (
        <div
          className="project-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="project-modal-title"
          onClick={() => setSelectedProject(null)}
        >
          <div className="project-modal" onClick={(e) => e.stopPropagation()}>
            <div className="project-modal-header">
              <div>
                {selectedProject.is_featured && (
                  <span className="project-modal-eyebrow">Featured Project</span>
                )}
                <h3 id="project-modal-title" className="project-modal-title">
                  {selectedProject.title}
                </h3>
              </div>
              <button
                type="button"
                className="project-modal-close"
                aria-label="Close project details"
                onClick={() => setSelectedProject(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="project-modal-image-wrap">
              <img
                src={selectedProject.featured_image}
                alt={selectedProject.title}
                className="project-modal-image"
              />
            </div>

            <p className="project-modal-summary">{selectedProject.short_description}</p>
            <div className="project-modal-description">
              {selectedProject.description.split(/\n+/).map((line, idx) => (
                <p key={idx}>{line}</p>
              ))}
            </div>

            {selectedProject.skills.length > 0 && (
              <div className="project-tags">
                {selectedProject.skills.map((skill) => (
                  <span key={skill.id} className="project-tag">
                    {skill.name}
                  </span>
                ))}
              </div>
            )}

            <div className="project-modal-actions">
              {selectedProject.live_url && (
                <a
                  href={selectedProject.live_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary"
                >
                  <ExternalLink size={15} />
                  <span>Visit Live Project</span>
                </a>
              )}
              {selectedProject.github_url && (
                <a
                  href={selectedProject.github_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary"
                >
                  <Github size={15} />
                  <span>View Source</span>
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
