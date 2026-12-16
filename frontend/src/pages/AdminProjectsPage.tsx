import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  FolderGit2,
  Minus,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../components/admin/ConfirmDialog';
import { ProjectFormModal } from '../components/admin/ProjectFormModal';
import { getApiErrorMessage } from '../lib/api';
import {
  deleteAdminProject,
  fetchAdminProjects,
  setAdminProjectFeatured,
  setAdminProjectOrder,
  setAdminProjectPublished,
  type ProjectAdmin,
} from '../lib/projectsApi';
import './AdminProjectsPage.css';

type PublishFilter = 'all' | 'published' | 'draft';

const PAGE_SIZE = 10;

export default function AdminProjectsPage() {
  const [projects, setProjects] = useState<ProjectAdmin[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);

  const [publishFilter, setPublishFilter] = useState<PublishFilter>('all');
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyProjectId, setBusyProjectId] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectAdmin | null>(null);
  const [deletingProject, setDeletingProject] = useState<ProjectAdmin | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(handle);
  }, [searchInput]);

  useEffect(() => {
    if (!notice) return;
    const handle = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(handle);
  }, [notice]);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetchAdminProjects({
        is_published:
          publishFilter === 'all' ? undefined : publishFilter === 'published',
        is_featured: featuredOnly ? true : undefined,
        search: debouncedSearch || undefined,
        page,
        page_size: PAGE_SIZE,
      });
      setProjects(response.items);
      setTotal(response.total);
      setTotalPages(response.total_pages);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load projects.'));
    } finally {
      setLoading(false);
    }
  }, [publishFilter, featuredOnly, debouncedSearch, page]);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  const handleOpenCreate = () => {
    setEditingProject(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (project: ProjectAdmin) => {
    setEditingProject(project);
    setFormOpen(true);
  };

  const handleSaved = (_saved: ProjectAdmin, isEdit: boolean) => {
    setFormOpen(false);
    setEditingProject(null);
    setNotice(isEdit ? 'Project updated successfully.' : 'Project created successfully.');
    void loadProjects();
  };

  const handleTogglePublish = async (project: ProjectAdmin) => {
    setBusyProjectId(project.id);
    setError(null);
    try {
      const updated = await setAdminProjectPublished(project.id, !project.is_published);
      setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setNotice(
        updated.is_published
          ? `"${updated.title}" is now published.`
          : `"${updated.title}" moved to drafts.`,
      );
      if (publishFilter !== 'all') {
        void loadProjects();
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update publish status.'));
    } finally {
      setBusyProjectId(null);
    }
  };

  const handleToggleFeatured = async (project: ProjectAdmin) => {
    setBusyProjectId(project.id);
    setError(null);
    try {
      const updated = await setAdminProjectFeatured(project.id, !project.is_featured);
      setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setNotice(
        updated.is_featured
          ? `"${updated.title}" marked as featured.`
          : `"${updated.title}" removed from featured.`,
      );
      if (featuredOnly) {
        void loadProjects();
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update featured status.'));
    } finally {
      setBusyProjectId(null);
    }
  };

  const handleOrderStep = async (project: ProjectAdmin, delta: number) => {
    const nextOrder = Math.max(0, project.display_order + delta);
    if (nextOrder === project.display_order) return;

    setBusyProjectId(project.id);
    setError(null);
    try {
      await setAdminProjectOrder(project.id, nextOrder);
      setNotice(`Updated display order for "${project.title}" to ${nextOrder}.`);
      void loadProjects();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update display order.'));
    } finally {
      setBusyProjectId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingProject) return;
    setDeleteLoading(true);
    setError(null);
    try {
      await deleteAdminProject(deletingProject.id);
      const deletedTitle = deletingProject.title;
      setDeletingProject(null);
      setNotice(`Deleted "${deletedTitle}".`);
      void loadProjects();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to delete project.'));
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="admin-projects-page">
      <div className="ap-header-row">
        <div>
          <p className="ap-eyebrow">Portfolio Content</p>
          <h2 className="ap-heading">Projects ({total})</h2>
        </div>

        <button type="button" className="btn btn-primary" onClick={handleOpenCreate}>
          <Plus size={16} />
          <span>Add New Project</span>
        </button>
      </div>

      {/* Filters & Search */}
      <div className="ap-toolbar">
        <div className="ap-tabs" role="tablist" aria-label="Filter by publication status">
          {(['all', 'published', 'draft'] as PublishFilter[]).map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={publishFilter === tab}
              className={`ap-tab ${publishFilter === tab ? 'is-active' : ''}`}
              onClick={() => {
                setPublishFilter(tab);
                setPage(1);
              }}
            >
              {tab === 'all' ? 'All' : tab === 'published' ? 'Published' : 'Draft'}
            </button>
          ))}
        </div>

        <div className="ap-toolbar-right">
          <button
            type="button"
            className={`ap-featured-filter ${featuredOnly ? 'is-active' : ''}`}
            aria-pressed={featuredOnly}
            onClick={() => {
              setFeaturedOnly((prev) => !prev);
              setPage(1);
            }}
          >
            <Star size={14} />
            <span>Featured</span>
          </button>

          <div className="ap-search-wrap">
            <Search size={15} className="ap-search-icon" aria-hidden="true" />
            <input
              type="search"
              className="ap-search-input"
              placeholder="Search projects..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              aria-label="Search projects"
            />
          </div>
        </div>
      </div>

      {notice && (
        <div className="ap-banner ap-banner-success" role="status">
          <CheckCircle2 size={16} />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="ap-banner ap-banner-error" role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
          <button type="button" className="ap-retry-link" onClick={() => void loadProjects()}>
            Retry
          </button>
        </div>
      )}

      {/* Projects List */}
      {loading ? (
        <div className="ap-list" aria-busy="true" aria-label="Loading projects">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="ap-row-card">
              <div className="skeleton ap-thumb-skeleton" />
              <div className="ap-row-info">
                <div className="skeleton" style={{ height: '18px', width: '42%' }} />
                <div className="skeleton" style={{ height: '14px', width: '78%' }} />
              </div>
            </div>
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="ap-empty-state">
          <FolderGit2 size={24} />
          <h3>No projects found</h3>
          <p>
            {debouncedSearch || publishFilter !== 'all' || featuredOnly
              ? 'Try adjusting your search or filter criteria.'
              : 'Create your first project to showcase your work on the portfolio.'}
          </p>
          {!debouncedSearch && publishFilter === 'all' && !featuredOnly && (
            <button type="button" className="btn btn-primary" onClick={handleOpenCreate}>
              <Plus size={15} />
              <span>Add New Project</span>
            </button>
          )}
        </div>
      ) : (
        <div className="ap-list">
          {projects.map((project) => {
            const isBusy = busyProjectId === project.id;
            return (
              <article key={project.id} className="ap-row-card">
                <div className="ap-thumb-wrap">
                  <img
                    src={project.featured_image}
                    alt={project.title}
                    className="ap-thumb"
                    loading="lazy"
                  />
                </div>

                <div className="ap-row-info">
                  <div className="ap-title-line">
                    <h3 className="ap-project-title">{project.title}</h3>
                    <div className="ap-badges">
                      <span
                        className={`ap-status-badge ${
                          project.is_published ? 'is-published' : 'is-draft'
                        }`}
                      >
                        <span className="ap-status-dot" aria-hidden="true" />
                        <span>{project.is_published ? 'Published' : 'Draft'}</span>
                      </span>
                      {project.is_featured && (
                        <span className="ap-status-badge is-featured">
                          <Star size={11} />
                          <span>Featured</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="ap-project-desc">{project.short_description}</p>

                  <div className="ap-meta-row">
                    <span className="ap-slug">/{project.slug}</span>
                    {project.skills.length > 0 && (
                      <div className="ap-skills-row">
                        {project.skills.map((skill) => (
                          <span key={skill.id} className="ap-skill-pill">
                            {skill.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="ap-row-actions">
                  <div className="ap-order-stepper" title="Display order">
                    <button
                      type="button"
                      className="ap-step-btn"
                      aria-label={`Decrease display order for ${project.title}`}
                      disabled={isBusy || project.display_order === 0}
                      onClick={() => void handleOrderStep(project, -1)}
                    >
                      <Minus size={12} />
                    </button>
                    <span className="ap-order-val">#{project.display_order}</span>
                    <button
                      type="button"
                      className="ap-step-btn"
                      aria-label={`Increase display order for ${project.title}`}
                      disabled={isBusy}
                      onClick={() => void handleOrderStep(project, 1)}
                    >
                      <Plus size={12} />
                    </button>
                  </div>

                  <div className="ap-icon-actions">
                    <button
                      type="button"
                      className={`ap-icon-btn ${project.is_published ? 'is-on' : ''}`}
                      title={project.is_published ? 'Unpublish project' : 'Publish project'}
                      aria-label={project.is_published ? 'Unpublish project' : 'Publish project'}
                      disabled={isBusy}
                      onClick={() => void handleTogglePublish(project)}
                    >
                      {project.is_published ? <Eye size={15} /> : <EyeOff size={15} />}
                    </button>

                    <button
                      type="button"
                      className={`ap-icon-btn ${project.is_featured ? 'is-on' : ''}`}
                      title={project.is_featured ? 'Remove featured' : 'Mark as featured'}
                      aria-label={project.is_featured ? 'Remove featured' : 'Mark as featured'}
                      disabled={isBusy}
                      onClick={() => void handleToggleFeatured(project)}
                    >
                      <Star size={15} />
                    </button>

                    <button
                      type="button"
                      className="ap-icon-btn"
                      title="Edit project"
                      aria-label={`Edit ${project.title}`}
                      disabled={isBusy}
                      onClick={() => handleOpenEdit(project)}
                    >
                      <Pencil size={15} />
                    </button>

                    <button
                      type="button"
                      className="ap-icon-btn"
                      title="Delete project"
                      aria-label={`Delete ${project.title}`}
                      disabled={isBusy}
                      onClick={() => setDeletingProject(project)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="ap-pagination">
          <button
            type="button"
            className="btn btn-secondary ap-page-btn"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft size={15} />
            <span>Previous</span>
          </button>
          <span className="ap-page-indicator">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            className="btn btn-secondary ap-page-btn"
            disabled={page >= totalPages || loading}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            <span>Next</span>
            <ChevronRight size={15} />
          </button>
        </div>
      )}

      <ProjectFormModal
        open={formOpen}
        project={editingProject}
        onClose={() => {
          setFormOpen(false);
          setEditingProject(null);
        }}
        onSaved={handleSaved}
      />

      <ConfirmDialog
        open={deletingProject !== null}
        title="Delete Project"
        description={
          deletingProject
            ? `Are you sure you want to permanently delete "${deletingProject.title}"? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete Project"
        loading={deleteLoading}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeletingProject(null)}
      />
    </div>
  );
}
