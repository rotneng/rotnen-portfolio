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
  Github,
  Linkedin,
  Loader2,
  RotateCcw,
  Save,
  Twitter,
  Upload,
  User,
} from 'lucide-react';
import { getApiErrorMessage } from '../lib/api';
import {
  fetchAdminSettings,
  updateAdminSettings,
  uploadAdminProfileImage,
  type SiteSettings,
} from '../lib/settingsApi';
import './AdminSettingsPage.css';

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
]);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface SettingsFormState {
  full_name: string;
  professional_title: string;
  hero_intro: string;
  availability_text: string;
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

  const [initialForm, setInitialForm] = useState<SettingsFormState>(EMPTY_FORM);
  const [form, setForm] = useState<SettingsFormState>(EMPTY_FORM);
  const [isConfigured, setIsConfigured] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const [error, setError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isDirty = useMemo(() => {
    return (Object.keys(EMPTY_FORM) as (keyof SettingsFormState)[]).some(
      (key) => form[key] !== initialForm[key],
    );
  }, [form, initialForm]);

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

  const handleField = (key: keyof SettingsFormState, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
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

    setSaving(true);
    try {
      const saved = await updateAdminSettings({
        full_name: form.full_name.trim(),
        professional_title: form.professional_title.trim(),
        hero_intro: form.hero_intro.trim() || null,
        availability_text: form.availability_text.trim() || null,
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
            <label htmlFor="ast-cv-url" className="ast-label">
              CV / Resume Download URL (optional)
            </label>
            <input
              id="ast-cv-url"
              type="url"
              className="ast-input ast-mono"
              placeholder="https://..."
              maxLength={500}
              value={form.cv_url}
              onChange={(e) => handleField('cv_url', e.target.value)}
              disabled={saving}
            />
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

      {/* Profile & Contact */}
      <section className="ast-card">
        <div className="ast-section-head">
          <h3 className="ast-section-title">Profile &amp; Contact</h3>
          <p className="ast-section-sub">
            Upload your portrait via Cloudinary and configure your public contact details.
          </p>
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
            <div className="ast-avatar-btn-row">
              <button
                type="button"
                className="btn btn-secondary ast-upload-btn"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading || saving}
              >
                <Upload size={14} />
                <span>{form.profile_image ? 'Change Profile Image' : 'Upload Profile Image'}</span>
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
          </div>
        </div>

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
