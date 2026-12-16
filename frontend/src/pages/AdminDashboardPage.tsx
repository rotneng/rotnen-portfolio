import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  Cpu,
  FolderGit2,
  Inbox,
  Mail,
  MailOpen,
  Plus,
  RefreshCw,
  Settings,
} from 'lucide-react';
import { StatCard } from '../components/admin/StatCard';
import { getApiErrorMessage } from '../lib/api';
import { fetchAdminMessages, type ContactMessage } from '../lib/contactApi';
import { fetchAdminExperience } from '../lib/experienceApi';
import { fetchAdminProjects } from '../lib/projectsApi';
import { fetchAdminSkills } from '../lib/skillsApi';
import './AdminDashboardPage.css';

interface DashboardStats {
  totalProjects: number | null;
  totalSkills: number | null;
  totalExperience: number | null;
  totalMessages: number | null;
  unreadMessages: number | null;
}

const INITIAL_STATS: DashboardStats = {
  totalProjects: null,
  totalSkills: null,
  totalExperience: null,
  totalMessages: null,
  unreadMessages: null,
};

const QUICK_ACTIONS = [
  { to: '/admin/projects', label: 'Add New Project', icon: Plus },
  { to: '/admin/skills', label: 'Add New Skill', icon: Plus },
  { to: '/admin/experience', label: 'Add Experience', icon: Plus },
  { to: '/admin/settings', label: 'Update Site Settings', icon: Settings },
  { to: '/admin/messages', label: 'View Messages', icon: Mail },
];

function formatMessageDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<DashboardStats>(INITIAL_STATS);
  const [recentMessages, setRecentMessages] = useState<ContactMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [messagesError, setMessagesError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    setMessagesError(null);

    const [projectsRes, skillsRes, experienceRes, messagesRes] = await Promise.allSettled([
      fetchAdminProjects({ page: 1, page_size: 1 }),
      fetchAdminSkills(),
      fetchAdminExperience(),
      fetchAdminMessages({ page: 1, page_size: 5 }),
    ]);

    const nextStats: DashboardStats = {
      totalProjects: projectsRes.status === 'fulfilled' ? projectsRes.value.total : null,
      totalSkills: skillsRes.status === 'fulfilled' ? skillsRes.value.total : null,
      totalExperience: experienceRes.status === 'fulfilled' ? experienceRes.value.total : null,
      totalMessages: messagesRes.status === 'fulfilled' ? messagesRes.value.total : null,
      unreadMessages: messagesRes.status === 'fulfilled' ? messagesRes.value.unread_count : null,
    };
    setStats(nextStats);

    if (messagesRes.status === 'fulfilled') {
      setRecentMessages(messagesRes.value.items);
    } else {
      setRecentMessages([]);
      setMessagesError(
        getApiErrorMessage(messagesRes.reason, 'Failed to load recent messages.'),
      );
    }

    const failedCount = [projectsRes, skillsRes, experienceRes, messagesRes].filter(
      (res) => res.status === 'rejected',
    ).length;

    if (failedCount === 4) {
      setError('Unable to load dashboard statistics from the backend API.');
    } else if (failedCount > 0) {
      setError('Some dashboard metrics could not be loaded. Try refreshing.');
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  return (
    <div className="dashboard-overview">
      <div className="dashboard-header-row">
        <div>
          <p className="dashboard-eyebrow">Overview</p>
          <h2 className="dashboard-heading">Portfolio Summary</h2>
        </div>

        <button
          type="button"
          className="btn btn-secondary dashboard-refresh-btn"
          onClick={() => void loadDashboard()}
          disabled={loading}
        >
          <RefreshCw size={14} className={loading ? 'dashboard-spin' : ''} />
          <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
        </button>
      </div>

      {error && (
        <div className="dashboard-alert" role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
          <button
            type="button"
            className="dashboard-alert-retry"
            onClick={() => void loadDashboard()}
          >
            Retry
          </button>
        </div>
      )}

      <section className="dashboard-stats-grid" aria-label="Portfolio statistics">
        <StatCard
          label="Total Projects"
          value={stats.totalProjects}
          icon={FolderGit2}
          loading={loading}
          sublabel="Published & drafts"
        />
        <StatCard
          label="Total Skills"
          value={stats.totalSkills}
          icon={Cpu}
          loading={loading}
          sublabel="Across all categories"
        />
        <StatCard
          label="Experience"
          value={stats.totalExperience}
          icon={Briefcase}
          loading={loading}
          sublabel="Career timeline entries"
        />
        <StatCard
          label="Total Messages"
          value={stats.totalMessages}
          icon={Mail}
          loading={loading}
          sublabel="All contact submissions"
        />
        <StatCard
          label="Unread Messages"
          value={stats.unreadMessages}
          icon={Inbox}
          loading={loading}
          sublabel={
            stats.unreadMessages && stats.unreadMessages > 0
              ? 'Needs review'
              : 'Inbox caught up'
          }
          highlight={Boolean(stats.unreadMessages && stats.unreadMessages > 0)}
        />
      </section>

      <div className="dashboard-lower-grid">
        <section className="dashboard-panel" aria-label="Recent messages">
          <div className="dashboard-panel-header">
            <div>
              <h3 className="dashboard-panel-title">Recent Messages</h3>
              <p className="dashboard-panel-sub">Latest submissions from your contact form</p>
            </div>
            <Link to="/admin/messages" className="dashboard-panel-link">
              <span>View all</span>
              <ArrowRight size={14} />
            </Link>
          </div>

          {loading ? (
            <div className="recent-messages-list" aria-busy="true">
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="recent-message-row">
                  <div className="skeleton" style={{ height: '16px', width: '40%' }} />
                  <div className="skeleton" style={{ height: '14px', width: '75%' }} />
                </div>
              ))}
            </div>
          ) : messagesError ? (
            <div className="dashboard-empty-state" role="alert">
              <p>{messagesError}</p>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => void loadDashboard()}
              >
                Retry
              </button>
            </div>
          ) : recentMessages.length === 0 ? (
            <div className="dashboard-empty-state">
              <MailOpen size={22} />
              <p>No contact messages yet.</p>
              <span>Messages submitted through your public portfolio will appear here.</span>
            </div>
          ) : (
            <ul className="recent-messages-list">
              {recentMessages.map((msg) => (
                <li key={msg.id}>
                  <Link to="/admin/messages" className="recent-message-row">
                    <div className="recent-message-main">
                      <div className="recent-message-sender-row">
                        <span
                          className={`message-status-dot ${msg.is_read ? 'is-read' : 'is-unread'}`}
                          aria-label={msg.is_read ? 'Read' : 'Unread'}
                        />
                        <span className="recent-message-sender">{msg.name}</span>
                        <span className="message-status-badge">
                          {msg.is_read ? 'Read' : 'Unread'}
                        </span>
                      </div>
                      <p className="recent-message-subject">{msg.subject}</p>
                    </div>
                    <time className="recent-message-date" dateTime={msg.created_at}>
                      {formatMessageDate(msg.created_at)}
                    </time>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="dashboard-panel" aria-label="Quick actions">
          <div className="dashboard-panel-header">
            <div>
              <h3 className="dashboard-panel-title">Quick Actions</h3>
              <p className="dashboard-panel-sub">Jump straight into portfolio updates</p>
            </div>
          </div>

          <div className="quick-actions-list">
            {QUICK_ACTIONS.map(({ to, label, icon: Icon }) => (
              <Link key={label} to={to} className="quick-action-btn">
                <span className="quick-action-left">
                  <Icon size={15} />
                  <span>{label}</span>
                </span>
                <ArrowRight size={14} className="quick-action-arrow" />
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
