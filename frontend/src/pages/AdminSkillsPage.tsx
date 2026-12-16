import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  Minus,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../components/admin/ConfirmDialog';
import { SkillFormModal } from '../components/admin/SkillFormModal';
import { getApiErrorMessage } from '../lib/api';
import {
  deleteAdminSkill,
  fetchAdminSkills,
  setAdminSkillOrder,
  type Skill,
  type SkillCategoryGroup,
} from '../lib/skillsApi';
import './AdminSkillsPage.css';

export default function AdminSkillsPage() {
  const [skills, setSkills] = useState<Skill[]>([]);
  const [categories, setCategories] = useState<SkillCategoryGroup[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busySkillId, setBusySkillId] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingSkill, setEditingSkill] = useState<Skill | null>(null);
  const [deletingSkill, setDeletingSkill] = useState<Skill | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    if (!notice) return;
    const handle = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(handle);
  }, [notice]);

  const loadSkills = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetchAdminSkills();
      setSkills(response.items);
      setCategories(response.categories);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load skills.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSkills();
  }, [loadSkills]);

  const categoryNames = useMemo(
    () => categories.map((group) => group.category),
    [categories],
  );

  const filteredGroups = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return categories
      .filter((group) => selectedCategory === 'all' || group.category === selectedCategory)
      .map((group) => ({
        category: group.category,
        skills: [...group.skills]
          .filter((skill) => (!query ? true : skill.name.toLowerCase().includes(query)))
          .sort((a, b) => a.display_order - b.display_order || a.name.localeCompare(b.name)),
      }))
      .filter((group) => group.skills.length > 0);
  }, [categories, selectedCategory, searchQuery]);

  const handleOpenCreate = () => {
    setEditingSkill(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (skill: Skill) => {
    setEditingSkill(skill);
    setFormOpen(true);
  };

  const handleSaved = (saved: Skill, isEdit: boolean) => {
    setFormOpen(false);
    setEditingSkill(null);
    setNotice(isEdit ? `Updated "${saved.name}".` : `Added "${saved.name}".`);
    void loadSkills();
  };

  const handleOrderStep = async (skill: Skill, delta: number) => {
    const nextOrder = Math.max(0, skill.display_order + delta);
    if (nextOrder === skill.display_order) return;

    setBusySkillId(skill.id);
    setError(null);
    try {
      await setAdminSkillOrder(skill.id, nextOrder);
      setNotice(`Updated display order for "${skill.name}" to ${nextOrder}.`);
      void loadSkills();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update display order.'));
    } finally {
      setBusySkillId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingSkill) return;
    setDeleteLoading(true);
    setError(null);
    try {
      await deleteAdminSkill(deletingSkill.id);
      const deletedName = deletingSkill.name;
      setDeletingSkill(null);
      setNotice(`Deleted "${deletedName}".`);
      void loadSkills();
    } catch (err) {
      setError(
        getApiErrorMessage(
          err,
          'Could not delete skill. It may still be referenced by existing projects.',
        ),
      );
      setDeletingSkill(null);
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="admin-skills-page">
      <div className="as-header-row">
        <div>
          <p className="as-eyebrow">Technical Stack</p>
          <h2 className="as-heading">Skills ({skills.length})</h2>
        </div>

        <button type="button" className="btn btn-primary" onClick={handleOpenCreate}>
          <Plus size={16} />
          <span>Add New Skill</span>
        </button>
      </div>

      {/* Category Filter + Search */}
      <div className="as-toolbar">
        <div className="as-category-tabs" role="tablist" aria-label="Filter skills by category">
          <button
            type="button"
            role="tab"
            aria-selected={selectedCategory === 'all'}
            className={`as-tab ${selectedCategory === 'all' ? 'is-active' : ''}`}
            onClick={() => setSelectedCategory('all')}
          >
            All ({skills.length})
          </button>
          {categories.map((group) => (
            <button
              key={group.category}
              type="button"
              role="tab"
              aria-selected={selectedCategory === group.category}
              className={`as-tab ${selectedCategory === group.category ? 'is-active' : ''}`}
              onClick={() => setSelectedCategory(group.category)}
            >
              {group.category} ({group.skills.length})
            </button>
          ))}
        </div>

        <div className="as-search-wrap">
          <Search size={15} className="as-search-icon" aria-hidden="true" />
          <input
            type="search"
            className="as-search-input"
            placeholder="Search skills..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search skills by name"
          />
        </div>
      </div>

      {notice && (
        <div className="as-banner" role="status">
          <CheckCircle2 size={16} />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="as-banner" role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
          <button type="button" className="as-retry-link" onClick={() => void loadSkills()}>
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="as-groups-list" aria-busy="true" aria-label="Loading skills">
          {[0, 1].map((idx) => (
            <div key={idx} className="as-group-card">
              <div className="skeleton" style={{ height: '18px', width: '180px' }} />
              <div className="as-items-grid">
                <div className="skeleton" style={{ height: '58px', width: '100%' }} />
                <div className="skeleton" style={{ height: '58px', width: '100%' }} />
              </div>
            </div>
          ))}
        </div>
      ) : filteredGroups.length === 0 ? (
        <div className="as-empty-state">
          <Cpu size={24} />
          <h3>No skills found</h3>
          <p>
            {searchQuery.trim() || selectedCategory !== 'all'
              ? 'Try clearing your search or selecting another category.'
              : 'Add your technical skills organized by category.'}
          </p>
          {!searchQuery.trim() && selectedCategory === 'all' && (
            <button type="button" className="btn btn-primary" onClick={handleOpenCreate}>
              <Plus size={15} />
              <span>Add New Skill</span>
            </button>
          )}
        </div>
      ) : (
        <div className="as-groups-list">
          {filteredGroups.map((group) => (
            <section key={group.category} className="as-group-card">
              <div className="as-group-header">
                <h3 className="as-group-title">{group.category}</h3>
                <span className="as-group-count">{group.skills.length}</span>
              </div>

              <div className="as-items-grid">
                {group.skills.map((skill) => {
                  const isBusy = busySkillId === skill.id;
                  const isIconUrl =
                    Boolean(skill.icon) &&
                    (skill.icon!.startsWith('http://') || skill.icon!.startsWith('https://'));

                  return (
                    <article key={skill.id} className="as-skill-row">
                      <div className="as-skill-main">
                        {isIconUrl ? (
                          <span className="as-skill-icon-box">
                            <img src={skill.icon!} alt="" loading="lazy" />
                          </span>
                        ) : (
                          <span className="as-skill-icon-box as-skill-icon-mono">
                            {skill.name.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                        <div className="as-skill-text">
                          <span className="as-skill-name">{skill.name}</span>
                          <span className="as-skill-meta">
                            {skill.icon && !isIconUrl ? skill.icon : skill.category}
                          </span>
                        </div>
                      </div>

                      <div className="as-skill-actions">
                        <div className="as-order-stepper" title="Display order">
                          <button
                            type="button"
                            className="as-step-btn"
                            aria-label={`Decrease order for ${skill.name}`}
                            disabled={isBusy || skill.display_order === 0}
                            onClick={() => void handleOrderStep(skill, -1)}
                          >
                            <Minus size={11} />
                          </button>
                          <span className="as-order-val">#{skill.display_order}</span>
                          <button
                            type="button"
                            className="as-step-btn"
                            aria-label={`Increase order for ${skill.name}`}
                            disabled={isBusy}
                            onClick={() => void handleOrderStep(skill, 1)}
                          >
                            <Plus size={11} />
                          </button>
                        </div>

                        <button
                          type="button"
                          className="as-icon-btn"
                          title="Edit skill"
                          aria-label={`Edit ${skill.name}`}
                          disabled={isBusy}
                          onClick={() => handleOpenEdit(skill)}
                        >
                          <Pencil size={14} />
                        </button>

                        <button
                          type="button"
                          className="as-icon-btn"
                          title="Delete skill"
                          aria-label={`Delete ${skill.name}`}
                          disabled={isBusy}
                          onClick={() => setDeletingSkill(skill)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      <SkillFormModal
        open={formOpen}
        skill={editingSkill}
        existingCategories={categoryNames}
        onClose={() => {
          setFormOpen(false);
          setEditingSkill(null);
        }}
        onSaved={handleSaved}
      />

      <ConfirmDialog
        open={deletingSkill !== null}
        title="Delete Skill"
        description={
          deletingSkill
            ? `Delete "${deletingSkill.name}" from ${deletingSkill.category}? Associated projects will remain intact, with this skill unlinked.`
            : ''
        }
        confirmLabel="Delete Skill"
        loading={deleteLoading}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeletingSkill(null)}
      />
    </div>
  );
}
