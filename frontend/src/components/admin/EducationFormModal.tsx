import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';
import { getApiErrorMessage } from '../../lib/api';
import {
  createAdminEducation,
  updateAdminEducation,
  type Education,
} from '../../lib/educationApi';
import './EducationFormModal.css';

interface EducationFormModalProps {
  open: boolean;
  education: Education | null;
  onClose: () => void;
  onSaved: (saved: Education, isEdit: boolean) => void;
}

export function EducationFormModal({
  open,
  education,
  onClose,
  onSaved,
}: EducationFormModalProps) {
  const isEdit = education !== null;

  const [institution, setInstitution] = useState('');
  const [qualification, setQualification] = useState('');
  const [fieldOfStudy, setFieldOfStudy] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [description, setDescription] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (education) {
      setInstitution(education.institution);
      setQualification(education.qualification);
      setFieldOfStudy(education.field_of_study);
      setStartDate(education.start_date || '');
      setEndDate(education.end_date || '');
      setDescription(education.description || '');
    } else {
      setInstitution('');
      setQualification('');
      setFieldOfStudy('');
      setStartDate('');
      setEndDate('');
      setDescription('');
    }
    setError(null);
  }, [open, education]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, saving, onClose]);

  if (!open) return null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!institution.trim()) {
      setError('Institution name is required.');
      return;
    }
    if (!qualification.trim()) {
      setError('Qualification or degree is required.');
      return;
    }
    if (!fieldOfStudy.trim()) {
      setError('Field of study is required.');
      return;
    }
    if (startDate && endDate && endDate < startDate) {
      setError('End date cannot be earlier than start date.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        institution: institution.trim(),
        qualification: qualification.trim(),
        field_of_study: fieldOfStudy.trim(),
        start_date: startDate || null,
        end_date: endDate || null,
        description: description.trim() || null,
      };
      if (isEdit && education) {
        const updated = await updateAdminEducation(education.id, payload);
        onSaved(updated, true);
      } else {
        const created = await createAdminEducation(payload);
        onSaved(created, false);
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to save education record.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="edu-form-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edu-form-title"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div className="edu-form-modal" onClick={(e) => e.stopPropagation()}>
        <div className="edu-form-header">
          <div>
            <h2 id="edu-form-title" className="edu-form-heading">
              {isEdit ? 'Edit Education' : 'Add Education'}
            </h2>
            <p className="edu-form-sub">
              {isEdit
                ? 'Update degree, institution, dates, or summary.'
                : 'Add an academic qualification or certification.'}
            </p>
          </div>
          <button
            type="button"
            className="edu-form-close"
            aria-label="Close modal"
            onClick={onClose}
            disabled={saving}
          >
            <X size={18} />
          </button>
        </div>

        <form className="edu-form-body" onSubmit={handleSubmit} noValidate>
          <div className="edf-field">
            <label htmlFor="edf-institution" className="edf-label">
              Institution Name *
            </label>
            <input
              id="edf-institution"
              type="text"
              className="edf-input"
              placeholder="e.g. University of Lagos"
              maxLength={200}
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              disabled={saving}
              required
            />
          </div>

          <div className="edf-grid-2">
            <div className="edf-field">
              <label htmlFor="edf-qualification" className="edf-label">
                Qualification / Degree *
              </label>
              <input
                id="edf-qualification"
                type="text"
                className="edf-input"
                placeholder="e.g. B.Sc., M.Sc., Certification"
                maxLength={200}
                value={qualification}
                onChange={(e) => setQualification(e.target.value)}
                disabled={saving}
                required
              />
            </div>

            <div className="edf-field">
              <label htmlFor="edf-field" className="edf-label">
                Field of Study *
              </label>
              <input
                id="edf-field"
                type="text"
                className="edf-input"
                placeholder="e.g. Computer Science"
                maxLength={200}
                value={fieldOfStudy}
                onChange={(e) => setFieldOfStudy(e.target.value)}
                disabled={saving}
                required
              />
            </div>
          </div>

          <div className="edf-grid-2">
            <div className="edf-field">
              <label htmlFor="edf-start" className="edf-label">
                Start Date (optional)
              </label>
              <input
                id="edf-start"
                type="date"
                className="edf-input edf-mono"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                disabled={saving}
              />
            </div>

            <div className="edf-field">
              <label htmlFor="edf-end" className="edf-label">
                End Date (optional)
              </label>
              <input
                id="edf-end"
                type="date"
                className="edf-input edf-mono"
                value={endDate}
                min={startDate || undefined}
                onChange={(e) => setEndDate(e.target.value)}
                disabled={saving}
              />
            </div>
          </div>

          <div className="edf-field">
            <label htmlFor="edf-desc" className="edf-label">
              Description (optional)
            </label>
            <textarea
              id="edf-desc"
              className="edf-input edf-textarea"
              placeholder="Relevant coursework, honors, thesis focus, or research..."
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={saving}
            />
          </div>

          {error && (
            <div className="edf-error-banner" role="alert">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          <div className="edu-form-footer">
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
                  <Loader2 size={15} className="edf-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>{isEdit ? 'Save Changes' : 'Add Education'}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
