import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Github,
  Link2,
  Linkedin,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Twitter,
  Upload,
  User,
} from 'lucide-react';
import { getApiErrorMessage } from '../lib/api';
import {
  fetchAdminSettings,
  updateAdminSettings,
  uploadAdminCv,
  uploadAdminProfileImage,
  type AboutPillarItem,
  type HeroMetricItem,
  type PillarIcon,
  type SiteSettings,
} from '../lib/settingsApi';
import './AdminSettingsPage.css';

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
]);
const ALLOWED_CV_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_CV_BYTES = 10 * 1024 * 1024;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const PILLAR_ICON_OPTIONS: { value: PillarIcon; label: string }[] = [
  { value: 'server', label: 'Server (Backend)' },
  { value: 'shield', label: 'Shield (Security)' },
  { value: 'layers', label: 'Layers (Architecture)' },
  { value: 'code', label: 'Code' },
  { value: 'database', label: 'Database' },
  { value: 'terminal', label: 'Terminal' },
  { value: 'lock', label: 'Lock' },
  { value: 'cpu', label: 'CPU / Systems' },
];

const DEFAULT_METRICS: HeroMetricItem[] = [
  { value: '4+', label: 'Projects' },
  { value: '2+', label: 'Roles & Exp' },
  { value: '10+', label: 'Technologies' },
  { value: '100%', label: 'Security Focus' },
];

const DEFAULT_HERO_TECH = 'Python, FastAPI, PostgreSQL, Cybersecurity, Cloud';

const DEFAULT_PILLARS: AboutPillarItem[] = [
  {
    icon: 'server',
    title: 'Backend Engineering',
    description:
      'Designing clean REST APIs, async Python services, and well-indexed PostgreSQL schemas built for reliability.',
  },
  {
    icon: 'shield',
    title: 'Cybersecurity',
    description:
      'Applying defensive security principles, intrusion detection research, malware analysis, and hardened authentication flows.',
  },
  {
    icon: 'layers',
    title: 'Scalable Systems',
    description:
      'Structuring modular, testable full-stack applications with strong observability, caching, and deployment discipline.',
  },
];

interface SettingsFormState {
  full_name: string;
  professional_title: string;
  hero_intro: string;
  availability_text: string;
  hero_metrics: HeroMetricItem[];
  hero_technologies_text: string;
  about_pillars: AboutPillarItem[];
  bio: string;
  profile_image: string;
  cv_url: string;
  email: string;
  location: string;
  github_url: string;
  linkedin_url: string;
  twitter_url: string;
}

const EMPTY_FORM: SettingsFormState = {
  full_name: '',
  professional_title: '',
  hero_intro: '',
  availability_text: '',
  hero_metrics: DEFAULT_METRICS,
  hero_technologies_text: DEFAULT_HERO_TECH,
  about_pillars: DEFAULT_PILLARS,
  bio: '',
  profile_image: '',
  cv_url: '',
  email: '',
  location: '',
  github_url: '',
  linkedin_url: '',
  twitter_url: '',
};

function toFormState(data: SiteSettings): SettingsFormState {
  return {
    full_name: data.full_name || '',
    professional_title: data.professional_title || '',
    hero_intro: data.hero_intro || '',
    availability_text: data.availability_text || '',
    hero_metrics:
      data.hero_metrics && data.hero_metrics.length > 0 ? data.hero_metrics : DEFAULT_METRICS,
    hero_technologies_text:
      data.hero_technologies && data.hero_technologies.length > 0
        ? data.hero_technologies.join(', ')
        : DEFAULT_HERO_TECH,
    about_pillars:
      data.about_pillars && data.about_pillars.length > 0 ? data.about_pillars : DEFAULT_PILLARS,
    bio: data.bio || '',
    profile_image: data.profile_image || '',
    cv_url: data.cv_url || '',
    email: data.email || '',
    location: data.location || '',
    github_url: data.github_url || '',
    linkedin_url: data.linkedin_url || '',
    twitter_url: data.twitter_url || '',
  };
}

function parseTechList(raw: string): string[] {
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 12);
}

function isValidOptionalHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export default function AdminSettingsPage() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cvFileInputRef = useRef<HTMLInputElement | null>(null);

  const [initialForm, setInitialForm] = useState<SettingsFormState>(EMPTY_FORM);
  const [form, setForm] = useState<SettingsFormState>(EMPTY_FORM);
  const [isConfigured, setIsConfigured] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  const [profileMode, setProfileMode] = useState<'upload' | 'url'>('upload');
  const [cvMode, setCvMode] = useState<'upload' | 'url'>('upload');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [cvUploading, setCvUploading] = useState(false);
  const [cvUploadProgress, setCvUploadProgress] = useState(0);

  const [error, setError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [cvUploadError, setCvUploadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isDirty = useMemo(() => {
    return JSON.stringify(form) !== JSON.stringify(initialForm);
  }, [form, initialForm]);

  const parsedTechPreview = useMemo(
    () => parseTechList(form.hero_technologies_text),
    [form.hero_technologies_text],
  );

  useEffect(() => {
    if (!notice) return;
    const handle = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(handle);
  }, [notice]);

  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminSettings();
      const mapped = toFormState(data);
      setInitialForm(mapped);
      setForm(mapped);
      setIsConfigured(data.is_configured);
      setUpdatedAt(data.updated_at);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load site settings.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const handleField = <K extends keyof SettingsFormState>(
    key: K,
    value: SettingsFormState[K],
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const updateMetric = (index: number, field: keyof HeroMetricItem, value: string) => {
    setForm((prev) => ({
      ...prev,
      hero_metrics: prev.hero_metrics.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item,
      ),
    }));
  };

  const addMetric = () => {
    if (form.hero_metrics.length >= 6) return;
    setForm((prev) => ({
      ...prev,
      hero_metrics: [...prev.hero_metrics, { value: '', label: '' }],
    }));
  };

  const removeMetric = (index: number) => {
    setForm((prev) => ({
      ...prev,
      hero_metrics: prev.hero_metrics.filter((_, idx) => idx !== index),
    }));
  };

  const updatePillar = <K extends keyof AboutPillarItem>(
    index: number,
    field: K,
    value: AboutPillarItem[K],
  ) => {
    setForm((prev) => ({
      ...prev,
      about_pillars: prev.about_pillars.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item,
      ),
    }));
  };

  const addPillar = () => {
    if (form.about_pillars.length >= 6) return;
    setForm((prev) => ({
      ...prev,
      about_pillars: [...prev.about_pillars, { icon: 'code', title: '', description: '' }],
    }));
  };

  const removePillar = (index: number) => {
    setForm((prev) => ({
      ...prev,
      about_pillars: prev.about_pillars.filter((_, idx) => idx !== index),
    }));
  };

  const handleDiscard = () => {
    setForm(initialForm);
    setError(null);
    setUploadError(null);
  };

  const handleProfileUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setUploadError(null);
    setNotice(null);

    if (!ALLOWED_IMAGE_TYPES.has(file.type.toLowerCase())) {
      setUploadError('Unsupported format. Allowed: JPEG, PNG, WebP, or AVIF.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setUploadError('Image exceeds the 5 MB file size limit.');
      return;
    }

    setUploading(true);
    setUploadProgress(10);
    try {
      const result = await uploadAdminProfileImage(file, (pct) => {
        setUploadProgress(Math.max(10, pct));
      });
      setUploadProgress(100);
      setForm((prev) => ({ ...prev, profile_image: result.profile_image }));
      if (result.settings) {
        const synced = toFormState(result.settings);
        setInitialForm(synced);
        setUpdatedAt(result.settings.updated_at);
        setIsConfigured(true);
        setNotice('Profile image uploaded and saved.');
      } else {
        setNotice('Profile image uploaded. Save settings below to initialize your profile.');
      }
    } catch (err) {
      setUploadError(getApiErrorMessage(err, 'Failed to upload profile image.'));
      setUploadProgress(0);
    } finally {
      setUploading(false);
    }
  };

  const handleCvUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setCvUploadError(null);
    setNotice(null);

    if (!ALLOWED_CV_TYPES.has(file.type.toLowerCase())) {
      setCvUploadError('Unsupported format. Allowed: PDF or DOCX.');
      return;
    }
    if (file.size > MAX_CV_BYTES) {
      setCvUploadError('CV file exceeds the 10 MB file size limit.');
      return;
    }

    setCvUploading(true);
    setCvUploadProgress(10);
    try {
      const result = await uploadAdminCv(file, (pct) => {
        setCvUploadProgress(Math.max(10, pct));
      });
      setCvUploadProgress(100);
      setForm((prev) => ({ ...prev, cv_url: result.cv_url }));
      if (result.settings) {
        const synced = toFormState(result.settings);
        setInitialForm(synced);
        setUpdatedAt(result.settings.updated_at);
        setIsConfigured(true);
        setNotice('CV uploaded and saved.');
      } else {
        setNotice('CV uploaded. Save settings below to initialize your profile.');
      }
    } catch (err) {
      setCvUploadError(getApiErrorMessage(err, 'Failed to upload CV.'));
      setCvUploadProgress(0);
    } finally {
      setCvUploading(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setNotice(null);

    if (!form.full_name.trim()) {
      setError('Full name is required.');
      return;
    }
    if (!form.professional_title.trim()) {
      setError('Professional title is required.');
      return;
    }
    if (!form.bio.trim()) {
      setError('About / biography is required.');
      return;
    }
    if (!EMAIL_PATTERN.test(form.email.trim())) {
      setError('Please enter a valid contact email address.');
      return;
    }
    if (!isValidOptionalHttpUrl(form.profile_image)) {
      setError('Profile image URL must start with http:// or https://.');
      return;
    }
    if (!isValidOptionalHttpUrl(form.cv_url)) {
      setError('CV / Resume URL must start with http:// or https://.');
      return;
    }
    if (!isValidOptionalHttpUrl(form.github_url)) {
      setError('GitHub URL must start with http:// or https://.');
      return;
    }
    if (!isValidOptionalHttpUrl(form.linkedin_url)) {
      setError('LinkedIn URL must start with http:// or https://.');
      return;
    }
    if (!isValidOptionalHttpUrl(form.twitter_url)) {
      setError('X / Twitter URL must start with http:// or https://.');
      return;
    }

    const cleanedMetrics = form.hero_metrics
      .map((m) => ({ value: m.value.trim(), label: m.label.trim() }))
      .filter((m) => m.value || m.label);
    if (cleanedMetrics.some((m) => !m.value || !m.label)) {
      setError('Each Hero metric must have both a value and a label.');
      return;
    }

    const cleanedPillars = form.about_pillars
      .map((p) => ({
        icon: p.icon,
        title: p.title.trim(),
        description: p.description.trim(),
      }))
      .filter((p) => p.title || p.description);
    if (cleanedPillars.some((p) => !p.title || p.description.length < 5)) {
      setError('Each About focus card requires a title and a description (min 5 characters).');
      return;
    }

    setSaving(true);
    try {
      const saved = await updateAdminSettings({
        full_name: form.full_name.trim(),
        professional_title: form.professional_title.trim(),
        hero_intro: form.hero_intro.trim() || null,
        availability_text: form.availability_text.trim() || null,
        hero_metrics: cleanedMetrics.length > 0 ? cleanedMetrics : null,
        hero_technologies: parsedTechPreview.length > 0 ? parsedTechPreview : null,
        about_pillars: cleanedPillars.length > 0 ? cleanedPillars : null,
        bio: form.bio.trim(),
        profile_image: form.profile_image.trim() || null,
        cv_url: form.cv_url.trim() || null,
        email: form.email.trim().toLowerCase(),
        location: form.location.trim() || null,
        github_url: form.github_url.trim() || null,
        linkedin_url: form.linkedin_url.trim() || null,
        twitter_url: form.twitter_url.trim() || null,
      });
      const mapped = toFormState(saved);
      setInitialForm(mapped);
      setForm(mapped);
      setIsConfigured(true);
      setUpdatedAt(saved.updated_at);
      setNotice('Site settings saved successfully.');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to save site settings.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="admin-settings-page" aria-busy="true" aria-label="Loading site settings">
        <div className="ast-card">
          <div className="skeleton" style={{ height: '22px', width: '220px' }} />
          <div className="skeleton" style={{ height: '42px', width: '100%' }} />
          <div className="skeleton" style={{ height: '42px', width: '100%' }} />
          <div className="skeleton" style={{ height: '110px', width: '100%' }} />
        </div>
      </div>
    );
  }

  return (
    <form className="admin-settings-page" onSubmit={handleSubmit} noValidate>
      <div className="ast-header-row">
        <div>
          <p className="ast-eyebrow">Portfolio Configuration</p>
          <h2 className="ast-heading">Site Settings</h2>
          {updatedAt && (
            <p className="ast-updated">
              Last updated {new Date(updatedAt).toLocaleString('en-US')}
            </p>
          )}
        </div>

        <div className="ast-header-actions">
          {isDirty && (
            <span className="ast-dirty-pill" role="status">
              Unsaved changes
            </span>
          )}
          {isDirty && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleDiscard}
              disabled={saving || uploading}
            >
              <RotateCcw size={14} />
              <span>Discard</span>
            </button>
          )}
          <button
            type="submit"
            className="btn btn-primary"
            disabled={saving || uploading || (!isDirty && isConfigured)}
          >
            {saving ? (
              <>
                <Loader2 size={15} className="ast-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Save size={15} />
                <span>Save Settings</span>
              </>
            )}
          </button>
        </div>
      </div>

      {!isConfigured && !notice && (
        <div className="ast-banner" role="status">
          <AlertCircle size={16} />
          <span>
            Site settings are not initialized yet. Fill in your profile details below and save to
            publish them on your portfolio.
          </span>
        </div>
      )}

      {notice && (
        <div className="ast-banner" role="status">
          <CheckCircle2 size={16} />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="ast-banner" role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
          <button type="button" className="ast-retry-link" onClick={() => void loadSettings()}>
            Reload
          </button>
        </div>
      )}

      {/* Hero & About Section */}
      <section className="ast-card">
        <div className="ast-section-head">
          <h3 className="ast-section-title">Hero &amp; About Section</h3>
          <p className="ast-section-sub">
            Customize your hero headline, availability badge, intro paragraph, About biography, and
            CV download link.
          </p>
        </div>

        <div className="ast-grid-2">
          <div className="ast-field">
            <label htmlFor="ast-name" className="ast-label">
              Portfolio Name / Full Name *
            </label>
            <input
              id="ast-name"
              type="text"
              className="ast-input"
              placeholder="Murotnen Goyit"
              maxLength={150}
              value={form.full_name}
              onChange={(e) => handleField('full_name', e.target.value)}
              disabled={saving}
              required
            />
          </div>

          <div className="ast-field">
            <label htmlFor="ast-title" className="ast-label">
              Professional Title *
            </label>
            <input
              id="ast-title"
              type="text"
              className="ast-input"
              placeholder="Backend Developer & Cybersecurity Enthusiast"
              maxLength={200}
              value={form.professional_title}
              onChange={(e) => handleField('professional_title', e.target.value)}
              disabled={saving}
              required
            />
          </div>
        </div>

        <div className="ast-grid-2">
          <div className="ast-field">
            <label htmlFor="ast-availability" className="ast-label">
              Hero Availability Badge (optional)
            </label>
            <input
              id="ast-availability"
              type="text"
              className="ast-input"
              placeholder="Available for work"
              maxLength={120}
              value={form.availability_text}
              onChange={(e) => handleField('availability_text', e.target.value)}
              disabled={saving}
            />
          </div>

          <div className="ast-field">
            <div className="ast-field-head-row">
              <label htmlFor="ast-cv-url" className="ast-label">
                CV / Resume (optional)
              </label>
              <div className="ast-mode-tabs" role="tablist" aria-label="CV input method">
                <button
                  type="button"
                  role="tab"
                  aria-selected={cvMode === 'upload'}
                  className={`ast-mode-tab ${cvMode === 'upload' ? 'is-active' : ''}`}
                  onClick={() => setCvMode('upload')}
                >
                  <Upload size={11} />
                  <span>Upload File</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={cvMode === 'url'}
                  className={`ast-mode-tab ${cvMode === 'url' ? 'is-active' : ''}`}
                  onClick={() => setCvMode('url')}
                >
                  <Link2 size={11} />
                  <span>Paste URL</span>
                </button>
              </div>
            </div>

            {cvMode === 'upload' ? (
              <div className="ast-cv-upload-box">
                <div className="ast-avatar-btn-row">
                  <button
                    type="button"
                    className="btn btn-secondary ast-upload-btn"
                    onClick={() => cvFileInputRef.current?.click()}
                    disabled={cvUploading || saving}
                  >
                    <Upload size={14} />
                    <span>{form.cv_url ? 'Replace CV File' : 'Upload CV (PDF / DOCX)'}</span>
                  </button>
                  {form.cv_url && (
                    <>
                      <a
                        href={form.cv_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ast-cv-preview-link"
                      >
                        <FileText size={13} />
                        <span>View current CV</span>
                      </a>
                      <button
                        type="button"
                        className="ast-clear-link"
                        onClick={() => handleField('cv_url', '')}
                        disabled={cvUploading || saving}
                      >
                        Remove
                      </button>
                    </>
                  )}
                </div>

                <input
                  ref={cvFileInputRef}
                  type="file"
                  accept="application/pdf,.pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.docx"
                  className="ast-file-hidden"
                  onChange={handleCvUpload}
                />

                <span className="ast-help-text">PDF or DOCX (max 10 MB).</span>

                {cvUploading && (
                  <div className="ast-upload-progress" aria-live="polite">
                    <div className="ast-progress-bar">
                      <div
                        className="ast-progress-fill"
                        style={{ width: `${cvUploadProgress}%` }}
                      />
                    </div>
                    <span>Uploading CV... {cvUploadProgress}%</span>
                  </div>
                )}

                {cvUploadError && (
                  <div className="ast-inline-error" role="alert">
                    <AlertCircle size={14} />
                    <span>{cvUploadError}</span>
                  </div>
                )}
              </div>
            ) : (
              <input
                id="ast-cv-url"
                type="url"
                className="ast-input ast-mono"
                placeholder="https://..."
                maxLength={500}
                value={form.cv_url}
                onChange={(e) => handleField('cv_url', e.target.value)}
                disabled={saving || cvUploading}
              />
            )}
          </div>
        </div>

        <div className="ast-field">
          <label htmlFor="ast-hero-intro" className="ast-label">
            Hero Introduction (optional)
          </label>
          <textarea
            id="ast-hero-intro"
            className="ast-input ast-textarea"
            placeholder="Short 1-2 sentence introduction displayed in your Hero section..."
            maxLength={1000}
            rows={3}
            value={form.hero_intro}
            onChange={(e) => handleField('hero_intro', e.target.value)}
            disabled={saving}
          />
          <span className="ast-char-count">{form.hero_intro.length} / 1000</span>
        </div>

        <div className="ast-field">
          <label htmlFor="ast-bio" className="ast-label">
            About Me / Biography *
          </label>
          <textarea
            id="ast-bio"
            className="ast-input ast-textarea"
            placeholder="Share your background in backend engineering, cybersecurity, and scalable systems..."
            maxLength={5000}
            rows={5}
            value={form.bio}
            onChange={(e) => handleField('bio', e.target.value)}
            disabled={saving}
            required
          />
          <span className="ast-char-count">{form.bio.length} / 5000</span>
        </div>
      </section>

      {/* Hero Metrics & Tech Highlights */}
      <section className="ast-card">
        <div className="ast-section-head ast-section-head-row">
          <div>
            <h3 className="ast-section-title">Hero Metrics &amp; Tech Highlights</h3>
            <p className="ast-section-sub">
              Edit the stats strip (e.g. 4+ Projects, 100% Security Focus) and technology pills
              under your hero buttons.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-secondary ast-add-item-btn"
            onClick={addMetric}
            disabled={saving || form.hero_metrics.length >= 6}
          >
            <Plus size={14} />
            <span>Add Metric</span>
          </button>
        </div>

        <div className="ast-metrics-editor">
          {form.hero_metrics.map((metric, idx) => (
            <div key={idx} className="ast-metric-row">
              <input
                type="text"
                className="ast-input ast-mono"
                placeholder="4+"
                maxLength={24}
                aria-label={`Metric ${idx + 1} value`}
                value={metric.value}
                onChange={(e) => updateMetric(idx, 'value', e.target.value)}
                disabled={saving}
              />
              <input
                type="text"
                className="ast-input"
                placeholder="Projects"
                maxLength={60}
                aria-label={`Metric ${idx + 1} label`}
                value={metric.label}
                onChange={(e) => updateMetric(idx, 'label', e.target.value)}
                disabled={saving}
              />
              <button
                type="button"
                className="ast-remove-btn"
                aria-label={`Remove metric ${idx + 1}`}
                onClick={() => removeMetric(idx)}
                disabled={saving}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>

        <div className="ast-field">
          <label htmlFor="ast-hero-tech" className="ast-label">
            Hero Technology Pills (comma-separated, up to 12)
          </label>
          <input
            id="ast-hero-tech"
            type="text"
            className="ast-input ast-mono"
            placeholder="Python, FastAPI, PostgreSQL, Cybersecurity, Cloud"
            value={form.hero_technologies_text}
            onChange={(e) => handleField('hero_technologies_text', e.target.value)}
            disabled={saving}
          />
          {parsedTechPreview.length > 0 && (
            <div className="ast-tech-preview">
              {parsedTechPreview.map((tech, idx) => (
                <span key={`${tech}-${idx}`} className="ast-tech-pill">
                  {tech}
                </span>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* About Focus Cards */}
      <section className="ast-card">
        <div className="ast-section-head ast-section-head-row">
          <div>
            <h3 className="ast-section-title">About Focus Cards</h3>
            <p className="ast-section-sub">
              Edit the highlight cards displayed alongside your biography in the About section.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-secondary ast-add-item-btn"
            onClick={addPillar}
            disabled={saving || form.about_pillars.length >= 6}
          >
            <Plus size={14} />
            <span>Add Focus Card</span>
          </button>
        </div>

        <div className="ast-pillars-editor">
          {form.about_pillars.map((pillar, idx) => (
            <div key={idx} className="ast-pillar-editor-card">
              <div className="ast-pillar-editor-top">
                <div className="ast-grid-2 ast-pillar-inputs">
                  <div className="ast-field">
                    <label htmlFor={`ast-pillar-icon-${idx}`} className="ast-label">
                      Icon
                    </label>
                    <select
                      id={`ast-pillar-icon-${idx}`}
                      className="ast-input ast-select"
                      value={pillar.icon}
                      onChange={(e) => updatePillar(idx, 'icon', e.target.value as PillarIcon)}
                      disabled={saving}
                    >
                      {PILLAR_ICON_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="ast-field">
                    <label htmlFor={`ast-pillar-title-${idx}`} className="ast-label">
                      Card Title
                    </label>
                    <input
                      id={`ast-pillar-title-${idx}`}
                      type="text"
                      className="ast-input"
                      placeholder="e.g. Backend Engineering"
                      maxLength={100}
                      value={pillar.title}
                      onChange={(e) => updatePillar(idx, 'title', e.target.value)}
                      disabled={saving}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  className="ast-remove-btn ast-pillar-remove"
                  aria-label={`Remove focus card ${idx + 1}`}
                  onClick={() => removePillar(idx)}
                  disabled={saving}
                >
                  <Trash2 size={14} />
                </button>
              </div>

              <div className="ast-field">
                <label htmlFor={`ast-pillar-desc-${idx}`} className="ast-label">
                  Description
                </label>
                <textarea
                  id={`ast-pillar-desc-${idx}`}
                  className="ast-input ast-textarea-sm"
                  placeholder="Describe this core engineering pillar..."
                  maxLength={500}
                  rows={2}
                  value={pillar.description}
                  onChange={(e) => updatePillar(idx, 'description', e.target.value)}
                  disabled={saving}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Profile & Contact */}
      <section className="ast-card">
        <div className="ast-section-head ast-section-head-row">
          <div>
            <h3 className="ast-section-title">Profile &amp; Contact</h3>
            <p className="ast-section-sub">
              Upload your portrait via Cloudinary or paste an image URL, and configure contact
              details.
            </p>
          </div>
          <div className="ast-mode-tabs" role="tablist" aria-label="Profile image input method">
            <button
              type="button"
              role="tab"
              aria-selected={profileMode === 'upload'}
              className={`ast-mode-tab ${profileMode === 'upload' ? 'is-active' : ''}`}
              onClick={() => setProfileMode('upload')}
            >
              <Upload size={11} />
              <span>Upload File</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={profileMode === 'url'}
              className={`ast-mode-tab ${profileMode === 'url' ? 'is-active' : ''}`}
              onClick={() => setProfileMode('url')}
            >
              <Link2 size={11} />
              <span>Paste URL</span>
            </button>
          </div>
        </div>

        <div className="ast-profile-row">
          <div className="ast-avatar-box">
            {form.profile_image ? (
              <img
                src={form.profile_image}
                alt="Profile preview"
                className="ast-avatar-img"
              />
            ) : (
              <User size={28} className="ast-avatar-placeholder" />
            )}
          </div>

          <div className="ast-avatar-controls">
            {profileMode === 'upload' ? (
              <>
                <div className="ast-avatar-btn-row">
                  <button
                    type="button"
                    className="btn btn-secondary ast-upload-btn"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading || saving}
                  >
                    <Upload size={14} />
                    <span>
                      {form.profile_image ? 'Change Profile Image' : 'Upload Profile Image'}
                    </span>
                  </button>
                  {form.profile_image && (
                    <button
                      type="button"
                      className="ast-clear-link"
                      onClick={() => handleField('profile_image', '')}
                      disabled={uploading || saving}
                    >
                      Remove
                    </button>
                  )}
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  className="ast-file-hidden"
                  onChange={handleProfileUpload}
                />

                <span className="ast-help-text">JPEG, PNG, WebP, or AVIF (max 5 MB).</span>

                {uploading && (
                  <div className="ast-upload-progress" aria-live="polite">
                    <div className="ast-progress-bar">
                      <div className="ast-progress-fill" style={{ width: `${uploadProgress}%` }} />
                    </div>
                    <span>Uploading... {uploadProgress}%</span>
                  </div>
                )}

                {uploadError && (
                  <div className="ast-inline-error" role="alert">
                    <AlertCircle size={14} />
                    <span>{uploadError}</span>
                  </div>
                )}
              </>
            ) : (
              <div className="ast-field">
                <label htmlFor="ast-profile-url" className="ast-label">
                  Profile Image URL (optional)
                </label>
                <input
                  id="ast-profile-url"
                  type="url"
                  className="ast-input ast-mono"
                  placeholder="https://res.cloudinary.com/..."
                  maxLength={500}
                  value={form.profile_image}
                  onChange={(e) => handleField('profile_image', e.target.value)}
                  disabled={saving || uploading}
                />
              </div>
            )}
          </div>
        </div>

        <div className="ast-grid-2">
          <div className="ast-field">
            <label htmlFor="ast-email" className="ast-label">
              Contact Email *
            </label>
            <input
              id="ast-email"
              type="email"
              className="ast-input"
              placeholder="you@example.com"
              maxLength={255}
              value={form.email}
              onChange={(e) => handleField('email', e.target.value)}
              disabled={saving}
              required
            />
          </div>

          <div className="ast-field">
            <label htmlFor="ast-location" className="ast-label">
              Location (optional)
            </label>
            <input
              id="ast-location"
              type="text"
              className="ast-input"
              placeholder="e.g. Lagos, Nigeria (Remote)"
              maxLength={200}
              value={form.location}
              onChange={(e) => handleField('location', e.target.value)}
              disabled={saving}
            />
          </div>
        </div>
      </section>

      {/* Social Links */}
      <section className="ast-card">
        <div className="ast-section-head">
          <h3 className="ast-section-title">Social Links</h3>
          <p className="ast-section-sub">
            Public profile links shown in your portfolio sidebar, contact section, and footer.
          </p>
        </div>

        <div className="ast-socials-grid">
          <div className="ast-field">
            <label htmlFor="ast-github" className="ast-label ast-icon-label">
              <Github size={14} />
              <span>GitHub URL</span>
            </label>
            <input
              id="ast-github"
              type="url"
              className="ast-input ast-mono"
              placeholder="https://github.com/username"
              maxLength={500}
              value={form.github_url}
              onChange={(e) => handleField('github_url', e.target.value)}
              disabled={saving}
            />
          </div>

          <div className="ast-field">
            <label htmlFor="ast-linkedin" className="ast-label ast-icon-label">
              <Linkedin size={14} />
              <span>LinkedIn URL</span>
            </label>
            <input
              id="ast-linkedin"
              type="url"
              className="ast-input ast-mono"
              placeholder="https://linkedin.com/in/username"
              maxLength={500}
              value={form.linkedin_url}
              onChange={(e) => handleField('linkedin_url', e.target.value)}
              disabled={saving}
            />
          </div>

          <div className="ast-field">
            <label htmlFor="ast-twitter" className="ast-label ast-icon-label">
              <Twitter size={14} />
              <span>X / Twitter URL</span>
            </label>
            <input
              id="ast-twitter"
              type="url"
              className="ast-input ast-mono"
              placeholder="https://x.com/username"
              maxLength={500}
              value={form.twitter_url}
              onChange={(e) => handleField('twitter_url', e.target.value)}
              disabled={saving}
            />
          </div>
        </div>
      </section>
    </form>
  );
}
