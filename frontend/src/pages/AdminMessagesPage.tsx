import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Inbox,
  Mail,
  MailOpen,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '../components/admin/ConfirmDialog';
import { getApiErrorMessage } from '../lib/api';
import {
  deleteAdminMessage,
  fetchAdminMessages,
  setAdminMessageRead,
  type ContactMessage,
} from '../lib/contactApi';
import './AdminMessagesPage.css';

type ReadFilter = 'all' | 'unread' | 'read';

const PAGE_SIZE = 15;

function formatShortDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatFullDateTime(isoDate: string): string {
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

export default function AdminMessagesPage() {
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [total, setTotal] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);

  const [readFilter, setReadFilter] = useState<ReadFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [selectedMessage, setSelectedMessage] = useState<ContactMessage | null>(null);
  const [deletingMessage, setDeletingMessage] = useState<ContactMessage | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    if (!notice) return;
    const handle = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(handle);
  }, [notice]);

  useEffect(() => {
    if (!selectedMessage) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedMessage(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedMessage]);

  const loadMessages = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetchAdminMessages({
        is_read: readFilter === 'all' ? undefined : readFilter === 'read',
        page,
        page_size: PAGE_SIZE,
      });
      setMessages(response.items);
      setTotal(response.total);
      setUnreadCount(response.unread_count);
      setTotalPages(response.total_pages);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load contact messages.'));
    } finally {
      setLoading(false);
    }
  }, [readFilter, page]);

  useEffect(() => {
    void loadMessages();
  }, [loadMessages]);

  const visibleMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return messages;
    return messages.filter(
      (msg) =>
        msg.name.toLowerCase().includes(q) ||
        msg.email.toLowerCase().includes(q) ||
        msg.subject.toLowerCase().includes(q),
    );
  }, [messages, searchQuery]);

  const handleToggleRead = async (msg: ContactMessage, targetRead?: boolean) => {
    const nextRead = targetRead !== undefined ? targetRead : !msg.is_read;
    if (nextRead === msg.is_read) return;

    setBusyId(msg.id);
    setError(null);
    try {
      const updated = await setAdminMessageRead(msg.id, nextRead);
      setMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      setSelectedMessage((prev) => (prev && prev.id === updated.id ? updated : prev));
      setUnreadCount((prev) => Math.max(0, prev + (nextRead ? -1 : 1)));
      setNotice(nextRead ? 'Marked message as read.' : 'Marked message as unread.');
      if (readFilter !== 'all') {
        void loadMessages();
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update message status.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenMessage = (msg: ContactMessage) => {
    setSelectedMessage(msg);
    if (!msg.is_read) {
      void handleToggleRead(msg, true);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingMessage) return;
    setDeleteLoading(true);
    setError(null);
    try {
      await deleteAdminMessage(deletingMessage.id);
      const deletedId = deletingMessage.id;
      setDeletingMessage(null);
      setSelectedMessage((prev) => (prev && prev.id === deletedId ? null : prev));
      setNotice('Message deleted.');
      void loadMessages();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to delete message.'));
      setDeletingMessage(null);
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="admin-messages-page">
      <div className="am-header-row">
        <div>
          <p className="am-eyebrow">Inbox</p>
          <h2 className="am-heading">Messages</h2>
        </div>

        <div className="am-count-pills">
          <span className="am-count-pill">
            <span>Total</span>
            <strong>{total}</strong>
          </span>
          <span className={`am-count-pill ${unreadCount > 0 ? 'has-unread' : ''}`}>
            <span>Unread</span>
            <strong>{unreadCount}</strong>
          </span>
        </div>
      </div>

      {/* Filter tabs + Search */}
      <div className="am-toolbar">
        <div className="am-tabs" role="tablist" aria-label="Filter messages by status">
          {(['all', 'unread', 'read'] as ReadFilter[]).map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={readFilter === tab}
              className={`am-tab ${readFilter === tab ? 'is-active' : ''}`}
              onClick={() => {
                setReadFilter(tab);
                setPage(1);
              }}
            >
              {tab === 'all' ? 'All' : tab === 'unread' ? `Unread (${unreadCount})` : 'Read'}
            </button>
          ))}
        </div>

        <div className="am-search-wrap">
          <Search size={15} className="am-search-icon" aria-hidden="true" />
          <input
            type="search"
            className="am-search-input"
            placeholder="Search name, email, or subject..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search messages by sender name, email, or subject"
          />
        </div>
      </div>

      {notice && (
        <div className="am-banner" role="status">
          <CheckCircle2 size={16} />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="am-banner" role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
          <button type="button" className="am-retry-link" onClick={() => void loadMessages()}>
            Retry
          </button>
        </div>
      )}

      {/* Messages List */}
      {loading ? (
        <div className="am-list" aria-busy="true" aria-label="Loading contact messages">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="am-row">
              <div className="skeleton" style={{ height: '16px', width: '32%' }} />
              <div className="skeleton" style={{ height: '14px', width: '68%' }} />
            </div>
          ))}
        </div>
      ) : visibleMessages.length === 0 ? (
        <div className="am-empty-state">
          <Inbox size={24} />
          <h3>No messages found</h3>
          <p>
            {searchQuery.trim() || readFilter !== 'all'
              ? 'No messages match your current filter or search query.'
              : 'Contact submissions from your public portfolio will appear here.'}
          </p>
        </div>
      ) : (
        <div className="am-list">
          {visibleMessages.map((msg) => {
            const isBusy = busyId === msg.id;
            return (
              <article
                key={msg.id}
                className={`am-row ${msg.is_read ? 'is-read' : 'is-unread'}`}
              >
                <button
                  type="button"
                  className="am-row-main"
                  onClick={() => handleOpenMessage(msg)}
                >
                  <div className="am-row-top">
                    <div className="am-sender-group">
                      <span
                        className={`am-dot ${msg.is_read ? 'is-read' : 'is-unread'}`}
                        aria-hidden="true"
                      />
                      <span className="am-sender-name">{msg.name}</span>
                      <span className="am-sender-email">&lt;{msg.email}&gt;</span>
                    </div>
                    <div className="am-row-meta">
                      <span className="am-status-pill">
                        {msg.is_read ? 'Read' : 'Unread'}
                      </span>
                      <time className="am-date" dateTime={msg.created_at}>
                        {formatShortDate(msg.created_at)}
                      </time>
                    </div>
                  </div>

                  <p className="am-subject">{msg.subject}</p>
                  <p className="am-preview">{msg.message}</p>
                </button>

                <div className="am-row-actions">
                  <button
                    type="button"
                    className="am-icon-btn"
                    title={msg.is_read ? 'Mark as unread' : 'Mark as read'}
                    aria-label={msg.is_read ? 'Mark as unread' : 'Mark as read'}
                    disabled={isBusy}
                    onClick={() => void handleToggleRead(msg)}
                  >
                    {msg.is_read ? <Mail size={15} /> : <MailOpen size={15} />}
                  </button>
                  <button
                    type="button"
                    className="am-icon-btn"
                    title="Delete message"
                    aria-label={`Delete message from ${msg.name}`}
                    disabled={isBusy}
                    onClick={() => setDeletingMessage(msg)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="am-pagination">
          <button
            type="button"
            className="btn btn-secondary am-page-btn"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft size={15} />
            <span>Previous</span>
          </button>
          <span className="am-page-indicator">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            className="btn btn-secondary am-page-btn"
            disabled={page >= totalPages || loading}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            <span>Next</span>
            <ChevronRight size={15} />
          </button>
        </div>
      )}

      {/* Full Message Modal */}
      {selectedMessage && (
        <div
          className="am-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="am-modal-subject"
          onClick={() => setSelectedMessage(null)}
        >
          <div className="am-modal" onClick={(e) => e.stopPropagation()}>
            <div className="am-modal-header">
              <div>
                <span className="am-modal-eyebrow">
                  {selectedMessage.is_read ? 'Read Message' : 'Unread Message'}
                </span>
                <h3 id="am-modal-subject" className="am-modal-subject">
                  {selectedMessage.subject}
                </h3>
              </div>
              <button
                type="button"
                className="am-modal-close"
                aria-label="Close message"
                onClick={() => setSelectedMessage(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="am-modal-meta">
              <div>
                <span className="am-meta-label">From</span>
                <span className="am-meta-val">
                  {selectedMessage.name} ({selectedMessage.email})
                </span>
              </div>
              <div className="am-modal-time">
                <Clock size={13} />
                <time dateTime={selectedMessage.created_at}>
                  {formatFullDateTime(selectedMessage.created_at)}
                </time>
              </div>
            </div>

            <div className="am-modal-body">
              <p>{selectedMessage.message}</p>
            </div>

            <div className="am-modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                disabled={busyId === selectedMessage.id}
                onClick={() => void handleToggleRead(selectedMessage)}
              >
                {selectedMessage.is_read ? (
                  <>
                    <Mail size={15} />
                    <span>Mark as Unread</span>
                  </>
                ) : (
                  <>
                    <MailOpen size={15} />
                    <span>Mark as Read</span>
                  </>
                )}
              </button>

              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDeletingMessage(selectedMessage)}
              >
                <Trash2 size={15} />
                <span>Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={deletingMessage !== null}
        title="Delete Message"
        description={
          deletingMessage
            ? `Are you sure you want to permanently delete the message "${deletingMessage.subject}" from ${deletingMessage.name}?`
            : ''
        }
        confirmLabel="Delete Message"
        loading={deleteLoading}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeletingMessage(null)}
      />
    </div>
  );
}
