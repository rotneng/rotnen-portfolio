import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  GraduationCap,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../components/admin/ConfirmDialog';
import { EducationFormModal } from '../components/admin/EducationFormModal';
import { getApiErrorMessage } from '../lib/api';
import {
  deleteAdminEducation,
  fetchAdminEducation,
  type Education,
} from '../lib/educationApi';
import './AdminEducationPage.css';

function formatMonthYear(isoDate: string | null): string | null {
  if (!isoDate) return null;
  const date = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

export default function AdminEducationPage() {
  const [items, setItems] = useState<Education[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Education | null>(null);
  const [deletingItem, setDeletingItem] = useState<Education | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    if (!notice) return;
    const handle = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(handle);
  }, [notice]);

  const loadEducation = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetchAdminEducation();
      setItems(response.items);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load education records.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEducation();
  }, [loadEducation]);

  const handleOpenCreate = () => {
    setEditingItem(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (item: Education) => {
    setEditingItem(item);
    setFormOpen(true);
  };

  const handleSaved = (saved: Education, isEdit: boolean) => {
    setFormOpen(false);
    setEditingItem(null);
    setNotice(
      isEdit
        ? `Updated "${saved.qualification}" at ${saved.institution}.`
        : `Added "${saved.qualification}" at ${saved.institution}.`,
    );
    void loadEducation();
  };

  const handleConfirmDelete = async () => {
    if (!deletingItem) return;
    setDeleteLoading(true);
    setError(null);
    try {
      await deleteAdminEducation(deletingItem.id);
      const label = `${deletingItem.qualification} at ${deletingItem.institution}`;
      setDeletingItem(null);
      setNotice(`Deleted "${label}".`);
      void loadEducation();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to delete education record.'));
      setDeletingItem(null);
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="admin-edu-page">
      <div className="aed-header-row">
        <div>
          <p className="aed-eyebrow">Academic History</p>
          <h2 className="aed-heading">Education ({items.length})</h2>
        </div>

        <button type="button" className="btn btn-primary" onClick={handleOpenCreate}>
          <Plus size={16} />
          <span>Add Education</span>
        </button>
      </div>

      {notice && (
        <div className="aed-banner" role="status">
          <CheckCircle2 size={16} />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="aed-banner" role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
          <button type="button" className="aed-retry-link" onClick={() => void loadEducation()}>
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="aed-grid" aria-busy="true" aria-label="Loading education records">
          {[0, 1].map((idx) => (
            <div key={idx} className="aed-card">
              <div className="skeleton" style={{ height: '20px', width: '58%' }} />
              <div className="skeleton" style={{ height: '14px', width: '40%' }} />
              <div className="skeleton" style={{ height: '14px', width: '85%' }} />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="aed-empty-state">
          <GraduationCap size={24} />
          <h3>No education records yet</h3>
          <p>Add your degrees, diplomas, or certifications to display on your portfolio.</p>
          <button type="button" className="btn btn-primary" onClick={handleOpenCreate}>
            <Plus size={15} />
            <span>Add Education</span>
          </button>
        </div>
      ) : (
        <div className="aed-grid">
          {items.map((edu) => {
            const start = formatMonthYear(edu.start_date);
            const end = formatMonthYear(edu.end_date);
            const dateRange =
              start && end ? `${start} — ${end}` : start ? `${start} — Present` : end || null;

            return (
              <article key={edu.id} className="aed-card">
                <div className="aed-card-top">
                  <div>
                    <h3 className="aed-qualification">
                      {edu.qualification} in {edu.field_of_study}
                    </h3>
                    <p className="aed-institution">{edu.institution}</p>
                  </div>

                  <div className="aed-actions">
                    <button
                      type="button"
                      className="aed-icon-btn"
                      title="Edit education"
                      aria-label={`Edit ${edu.qualification}`}
                      onClick={() => handleOpenEdit(edu)}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      className="aed-icon-btn"
                      title="Delete education"
                      aria-label={`Delete ${edu.qualification}`}
                      onClick={() => setDeletingItem(edu)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {dateRange && (
                  <div className="aed-date">
                    <Calendar size={13} />
                    <span>{dateRange}</span>
                  </div>
                )}

                {edu.description && <p className="aed-description">{edu.description}</p>}
              </article>
            );
          })}
        </div>
      )}

      <EducationFormModal
        open={formOpen}
        education={editingItem}
        onClose={() => {
          setFormOpen(false);
          setEditingItem(null);
        }}
        onSaved={handleSaved}
      />

      <ConfirmDialog
        open={deletingItem !== null}
        title="Delete Education Record"
        description={
          deletingItem
            ? `Are you sure you want to permanently delete "${deletingItem.qualification} in ${deletingItem.field_of_study}" at ${deletingItem.institution}?`
            : ''
        }
        confirmLabel="Delete Record"
        loading={deleteLoading}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeletingItem(null)}
      />
    </div>
  );
}
