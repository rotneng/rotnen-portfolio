import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';
import { getApiErrorMessage } from '../../lib/api';
import {
  createAdminSkill,
  updateAdminSkill,
  type Skill,
} from '../../lib/skillsApi';
import './SkillFormModal.css';

const DEFAULT_CATEGORIES = [
  'Backend Development',
  'Frontend Development',
  'Databases',
  'Cybersecurity',
  'Tools & Technologies',
];

interface SkillFormModalProps {
  open: boolean;
  skill: Skill | null;
  existingCategories: string[];
  onClose: () => void;
  onSaved: (saved: Skill, isEdit: boolean) => void;
}

export function SkillFormModal({
  open,
  skill,
  existingCategories,
  onClose,
  onSaved,
}: SkillFormModalProps) {
  const isEdit = skill !== null;

  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [icon, setIcon] = useState('');
  const [displayOrder, setDisplayOrder] = useState('0');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const categorySuggestions = useMemo(() => {
    const unique = new Set([...existingCategories, ...DEFAULT_CATEGORIES]);
    return Array.from(unique);
  }, [existingCategories]);

  useEffect(() => {
    if (!open) return;
    if (skill) {
      setName(skill.name);
      setCategory(skill.category);
      setIcon(skill.icon || '');
      setDisplayOrder(String(skill.display_order));
    } else {
      setName('');
      setCategory('');
      setIcon('');
      setDisplayOrder('0');
    }
    setError(null);
  }, [open, skill]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, saving, onClose]);

  if (!open) return null;

  const trimmedIcon = icon.trim();
  const isIconUrl = trimmedIcon.startsWith('http://') || trimmedIcon.startsWith('https://');

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const parsedOrder = Number.parseInt(displayOrder, 10);
    if (!name.trim()) {
      setError('Skill name is required.');
      return;
    }
    if (!category.trim()) {
      setError('Category is required.');
      return;
    }
    if (Number.isNaN(parsedOrder) || parsedOrder < 0) {
      setError('Display order must be a non-negative integer.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        category: category.trim(),
        icon: trimmedIcon || null,
        display_order: parsedOrder,
      };
      if (isEdit && skill) {
        const updated = await updateAdminSkill(skill.id, payload);
        onSaved(updated, true);
      } else {
        const created = await createAdminSkill(payload);
        onSaved(created, false);
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to save skill.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="skill-form-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="skill-form-title"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div className="skill-form-modal" onClick={(e) => e.stopPropagation()}>
        <div className="skill-form-header">
          <div>
            <h2 id="skill-form-title" className="skill-form-heading">
              {isEdit ? 'Edit Skill' : 'Add New Skill'}
            </h2>
            <p className="skill-form-sub">
              {isEdit
                ? 'Update skill name, category, icon, or display order.'
                : 'Add a technical skill to showcase on your portfolio.'}
            </p>
          </div>
          <button
            type="button"
            className="skill-form-close"
            aria-label="Close modal"
            onClick={onClose}
            disabled={saving}
          >
            <X size={18} />
          </button>
        </div>

        <form className="skill-form-body" onSubmit={handleSubmit} noValidate>
          <div className="sf-field">
            <label htmlFor="sf-name" className="sf-label">
              Skill Name *
            </label>
            <input
              id="sf-name"
              type="text"
              className="sf-input"
              placeholder="e.g. FastAPI, PostgreSQL, Wireshark"
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={saving}
              required
            />
          </div>

          <div className="sf-field">
            <label htmlFor="sf-category" className="sf-label">
              Category *
            </label>
            <input
              id="sf-category"
              type="text"
              list="skill-category-suggestions"
              className="sf-input"
              placeholder="e.g. Backend Development"
              maxLength={100}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              disabled={saving}
              required
            />
            <datalist id="skill-category-suggestions">
              {categorySuggestions.map((cat) => (
                <option key={cat} value={cat} />
              ))}
            </datalist>
          </div>

          <div className="sf-grid-2">
            <div className="sf-field">
              <label htmlFor="sf-icon" className="sf-label">
                Icon (optional)
              </label>
              <div className="sf-icon-input-row">
                <input
                  id="sf-icon"
                  type="text"
                  className="sf-input sf-mono"
                  placeholder="si-python or https://..."
                  maxLength={255}
                  value={icon}
                  onChange={(e) => setIcon(e.target.value)}
                  disabled={saving}
                />
                {isIconUrl && (
                  <span className="sf-icon-preview">
                    <img src={trimmedIcon} alt="Icon preview" />
                  </span>
                )}
              </div>
            </div>

            <div className="sf-field">
              <label htmlFor="sf-order" className="sf-label">
                Display Order
              </label>
              <input
                id="sf-order"
                type="number"
                min={0}
                className="sf-input sf-mono"
                value={displayOrder}
                onChange={(e) => setDisplayOrder(e.target.value)}
                disabled={saving}
              />
            </div>
          </div>

          {error && (
            <div className="sf-error-banner" role="alert">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          <div className="skill-form-footer">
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
                  <Loader2 size={15} className="sf-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>{isEdit ? 'Save Changes' : 'Add Skill'}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
