import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  Image as ImageIcon,
  Link2,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import { getApiErrorMessage } from '../../lib/api';
import {
  createAdminProject,
  updateAdminProject,
  uploadAdminProjectImage,
  type ProjectAdmin,
} from '../../lib/projectsApi';
import { fetchAdminSkills, type Skill } from '../../lib/skillsApi';
import './ProjectFormModal.css';

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
]);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

interface ProjectFormModalProps {
  open: boolean;
  project: ProjectAdmin | null;
  onClose: () => void;
  onSaved: (saved: ProjectAdmin, isEdit: boolean) => void;
}

export function ProjectFormModal({
  open,
  project,
  onClose,
  onSaved,
}: ProjectFormModalProps) {
  const isEdit = project !== null;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');
  const [featuredImage, setFeaturedImage] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [liveUrl, setLiveUrl] = useState('');
  const [displayOrder, setDisplayOrder] = useState('0');
  const [isFeatured, setIsFeatured] = useState(false);
  const [isPublished, setIsPublished] = useState(false);
  const [selectedSkillIds, setSelectedSkillIds] = useState<string[]>([]);

  const [availableSkills, setAvailableSkills] = useState<Skill[]>([]);
  const [skillsLoading, setSkillsLoading] = useState(false);

  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [imageMode, setImageMode] = useState<'upload' | 'url'>('upload');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;

    if (project) {
      setTitle(project.title);
      setSlug(project.slug);
      setShortDescription(project.short_description);
      setDescription(project.description);
      setFeaturedImage(project.featured_image);
      setGithubUrl(project.github_url || '');
      setLiveUrl(project.live_url || '');
      setDisplayOrder(String(project.display_order));
      setIsFeatured(project.is_featured);
      setIsPublished(project.is_published);
      setSelectedSkillIds(project.skills.map((s) => s.id));
    } else {
      setTitle('');
      setSlug('');
      setShortDescription('');
      setDescription('');
      setFeaturedImage('');
      setGithubUrl('');
      setLiveUrl('');
      setDisplayOrder('0');
      setIsFeatured(false);
      setIsPublished(false);
      setSelectedSkillIds([]);
    }
    setError(null);
    setUploadError(null);
    setUploadProgress(0);
  }, [open, project]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setSkillsLoading(true);
    fetchAdminSkills()
      .then((res) => {
        if (active) setAvailableSkills(res.items);
      })
      .catch(() => {
        if (active) setAvailableSkills([]);
      })
      .finally(() => {
        if (active) setSkillsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving && !uploading) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, saving, uploading, onClose]);

  if (!open) return null;

  const toggleSkill = (skillId: string) => {
    setSelectedSkillIds((prev) =>
      prev.includes(skillId) ? prev.filter((id) => id !== skillId) : [...prev, skillId],
    );
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setUploadError(null);

    if (!ALLOWED_IMAGE_TYPES.has(file.type.toLowerCase())) {
      setUploadError('Unsupported format. Please choose a JPEG, PNG, WebP, or AVIF image.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setUploadError('Image exceeds the 5 MB maximum file size.');
      return;
    }

    setUploading(true);
    setUploadProgress(10);
    try {
      const url = await uploadAdminProjectImage(file, (pct) => {
        setUploadProgress(Math.max(10, pct));
      });
      setFeaturedImage(url);
      setUploadProgress(100);
    } catch (err) {
      setUploadError(getApiErrorMessage(err, 'Failed to upload image.'));
      setUploadProgress(0);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const parsedOrder = Number.parseInt(displayOrder, 10);
    if (title.trim().length < 2) {
      setError('Project title must be at least 2 characters.');
      return;
    }
    if (shortDescription.trim().length < 5) {
      setError('Short description must be at least 5 characters.');
      return;
    }
    if (description.trim().length < 10) {
      setError('Detailed description must be at least 10 characters.');
      return;
    }
    if (!featuredImage.trim()) {
      setError('Please upload a featured image or provide a valid image URL.');
      return;
    }
    if (Number.isNaN(parsedOrder) || parsedOrder < 0) {
      setError('Display order must be a non-negative integer.');
      return;
    }

    setSaving(true);
    try {
      if (isEdit && project) {
        const updated = await updateAdminProject(project.id, {
          title: title.trim(),
          slug: slug.trim() || undefined,
          short_description: shortDescription.trim(),
          description: description.trim(),
          featured_image: featuredImage.trim(),
          github_url: githubUrl.trim() || null,
          live_url: liveUrl.trim() || null,
          display_order: parsedOrder,
          is_featured: isFeatured,
          is_published: isPublished,
          skill_ids: selectedSkillIds,
        });
        onSaved(updated, true);
      } else {
        const created = await createAdminProject({
          title: title.trim(),
          slug: slug.trim() || null,
          short_description: shortDescription.trim(),
          description: description.trim(),
          featured_image: featuredImage.trim(),
          github_url: githubUrl.trim() || null,
          live_url: liveUrl.trim() || null,
          display_order: parsedOrder,
          is_featured: isFeatured,
          is_published: isPublished,
          skill_ids: selectedSkillIds,
        });
        onSaved(created, false);
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to save project.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="project-form-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-form-title"
      onClick={() => {
        if (!saving && !uploading) onClose();
      }}
    >
      <div className="project-form-modal" onClick={(e) => e.stopPropagation()}>
        <div className="project-form-header">
          <div>
            <h2 id="project-form-title" className="project-form-heading">
              {isEdit ? 'Edit Project' : 'Add New Project'}
            </h2>
            <p className="project-form-sub">
              {isEdit
                ? 'Update project details, image, skills, and visibility.'
                : 'Create a portfolio project. Slug is auto-generated if left blank.'}
            </p>
          </div>
          <button
            type="button"
            className="project-form-close"
            aria-label="Close modal"
            onClick={onClose}
            disabled={saving || uploading}
          >
            <X size={18} />
          </button>
        </div>

        <form className="project-form-body" onSubmit={handleSubmit} noValidate>
          <div className="pf-grid-2">
            <div className="pf-field">
              <label htmlFor="pf-title" className="pf-label">
                Project Title *
              </label>
              <input
                id="pf-title"
                type="text"
                className="pf-input"
                placeholder="e.g. Ten-da Platform"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                disabled={saving}
                required
              />
            </div>

            <div className="pf-field">
              <label htmlFor="pf-slug" className="pf-label">
                Slug (optional)
              </label>
              <input
                id="pf-slug"
                type="text"
                className="pf-input pf-mono"
                placeholder="auto-generated-from-title"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                disabled={saving}
              />
            </div>
          </div>

          <div className="pf-field">
            <label htmlFor="pf-short-desc" className="pf-label">
              Short Description *
            </label>
            <input
              id="pf-short-desc"
              type="text"
              className="pf-input"
              placeholder="One-sentence summary shown on project cards"
              maxLength={500}
              value={shortDescription}
              onChange={(e) => setShortDescription(e.target.value)}
              disabled={saving}
              required
            />
          </div>

          <div className="pf-field">
            <label htmlFor="pf-desc" className="pf-label">
              Detailed Description *
            </label>
            <textarea
              id="pf-desc"
              className="pf-input pf-textarea"
              placeholder="Architecture, problem solved, security design, and outcomes..."
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={saving}
              required
            />
          </div>

          {/* Image Upload or URL */}
          <div className="pf-field">
            <div className="pf-field-head-row">
              <label className="pf-label">Featured Image *</label>
              <div className="pf-mode-tabs" role="tablist" aria-label="Image input method">
                <button
                  type="button"
                  role="tab"
                  aria-selected={imageMode === 'upload'}
                  className={`pf-mode-tab ${imageMode === 'upload' ? 'is-active' : ''}`}
                  onClick={() => setImageMode('upload')}
                >
                  <Upload size={12} />
                  <span>Upload File</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={imageMode === 'url'}
                  className={`pf-mode-tab ${imageMode === 'url' ? 'is-active' : ''}`}
                  onClick={() => setImageMode('url')}
                >
                  <Link2 size={12} />
                  <span>Paste URL</span>
                </button>
              </div>
            </div>

            <div className="pf-upload-zone">
              {featuredImage && (
                <div className="pf-image-preview-wrap">
                  <img
                    src={featuredImage}
                    alt="Project preview"
                    className="pf-image-preview"
                  />
                  {imageMode === 'upload' && (
                    <div className="pf-image-overlay-actions">
                      <button
                        type="button"
                        className="btn btn-secondary pf-upload-trigger"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploading || saving}
                      >
                        <Upload size={14} />
                        <span>Replace Image</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {imageMode === 'upload' ? (
                <>
                  {!featuredImage && (
                    <button
                      type="button"
                      className="pf-upload-empty"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploading || saving}
                    >
                      <ImageIcon size={22} />
                      <span>Click to upload project image</span>
                      <small>PNG, JPEG, WebP, or AVIF (max 5 MB)</small>
                    </button>
                  )}

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    className="pf-file-hidden"
                    onChange={handleFileChange}
                  />

                  {uploading && (
                    <div className="pf-upload-progress" aria-live="polite">
                      <div className="pf-progress-bar">
                        <div
                          className="pf-progress-fill"
                          style={{ width: `${uploadProgress}%` }}
                        />
                      </div>
                      <span>Uploading to Cloudinary... {uploadProgress}%</span>
                    </div>
                  )}

                  {uploadError && (
                    <div className="pf-inline-error" role="alert">
                      <AlertCircle size={14} />
                      <span>{uploadError}</span>
                    </div>
                  )}
                </>
              ) : (
                <input
                  type="url"
                  className="pf-input pf-mono pf-url-input"
                  placeholder="https://res.cloudinary.com/..."
                  value={featuredImage}
                  onChange={(e) => setFeaturedImage(e.target.value)}
                  disabled={saving || uploading}
                />
              )}
            </div>
          </div>

          <div className="pf-grid-2">
            <div className="pf-field">
              <label htmlFor="pf-github" className="pf-label">
                GitHub URL
              </label>
              <input
                id="pf-github"
                type="url"
                className="pf-input"
                placeholder="https://github.com/..."
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                disabled={saving}
              />
            </div>

            <div className="pf-field">
              <label htmlFor="pf-live" className="pf-label">
                Live Project URL
              </label>
              <input
                id="pf-live"
                type="url"
                className="pf-input"
                placeholder="https://..."
                value={liveUrl}
                onChange={(e) => setLiveUrl(e.target.value)}
                disabled={saving}
              />
            </div>
          </div>

          {/* Skills selector */}
          <div className="pf-field">
            <label className="pf-label">Associated Skills / Technologies</label>
            {skillsLoading ? (
              <p className="pf-muted-note">Loading skills...</p>
            ) : availableSkills.length === 0 ? (
              <p className="pf-muted-note">
                No skills created yet. You can associate skills once added in Skills Management.
              </p>
            ) : (
              <div className="pf-skills-picker">
                {availableSkills.map((skill) => {
                  const selected = selectedSkillIds.includes(skill.id);
                  return (
                    <button
                      key={skill.id}
                      type="button"
                      className={`pf-skill-chip ${selected ? 'is-selected' : ''}`}
                      onClick={() => toggleSkill(skill.id)}
                      disabled={saving}
                      aria-pressed={selected}
                    >
                      {selected && <Check size={12} />}
                      <span>{skill.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Order + toggles */}
          <div className="pf-options-row">
            <div className="pf-field pf-order-field">
              <label htmlFor="pf-order" className="pf-label">
                Display Order
              </label>
              <input
                id="pf-order"
                type="number"
                min={0}
                className="pf-input pf-mono"
                value={displayOrder}
                onChange={(e) => setDisplayOrder(e.target.value)}
                disabled={saving}
              />
            </div>

            <label className="pf-toggle-card">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                disabled={saving}
              />
              <div>
                <span className="pf-toggle-title">Featured</span>
                <span className="pf-toggle-sub">Prioritize on homepage</span>
              </div>
            </label>

            <label className="pf-toggle-card">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                disabled={saving}
              />
              <div>
                <span className="pf-toggle-title">Published</span>
                <span className="pf-toggle-sub">Visible to public visitors</span>
              </div>
            </label>
          </div>

          {error && (
            <div className="pf-error-banner" role="alert">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          <div className="project-form-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={saving || uploading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={saving || uploading}
            >
              {saving ? (
                <>
                  <Loader2 size={15} className="pf-spin" />
                  <span>{isEdit ? 'Saving...' : 'Creating...'}</span>
                </>
              ) : (
                <span>{isEdit ? 'Save Changes' : 'Save Project'}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
