import type { LucideIcon } from 'lucide-react';
import './StatCard.css';

interface StatCardProps {
  label: string;
  value: number | null;
  icon: LucideIcon;
  loading?: boolean;
  sublabel?: string;
  highlight?: boolean;
}

export function StatCard({
  label,
  value,
  icon: Icon,
  loading = false,
  sublabel,
  highlight = false,
}: StatCardProps) {
  return (
    <article className={`stat-card ${highlight ? 'is-highlighted' : ''}`}>
      <div className="stat-card-top">
        <span className="stat-card-label">{label}</span>
        <span className="stat-card-icon" aria-hidden="true">
          <Icon size={16} strokeWidth={1.8} />
        </span>
      </div>

      {loading ? (
        <div className="skeleton stat-card-skeleton" aria-busy="true" />
      ) : (
        <p className="stat-card-value">{value !== null ? value : '—'}</p>
      )}

      {sublabel && <p className="stat-card-sublabel">{sublabel}</p>}
    </article>
  );
}
