import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Briefcase,
  Calendar,
  CheckCircle2,
  MapPin,
  Minus,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../components/admin/ConfirmDialog';
import { ExperienceFormModal } from '../components/admin/ExperienceFormModal';
import { getApiErrorMessage } from '../lib/api';
import {
  deleteAdminExperience,
  EMPLOYMENT_TYPE_LABELS,
  fetchAdminExperience,
  setAdminExperienceOrder,
  type Experience,
} from '../lib/experienceApi';
import './AdminExperiencePage.css';

function formatMonthYear(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

export default function AdminExperiencePage() {
  const [items, setItems] = useState<Experience[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Experience | null>(null);
  const [deletingItem, setDeletingItem] = useState<Experience | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    if (!notice) return;
    const handle = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(handle);
  }, [notice]);

  const loadExperience = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetchAdminExperience();
      setItems(response.items);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load experience records.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadExperience();
  }, [loadExperience]);

  const handleOpenCreate = () => {
    setEditingItem(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (item: Experience) => {
    setEditingItem(item);
    setFormOpen(true);
  };

  const handleSaved = (saved: Experience, isEdit: boolean) => {
    setFormOpen(false);
    setEditingItem(null);
    setNotice(
      isEdit
        ? `Updated "${saved.position}" at ${saved.company}.`
        : `Added "${saved.position}" at ${saved.company}.`,
    );
    void loadExperience();
  };

  const handleOrderStep = async (item: Experience, delta: number) => {
    const nextOrder = Math.max(0, item.display_order + delta);
    if (nextOrder === item.display_order) return;

    setBusyId(item.id);
    setError(null);
    try {
      await setAdminExperienceOrder(item.id, nextOrder);
      setNotice(`Updated display order for "${item.position}" to ${nextOrder}.`);
      void loadExperience();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update display order.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingItem) return;
    setDeleteLoading(true);
    setError(null);
    try {
      await deleteAdminExperience(deletingItem.id);
      const label = `${deletingItem.position} at ${deletingItem.company}`;
      setDeletingItem(null);
      setNotice(`Deleted "${label}".`);
      void loadExperience();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to delete experience record.'));
      setDeletingItem(null);
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="admin-exp-page">
      <div className="ae-header-row">
        <div>
          <p className="ae-eyebrow">Career Timeline</p>
          <h2 className="ae-heading">Experience ({items.length})</h2>
        </div>

        <button type="button" className="btn btn-primary" onClick={handleOpenCreate}>
          <Plus size={16} />
          <span>Add Experience</span>
        </button>
      </div>

      {notice && (
        <div className="ae-banner" role="status">
          <CheckCircle2 size={16} />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="ae-banner" role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
          <button type="button" className="ae-retry-link" onClick={() => void loadExperience()}>
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="ae-list" aria-busy="true" aria-label="Loading experience records">
          {[0, 1].map((idx) => (
            <div key={idx} className="ae-card">
              <div className="skeleton" style={{ height: '20px', width: '44%' }} />
              <div className="skeleton" style={{ height: '14px', width: '30%' }} />
              <div className="skeleton" style={{ height: '14px', width: '88%' }} />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="ae-empty-state">
          <Briefcase size={24} />
          <h3>No experience entries yet</h3>
          <p>Add your work history and engineering roles to display them on your portfolio.</p>
          <button type="button" className="btn btn-primary" onClick={handleOpenCreate}>
            <Plus size={15} />
            <span>Add Experience</span>
          </button>
        </div>
      ) : (
        <div className="ae-list">
          {items.map((exp) => {
            const isBusy = busyId === exp.id;
            const dateRange = `${formatMonthYear(exp.start_date)} — ${
              exp.is_current || !exp.end_date ? 'Present' : formatMonthYear(exp.end_date)
            }`;

            return (
              <article key={exp.id} className="ae-card">
                <div className="ae-card-top">
                  <div className="ae-card-heading">
                    <div className="ae-title-row">
                      <h3 className="ae-position">{exp.position}</h3>
                      <span className="ae-badge">
                        {EMPLOYMENT_TYPE_LABELS[exp.employment_type] || exp.employment_type}
                      </span>
                      {exp.is_current && (
                        <span className="ae-badge ae-badge-current">Current</span>
                      )}
                    </div>
                    <p className="ae-company">{exp.company}</p>
                  </div>

                  <div className="ae-actions">
                    <div className="ae-order-stepper" title="Display order">
                      <button
                        type="button"
                        className="ae-step-btn"
                        aria-label={`Decrease order for ${exp.position}`}
                        disabled={isBusy || exp.display_order === 0}
                        onClick={() => void handleOrderStep(exp, -1)}
                      >
                        <Minus size={11} />
                      </button>
                      <span className="ae-order-val">#{exp.display_order}</span>
                      <button
                        type="button"
                        className="ae-step-btn"
                        aria-label={`Increase order for ${exp.position}`}
                        disabled={isBusy}
                        onClick={() => void handleOrderStep(exp, 1)}
                      >
                        <Plus size={11} />
                      </button>
                    </div>

                    <button
                      type="button"
                      className="ae-icon-btn"
                      title="Edit experience"
                      aria-label={`Edit ${exp.position}`}
                      disabled={isBusy}
                      onClick={() => handleOpenEdit(exp)}
                    >
                      <Pencil size={14} />
                    </button>

                    <button
                      type="button"
                      className="ae-icon-btn"
                      title="Delete experience"
                      aria-label={`Delete ${exp.position}`}
                      disabled={isBusy}
                      onClick={() => setDeletingItem(exp)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <div className="ae-meta">
                  <span className="ae-meta-item">
                    <Calendar size={13} />
                    <span>{dateRange}</span>
                  </span>
                  {exp.location && (
                    <span className="ae-meta-item">
                      <MapPin size={13} />
                      <span>{exp.location}</span>
                    </span>
                  )}
                </div>

                <p className="ae-description">{exp.description}</p>
              </article>
            );
          })}
        </div>
      )}

      <ExperienceFormModal
        open={formOpen}
        experience={editingItem}
        onClose={() => {
          setFormOpen(false);
          setEditingItem(null);
        }}
        onSaved={handleSaved}
      />

      <ConfirmDialog
        open={deletingItem !== null}
        title="Delete Experience"
        description={
          deletingItem
            ? `Are you sure you want to permanently delete "${deletingItem.position}" at ${deletingItem.company}?`
            : ''
        }
        confirmLabel="Delete Experience"
        loading={deleteLoading}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeletingItem(null)}
      />
    </div>
  );
}
