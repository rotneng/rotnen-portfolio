import { useNavigate } from 'react-router-dom';
import { Calendar, CheckCircle2, LogOut, Mail, Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import './AdminProfilePage.css';

function formatDateTime(isoDate?: string): string {
  if (!isoDate) return '—';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function AdminProfilePage() {
  const { admin, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/admin/login', { replace: true });
  };

  return (
    <div className="admin-profile-page">
      <div className="apr-header">
        <p className="apr-eyebrow">Account</p>
        <h2 className="apr-heading">Admin Profile</h2>
      </div>

      <section className="apr-card">
        <div className="apr-top">
          <div className="apr-identity">
            <span className="apr-avatar">RN</span>
            <div>
              <h3 className="apr-email">{admin?.email || 'Authenticated Admin'}</h3>
              <span className="apr-status-badge">
                <CheckCircle2 size={12} />
                <span>{admin?.is_active ? 'Active Account' : 'Inactive'}</span>
              </span>
            </div>
          </div>

          <button type="button" className="btn btn-secondary" onClick={handleLogout}>
            <LogOut size={15} />
            <span>Sign out</span>
          </button>
        </div>

        <dl className="apr-details">
          <div className="apr-detail-row">
            <dt>
              <Mail size={14} />
              <span>Email</span>
            </dt>
            <dd>{admin?.email || '—'}</dd>
          </div>

          <div className="apr-detail-row">
            <dt>
              <Shield size={14} />
              <span>Admin ID</span>
            </dt>
            <dd className="apr-mono">{admin?.id || '—'}</dd>
          </div>

          <div className="apr-detail-row">
            <dt>
              <Calendar size={14} />
              <span>Created</span>
            </dt>
            <dd className="apr-mono">{formatDateTime(admin?.created_at)}</dd>
          </div>

          <div className="apr-detail-row">
            <dt>
              <Calendar size={14} />
              <span>Last Updated</span>
            </dt>
            <dd className="apr-mono">{formatDateTime(admin?.updated_at)}</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
