import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';
import { getApiErrorMessage } from '../../lib/api';
import {
  createAdminExperience,
  EMPLOYMENT_TYPE_LABELS,
  updateAdminExperience,
  type EmploymentType,
  type Experience,
} from '../../lib/experienceApi';
import './ExperienceFormModal.css';

const EMPLOYMENT_OPTIONS = Object.entries(EMPLOYMENT_TYPE_LABELS) as [EmploymentType, string][];

interface ExperienceFormModalProps {
  open: boolean;
  experience: Experience | null;
  onClose: () => void;
  onSaved: (saved: Experience, isEdit: boolean) => void;
}

export function ExperienceFormModal({
  open,
  experience,
  onClose,
  onSaved,
}: ExperienceFormModalProps) {
  const isEdit = experience !== null;

  const [position, setPosition] = useState('');
  const [company, setCompany] = useState('');
  const [employmentType, setEmploymentType] = useState<EmploymentType>('full_time');
  const [location, setLocation] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [isCurrent, setIsCurrent] = useState(false);
  const [description, setDescription] = useState('');
  const [displayOrder, setDisplayOrder] = useState('0');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (experience) {
      setPosition(experience.position);
      setCompany(experience.company);
      setEmploymentType(experience.employment_type);
      setLocation(experience.location || '');
      setStartDate(experience.start_date);
      setEndDate(experience.is_current ? '' : experience.end_date || '');
      setIsCurrent(experience.is_current);
      setDescription(experience.description);
      setDisplayOrder(String(experience.display_order));
    } else {
      setPosition('');
      setCompany('');
      setEmploymentType('full_time');
      setLocation('');
      setStartDate('');
      setEndDate('');
      setIsCurrent(false);
      setDescription('');
      setDisplayOrder('0');
    }
    setError(null);
  }, [open, experience]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, saving, onClose]);

  if (!open) return null;

  const handleToggleCurrent = (checked: boolean) => {
    setIsCurrent(checked);
    if (checked) {
      setEndDate('');
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const parsedOrder = Number.parseInt(displayOrder, 10);
    if (!position.trim()) {
      setError('Job title is required.');
      return;
    }
    if (!company.trim()) {
      setError('Company name is required.');
      return;
    }
    if (!startDate) {
      setError('Start date is required.');
      return;
    }
    if (!isCurrent && endDate && endDate < startDate) {
      setError('End date cannot be earlier than start date.');
      return;
    }
    if (description.trim().length < 5) {
      setError('Job description must be at least 5 characters.');
      return;
    }
    if (Number.isNaN(parsedOrder) || parsedOrder < 0) {
      setError('Display order must be a non-negative integer.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        position: position.trim(),
        company: company.trim(),
        employment_type: employmentType,
        location: location.trim() || null,
        start_date: startDate,
        end_date: isCurrent ? null : endDate || null,
        is_current: isCurrent,
        description: description.trim(),
        display_order: parsedOrder,
      };
      if (isEdit && experience) {
        const updated = await updateAdminExperience(experience.id, payload);
        onSaved(updated, true);
      } else {
        const created = await createAdminExperience(payload);
        onSaved(created, false);
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to save experience entry.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="exp-form-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="exp-form-title"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div className="exp-form-modal" onClick={(e) => e.stopPropagation()}>
        <div className="exp-form-header">
          <div>
            <h2 id="exp-form-title" className="exp-form-heading">
              {isEdit ? 'Edit Experience' : 'Add Experience'}
            </h2>
            <p className="exp-form-sub">
              {isEdit
                ? 'Update role details, timeline dates, and display order.'
                : 'Add a role to your portfolio career timeline.'}
            </p>
          </div>
          <button
            type="button"
            className="exp-form-close"
            aria-label="Close modal"
            onClick={onClose}
            disabled={saving}
          >
            <X size={18} />
          </button>
        </div>

        <form className="exp-form-body" onSubmit={handleSubmit} noValidate>
          <div className="ef-grid-2">
            <div className="ef-field">
              <label htmlFor="ef-position" className="ef-label">
                Job Title *
              </label>
              <input
                id="ef-position"
                type="text"
                className="ef-input"
                placeholder="e.g. Backend Engineer"
                maxLength={200}
                value={position}
                onChange={(e) => setPosition(e.target.value)}
                disabled={saving}
                required
              />
            </div>

            <div className="ef-field">
              <label htmlFor="ef-company" className="ef-label">
                Company Name *
              </label>
              <input
                id="ef-company"
                type="text"
                className="ef-input"
                placeholder="e.g. Acme Systems"
                maxLength={200}
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                disabled={saving}
                required
              />
            </div>
          </div>

          <div className="ef-grid-2">
            <div className="ef-field">
              <label htmlFor="ef-type" className="ef-label">
                Employment Type *
              </label>
              <select
                id="ef-type"
                className="ef-input ef-select"
                value={employmentType}
                onChange={(e) => setEmploymentType(e.target.value as EmploymentType)}
                disabled={saving}
              >
                {EMPLOYMENT_OPTIONS.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="ef-field">
              <label htmlFor="ef-location" className="ef-label">
                Location (optional)
              </label>
              <input
                id="ef-location"
                type="text"
                className="ef-input"
                placeholder="e.g. Remote or Lagos, Nigeria"
                maxLength={200}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                disabled={saving}
              />
            </div>
          </div>

          <div className="ef-dates-row">
            <div className="ef-field">
              <label htmlFor="ef-start" className="ef-label">
                Start Date *
              </label>
              <input
                id="ef-start"
                type="date"
                className="ef-input ef-mono"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                disabled={saving}
                required
              />
            </div>

            <div className="ef-field">
              <label htmlFor="ef-end" className="ef-label">
                End Date {isCurrent ? '(disabled for current role)' : '(optional)'}
              </label>
              <input
                id="ef-end"
                type="date"
                className="ef-input ef-mono"
                value={isCurrent ? '' : endDate}
                min={startDate || undefined}
                onChange={(e) => setEndDate(e.target.value)}
                disabled={saving || isCurrent}
              />
            </div>

            <div className="ef-field">
              <label htmlFor="ef-order" className="ef-label">
                Display Order
              </label>
              <input
                id="ef-order"
                type="number"
                min={0}
                className="ef-input ef-mono"
                value={displayOrder}
                onChange={(e) => setDisplayOrder(e.target.value)}
                disabled={saving}
              />
            </div>
          </div>

          <label className="ef-toggle-card">
            <input
              type="checkbox"
              checked={isCurrent}
              onChange={(e) => handleToggleCurrent(e.target.checked)}
              disabled={saving}
            />
            <div>
              <span className="ef-toggle-title">Current position</span>
              <span className="ef-toggle-sub">
                Disables end date and displays this role as &ldquo;Present&rdquo;
              </span>
            </div>
          </label>

          <div className="ef-field">
            <label htmlFor="ef-desc" className="ef-label">
              Job Description *
            </label>
            <textarea
              id="ef-desc"
              className="ef-input ef-textarea"
              placeholder="Key responsibilities, systems architected, and measurable impact..."
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={saving}
              required
            />
          </div>

          {error && (
            <div className="ef-error-banner" role="alert">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          <div className="exp-form-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? (
                <>
                  <Loader2 size={15} className="ef-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>{isEdit ? 'Save Changes' : 'Add Experience'}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
